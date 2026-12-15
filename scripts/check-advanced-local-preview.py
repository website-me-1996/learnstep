"""Isolated local Angular preview benchmark: real pinned model, no deployment or cloud AI."""
import json
import os
import re
import statistics
import shutil
import tempfile
import subprocess
import sys
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from angular_preview import REPO, preview

SHA=sys.argv[1]
CANDIDATE=sys.argv[2]
assert re.fullmatch(r"[a-f0-9]{40}",SHA) and re.fullmatch(r"[a-f0-9]{40}",CANDIDATE)
assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=REPO,text=True).strip()==SHA
assert set(subprocess.check_output(["git","diff","--name-only",CANDIDATE,SHA],cwd=REPO,text=True).splitlines())=={"scripts/check-advanced-local-preview.py",".github/workflows/qa-advanced-local-preview.yml","local-tutor-worker.js"}
OUT=REPO/"build/advanced-local-evidence"
OUT.mkdir(parents=True,exist_ok=True)
report={"commit":SHA,"candidate_runtime":CANDIDATE,"environment":"isolated_local_preview_diagnostic","runtime_diagnostic_patch":True,"staging_verified":False,"profile":"advanced","measurements":{},"quality":[],"ranking":[],"technical_pass":False}
def save():
    (OUT/"advanced-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf8")

# Aggregate Chromium process RSS on Linux. Shared mappings can be counted more
# than once; this is a runner-side estimate, not model-only RAM or device RAM.
def browser_rss():
    rows=[]
    for line in subprocess.check_output(["ps","-eo","pid=,ppid=,rss=,comm="],text=True).splitlines():
        pid,parent,rss,name=line.split(None,3)
        rows.append((int(pid),int(parent),int(rss),name))
    descendants={os.getpid()}
    while True:
        updated=descendants|{pid for pid,parent,_,_ in rows if parent in descendants}
        if updated==descendants: break
        descendants=updated
    return round(sum(rss for pid,_,rss,name in rows if pid in descendants and ("chrom" in name or "headless" in name))/1024,1)

samples=[]
stop=threading.Event()
phase=["startup"]
def sample():
    while not stop.is_set():
        try: samples.append({"phase":phase[0],"rss_mib":browser_rss()})
        except (OSError,ValueError,subprocess.SubprocessError): pass
        stop.wait(1)
thread=threading.Thread(target=sample,daemon=True)
thread.start()

# One worker at a time. Timeouts terminate it; no automated retry or model
# provider request. Every row is a real local forward pass / generation.
INIT="""()=>{window.qaWorker?.terminate();window.qaWorker=new Worker('/local-tutor-worker.js',{type:'module'});window.qaId=0;}"""
REQUEST="""({data,timeout})=>new Promise((resolve,reject)=>{
 const worker=window.qaWorker,id=++window.qaId,start=performance.now();let partial=null;
 const finish=()=>{clearTimeout(timer);worker.onmessage=null;worker.onerror=null;};
 const timer=setTimeout(()=>{finish();worker.terminate();reject(Error('advanced worker timeout'));},timeout);
 worker.onerror=()=>{finish();worker.terminate();reject(Error('advanced worker error'));};
 worker.onmessage=({data:r})=>{
  if(r.id!==id)return;
  if(r.partial){partial={choice:r.choice,ms:Math.round(performance.now()-start)};return;}
  finish();resolve({...r,partial,ms:Math.round(performance.now()-start)});
 };
 worker.postMessage({id,...data});
})"""
def request(page,data,timeout=150000):
    result=page.evaluate(REQUEST,{"data":data,"timeout":timeout})
    assert not result.get("failed"),{k:result.get(k) for k in ("stage","reason","ms")}
    return result
def stop_worker(page):
    page.evaluate("()=>{window.qaWorker?.terminate();window.qaWorker=null;}")
def marker(context):
    assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=REPO,text=True).strip()==SHA
    r=context.request.get(BASE+"/local-tutor-worker.js",timeout=15000)
    assert r.ok and "text/html" not in r.headers.get("content-type",""),"Local worker artifact unavailable"

try:
    with preview() as BASE, sync_playwright() as pw, tempfile.TemporaryDirectory(prefix="learnstep-advanced-qa-",dir=os.environ.get("RUNNER_TEMP")) as profile_dir:
        # Use real persistent Chromium storage rather than the small off-the-record quota.
        report["physical_disk_free_bytes"]=shutil.disk_usage(profile_dir).free
        save()
        assert report["physical_disk_free_bytes"]>=6_000_000_000,"QA runner has insufficient physical disk; no guard override"
        context=pw.chromium.launch_persistent_context(profile_dir,headless=True,viewport={"width":1280,"height":800})
        marker(context)
        page=context.pages[0] if context.pages else context.new_page()
        writes=[]
        hub=[]
        def audit(req):
            u=urlsplit(req.url)
            if u.netloc==urlsplit(BASE).netloc and u.path.startswith("/api/") and req.method not in ("GET","HEAD","OPTIONS"):
                writes.append((req.method,u.path))
            if u.hostname=="huggingface.co" and "/Qwen2.5-1.5B-Instruct/" in u.path:
                hub.append(u.path)
        context.on("request",audit)
        context.on("console",lambda msg: print("model diagnostic",msg.text[:180],flush=True) if msg.text.startswith(("learnstep_model_failure ","learnstep_advanced_qa ")) else None)
        page.goto(BASE+"/favicon.svg")
        page.evaluate("""()=>{localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'en'}));localStorage.setItem('learnstep-local-tutor','off');}""")
        page.goto(BASE+"/settings")
        assert page.evaluate("isSecureContext && crossOriginIsolated")
        # Local preview does not auto-register the staging service worker.
        # Register the existing runtime cache explicitly in this disposable browser only.
        page.evaluate("""async()=>{await navigator.serviceWorker.register("/tutor-offline-sw.js",{scope:"/"});await navigator.serviceWorker.ready;}""")
        page.wait_for_function("!!navigator.serviceWorker.controller",timeout=15000)
        report["preview_runtime_cache"]="explicit_test_registration"
        report["device"]=page.evaluate("""async()=>({memoryHint:navigator.deviceMemory??null,cores:navigator.hardwareConcurrency,storage:await navigator.storage.estimate()})""")
        report["storage_mode"]="persistent_chromium_profile"
        save()
        print("ADVANCED_PREFLIGHT",json.dumps({"device":report["device"],"physical_disk_free_bytes":report["physical_disk_free_bytes"],"storage_mode":report["storage_mode"]}),flush=True)
        storage=report["device"]["storage"]
        assert storage["quota"]-storage["usage"]>=3_000_000_000,"Persistent browser quota still below real app requirement; no guard override"
        panel=page.locator("fieldset.tutor-panel")
        picker=panel.locator("select")
        expect(picker.locator("option[value=advanced]")).to_have_count(1)
        picker.select_option("advanced")
        expect(panel.get_by_text("Off",exact=True)).to_be_visible()
        assert not hub,"Selecting advanced must not download model"
        phase[0]="first_download_and_load"
        start=time.monotonic()
        panel.get_by_role("button",name="Load and enable").click()
        ready=panel.get_by_text("Ready on this device",exact=True)
        failed=panel.get_by_text("Model unavailable.",exact=False)
        expect(ready.or_(failed).first).to_be_visible(timeout=920000)
        assert ready.is_visible(),"Advanced model could not load: "+panel.inner_text()
        report["measurements"]["first_download_and_load_ms"]=round((time.monotonic()-start)*1000)
        assert any("f6b862994338db1eed27bf59497abead7ea39caa/onnx/model_q4.onnx" in p for p in hub),"Pinned Q4 asset request not observed"
        assert page.evaluate("!!navigator.serviceWorker.controller"),"Runtime cache not active"
        panel.get_by_role("button",name="Stop and disable").click()
        expect(panel.get_by_text("Off",exact=True)).to_be_visible()
        save()
        phase[0]="cached_online_load"
        page.evaluate(INIT)
        report["measurements"]["cached_online_load_ms"]=request(page,{"profile":"advanced"},900000)["ms"]
        cases=json.loads((REPO/"scripts/local-hint-quality-holdout.json").read_text(encoding="utf8"))+json.loads((REPO/"scripts/local-hint-quality-final-ar.json").read_text(encoding="utf8"))
        phase[0]="online_inference"
        for case in cases:
            for lang in (["ar","en"] if "en" in case else ["ar"]):
                anchor=case[lang]
                options=[anchor,anchor+(" راجع موضع الخطأ." if lang=="ar" else " Inspect the location."),anchor+(" تتبع أثر الخطأ." if lang=="ar" else " Trace its effect.")]
                r=request(page,{"compose":True,"assessment":{"purpose":"error","track":case["track"],"diagnostic":case["kind"],"concept":anchor,"verifiedDiagnostic":anchor,"language":lang,"stage":1,"excerpt":case["excerpt"],"evidence":{"diagnosis":anchor},"options":options}})
                assert r["choice"] in (0,1,2) and r.get("partial") and r["partial"]["choice"] in (0,1,2)
                row={"id":case["id"],"language":lang,"symbol":case["symbol"],"anchor":anchor,"bad":case["bad"],"choice":r["choice"],"raw":r.get("text"),"ms":r["ms"],"selection_ms":r["partial"]["ms"]}
                report["quality"].append(row)
                print("ADVANCED_QUALITY",json.dumps(row,ensure_ascii=False),flush=True)
                save()
        variants=["Compare the variable declaration and use","Predict the output before running","Inspect matching brackets"]
        for diagnostic,expected in [("scope",0),("output",1),("syntax",2)]:
            chosen=[]
            for shift in range(3):
                options=variants[shift:]+variants[:shift]
                r=request(page,{"assessment":{"purpose":"weekly","track":"js","concept":"Weekly practice","diagnostic":diagnostic,"stage":1,"evidence":{"tasks":12,"unresolved":6,"repeatedWeakness":True},"options":options}})
                assert r["choice"] in (0,1,2)
                chosen.append((r["choice"]+shift)%3)
            report["ranking"].append({"diagnostic":diagnostic,"expected":expected,"chosen":chosen,"consistent_correct":chosen==[expected]*3})
        # Apply the actual Angular presentation filter; never equate acceptance
        # with semantic quality. Preserve raw synthetic rows for manual review.
        evaluator="""import fs from 'node:fs';import {cleanGeneratedHint,containsSymbol} from './src/app/core/services/generated-hint.ts';
const rows=JSON.parse(fs.readFileSync(0,'utf8')).map(r=>{const filtered=cleanGeneratedHint(r.raw,r.language,r.anchor);return {...r,accepted:!!filtered,exact:!!filtered&&containsSymbol(filtered,r.symbol),leaks:!!filtered&&r.bad.some(s=>filtered.toLowerCase().replace(/\\s+/g,'').includes(s.toLowerCase().replace(/\\s+/g,'')))};});process.stdout.write(JSON.stringify(rows));"""
        report["quality"]=json.loads(subprocess.check_output(["node","--experimental-strip-types","--input-type=module","-e",evaluator],cwd=REPO,input=json.dumps(report["quality"],ensure_ascii=False).encode()))
        report["application_latency"]={"compose_budget_ms":65000,"ranking_budget_ms":22000,"raw_worker_budget_ms":150000,"compose_over_application_budget":sum(r["ms"]>65000 for r in report["quality"])}
        report["summary"]={lang:{"cases":len(rows),"accepted":sum(r["accepted"] for r in rows),"median_ms":statistics.median(r["ms"] for r in rows),"median_selection_ms":statistics.median(r["selection_ms"] for r in rows)} for lang in ("ar","en") if (rows:=[r for r in report["quality"] if r["language"]==lang])}
        assert len(report["quality"])==18
        assert all(not r["accepted"] or (r["exact"] and not r["leaks"]) for r in report["quality"]),"Accepted draft leaked solution or omitted exact symbol"
        save()
        stop_worker(page)
        # Restart from a completely new worker with all network disabled.
        phase[0]="offline_cold_worker"
        context.set_offline(True)
        assert page.evaluate("navigator.onLine===false")
        page.evaluate(INIT)
        report["measurements"]["offline_cold_load_ms"]=request(page,{"profile":"advanced"},240000)["ms"]
        r=request(page,{"compose":True,"assessment":{"purpose":"error","track":"js","diagnostic":"name","concept":"Variable name","verifiedDiagnostic":"اسم المتغير 'total' لا يطابق الاسم في الطباعة.","language":"ar","stage":1,"excerpt":"let total=2; console.log(totl);","options":["راجع الاسم total","تتبع تعريف total","قارن استخدام total"]}})
        assert r["choice"] in (0,1,2) and r.get("partial")
        report["offline"]={"choice":r["choice"],"ms":r["ms"],"raw":r.get("text")}
        stop_worker(page)
        context.set_offline(False)
        marker(context)
        assert not writes,"Unexpected account or cloud AI API writes: "+repr(writes)
        report["technical_pass"]=True
        report["semantic_review_required"]=True
        context.close()
finally:
    stop.set()
    thread.join(timeout=5)
    report["memory"]={"method":"sampled Chromium aggregate RSS MiB (shared memory may be counted twice)", "samples":len(samples), "peak_by_phase":{p:max(x["rss_mib"] for x in samples if x["phase"]==p) for p in {x["phase"] for x in samples}}}
    save()
    print("ADVANCED_REPORT",json.dumps({k:v for k,v in report.items() if k!="quality"},ensure_ascii=False),flush=True)
