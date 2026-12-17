"""Verify adaptive training against a local build in fresh browser contexts."""
import os
from playwright.sync_api import sync_playwright,expect
from angular_preview import preview
with preview() as base,sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':900},is_mobile=width==390,has_touch=width==390)
  page.set_default_timeout(7000)
  errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.goto(base+'/dashboard')
  box=page.locator('learnstep-adaptive')
  begin=box.locator('.begin')
  expect(begin).to_contain_text('جدول')
  begin.click()
  box.locator('.advance-demo').click()
  if width==390 and os.getenv('SHOT'):box.locator('section').screenshot(path=os.environ['SHOT'])
  box.locator('.advance-demo').click()
  box.locator('.try').click()
  assert box.locator('table').count()==0
  box.locator('.verify').click()
  expect(box.locator('[role=alert]')).to_be_visible()
  box.locator('input').fill('٣')
  box.locator('.verify').click()
  expect(box.locator('[role=status]')).to_contain_text('صحيح')
  page.reload()
  expect(begin).to_contain_text('يا كمبيوتر')
  begin.click()
  while box.locator('.advance-demo').count():box.locator('.advance-demo').click()
  box.locator('.try').click()
  box.locator('input').fill('999')
  box.locator('.verify').click()
  expect(box.locator('[role=status]')).to_contain_text('كتبت')
  box.locator('button').click()
  expect(begin).to_contain_text('جدول')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  data=page.evaluate("JSON.parse(localStorage['learnstep-adaptive-v1:default'])")
  assert [x['ok'] for x in data]==[True,False]
  page.evaluate("""localStorage['khotwa-learners-v1']=JSON.stringify({profiles:[{id:'learner-second',name:'Second'}]});localStorage['khotwa-active-learner-v1']='learner-second'""")
  page.reload()
  expect(box).to_contain_text('جرّب مثالًا قصيرًا')
  page.evaluate("""localStorage['khotwa-active-learner-v1']='default';let h=JSON.parse(localStorage['learnstep-adaptive-v1:default']);h[0].at-=90000000;localStorage['learnstep-adaptive-v1:default']=JSON.stringify(h.slice(0,1))""")
  page.reload()
  expect(begin).to_contain_text('مراجعة')
  begin.click()
  expect(box.locator('input')).to_be_visible()
  assert not errors,errors
  print(width,'PASS visual, transfer, Arabic input, persisted alternation, recovery, profile switch and delayed recall')
  page.close()
 browser.close()
