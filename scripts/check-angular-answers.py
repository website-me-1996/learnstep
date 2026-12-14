"""Use an isolated browser to test lesson gates without sending any learner data."""
import json
import os
from playwright.sync_api import sync_playwright
from angular_preview import preview, REPO

lessons = json.loads((REPO / "angular-lessons.json").read_bytes())["lessons"]
movie = next(item for item in lessons if item["id"] == "ng-ts-03")


def step(n):
    page.wait_for_function("n=>document.querySelector('learnstep-angular h2')?.textContent.includes(n+' /')", arg=n)


with preview() as base, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width":390,"height":844})
    page.set_default_timeout(7000)
    page.goto(base + "/learning-paths/angular/ng-ts-03")
    panel = page.locator("learnstep-angular")
    advance = panel.locator(".advance")
    editor = panel.locator("textarea")
    panel.locator(".toggle-source").click()
    for n in [1,2]:
        step(n)
        advance.click()
    step(3)
    for invalid in (movie["expected"], movie["expected"]+"}", movie["code"].replace("price: number;", "")):
        editor.fill(invalid)
        advance.click()
        panel.locator('[role="status"]').filter(has_text="أكمل").wait_for()
        step(3)
    coach = panel.locator("learnstep-attempt-coach")
    coach.get_by_role("button",name="تلميح لمحاولتي").click()
    coach.locator(".attempt-hint").filter(has_text="price").wait_for()
    coach.get_by_role("button",name="تلميح أوضح").click()
    coach.locator(".attempt-hint").filter(has_text="price").wait_for()
    editor.fill(movie["code"])
    coach.wait_for(state="detached")
    advance.click()
    step(4)
    page.reload()
    step(4)
    panel.locator(".toggle-source").click()
    assert editor.input_value() == movie["code"]
    page.goto(base + "/learning-paths/angular/production-build")
    for n in [1,2]:
        step(n)
        advance.click()
    step(3)
    advance.click()
    panel.locator('[role="status"]').filter(has_text="بعد آخر تعديل").wait_for()
    step(3)
    assert panel.locator(".build").is_visible()
    browser.close()
    print("Incomplete answers blocked, valid work restored, unverified build blocked")
