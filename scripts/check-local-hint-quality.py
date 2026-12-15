"""Real worker quality benchmark; fixtures are synthetic, never learner data.
A selected deterministic hint is not counted as generated. Semantic accuracy
still requires review of the printed outputs. Run with the existing preview.
"""
import json
import subprocess
import statistics
from pathlib import Path
from angular_preview import REPO

CASES=json.loads((REPO/"scripts/local-hint-quality-cases.json").read_text(encoding="utf8"))
HOLDOUT=json.loads((REPO/"scripts/local-hint-quality-holdout.json").read_text(encoding="utf8"))
FINAL_AR=json.loads((REPO/"scripts/local-hint-quality-final-ar.json").read_text(encoding="utf8"))
assert len({c["id"] for c in CASES+HOLDOUT+FINAL_AR})==len(CASES+HOLDOUT+FINAL_AR)

def benchmark(context,base,profile):
    page=context.new_page()
    page.goto(base+"/favicon.svg")
    results=page.evaluate("""async ({profile,cases})=>{
      const worker=new Worker('/local-tutor-worker.js',{type:'module'});
      let id=0;
      function request(data,timeout){
        return new Promise((resolve,reject)=>{
          const requestId=++id,start=performance.now();
          let partial=null;
          const finish=()=>{clearTimeout(timer);worker.onmessage=null;worker.onerror=null};
          const timer=setTimeout(()=>{finish();reject(Error('quality worker timeout'))},timeout);
          worker.onerror=()=>{finish();reject(Error('quality worker error'))};
          worker.onmessage=({data})=>{
            if(data.id!==requestId)return;
            if(data.partial){partial={choice:data.choice,ms:Math.round(performance.now()-start)};return;}
            finish();resolve({...data,partial,ms:Math.round(performance.now()-start)});
          };
          worker.postMessage({id:requestId,...data});
        });
      }
      try{
        const load=await request({profile},profile==='balanced'?600000:180000);
        if(load.failed)throw Error('benchmark model load failed: '+load.reason);
        const output=[];
        for(const c of cases)for(const language of (c.en?['ar','en']:['ar'])){
          const anchor=c[language],options=language==='ar'
            ?[anchor,anchor+' راجع موضع الخطأ.',anchor+' تتبع أثر الخطأ.']
            :[anchor,anchor+' Inspect the location.',anchor+' Trace its effect.'];
          const result=await request({compose:true,assessment:{purpose:'error',track:c.track,diagnostic:c.kind,concept:anchor,verifiedDiagnostic:anchor,language,stage:1,excerpt:c.excerpt,evidence:{diagnosis:anchor},options}},75000);
          output.push({id:c.id,track:c.track,language,anchor,symbol:c.symbol,bad:c.bad,choice:result.choice,failed:!!result.failed,raw:typeof result.text==='string'?result.text.slice(0,600):null,partial:result.partial,ms:result.ms});
        }
        // Test raw position bias using equivalent evidence and rotated options.\n        const variants=["Compare the variable declaration and use","Predict the output before running","Inspect matching brackets"];\n        for(const [diagnostic,expected] of [["scope",0],["output",1],["syntax",2]]){\n          const chosen=[];\n          for(let shift=0;shift<3;shift++){\n            const options=variants.map((_,i)=>variants[(i+shift)%3]);\n            const r=await request({assessment:{purpose:"weekly",track:"js",concept:"Weekly practice",diagnostic,stage:1,evidence:{tasks:12,unresolved:6,repeatedWeakness:true},options}},75000);\n            if(r.failed||![0,1,2].includes(r.choice))throw Error("ranking failed");\n            chosen.push((r.choice+shift)%3);\n          }\n          output.push({ranking:true,diagnostic,expected,chosen});\n        }\n        return output;
      }finally{worker.terminate();}
    }""",{"profile":profile,"cases":CASES+HOLDOUT+FINAL_AR})
    page.close()
    ranking=[r for r in results if r.get("ranking")]
    results=[r for r in results if not r.get("ranking")]
    print("MODEL_RANKING_BIAS",profile,json.dumps(ranking),flush=True)
    assert len(ranking)==3
    # Execute the exact application filter, rather than a Python approximation.
    evaluator="""import fs from 'node:fs';import {cleanGeneratedHint,containsSymbol} from './src/app/core/services/generated-hint.ts';
    const input=JSON.parse(fs.readFileSync(0,'utf8'));
    const rows=input.map(r=>{const filtered=cleanGeneratedHint(r.raw,r.language,r.anchor);
    const accepted=!!filtered,exact=!!filtered&&containsSymbol(filtered,r.symbol);
    const leaks=!!filtered&&r.bad.some(s=>filtered.toLowerCase().replace(/\\s+/g,'').includes(s.toLowerCase().replace(/\\s+/g,'')));
    return {...r,accepted,exact,leaks};});process.stdout.write(JSON.stringify(rows));"""
    checked=json.loads(subprocess.check_output(["node","--experimental-strip-types","--input-type=module","-e",evaluator],input=json.dumps(results,ensure_ascii=False).encode(),cwd=REPO))
    for row in checked:
        print("HINT_QUALITY",profile,json.dumps(row,ensure_ascii=False),flush=True)
        assert not row["failed"] and row["choice"] in (0,1,2),row
        assert row["partial"] and row["partial"]["choice"] in (0,1,2),row
        assert not row["accepted"] or (row["exact"] and not row["leaks"]),row
    report={lang:{"cases":sum(r["language"]==lang for r in checked),"generated_accepted":sum(r["language"]==lang and r["accepted"] for r in checked),"selected_only":sum(r["language"]==lang and not r["accepted"] for r in checked)} for lang in ("ar","en")}
    print("HINT_QUALITY_SUMMARY",profile,json.dumps(report),flush=True)
    holdout_ids={c["id"] for c in HOLDOUT}
    holdout=[r for r in checked if r["id"] in holdout_ids]
    print("HINT_HOLDOUT_SUMMARY",profile,json.dumps({lang:{"cases":sum(r["language"]==lang for r in holdout),"generated_accepted":sum(r["language"]==lang and r["accepted"] for r in holdout)} for lang in ("ar","en")}),flush=True)
    final_ids={c["id"] for c in FINAL_AR}
    final=[r for r in checked if r["id"] in final_ids]
    print("FINAL_ARABIC_HINT_SUMMARY",profile,json.dumps({"cases":len(final),"generated_accepted":sum(r["accepted"] for r in final),"selected_only":sum(not r["accepted"] for r in final),"median_ms":statistics.median(r["ms"] for r in final)},ensure_ascii=False),flush=True)
    out=Path("build/final-model-evidence");out.mkdir(parents=True,exist_ok=True)
    (out/(profile+"-ranking.json")).write_text(json.dumps(ranking,indent=2),encoding="utf8")
    (out/(profile+"-hints.json")).write_text(json.dumps(checked,ensure_ascii=False,indent=2),encoding="utf8")
    assert len(checked)==30 and len(holdout)==12 and len(final)==6
