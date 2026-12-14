"""Actual model downloads and inference through Angular, no mocked worker/provider."""
import json
import sys
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview, REPO
profile=sys.argv[1]
assert profile in ("light","balanced")
movie=next(l for l in json.loads((REPO/"angular-lessons.json").read_bytes())["lessons"] if l["id"]=="ng-ts-03")
with preview() as base,sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={"width":1280,"height":800})
    page.set_default_timeout(10000)
    page.on("requestfailed",lambda req: print("requestfailed",req.url.split("?")[0],req.failure,flush=True))
    page.goto(base+"/favicon.svg")
    page.evaluate("""profile=>{
      localStorage.setItem('learnstep-tutor-profile',profile);
      localStorage.setItem('learnstep-local-tutor','on');
      localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'en'}));
    }""",profile)
    page.goto(base+"/learning-paths/angular/ng-ts-03")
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
print(profile,"real inference grounded in two different validator errors; solution still judged by validator")
