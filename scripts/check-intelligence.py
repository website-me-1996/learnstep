"""End-to-end checks against the Angular production build with isolated browser storage."""
import json,os,time
from playwright.sync_api import sync_playwright,expect
from angular_preview import preview, REPO
movie=next(x for x in json.loads((REPO/'angular-lessons.json').read_bytes())['lessons'] if x['id']=='ng-ts-03')
def explain(page,query,expected):
 panel=page.locator('learnstep-attempt-coach .intelligence')
 panel.locator("summary").click()
 panel.locator("input").fill(query)
 start=time.monotonic()
 panel.locator("button").click()
 expect(panel.locator("p")).to_contain_text(expected)
 print(query,round((time.monotonic()-start)*1000),'ms',flush=True)
 return panel
with preview() as base, sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':900},is_mobile=width==390,has_touch=width==390)
  page.set_default_timeout(12000)
  bad=[]
  page.on('pageerror',lambda err:bad.append(str(err)))
  page.on('request',lambda r:bad.append(r.url) if not r.url.startswith((base,'data:','blob:')) or r.method!='GET' else None)
  session=page.context.new_cdp_session(page)
  if width==390:session.send('Emulation.setCPUThrottlingRate',{'rate':4})
  page.goto(base+'/practice/sql/student-filter')
  page.locator('.option').nth(1).click()
  page.locator('button.next').click()
  editor=page.locator('textarea').first
  editor.fill('SELECT Name FROM Students')
  page.locator('button.check').click()
  panel=explain(page,'فين الغلط','Score')
  panel.locator('input').fill('إيه الفرق بين WHERE و HAVING؟')
  panel.locator('button').click()
  expect(panel.locator('p')).to_contain_text('التجميع')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  panel.scroll_into_view_if_needed()
  page.screenshot(path=f'../Angular-{width}.png')
  print(width,session.send('Runtime.getHeapUsage'),flush=True)
  editor.fill('SELECT Name, Score FROM Students')
  expect(panel).to_have_count(0)
  page.locator('button.check').click()
  expect(page.locator('button.next')).to_be_visible()
  page.goto(base+'/learning-paths/angular/ng-ts-03')
  lesson=page.locator('learnstep-angular')
  lesson.locator('.toggle-source').click()
  for _ in range(2):lesson.locator('.advance').click()
  lesson.locator('textarea').fill(movie['code'].replace('price: number;', ''))
  lesson.locator('.advance').click()
  panel=explain(page,'فين الغلط','price')
  lesson.locator('textarea').fill(movie['code'])
  expect(panel).to_have_count(0)
  lesson.locator('.advance').click()
  expect(lesson.locator('h2').first).to_contain_text('4')
  print('errors',bad,flush=True)
  assert not bad
  page.close()
 browser.close()
