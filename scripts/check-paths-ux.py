"""Before/after rendered path catalog and lesson list, synthetic browser only."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import angular_preview as server

candidate=server.ROOT
baseline=Path(os.environ["HOME_UX_BASELINE"]).resolve()
out=Path("build/paths-ux")
out.mkdir(parents=True,exist_ok=True)
# Same text-range methodology as the home audit; count only actually laid-out words.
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
tracks=["html","css","js","database","angular","csharp"]
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
 for name,root in [("baseline",baseline),("candidate",candidate)]:
  server.ROOT=root
  results[name]={}
  with server.preview() as base:
   for lang in ["ar","en"]:
    for width,height in [(1440,900),(390,844)]:
     label=f"{lang}-{width}"
     page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
     page.set_default_timeout(15000)
     page.goto(base+"/favicon.svg")
     page.evaluate("""lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))""",lang)
     page.goto(base+"/learning-paths")
     expect(page.locator(".course-link")).to_have_count(6)
     assert page.locator(".course-link").evaluate_all("links=>links.map(a=>a.pathname)")==["/learning-paths/"+t for t in tracks]
     page.evaluate("document.fonts.ready")
     page.screenshot(path=str(out/f"{name}-catalog-{label}.png"),full_page=True)
     data=page.evaluate(metrics)
     results[name]["catalog-"+label]=data
     print("PATHS_UX",name,"catalog",label,json.dumps(data),flush=True)
     if name=="candidate":
      assert not data["overflow"]
      expect(page.locator(".recommended .course-link")).to_have_count(1)
      expect(page.locator(".recommended .course-link")).to_have_attribute("data-track","html")
      search=page.locator("input[type=search]")
      search.fill("csharp")
      expect(page.locator(".course-link")).to_have_count(1)
      expect(page.locator(".course-link")).to_have_attribute("data-track","csharp")
      expect(page.locator(".recommended")).to_have_count(0)
      search.fill("zzzz-no-match-zzzz")
      expect(page.locator(".course-link")).to_have_count(0)
      search.fill("")
      expect(page.locator(".course-link")).to_have_count(6)
     page.locator('.course-link[href="/learning-paths/html"]').click()
     expect(page).to_have_url(base+"/learning-paths/html")
     expect(page.locator(".lesson-list a")).to_have_count(54)
     ids=[item["id"] for item in json.loads((server.REPO/"html-lessons.json").read_text())["lessons"]]
     assert page.locator(".lesson-list a").evaluate_all("links=>links.map(a=>a.pathname)")==["/learning-paths/html/"+i for i in ids]
     page.evaluate("document.fonts.ready")
     page.screenshot(path=str(out/f"{name}-html-list-{label}.png"),full_page=True)
     data=page.evaluate(metrics)
     results[name]["html-list-"+label]=data
     print("PATHS_UX",name,"html-list",label,json.dumps(data),flush=True)
     if name=="candidate":
      assert not data["overflow"]
      expect(page.locator(".lesson-id")).to_have_count(0)
      expect(page.locator(".course-about[open]")).to_have_count(0)
      page.locator(".course-about summary").click()
      expect(page.locator(".course-about p")).to_be_visible()
      page.locator(".course-about summary").click()
      page.locator("input[type=search]").fill(ids[1])
      expect(page.locator(".lesson-list a")).to_have_count(1)
      link=page.locator(".lesson-list a")
      expect(link).to_have_attribute("href","/learning-paths/html/"+ids[1])
      link.click()
      expect(page).to_have_url(base+"/learning-paths/html/"+ids[1])
      expect(page.locator(".cm-content").first).to_be_visible()
      page.locator(".crumbs .back-link").click()
      expect(page).to_have_url(base+"/learning-paths/html")
      expect(page.locator("input[type=search]")).to_have_value(ids[1])
      expect(page.locator(".lesson-list a")).to_have_count(1)
     page.close()
 browser.close()
server.ROOT=candidate
(out/"metrics.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for key,after in results["candidate"].items():
 before=results["baseline"][key]
 print("PATHS_UX_DELTA",key,json.dumps({m:round(100*(before[m]-after[m])/max(1,before[m]),1) for m in ["words","fold_words","fold_controls","long_paragraphs"]}),flush=True)
