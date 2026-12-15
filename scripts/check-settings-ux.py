"""Real settings and shell comparison; synthetic local preferences only."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import angular_preview as server
candidate=server.ROOT
baseline=Path(os.environ["HOME_UX_BASELINE"]).resolve()
out=Path("build/settings-ux")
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
     page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
     page.set_default_timeout(15000)
     page.goto(base+"/favicon.svg")
     page.evaluate("""lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))""",lang)
     page.goto(base+"/settings")
     expect(page.locator("main h1")).to_be_visible()
     expect(page.locator(".theme-option")).to_have_count(6)
     expect(page.locator("learnstep-account-cloud")).to_be_visible()
     page.evaluate("document.fonts.ready")
     page.screenshot(path=str(out/f"{name}-{label}.png"),full_page=True)
     data=page.evaluate(metrics)
     data["nav_links"]=page.locator(".header-actions a").count()
     data["header_height"]=page.locator(".preview-header").evaluate("(el)=>Math.round(el.getBoundingClientRect().height)")
     results[name][label]=data
     print("SETTINGS_UX",name,label,json.dumps(data),flush=True)
     if name=="candidate":
      assert not data["overflow"],label
      expect(page.locator(".settings-group")).to_have_count(3)
      expect(page.locator(".theme-option input:enabled")).to_have_count(4)
      expect(page.locator(".theme-option input:disabled")).to_have_count(2)
      page.locator('[data-theme-option="ocean"] input').check()
      expect(page.locator("html")).to_have_attribute("data-theme","ocean")
      page.get_by_label("نوع الخط" if lang=="ar" else "Font",exact=True).select_option("system")
      page.get_by_label("حجم النص" if lang=="ar" else "Text size",exact=True).select_option("extra-large")
      page.get_by_label("تباعد السطور" if lang=="ar" else "Line spacing",exact=True).select_option("roomy")
      # Verify persistence independently from the native select's initial render.
      saved=page.evaluate("JSON.parse(localStorage.getItem('learnstep-preferences-v1'))")
      assert all(saved[k]==v for k,v in {"font":"system","size":"extra-large","spacing":"roomy","theme":"ocean","language":lang}.items()),saved
      page.reload()
      expect(page.locator("html")).to_have_attribute("data-site-font","system")
      expect(page.locator("html")).to_have_attribute("data-site-size","extra-large")
      expect(page.locator("html")).to_have_attribute("data-site-spacing","roomy")
      expect(page.get_by_label("تباعد السطور" if lang=="ar" else "Line spacing",exact=True)).to_have_value("roomy")
      expect(page.locator('[data-theme-option="ocean"] input')).to_be_checked()
      expect(page.get_by_label("نوع الخط" if lang=="ar" else "Font",exact=True)).to_have_value("system")
      expect(page.get_by_label("حجم النص" if lang=="ar" else "Text size",exact=True)).to_have_value("extra-large")
      page.set_viewport_size({"width":320,"height":740})
      for panel in page.locator("main details.settings-disclosure, learnstep-account-cloud details, learnstep-model-panel > details").all():
       if not panel.is_visible():continue
       panel.locator(":scope > summary").click()
       assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),label
       panel.locator(":scope > summary").click()
      page.get_by_role("button",name="استرجاع الإعدادات الأصلية" if lang=="ar" else "Restore defaults").click()
      expect(page.locator('[data-theme-option="classic"] input')).to_be_checked()
      expect(page.get_by_label("نوع الخط",exact=True)).to_have_value("cairo")
      expect(page.get_by_label("حجم النص",exact=True)).to_have_value("normal")
      expect(page.get_by_label("تباعد السطور",exact=True)).to_have_value("normal")
      assert page.locator(".header-actions a").evaluate_all("a=>a.map(el=>el.pathname)")==["/home","/learning-paths","/practice","/project","/progress","/settings"]
      for path in ["/home","/learning-paths","/practice","/project","/progress","/settings"]:
       menu=page.locator("[data-header-menu]")
       if menu.is_visible() and menu.get_attribute("aria-expanded")=="false": menu.click()
       page.locator(f'.header-actions a[href="{path}"]').click()
       expect(page).to_have_url(base+path)
       expect(page.locator("main h1")).to_be_visible()
       assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),path
      prior_theme=page.locator("html").get_attribute("data-theme")
      page.locator("[data-header-theme]").click()
      expect(page.locator("html")).to_have_attribute("data-theme","paper")
      page.locator("[data-header-theme]").click()
      expect(page.locator("html")).to_have_attribute("data-theme",prior_theme)
      prior_dir=page.locator("html").get_attribute("dir")
      page.locator("[data-header-language]").click()
      expect(page.locator("html")).to_have_attribute("dir","rtl" if prior_dir=="ltr" else "ltr")
      page.locator("[data-header-language]").click()
      menu=page.locator("[data-header-menu]")
      if menu.is_visible():
       menu.click()
       expect(menu).to_have_attribute("aria-expanded","true")
       menu.press("Escape")
       expect(menu).to_have_attribute("aria-expanded","false")
      page.goto(base+"/project")
      panel=page.locator('[data-project-section="other"]')
      panel.locator(":scope > summary").click()
      panel.locator('a[href="/build-page"]').click()
      expect(page).to_have_url(base+"/build-page")
      expect(page.locator("main h1")).to_be_visible()
     page.close()
 browser.close()
server.ROOT=candidate
(out/"metrics.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for key,after in results["candidate"].items():
 before=results["baseline"][key]
 print("SETTINGS_UX_DELTA",key,json.dumps({m:round(100*(before[m]-after[m])/max(1,before[m]),1) for m in before if m!="overflow"}),flush=True)
