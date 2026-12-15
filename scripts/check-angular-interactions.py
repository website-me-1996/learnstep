"""Local checks for mobile preview, saved experiments and explicit provider consent."""
import os
import re
from angular_preview import preview
from playwright.sync_api import sync_playwright, expect
with preview() as base,sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(6000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 requests=[]
 def mock(r):
  requests.append(r.request.post_data)
  r.fulfill(status=200,json={'choices':[{'message':{'content':'Read the first heading.'}}]},headers={'Access-Control-Allow-Origin':'*','Cross-Origin-Resource-Policy':'cross-origin'})
 p.route('https://example.org/**',mock)
 p.goto(base+'/settings')
 panel=p.locator('learnstep-model-panel')
 # Scope to the provider's own disclosure, not nested peer/trace sections.
 panel.locator(':scope > details > summary').click()
 panel.get_by_label('عنوان المزوّد',exact=True).fill('https://example.org/v1')
 panel.get_by_label('المفتاح',exact=True).fill('test-only')
 panel.get_by_role('button',name='تفعيل لهذه الجلسة',exact=True).click()
 assert not requests
 assert 'test-only' not in p.evaluate('JSON.stringify(localStorage)')
 p.locator(".menu-toggle").click()
 p.locator('.header-actions a[href="/learning-paths"]').click()
 expect(p.locator(".header-actions")).to_be_hidden()
 p.locator('a.course-link[href="/learning-paths/html"]').click()
 p.locator('.lesson-list a').first.click()
 p.locator('.tokens button').first.wait_for()
 p.locator('learnstep-web-editor input[type=checkbox]').check()
 editor=p.locator('learnstep-web-editor')
 expect(editor.locator('iframe')).to_have_attribute('srcdoc', re.compile('.+'))
 expect(editor.locator('.code-pane')).to_be_visible()
 expect(editor.locator('.preview-pane')).to_be_hidden()
 assert editor.locator('learnstep-run-benefit').count()==0
 editor.get_by_role('button',name='تشغيل',exact=True).click()
 benefit=editor.locator('learnstep-run-benefit')
 benefit.locator('[data-run-benefit]').wait_for()
 expect(editor.locator('.preview-pane')).to_be_visible()
 expect(editor.locator('.code-pane')).to_be_hidden()
 editor.get_by_role('button',name='الكود',exact=True).click()
 expect(editor.locator('.code-pane')).to_be_visible()
 expect(editor.locator('.preview-pane')).to_be_hidden()
 p.set_viewport_size({'width':1024,'height':768})
 expect(editor.locator('.code-pane')).to_be_visible()
 expect(editor.locator('.preview-pane')).to_be_visible()
 p.set_viewport_size({'width':390,'height':844})
 first=benefit.locator('[data-run-benefit]').inner_text()
 benefit.get_by_role('button',name='توضيح أكثر',exact=True).click()
 expect(benefit.get_by_role('button',name='شرح مختصر',exact=True)).to_have_attribute('aria-pressed','true')
 expect(benefit.locator('[data-run-benefit]')).not_to_have_text(first)
 benefit.get_by_role('button',name='شرح مختصر',exact=True).click()
 expect(benefit.get_by_role('button',name='توضيح أكثر',exact=True)).to_have_attribute('aria-pressed','false')
 expect(benefit.locator('[data-run-benefit]')).to_have_text(first)
 assert not requests
 h=p.locator('learnstep-public-hint')
 h.locator('summary').click()
 assert not requests
 h.locator('button').click()
 h.get_by_text("Read the first heading.").wait_for()
 assert len(requests)==1 and 'test-only' not in requests[0]
 print('Mobile keyboard, preview, provider consent, mock response OK')
 p.goto(base+'/home')
 p.locator('[data-home-section=activity] > summary').click()
 p.locator('#idea').fill('Sample')
 p.locator('#idea').press('Enter')
 item=p.locator('learnstep-home-activity details').first
 item.locator('summary').click()
 item.locator('textarea').fill('<p>preview</p>')
 item.locator('button').first.click()
 item.locator('button').last.click()
 p.wait_for_timeout(400)
 assert item.locator('iframe').get_attribute('sandbox')==''
 assert '<p>preview</p>' in item.locator('iframe').get_attribute('srcdoc')
 p.reload()
 p.locator('[data-home-section=activity] > summary').click()
 item.locator('summary').click()
 assert item.locator('textarea').input_value()=='<p>preview</p>'
 print('Idea preview and saved experiment OK')
 # Use a separate browser context with synthetic, profile-scoped weekly evidence.
 q=b.new_page(viewport={'width':390,'height':844})
 q.set_default_timeout(6000)
 q.goto(base+'/progress')
 q.evaluate("""() => {
   const now=Date.now();
   const entry=(stepId,kind,passed,error,offset)=>({track:'html',lessonId:'guided-invitation',stepId,concept:'Weekly fixture',activity:'edit',at:now-offset,kind,passed,error});
   localStorage.setItem('learnstep-weekly-v1:default',JSON.stringify([
     entry('one','attempt',false,'syntax',60000),entry('one','attempt',true,null,50000),
     entry('two','attempt',false,'syntax',40000),entry('three','attempt',true,null,30000),
     entry('four','attempt',false,'unsupported',20000),entry('two','hint',false,null,10000)
   ]));
 }""")
 q.reload()
 coach=q.locator('.weekly-coaching')
 expect(coach.get_by_text('محاولات قابلة للتقييم',exact=True).locator('..').locator('strong')).to_have_text('٤')
 expect(coach.get_by_text('خطوات تحتاج مراجعة',exact=True).locator('..').locator('strong')).to_have_text('١')
 expect(coach.get_by_text('تلميحات استُخدمت',exact=True).locator('..').locator('strong')).to_have_text('١')
 q.get_by_role('button',name='افتح النشاط المقترح',exact=True).click()
 expect(q).to_have_url(base+'/build-page')
 q.close()
 print('Weekly evidence, non-skill exclusion and suggested activity navigation OK')
 # Sample keyboard, RTL/LTR and enlarged typography at representative widths.
 for language,width,height,theme in [('ar',320,740,'classic'),('en',768,1024,'ocean'),('ar',1440,900,'emerald')]:
  d=b.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
  d.set_default_timeout(10000)
  d.goto(base+'/favicon.svg')
  d.evaluate("""prefs=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify(prefs))""",
    {'language':language,'theme':theme,'size':'extra-large','font':'system','spacing':'roomy'})
  urls=[]
  d.on('request',lambda r:urls.append(r.url))
  d.goto(base+'/home')
  expect(d.locator('main h1')).to_be_visible()
  expect(d.locator('html')).to_have_attribute('dir','rtl' if language=='ar' else 'ltr')
  expect(d.locator('html')).to_have_attribute('data-theme',theme)
  d.keyboard.press('Tab')
  expect(d.locator('.skip')).to_be_focused()
  d.keyboard.press('Enter')
  expect(d.locator('main h1')).to_be_focused()
  assert not any(re.search(r'\.(?:wasm|onnx)(?:$|\?)|/models/|/csharp-dotnet/',url,re.I) for url in urls),urls
  print('Cold home',language,width,'requests',len(urls),'resource bytes',d.evaluate("performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0)"))
  for path in ['/home','/learning-paths','/learning-paths/html','/dashboard','/progress','/profile','/settings','/practice','/project','/build-page']:
   d.goto(base+path)
   expect(d.locator('main h1')).to_be_visible()
   if not d.evaluate("document.documentElement.scrollWidth<=innerWidth+1"):
    offenders=d.evaluate("""() => Array.from(document.querySelectorAll('body *')).flatMap(el=>{
      const r=el.getBoundingClientRect();
      if(!r.width || !r.height || (r.left>=-1 && r.right<=innerWidth+1)) return [];
      return [{tag:el.tagName,cls:typeof el.className==='string'?el.className:'',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)}];
    }).slice(0,30)""")
    raise AssertionError((language,width,path,offenders))
   if path=='/learning-paths':
    expect(d.locator('.search input')).to_be_visible()
    assert d.locator('.search input').evaluate("el=>getComputedStyle(el).minHeight")=='44px'
    assert d.locator('.course-link').first.evaluate("el=>getComputedStyle(el).borderTopWidth")=='3px'
   if path=='/settings':
    # The native controls must fit their own fieldset, not merely the viewport.
    assert d.evaluate("""() => Array.from(document.querySelectorAll('.settings-panel select')).filter(el=>el.getClientRects().length && el.checkVisibility({checkVisibilityCSS:true})).every(el=>{
      const r=el.getBoundingClientRect(), p=el.closest('.settings-panel').getBoundingClientRect();
      return r.width>0 && r.left>=p.left-1 && r.right<=p.right+1;
    })"""),(language,width,path,'select outside panel')
    d.locator('learnstep-model-panel > details > summary').click()
    assert d.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(language,width,path,'expanded provider')
  d.close()
 print('Responsive shell, enlarged typography, keyboard skip and cold-home runtime isolation OK')
 assert not errors,errors
 b.close()
