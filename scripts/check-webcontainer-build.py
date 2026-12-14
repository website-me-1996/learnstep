"""Real WebContainer build on the actual Angular lesson. No boot/process mocks."""
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview

with preview() as base, sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chromium")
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
    # Wait for the actual build outcome, never the re-render of the button.
    # A warning is a failed run, not a verified output.
    try:
        success=panel.get_by_text("نجح البناء. تابع إلى الخطوة التالية.")
        warning=panel.locator("p[role=alert]")
        success.or_(warning).first.wait_for(state="visible",timeout=265000)
        expect(success).to_be_visible(timeout=3000)
        expect(panel.locator("pre").filter(has_text="[output] Verified")).to_be_visible()
        print("WebContainer terminal:",panel.locator("pre").filter(has_text="[output] Verified").inner_text()[-6000:],flush=True)
        panel.locator(".advance").click()
        expect(panel.locator("h2")).to_contain_text("4 /")
        print("REAL WebContainer: install, Angular build, output and lesson gate passed",flush=True)
    except Exception:
        print("WebContainer visible diagnostics:",panel.inner_text()[-6000:],flush=True)
        raise
    finally:
        browser.close()
