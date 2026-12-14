"""Real WebContainer build on the actual Angular lesson. No boot/process mocks."""
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview

with preview() as base, sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={"width":1280,"height":800})
    page.set_default_timeout(12000)
    page.on("console",lambda message: print("browser",message.type,message.text[:500],flush=True) if message.type=="error" else None)
    page.on("requestfailed",lambda req: print("requestfailed",req.url.split("?")[0],req.failure,flush=True))
    page.goto(base+"/learning-paths/angular/production-build")
    panel=page.locator("learnstep-angular")
    for n in (1,2):
        expect(panel.locator("h2")).to_contain_text(f"{n} /")
        panel.locator(".advance").click()
    expect(panel.locator("h2")).to_contain_text("3 /")
    assert page.evaluate("window.crossOriginIsolated && window.isSecureContext"),"WebContainer isolation required"
    panel.locator(".build").click()
    # A successful message is set only after real npm install, npm run build,
    # and checking the generated index in a fresh container.
    try:
        panel.locator(".build").wait_for(state="visible",timeout=205000)
        expect(panel.get_by_text("نجح البناء. تابع إلى الخطوة التالية.")).to_be_visible(timeout=3000)
        panel.locator(".advance").click()
        expect(panel.locator("h2")).to_contain_text("4 /")
        print("REAL WebContainer: install, Angular build, output and lesson gate passed",flush=True)
    except Exception:
        print("WebContainer visible diagnostics:",panel.inner_text()[-6000:],flush=True)
        raise
    finally:
        browser.close()
