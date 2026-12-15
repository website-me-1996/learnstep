"""Measure actual resource requests on a clean preview. No production account or API."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from angular_preview import preview,ROOT
with preview() as base,sync_playwright() as pw:
 browser=pw.chromium.launch()
 page=browser.new_page(viewport={"width":390,"height":844})
 urls=[]
 page.on("request",lambda r:urls.append(r.url))
 page.goto(base+"/dashboard")
 expect(page.locator(".dashboard .tracks .track")).to_have_count(6,timeout=15000)
 assert not any("/curriculum/" in u for u in urls),urls
 assert sum(u.endswith("/assets/completion-index.json") for u in urls)==1,urls
 for _ in range(3):
  page.evaluate("window.dispatchEvent(new Event('steplearn:progress-saved'))")
 expect(page.locator(".dashboard .tracks .track")).to_have_count(6)
 assert sum(u.endswith("/assets/completion-index.json") for u in urls)==1,urls
 assert not any("/curriculum/" in u for u in urls),urls
 metrics={"dashboardRequests":len(urls),"dashboardTransferBytes":page.evaluate("performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.transferSize,0)"),"indexRequests":1,"fullCurriculumRequests":0,"previousFullCurriculumBytes":sum(p.stat().st_size for p in (ROOT/"curriculum").glob("*-lessons.json")),"indexBytes":(ROOT/"assets/completion-index.json").stat().st_size}
 print("PERFORMANCE",json.dumps(metrics),flush=True)
 out=Path("build/performance");out.mkdir(parents=True,exist_ok=True);(out/"dashboard.json").write_text(json.dumps(metrics,indent=2))
 browser.close()
