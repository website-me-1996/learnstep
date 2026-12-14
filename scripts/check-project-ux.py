"""Compare project pages and verify card save/export and actual guided step gates."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import angular_preview as server
candidate=server.ROOT
baseline=Path(os.environ["HOME_UX_BASELINE"]).resolve()
out=Path("build/project-ux")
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
     label=f"{lang}-{width}"
     page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce",accept_downloads=True)
     page.set_default_timeout(15000)
     page.goto(base+"/favicon.svg")
     page.evaluate("""lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))""",lang)
     page.goto(base+"/project")
     expect(page.locator("main .finish")).to_be_visible()
     page.evaluate("document.fonts.ready")
     page.screenshot(path=str(out/f"{name}-project-{label}.png"),full_page=True)
     data=page.evaluate(metrics)
     results[name]["project-"+label]=data
     print("PROJECT_UX",name,"project",label,json.dumps(data),flush=True)
     if name=="candidate":
      assert not data["overflow"],label
      expect(page.locator(".project-disclosure[open],.card-customization[open]")).to_have_count(0)
      page.locator(".card-fields input").nth(0).fill("Test learner")
      page.locator(".card-fields input").nth(1).fill("Developer")
      page.locator(".card-fields textarea").fill("Learning through practice")
      page.locator(".card-customization summary").click()
      page.locator(".card-customization select").select_option("ocean")
      page.locator(".card-customization summary").click()
      page.locator(".finish").click()
      expect(page.locator(".card-preview article h2")).to_have_text("Test learner")
      expect(page.locator(".card-preview .download")).to_be_enabled()
      page.reload()
      expect(page.locator(".card-fields input").nth(0)).to_have_value("Test learner")
      expect(page.locator(".card-customization select")).to_have_value("ocean")
      with page.expect_download() as download:
       page.locator(".card-preview .download").click()
      assert download.value.suggested_filename=="learn-step-card.html"
      for key in ["tools","other"]:
       panel=page.locator(f'[data-project-section="{key}"]')
       panel.locator(":scope > summary").click()
       expect(panel).to_have_attribute("open","")
       assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),key
       panel.locator(":scope > summary").click()
      expect(page.locator("learnstep-project-tools [data-tool]")).to_have_count(8)
     page.goto(base+"/build-page")
     expect(page.locator(".workspace article h2")).to_be_visible()
     page.evaluate("document.fonts.ready")
     page.screenshot(path=str(out/f"{name}-guided-{label}.png"),full_page=True)
     data=page.evaluate(metrics)
     results[name]["guided-"+label]=data
     print("PROJECT_UX",name,"guided",label,json.dumps(data),flush=True)
     if name=="candidate":
      assert not data["overflow"],label
      expect(page.locator(".build-phases li")).to_have_count(4)
      expect(page.locator(".build-phases [data-phase-state=current]")).to_have_count(1)
      expect(page.locator("progress")).to_have_attribute("value","0")
      page.locator("button.option").nth(1).click()
      expect(page.locator("progress")).to_have_attribute("value","0")
      page.locator("button.option").first.click()
      expect(page.locator("progress")).to_have_attribute("value","1")
      page.locator("button.next").click()
      expect(page.locator(".build-phases [data-phase-state=current]")).to_contain_text("HTML")
      editor=page.locator(".workspace textarea")
      editor.fill('<main class="invite"></main>')
      page.reload()
      expect(editor).to_have_value('<main class="invite"></main>')
      page.locator("button.check").click()
      expect(page.locator("progress")).to_have_attribute("value","2")
      page.locator("button.next").click()
      expect(page.locator("progress")).to_have_attribute("value","2")
     page.close()
 browser.close()
server.ROOT=candidate
(out/"metrics.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for key,after in results["candidate"].items():
 before=results["baseline"][key]
 print("PROJECT_UX_DELTA",key,json.dumps({m:round(100*(before[m]-after[m])/max(1,before[m]),1) for m in before if m!="overflow"}),flush=True)
