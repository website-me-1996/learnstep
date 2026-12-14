"""Actual model downloads and inference through Angular, no mocked worker/provider."""
import json
import sys
from contextlib import nullcontext
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview, REPO
profile=sys.argv[1]
assert profile in ("light","balanced")
movie=next(l for l in json.loads((REPO/"angular-lessons.json").read_bytes())["lessons"] if l["id"]=="ng-ts-03")
STAGING="https://learnstep-staging.ahmed-esssam-ashour.workers.dev"
target=sys.argv[2] if len(sys.argv)>2 else None
assert len(sys.argv)<=3
if target is not None:
    assert target==STAGING,"Only the isolated staging deployment may be tested"
with (nullcontext(target) if target else preview()) as base,sync_playwright() as pw:
    browser=pw.chromium.launch()
    context=browser.new_context(viewport={"width":1280,"height":800})
    # A fresh, anonymous browser; do not write to the account or progress API.
    # No lesson/model/worker response is mocked.
    if target:
        def protect(route):
            req=route.request
            parsed=urlsplit(req.url)
            if parsed.netloc==urlsplit(STAGING).netloc and parsed.path.startswith("/api/") and req.method not in ("GET","HEAD","OPTIONS"):
                route.abort()
            else:
                route.continue_()
        context.route("**/*",protect)
    page=context.new_page()
    page.set_default_timeout(10000)
    page.on("requestfailed",lambda req: print("requestfailed",req.url.split("?")[0],req.failure,flush=True))
    page.goto(base+"/favicon.svg")
    page.evaluate("""profile=>{
      localStorage.setItem('learnstep-tutor-profile',profile);
      localStorage.setItem('learnstep-local-tutor','on');
      localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'en'}));
    }""",profile)
    response=page.goto(base+"/learning-paths/angular/ng-ts-03")
    assert response and response.ok and page.url.startswith(base+"/")
    assert page.evaluate("window.isSecureContext && window.crossOriginIsolated"),"Isolation headers missing"
    if target:
        assert page.evaluate("location.origin")==STAGING
        print("Live staging document:",response.status,page.url,flush=True)
    panel=page.locator("learnstep-angular")
    panel.locator(".toggle-source").click()
    for n in (1,2):
        expect(panel.locator("h2")).to_contain_text(f"{n} /")
        panel.locator(".advance").click()
    expect(panel.locator("h2")).to_contain_text("3 /")
    editor=panel.locator("textarea")
    for field in ("price","title"):
        wrong=movie["code"].replace("price: number;" if field=="price" else "title: string;","")
        assert wrong!=movie["code"]
        editor.fill(wrong)
        panel.locator(".advance").click()
        coach=panel.locator("learnstep-attempt-coach")
        coach.get_by_role("button",name="Local hint for this attempt").click()
        result=coach.locator(".model-hint-result")
        # Do not count a deterministic fallback as successful model inference.
        try:
            coach.locator(".model-hint-result[data-source]").wait_for(timeout=650000 if profile=="balanced" else 230000)
            expect(result).to_have_attribute("data-source","local-model")
            expect(result).to_contain_text(field)
            other="title" if field=="price" else "price"
            assert other not in result.inner_text(),result.inner_text()
            print(profile,"real inference",field,result.inner_text(),flush=True)
        except Exception:
            print(profile,"actual result",result.inner_text(),flush=True)
            raise
        expect(panel.locator("h2")).to_contain_text("3 /")
    editor.fill(movie["code"])
    expect(panel.locator("learnstep-attempt-coach")).to_have_count(0)
    panel.locator(".advance").click()
    expect(panel.locator("h2")).to_contain_text("4 /")
    browser.close()
print(profile,"real inference grounded in two different validator errors; solution still judged by validator", "target:",target or "local preview",flush=True)
