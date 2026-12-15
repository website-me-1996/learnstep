"""Real browser progress UX comparison, using only synthetic local evidence."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import angular_preview as server
candidate=server.ROOT
baseline=Path(os.environ["HOME_UX_BASELINE"]).resolve()
out=Path("build/progress-ux")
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
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
 for name,root in [("baseline",baseline),("candidate",candidate)]:
  server.ROOT=root
  results[name]={}
  with server.preview() as base:
   for lang in ["ar","en"]:
    for width,height in [(1440,900),(390,844)]:
     for state in ["new","recorded"]:
      label=f"{lang}-{width}-{state}"
      page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
      page.set_default_timeout(15000)
      page.goto(base+"/favicon.svg")
      page.evaluate("""lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))""",lang)
      if state=="recorded":
       page.evaluate("""()=>{const now=Date.now();
        const e=(stepId,kind,passed,error,offset)=>({track:'html',lessonId:'guided-invitation',stepId,concept:'Weekly fixture',activity:'edit',at:now-offset,kind,passed,error});
        localStorage.setItem('learnstep-weekly-v1:default',JSON.stringify([
          e('one','attempt',false,'syntax',60000),e('one','attempt',true,null,50000),
          e('two','attempt',false,'syntax',40000),e('three','attempt',true,null,30000),
          e('four','attempt',false,'unsupported',20000),e('two','hint',false,null,10000)]));
       }""")
      page.goto(base+"/progress")
      expect(page.locator("main h1")).to_be_visible()
      if name=="candidate" or state=="recorded":expect(page.locator(".weekly-coaching")).to_be_visible()
      page.evaluate("document.fonts.ready")
      page.screenshot(path=str(out/f"{name}-{label}.png"),full_page=True)
      data=page.evaluate(metrics)
      results[name][label]=data
      print("PROGRESS_UX",name,label,json.dumps(data),flush=True)
      if name=="candidate":
       assert not data["overflow"],label
       expect(page.locator(".progress-disclosure[open],.weekly-ai-options[open]")).to_have_count(0)
       primary=page.locator(".weekly-recommendation learnstep-growth button,.progress-primary")
       expect(primary).to_have_count(1)
       expect(primary).to_be_visible()
       if state=="recorded":
        expect(page.locator("[data-weekly-plan]")).to_have_count(1)
        stats=page.locator('[data-progress-section="weekly-stats"]')
        stats.locator(":scope > summary").click()
        coach=page.locator(".weekly-coaching")
        for ar,en,num in [("محاولات قابلة للتقييم","Scored attempts","4"),("خطوات تحتاج مراجعة","Steps needing review","1"),("تلميحات استُخدمت","Hints used","1")]:
         expect(coach.get_by_text(ar if lang=="ar" else en,exact=True).locator("..").locator("strong")).to_have_text(num if lang=="en" else num.translate(str.maketrans("0123456789","٠١٢٣٤٥٦٧٨٩")))
        stats.locator(":scope > summary").click()
       achievements=page.locator('[data-progress-section="achievements"]')
       achievements.locator(":scope > summary").click()
       expect(achievements.locator(".progress-card")).to_have_count(5)
       expect(achievements.get_by_text("Focus minutes" if lang=="en" else "دقائق تركيز",exact=True)).to_have_count(0)
       expect(achievements.locator("meter")).to_have_count(7)
       assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
       achievements.locator(":scope > summary").click()
       journal=page.locator('[data-progress-section="journal"]')
       if journal.count():
        journal.locator(":scope > summary").click()
        expect(journal.locator("learnstep-growth h2").first).to_be_visible()
        journal.locator(":scope > summary").click()
       primary.click()
       if state=="recorded":expect(page).to_have_url(base+"/build-page")
       else:expect(page).to_have_url(base+"/practice")
      page.close()
 browser.close()
server.ROOT=candidate
(out/"metrics.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for key,after in results["candidate"].items():
 before=results["baseline"][key]
 print("PROGRESS_UX_DELTA",key,json.dumps({m:round(100*(before[m]-after[m])/max(1,before[m]),1) for m in before if m!="overflow"}),flush=True)
