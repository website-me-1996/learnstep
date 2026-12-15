"""Actual model downloads and inference through Angular, no mocked worker/provider."""
import json
import re
import sys
from contextlib import nullcontext
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview, REPO
import importlib.util
from pathlib import Path
profile=sys.argv[1]
assert profile in ("light","balanced")
movie=next(l for l in json.loads((REPO/"angular-lessons.json").read_bytes())["lessons"] if l["id"]=="ng-ts-03")
STAGING="https://learnstep-staging.ahmed-esssam-ashour.workers.dev"
target=sys.argv[2] if len(sys.argv)>2 else None
assert len(sys.argv)<=3
if target is not None:
    assert target in (STAGING,"https://learn-step.dev"),"Only explicitly approved Learn Step deployments may be tested"
    if target!=STAGING:
        import os
        assert os.environ.get("LEARNSTEP_PRODUCTION_SMOKE")=="true","Production smoke requires explicit opt-in"
with (nullcontext(target) if target else preview()) as base,sync_playwright() as pw:
    browser=pw.chromium.launch()
    context=browser.new_context(viewport={"width":1280,"height":800})
    # No global route interception: it can interfere with cross-origin redirects.
    # Fresh anonymous context with no cloud consent; record any unexpected writes.
    writes=[]
    if target:
        def audit(req):
            parsed=urlsplit(req.url)
            if parsed.netloc==urlsplit(target or STAGING).netloc and parsed.path.startswith("/api/") and req.method not in ("GET","HEAD","OPTIONS"):
                writes.append((req.method,parsed.path))
        context.on("request",audit)
    page=context.new_page()
    page.set_default_timeout(10000)
    context.on("requestfailed",lambda req: print("requestfailed",req.url.split("?")[0],req.failure,flush=True))
    # Allowlisted worker diagnostics only; do not expose signed redirect URLs or learner code.
    context.on("console",lambda msg: print("model diagnostic",msg.text[:240],flush=True) if msg.text.startswith(("learnstep_model_failure ","learnstep_model_chunk_retry ","learnstep_model_metadata ")) else None)
    page.on("console",lambda msg: print("browser",msg.type,msg.text.split("?")[0][:700],flush=True) if msg.type in ("error","warning") else None)
    def response_log(response):
        path=urlsplit(response.url)
        if path.hostname==urlsplit(target or STAGING).hostname and path.path.startswith(("/api/model-assets/v1/","/model-weights/")):
            print("Model asset",response.status,path.path,flush=True)
        if response.status>=400 and (path.hostname=="huggingface.co" or path.hostname==urlsplit(target or STAGING).hostname):
            print("HTTP",response.status,path.hostname,path.path,flush=True)
    context.on("response",response_log)
    page.goto(base+"/favicon.svg")
    page.evaluate("""profile=>{
      localStorage.setItem('learnstep-tutor-profile',profile);
      localStorage.setItem('learnstep-local-tutor','on');
      localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'en'}));
    }""",profile)
    response=page.goto(base+"/learning-paths/angular/ng-ts-03")
    assert response and response.ok and page.url.startswith(base+"/")
    assert page.evaluate("window.isSecureContext && window.crossOriginIsolated"),"Isolation headers missing"
    if target:
        assert page.evaluate("location.origin")==target
        print("Live deployment document:",response.status,page.url,flush=True)
    panel=page.locator("learnstep-angular")
    panel.locator(".toggle-source").click()
    for n in (1,2):
        expect(panel.locator("h2")).to_contain_text(f"{n} /")
        panel.locator(".advance").click()
    expect(panel.locator("h2")).to_contain_text("3 /")
    editor=panel.locator("textarea")
    for field in ("price","title"):
        wrong=movie["code"].replace("price: number;" if field=="price" else "title: string;","")
        assert wrong!=movie["code"]
        editor.fill(wrong)
        panel.locator(".advance").click()
        coach=panel.locator("learnstep-attempt-coach")
        coach.get_by_role("button",name="Local hint for this attempt").click()
        result=coach.locator(".model-hint-result")
        # Do not count a deterministic fallback as successful model inference.
        try:
            coach.locator(".model-hint-result[data-source]").wait_for(timeout=650000 if profile=="balanced" else 230000)
            expect(result).to_have_attribute("data-source",re.compile(r"^local-model(?:-generated)?$"))
            expect(coach.get_by_role("button",name="Local hint for this attempt")).to_be_enabled(timeout=75000)
            expect(result).to_contain_text(field)
            if result.get_attribute("data-source")=="local-model-generated":
                expect(result.locator("p").last).to_contain_text(field)
            other="title" if field=="price" else "price"
            assert other not in result.inner_text(),result.inner_text()
            print(profile,"real inference",field,result.inner_text(),flush=True)
        except Exception:
            print(profile,"actual result",result.inner_text(),flush=True)
            raise
        expect(panel.locator("h2")).to_contain_text("3 /")
    if target:
        # Offline in the same real browser; no mocked network response.
        assert page.evaluate("!!navigator.serviceWorker.controller"),"runtime cache not active"
        context.set_offline(True)
        assert page.evaluate("navigator.onLine === false")
        for field in ("price","title"):
            wrong=movie["code"].replace("price: number;" if field=="price" else "title: string;","")
            editor.fill(wrong)
            panel.locator(".advance").click()
            coach=panel.locator("learnstep-attempt-coach")
            coach.get_by_role("button",name="Local hint for this attempt").click()
            result=coach.locator(".model-hint-result[data-source]")
            expect(result).to_have_attribute("data-source",re.compile(r"^local-model(?:-generated)?$"),timeout=90000)
            expect(coach.get_by_role("button",name="Local hint for this attempt")).to_be_enabled(timeout=75000)
            expect(result).to_contain_text(field)
            print(profile,"OFFLINE fresh lesson inference",field,result.inner_text(),flush=True)
        # New real worker, no in-memory model from the earlier inference.
        cold=page.evaluate("""async profile=>{
          const worker=new Worker('/local-tutor-worker.js',{type:'module'});
          const request=(data)=>new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('offline worker timeout')),120000);
            const finish=()=>{clearTimeout(timeout);worker.onmessage=null;worker.onerror=null;};
            worker.onmessage=event=>{if(event.data.id!==data.id)return;finish();resolve(event.data);};
            worker.onerror=event=>{finish();reject(Error(event.message||'worker startup'));};
            worker.postMessage(data);
          });
          try{
            const load=await request({id:1,profile});
            if(load.failed)throw Error('offline model reload failed');
            const result=await request({id:2,assessment:{purpose:'error',track:'angular',concept:'Required field',diagnostic:'incomplete',stage:1,excerpt:'interface Movie {title:string}',evidence:{field:'price'},options:['Add the missing price field','Check the price type','Inspect the price declaration']}});
            return {failed:!!result.failed,choice:result.choice};
          }finally{worker.terminate();}
        }""",profile)
        assert not cold["failed"] and cold["choice"] in (0,1,2),cold
        print(profile,"OFFLINE new worker loaded cached model and ran inference",cold,flush=True)
        context.set_offline(False)
    editor.fill(movie["code"])
    expect(panel.locator("learnstep-attempt-coach")).to_have_count(0)
    panel.locator(".advance").click()
    expect(panel.locator("h2")).to_contain_text("4 /")
    assert not writes,"Unexpected cloud API mutations in anonymous test: "+repr(writes)
    if not target:
        weekly_spec=importlib.util.spec_from_file_location("final_learner",Path(__file__).with_name("check-final-learner-model.py"))
        weekly=importlib.util.module_from_spec(weekly_spec)
        weekly_spec.loader.exec_module(weekly)
        weekly.verify_learner_model(page,base,profile)
        page.close()
        spec=importlib.util.spec_from_file_location("hint_quality",Path(__file__).with_name("check-local-hint-quality.py"))
        quality=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(quality)
        quality.benchmark(context,base,profile)
    browser.close()
print(profile,"real inference grounded in two different validator errors; solution still judged by validator", "target:",target or "local preview",flush=True)
