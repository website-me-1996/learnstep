"""Measure practice catalog and exercise workspace without changing learner records."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import angular_preview as server

candidate=server.ROOT
baseline=Path(os.environ["HOME_UX_BASELINE"]).resolve()
out=Path("build/practice-ux")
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
tracks=["web","sql","csharp","combined","angular"]
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
 for name,root in [("baseline",baseline),("candidate",candidate)]:
  server.ROOT=root
  results[name]={}
  with server.preview() as base:
   for lang in ["ar","en"]:
    for width,height in [(1440,900),(390,844)]:
     for track in tracks:
      label=f"{track}-{lang}-{width}"
      page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
      page.set_default_timeout(15000)
      page.goto(base+"/favicon.svg")
      page.evaluate("""lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))""",lang)
      path="/practice/"+track
      page.goto(base+path)
      links=page.locator("a.lab")
      expect(links).to_have_count(70)
      hrefs=links.evaluate_all("a=>a.map(x=>x.getAttribute('href'))")
      assert len(set(hrefs))==70
      if name=="baseline":
       results[name]["links-"+label]=hrefs
      else:
       assert hrefs==results["baseline"]["links-"+label],label
      page.evaluate("document.fonts.ready")
      page.screenshot(path=str(out/f"{name}-catalog-{label}.png"),full_page=True)
      data=page.evaluate(metrics)
      results[name]["catalog-"+label]=data
      print("PRACTICE_UX",name,"catalog",label,json.dumps(data),flush=True)
      if name=="candidate":
       assert not data["overflow"],label
       expect(page.locator("a.lab.recommended")).to_have_count(1)
       level=page.locator("main select").first
       level.select_option("beginner")
       expect(page).to_have_url(base+path+"?level=beginner")
       assert 0<links.count()<70
       expect(page.locator("a.lab.recommended")).to_have_count(1)
       page.get_by_role("button",name="عرض الكل" if lang=="ar" else "Clear filters",exact=True).click()
       expect(page).to_have_url(base+path)
       expect(links).to_have_count(70)
      # The first regular exercise, not the special guided build route.
      link=page.locator(f'a.lab[href^="{path}/"]').first
      href=link.get_attribute("href")
      link.click()
      expect(page).to_have_url(base+href)
      expect(page.locator(".workspace article h2")).to_be_visible()
      expect(page.locator("main progress")).to_have_attribute("value","0")
      page.evaluate("document.fonts.ready")
      page.screenshot(path=str(out/f"{name}-exercise-{label}.png"),full_page=True)
      data=page.evaluate(metrics)
      data["workspace_top"]=page.locator(".workspace").evaluate("(el)=>Math.round(el.getBoundingClientRect().top)")
      results[name]["exercise-"+label]=data
      print("PRACTICE_UX",name,"exercise",label,json.dumps(data),flush=True)
      if name=="candidate":
       assert not data["overflow"],label
       expect(page.locator(".practice-reference[open]")).to_have_count(0)
       panel=page.locator(".practice-reference")
       panel.locator("summary").click()
       expect(panel.locator("p")).to_be_visible()
       panel.locator("summary").click()
       expect(page.locator(".practice-step-count")).to_be_visible()
       expect(page.locator("main progress")).to_have_attribute("value","0")
       page.locator("main > a").first.click()
       expect(page).to_have_url(base+path)
       expect(links).to_have_count(70)
      page.close()
 browser.close()
server.ROOT=candidate
(out/"metrics.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for key,after in results["candidate"].items():
 if key.startswith("links-"):continue
 before=results["baseline"][key]
 print("PRACTICE_UX_DELTA",key,json.dumps({m:round(100*(before[m]-after[m])/max(1,before[m]),1) for m in before if m!="overflow"}),flush=True)
