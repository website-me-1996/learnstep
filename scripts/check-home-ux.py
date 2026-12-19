"""Measure the actual rendered home before/after at desktop and mobile widths.
No external requests, no real accounts, no invented human-panel ratings.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import angular_preview as server

candidate=server.ROOT
baseline=Path(os.environ["HOME_UX_BASELINE"]).resolve()
out=Path(os.environ.get("HOME_UX_OUTPUT","build/home-ux"))
out.mkdir(parents=True,exist_ok=True)
metrics_js=r"""() => {
 const words=txt=>Array.from(txt.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu));
 const main=document.querySelector('main');
 function visible(el){return el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});}
 function viewport(r){return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;}
 function measure(root){
  let all=0,fold=0;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let n; n=walker.nextNode();){
   if(!visible(n.parentElement))continue;
   for(const match of words(n.textContent)){
    const r=document.createRange();r.setStart(n,match.index);r.setEnd(n,match.index+match[0].length);
    const rects=Array.from(r.getClientRects()).filter(r=>r.width>0&&r.height>0);
    if(rects.length)all++;
    if(rects.some(viewport))fold++;
   }
  }
  const controls=Array.from(root.querySelectorAll('a[href],button,summary,input,select,textarea')).filter(el=>visible(el)&&viewport(el.getBoundingClientRect()));
  const paragraphs=Array.from(root.querySelectorAll('p')).filter(el=>{
   if(!visible(el)||!el.getClientRects().length||!el.innerText.trim())return false;
   const style=getComputedStyle(el),lh=parseFloat(style.lineHeight)||parseFloat(style.fontSize)*1.2;
   return el.getBoundingClientRect().height>lh*2.2;
  });
  return {words:all,fold_words:fold,fold_controls:controls.length,long_paragraphs:paragraphs.length};
 }
 return {main:measure(main),page:measure(document.body),hero:measure(main.querySelector('.home-intro')),
  hero_ctas:Array.from(main.querySelectorAll('.home-intro a,.home-intro button')).filter(visible).length,
  title_words:words(main.querySelector('h1').innerText).length,
  description_words:words(main.querySelector('.home-intro > p:not(.home-eyebrow)')?.innerText||'').length,
  overflow:document.documentElement.scrollWidth>innerWidth+1};
}"""
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
 for name,root in [("baseline",baseline),("candidate",candidate)]:
  server.ROOT=root
  results[name]={}
  with server.preview() as base:
   for lang in ["ar","en"]:
    for width,height in [(1440,900),(390,844)]:
     for state in ["new","returning"]:
      label=f"{lang}-{width}-{state}"
      page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
      page.goto(base+"/favicon.svg")
      page.evaluate("""lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))""",lang)
      if state=="returning":
       page.evaluate("""()=>{localStorage.setItem('khotwa-v1',JSON.stringify({statsVersion:2,course:'html',htmlLesson:0,lessons:4}));localStorage.setItem('khotwa-growth-v1',JSON.stringify({completed:['html:0']}));}""")
      page.goto(base+"/home")
      expect(page.locator("main h1")).to_be_visible()
      expect(page.locator(".home-course-card")).to_have_count(6)
      if name=="candidate":
       expect(page.locator('[data-home-ready="true"]')).to_be_visible()
      elif state=="returning":
       expect(page.locator(".home-resume-link")).to_be_visible()
      page.evaluate("document.fonts.ready")
      page.screenshot(path=str(out/f"{name}-{label}.png"),full_page=True)
      data=page.evaluate(metrics_js)
      results[name][label]=data
      print("HOME_UX",name,label,json.dumps(data),flush=True)
      if name=="candidate":
       assert data["hero_ctas"]==1 and data["title_words"]<=8 and data["description_words"]<=18 and not data["overflow"],data
       assert page.locator(".home-disclosure[open]").count()==0
       primary=page.locator("[data-home-primary]")
       expect(primary).to_be_visible()
       assert primary.evaluate("(el)=>el.getBoundingClientRect().bottom<=innerHeight"),label
       href=primary.get_attribute("href")
       assert href and href.startswith("/learning-paths/html/"),href
       expect(page.locator('[data-home-mode="visitor"]')).to_be_visible()
       expect(page.locator(".home-visitor-benefits")).to_be_visible()
       expect(page.locator(".home-course-card").first).to_be_visible()
       assert page.locator(".home-hero-art img").evaluate("el=>el.complete&&el.naturalWidth===270&&el.naturalHeight===186")
       assert page.locator(".home-visual").evaluate("""el=>{
         const a=el.querySelector('.home-hero-art img').getBoundingClientRect();
         const b=el.querySelector('.home-demo').getBoundingClientRect();
         return a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1;
       }"""), (lang,width,"portrait and sample overlap")
       page.locator(".home-hero").screenshot(path=str(out/f"hero-{label}.png"))
       assert page.locator(".home-course-card h3").all_text_contents() and all(len(x.strip())<=12 for x in page.locator(".home-course-card h3").all_text_contents())
       assert all(len(x.split())<=8 for x in page.locator(".home-course-description").all_text_contents())
       assert page.locator(".home-course-grid").evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length")== (6 if width>=1000 else 2)

       expect(page.locator(".home-dashboard-stats")).to_have_count(0)
       expect(page.locator('[data-home-section="activity"]')).to_have_count(0)
       expect(page.locator('[data-home-section="curriculum-chart"]')).to_be_visible()
       for section in ["progress","project"]:
        panel=page.locator(f'[data-home-section="{section}"]')
        panel.locator(":scope > summary").click()
        expect(panel).to_have_attribute("open","")
        if section=="progress":
         expect(panel.locator('[data-home-chart="mastery"]')).to_be_visible()
         expect(panel.locator('[data-home-chart="weekly"]')).to_be_visible()
         expect(panel.locator('[data-home-chart="tracks"]')).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),section
        panel.locator(":scope > summary").click()
       # RouterLink loads the lazy lesson route asynchronously. The home h1
       # remains visible until navigation commits; do not use it as a route signal.
       primary.click()
       expect(page).to_have_url(base+href,timeout=15000)
       expect(page.locator("main h1")).to_be_visible(timeout=15000)
       expect(page.locator(".home-hero")).to_have_count(0)
       page.evaluate('document.fonts.ready')
       page.screenshot(path=str(out/f'lesson-{label}.png'),full_page=True)
       print("HOME_UX_ROUTE",label,page.url,flush=True)
       if state=='new':
        page.goto(base+'/settings')
        expect(page.locator('main h1')).to_be_visible()
        expect(page.locator('.theme-option')).to_have_count(8)
        page.evaluate('document.fonts.ready')
        page.screenshot(path=str(out/f'settings-{lang}-{width}.png'),full_page=True)
      page.close()
 browser.close()
server.ROOT=candidate
(out/"metrics.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for label,after in results["candidate"].items():
 before=results["baseline"][label]
 print("HOME_UX_DELTA",label,json.dumps({
  k:{m:round(100*(before[k][m]-after[k][m])/max(1,before[k][m]),1) for m in ["words","fold_words","fold_controls","long_paragraphs"]}
  for k in ["main","page","hero"]}),flush=True)
