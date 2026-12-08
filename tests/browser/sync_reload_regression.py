"""Isolated browser regression. Never contacts production or uses real learner data."""
import json
import os
import re
import sys
from playwright.sync_api import expect, sync_playwright
BASE = os.getenv("LEARNSTEP_URL", "http://127.0.0.1:4175")
ENGINE = os.getenv("CHROMIUM_PATH")
TRACK = sys.argv[1] if len(sys.argv) > 1 else "web"

def progress(page):
    return page.evaluate("""async () => {
      const {state,growth} = window.LearnerProfiles.storageKeys();
      const from = key => JSON.parse(localStorage.getItem(key) || '{}');
      const csKey = Object.keys(localStorage).find(key => key.startsWith('steplearn-csharp') && JSON.stringify(from(key)).includes('"lessons"'));
      const angular = await window.LearnStepAngularProgress.read(window.LearnerProfiles.active().id);
      return {state:from(state),growth:from(growth),cs:csKey ? from(csKey) : {},angular:angular || {}};
    }""")

def study(page, source):
    if TRACK == "angular":
        page.goto(BASE + ("/#settings" if source else "/#angular"))
        if source:
            page.wait_for_function("window.LearnStepAngularProgress && window.LearnerProfiles")
            saved = page.evaluate("""() => window.LearnStepAngularProgress.write(
                window.LearnerProfiles.active().id, {lessonIndex: 1, completed: ["ng-ts-01"]}
            )""")
            assert saved
        else:
            expect(page.locator("#angularLessonTitle")).not_to_have_text("")
            page.locator("#siteSettingsLink").click()
        return
    page.goto(BASE + ("/#lesson" if TRACK == "web" else "/#csharp"))
    if TRACK == "web":
        expect(page.locator("#lessonDots")).to_have_attribute("aria-valuenow","1")
        page.locator("#run").click()
        expect(page.locator("#lessonDots")).to_have_attribute("aria-valuenow","2")
        draft="<body>target-private-draft</body>"
        if source:
            page.locator("#code").fill("<!DOCTYPE html>")
            page.locator("#run").click()
            expect(page.locator("#lessonDots")).to_have_attribute("aria-valuenow","3")
            draft="<!DOCTYPE html>\n<!--source-private-draft-->"
        page.locator("#code").fill(draft)
    else:
        expect(page.locator("#csharpNext")).to_be_enabled()
        page.locator("#csharpNext").click()
        page.locator("#csharpStepRun").click()
        expect(page.locator("#csharpNext")).to_be_enabled()
        page.locator("#csharpNext").click()
        expect(page.locator("#csharpStepCount")).to_contain_text("خطوة ٣")
        if source:
            page.locator("#csharpCode").fill('Console.WriteLine("بدأت");')
            page.locator("#csharpRun").click()
            expect(page.locator("#csharpNext")).to_be_enabled()
            page.locator("#csharpNext").click()
        draft='// '+('source' if source else 'target')+'-private-draft\n'
        page.locator("#csharpCode").fill(draft)
    page.locator("#siteSettingsLink").click()
    return draft
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=ENGINE)
    remote = {}
    def transport(route):
        request = route.request
        token = request.headers.get("authorization")
        current = remote.get(token, {"revision":0})
        if request.method == "GET":
            return route.fulfill(json=current)
        if request.headers.get("if-match") != '"%s"' % current["revision"]:
            return route.fulfill(status=412)
        import time
        updated = {"revision":current["revision"]+1,"sealed":json.loads(request.post_data),"savedAt":int(time.time()*1000)}
        remote[token]=updated
        route.fulfill(json={k:v for k,v in updated.items() if k!="sealed"})
    def page():
        page = browser.new_page()
        allow = {"get": 1}
        def local_route(route):
            if not route.request.url.startswith(BASE):
                return route.abort()
            if "/api/progress/v1" not in route.request.url:
                return route.continue_()
            if route.request.method == "GET":
                if not allow["get"]:
                    return route.abort()
                allow["get"] -= 1
            return transport(route)
        page.set_default_timeout(10000)
        page.route("**/*", local_route)
        return page, allow
    a,_=page()
    b,budget=page()
    src=study(a,True)
    a.locator("#syncCreate").click()
    expect(a.locator("#syncShareCode")).to_have_value(re.compile(r"LS1-[a-zA-Z0-9_-]{43}"))
    tgt=study(b,False)
    before=progress(b)
    srcstate=progress(a)
    b.locator("#syncCode").fill(a.locator("#syncShareCode").input_value())
    with b.expect_event("load"):
        b.locator("#syncConnect").click()
    expect(b.locator("#syncNow")).to_be_visible()
    after=progress(b)
    def info(o):
        return [o["state"].get("examples"),o["growth"].get("lessonFlow",{}).get("html:0"),[(k,v.get("furthest"), sorted(k for k, flag in v.get("verified",{}).items() if flag)) for k,v in o["cs"].get("lessons",{}).items()]]
    print(TRACK,"source",info(srcstate),"target before",info(before),"target after",info(after),flush=True)
    def assert_saved(actual):
        if TRACK == "angular":
            assert "ng-ts-01" in actual["angular"]["completed"], "imported Angular progress vanished on reload"
            assert actual["angular"]["lessonIndex"] == 1
            return
        if TRACK == "web":
            assert actual["state"]["examples"]==srcstate["state"]["examples"],"imported attempt count vanished on reload"
            assert actual["growth"]["lessonFlow"]["html:0"]["unlocked"]==srcstate["growth"]["lessonFlow"]["html:0"]["unlocked"],"imported web progress vanished on reload"
            drafts = json.dumps(actual["growth"]["drafts"])
        else:
            assert info(actual)[2]==info(srcstate)[2],"imported C# progress vanished on reload"
            drafts = json.dumps(actual["cs"])
        assert "target-private-draft" in drafts
        assert "source-private-draft" not in drafts
    assert_saved(after)
    b.reload()
    expect(b.locator("#syncNow")).to_be_visible()
    assert_saved(progress(b))
    # Allow one deliberate repeat after the automatic startup attempt has settled.
    expect(b.locator("#syncStatus")).to_contain_text("تعذّرت المزامنة")
    budget["get"] = 1
    b.locator("#syncNow").click()
    expect(b.locator("#syncStatus")).to_contain_text("آخر مزامنة")
    assert_saved(progress(b))
    browser.close()
