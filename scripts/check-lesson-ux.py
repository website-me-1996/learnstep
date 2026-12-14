"""Capture the actual interactive reader, without external requests or learner accounts."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import angular_preview as server

candidate=server.ROOT
baseline=Path(os.environ["HOME_UX_BASELINE"]).resolve()
out=Path("build/lesson-ux")
out.mkdir(parents=True,exist_ok=True)
metrics=r"""() => {
 const root=document.querySelector('main');
 const words=text=>Array.from(text.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu));
 const visible=el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 const fold=r=>r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;
 let total=0,above=0;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 for(let n; n=walker.nextNode();){
  if(!visible(n.parentElement))continue;
  for(const word of words(n.textContent)){
   const range=document.createRange();range.setStart(n,word.index);range.setEnd(n,word.index+word[0].length);
   const rects=Array.from(range.getClientRects()).filter(r=>r.width&&r.height);
   if(rects.length)total++;
   if(rects.some(fold))above++;
  }
 }
 const controls=Array.from(root.querySelectorAll('a[href],button,summary,input')).filter(e=>visible(e)&&fold(e.getBoundingClientRect()));
 const long=Array.from(root.querySelectorAll('p')).filter(e=>visible(e)&&e.getClientRects().length&&e.innerText.trim()&&e.getBoundingClientRect().height>2.2*(parseFloat(getComputedStyle(e).lineHeight)||parseFloat(getComputedStyle(e).fontSize)*1.2));
 return {words:total,fold_words:above,fold_controls:controls.length,long_paragraphs:long.length,overflow:document.documentElement.scrollWidth>innerWidth+1};
}"""
ready={"html":"learnstep-web-editor .cm-content","css":"learnstep-web-editor .cm-content","js":"learnstep-web-editor .cm-content","database":'learnstep-db-session [aria-live="polite"]',"angular":"learnstep-angular h2","csharp":"learnstep-csharp h2"}
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
 for name,root in [("baseline",baseline),("candidate",candidate)]:
  server.ROOT=root
  results[name]={}
  with server.preview() as base:
   for lang in ["ar","en"]:
    for width,height in [(1440,900),(390,844)]:
     for track,selector in ready.items():
      label=f"{track}-{lang}-{width}"
      source=json.loads((server.REPO/(track+"-lessons.json")).read_text())
      first=source["lessons"][0]
      route="/learning-paths/"+track+"/"+first["id"]
      page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
      page.set_default_timeout(15000)
      page.goto(base+"/favicon.svg")
      page.evaluate("""lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))""",lang)
      page.goto(base+route)
      expect(page.locator("main h1")).to_be_visible()
      page.locator(selector).first.wait_for(state="attached")
      page.evaluate("document.fonts.ready")
      page.screenshot(path=str(out/f"{name}-{label}.png"),full_page=True)
      data=page.evaluate(metrics)
      data["workspace_top"]=page.locator(selector).first.evaluate("(el)=>Math.round(el.closest('section').getBoundingClientRect().top)")
      results[name][label]=data
      print("LESSON_UX",name,label,json.dumps(data),flush=True)
      if name=="candidate":
       assert not data["overflow"],label
       expect(page.locator("[data-lesson-workspace]")).to_be_visible()
       assert page.locator(".lesson-reference[open]").count()==0
       expect(page.locator(".crumbs .back-link")).to_have_attribute("href","/learning-paths/"+track)
       for key in ["concept","example","steps"]:
        panel=page.locator(f'[data-lesson-reference="{key}"]')
        if not panel.count(): continue
        panel.locator(":scope > summary").click()
        expect(panel).to_have_attribute("open","")
        assert page.locator(selector).first.count(),(label,key,"workspace detached")
        if key=="example":
         expect(panel.locator("pre")).to_be_visible()
         assert panel.locator("code").text_content()==first["code"]
        if key=="concept":
         if first.get("concept"):
          assert panel.locator(".reference-block p").first.inner_text().strip()
        panel.locator(":scope > summary").click()
       if first.get("steps"):
        page.goto(base+route+"?view=all")
        panel=page.locator('[data-lesson-reference="steps"]')
        expect(panel).to_have_attribute("open","")
        expect(panel.locator(".step-list li")).to_have_count(len(first["steps"]))
        if len(first["steps"])>1:
         panel.locator(".step-list a").nth(1).click()
         expect(page).to_have_url(base+route+"?step=2")
         expect(panel).to_have_attribute("open","")
         expect(panel.locator(".step-list")).to_have_count(0)
       assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),label
      page.close()
 browser.close()
server.ROOT=candidate
(out/"metrics.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for key,after in results["candidate"].items():
 before=results["baseline"][key]
 print("LESSON_UX_DELTA",key,json.dumps({m:round(100*(before[m]-after[m])/max(1,before[m]),1) for m in ["words","fold_words","fold_controls","long_paragraphs","workspace_top"]}),flush=True)
