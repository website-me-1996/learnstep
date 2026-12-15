"""Two isolated browsers, mock account API. No production identity or database."""
import json
import re
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview

with preview() as base, sync_playwright() as pw:
    browser = pw.chromium.launch()
    saved = {"revision":0,"savedAt":None,"snapshot":None}
    calls = []
    def backend(route):
        req = route.request
        if req.url.endswith("/status"):
            route.fulfill(json={"configured":True,"account":"test-account"})
        elif req.url.endswith("/snapshot") and req.method == "GET":
            assert req.headers.get("x-learnstep-account") == "test-account"
            route.fulfill(json=saved)
        elif req.url.endswith("/snapshot") and req.method == "PUT":
            assert req.headers.get("x-learnstep-account") == "test-account"
            assert req.headers.get("if-match") == '"'+str(saved["revision"])+'"'
            data = json.loads(req.post_data)
            assert not any("sync-code" in key or "apiKey" in key for key in data["local"])
            saved.update(revision=saved["revision"]+1,savedAt=1797206400000,snapshot=data)
            calls.append(data)
            route.fulfill(json={"revision":saved["revision"],"savedAt":saved["savedAt"]})
        else:
            route.fulfill(status=404,json={"error":"not_found"})
    def device():
        page=browser.new_context().new_page()
        page.set_default_timeout(12000)
        page.route("**/api/account/v1/**",backend)
        return page
    # Header exposes the actual server login link only for configured guests.
    for lang in ("ar","en"):
        for width in (320,390,1440):
            guest=browser.new_page(viewport={"width":width,"height":900})
            guest.goto(base+"/favicon.svg")
            guest.evaluate("lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))",lang)
            guest_calls=[]
            def guest_backend(route):
                guest_calls.append((route.request.method,route.request.url.rsplit("/",1)[-1]))
                if route.request.url.endswith("/status"):
                    route.fulfill(json={"configured":True,"account":None})
                elif route.request.url.endswith("/login"):
                    route.fulfill(body="Mock login destination",content_type="text/plain")
                else:
                    route.fulfill(status=404)
            guest.route("**/api/account/v1/**",guest_backend)
            guest.goto(base+"/home")
            entry=guest.locator('[data-header-account="login"]')
            expect(entry).to_be_visible()
            expect(entry).to_have_attribute("href","/api/account/v1/login")
            expect(guest.locator(".home-intro a,.home-intro button")).to_have_count(1)
            assert guest.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(lang,width)
            assert entry.evaluate("(el)=>el.getBoundingClientRect().height>=44")
            if width < 1100:
                menu=guest.locator(".menu-toggle")
                nav=guest.locator("#main-navigation")
                expect(menu).to_have_attribute("aria-expanded","false")
                expect(nav).to_be_hidden()
                menu.press("Enter")
                expect(menu).to_have_attribute("aria-expanded","true")
                expect(nav).to_be_visible()
                expect(nav.locator("a")).to_have_count(7)
                assert guest.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(lang,width)
                nav.locator('a[href="/home"]').focus()
                guest.keyboard.press("Escape")
                expect(menu).to_be_focused()
                expect(menu).to_have_attribute("aria-expanded","false")
                expect(nav).to_be_hidden()
            else:
                expect(guest.locator(".menu-toggle")).to_be_hidden()
                expect(guest.locator("#main-navigation")).to_be_visible()
            entry.click()
            expect(guest).to_have_url(base+"/api/account/v1/login")
            assert guest_calls==[("GET","status"),("GET","login")],guest_calls
            guest.close()
    unavailable=browser.new_page()
    unavailable.route("**/api/account/v1/status",lambda route:route.fulfill(json={"configured":False,"account":None}))
    unavailable.goto(base+"/home")
    expect(unavailable.locator("main h1")).to_be_visible()
    expect(unavailable.locator("[data-header-account]")).to_have_count(0)
    unavailable.close()
    print("Header login verified at desktop and mobile widths, Arabic/English; unavailable service does not advertise sign-in")
    # Signed-in dashboard: collapse rail, navigate, keep editor width, resize to mobile.
    for lang in ("ar","en"):
        rail=browser.new_page(viewport={"width":1440,"height":900})
        rail.goto(base+"/favicon.svg")
        rail.evaluate("""lang=>{
          localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}));
          localStorage.setItem('khotwa-v1',JSON.stringify({statsVersion:2,lessons:1}));
        }""",lang)
        def rail_backend(route):
            if route.request.url.endswith("/status"):
                route.fulfill(json={"configured":True,"account":"rail-test"})
            elif route.request.url.endswith("/snapshot") and route.request.method=="GET":
                route.fulfill(json={"revision":0,"savedAt":None,"snapshot":None})
            else:
                route.fulfill(status=403)
        rail.route("**/api/account/v1/**",rail_backend)
        rail.goto(base+"/home")
        shell=rail.locator(".preview-shell")
        toggle=rail.locator(".menu-toggle")
        nav=rail.locator("#main-navigation")
        expect(shell).to_have_class(re.compile(r"sidebar-layout"))
        expect(toggle).to_have_attribute("aria-expanded","true")
        expect(nav.locator('a[href="/home"]')).to_have_attribute("aria-current","page")
        expanded=nav.evaluate("el=>el.getBoundingClientRect().width")
        toggle.click()
        expect(toggle).to_have_attribute("aria-expanded","false")
        expect(shell).to_have_class(re.compile(r"sidebar-collapsed"))
        assert nav.evaluate("el=>el.getBoundingClientRect().width") < expanded
        expect(nav.locator('a[href="/learning-paths"]')).to_be_visible()
        expect(nav.locator('a[href="/learning-paths"]')).to_have_accessible_name("المسارات" if lang=="ar" else "Learning paths")
        nav.locator('a[href="/learning-paths"]').click()
        expect(rail).to_have_url(base+"/learning-paths")
        rail.locator('a.course-link[href="/learning-paths/html"]').click()
        rail.locator(".lesson-list a").first.click()
        expect(rail.locator("main h1")).to_be_visible()
        expect(shell).not_to_have_class(re.compile(r"sidebar-layout"))
        expect(toggle).to_be_hidden()
        rail.set_viewport_size({"width":390,"height":844})
        expect(toggle).to_be_visible()
        expect(nav).to_be_hidden()
        toggle.click()
        nav.locator('a[href="/home"]').click()
        expect(rail).to_have_url(base+"/home")
        expect(nav).to_be_hidden()
        assert rail.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),lang
        rail.close()
    print("Responsive sidebar, collapsed icons, guest menu, Escape and full-width editor routing verified")
    first=device()
    first.goto(base+"/favicon.svg")
    first.evaluate("""()=> {
      localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'en'}));
      localStorage.setItem('khotwa-v1',JSON.stringify({statsVersion:2,lessons:12}));
      localStorage.setItem('khotwa-growth-v1',JSON.stringify({completed:['html:0'],drafts:{'html:0':'<p>draft</p>'}}));
      localStorage.setItem('learnstep-practice-v1:default:student-filter',JSON.stringify({answers:[],cursor:0,draft:{id:'filter',value:'SELECT Name'}}));
      localStorage.setItem('learnstep-sync-code-v1:default','PRIVATE-OLD-LINK');
      localStorage.setItem('apiKey','PRIVATE-KEY');
    }""")
    first.goto(base+"/settings")
    panel=first.locator("learnstep-account-cloud")
    expect(first.locator('[data-header-account="manage"]')).to_have_attribute("href","/profile")
    expect(first.locator('[data-header-account="login"]')).to_have_count(0)
    panel.get_by_role("button",name="Allow cloud backup").click()
    expect(panel.get_by_text("Cloud copy synchronized.",exact=False)).to_be_visible()
    assert saved["revision"]==1 and len(calls)==1
    # A burst of progress events should coalesce into one status/snapshot check.
    with first.expect_request(lambda r:r.url.endswith("/status")):
        first.evaluate("()=>{for(let i=0;i<20;i++)window.dispatchEvent(new Event('steplearn:progress-saved'));}")
    expect(panel.get_by_text("Cloud copy synchronized.",exact=False)).to_be_visible()
    assert saved["revision"]==1 and len(calls)==1
    second=device()
    second.goto(base+"/settings")
    second.wait_for_function("JSON.parse(localStorage.getItem('khotwa-v1')||'{}').lessons===12")
    expect(second.locator("learnstep-account-cloud").get_by_text("Cloud copy synchronized.",exact=False)).to_be_visible()
    assert second.evaluate("JSON.parse(localStorage.getItem('khotwa-growth-v1')).drafts['html:0']")=="<p>draft</p>"
    assert second.evaluate("JSON.parse(localStorage.getItem('learnstep-practice-v1:default:student-filter')).draft.value")=="SELECT Name"
    assert second.evaluate("localStorage.getItem('learnstep-sync-code-v1:default')") is None
    assert second.evaluate("localStorage.getItem('apiKey')") is None
    assert len(calls)==1
    print("Account restore across isolated browsers: learning state, drafts, practice restored; secrets excluded")
    second.evaluate("localStorage.setItem('khotwa-v1',JSON.stringify({statsVersion:2,lessons:13}))")
    prior_baseline=second.evaluate("JSON.parse(localStorage.getItem('learnstep-cloud-account-meta-v1')).baseline")
    second.locator("learnstep-account-cloud").get_by_role("button",name="Sync now").click()
    second.wait_for_function("prior=>JSON.parse(localStorage.getItem('learnstep-cloud-account-meta-v1')||'{}').baseline!==prior",arg=prior_baseline)
    expect(second.locator("learnstep-account-cloud").get_by_text("Cloud copy synchronized.",exact=False)).to_be_visible()
    assert saved["revision"]==2
    first.evaluate("localStorage.setItem('khotwa-v1',JSON.stringify({statsVersion:2,lessons:14}))")
    first.locator("learnstep-account-cloud").get_by_role("button",name="Sync now").click()
    expect(first.locator("learnstep-account-cloud").get_by_text("There are different copies.",exact=False)).to_be_visible()
    assert saved["revision"]==2
    assert first.evaluate("JSON.parse(localStorage.getItem('khotwa-v1')).lessons")==14
    print("Divergent devices refused blind overwrite")
    # An explicit backup must not authorize restoring a different, newer remote revision.
    with first.expect_download() as downloaded:
        first.locator("learnstep-account-cloud").get_by_role("button",name="Download local backup").click()
    downloaded.value.delete()
    saved["revision"]+=1
    saved["snapshot"]["local"]["khotwa-v1"]=json.dumps({"statsVersion":2,"lessons":15})
    first.locator("learnstep-account-cloud").get_by_role("checkbox").check()
    first.locator("learnstep-account-cloud").get_by_role("button",name="Restore cloud copy").click()
    expect(first.locator("learnstep-account-cloud").get_by_text("There are different copies.",exact=False)).to_be_visible()
    expect(first.locator("learnstep-account-cloud").get_by_role("button",name="Restore cloud copy")).to_be_disabled()
    assert first.evaluate("JSON.parse(localStorage.getItem('khotwa-v1')).lessons")==14
    assert saved["revision"]==3
    print("A stale restore confirmation cannot overwrite divergent local data")
    # Certificate lifecycle with an independent synthetic account state.
    first.context.close()
    second.context.close()
    saved.update(revision=0,savedAt=None,snapshot=None)
    calls.clear()
    cert_device=device()
    cert_device.goto(base+"/favicon.svg")
    cert_device.evaluate("""async()=>{
      localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'en'}));
      const index=await (await fetch('/assets/completion-index.json')).json();
      const html=index.tracks.find(t=>t.track==='html');
      localStorage.setItem('khotwa-growth-v1',JSON.stringify({completed:html.lessons.map(l=>l.legacyId)}));
    }""")
    cert_device.goto(base+"/settings")
    cert_device.locator("learnstep-account-cloud").get_by_role("button",name="Allow cloud backup").click()
    expect(cert_device.locator("learnstep-account-cloud").get_by_text("Cloud copy synchronized.",exact=False)).to_be_visible()
    cert_device.goto(base+"/profile")
    cards=cert_device.locator(".profile-page .tracks .track")
    expect(cards).to_have_count(6)
    html=cards.filter(has=cert_device.get_by_role("heading",name="HTML",exact=True))
    issue=html.get_by_role("button",name="Issue certificate")
    expect(issue).to_be_disabled()
    cert_device.get_by_label("Name printed on the certificate").fill("Final QA Learner")
    expect(issue).to_be_enabled()
    expect(cards.get_by_role("button",name="Issue certificate")).to_have_count(1)
    issue.click()
    print_button=html.get_by_role("button",name="View and print / PDF")
    expect(print_button).to_be_visible()
    key="learnstep-certificates-v1:default"
    certificate=cert_device.evaluate("key=>JSON.parse(localStorage.getItem(key)).items[0]",key)
    assert certificate["track"]=="html" and certificate["lessons"]==54 and certificate["name"]=="Final QA Learner"
    with cert_device.expect_popup() as opened:
        print_button.click()
    popup=opened.value
    expect(popup.get_by_role("heading",name="Final QA Learner")).to_be_visible()
    expect(popup.get_by_text(certificate["id"],exact=True)).to_be_visible()
    popup.close()
    cert_device.goto(base+"/settings")
    cert_device.locator("learnstep-account-cloud").get_by_role("button",name="Sync now").click()
    expect(cert_device.locator("learnstep-account-cloud").get_by_text("Cloud copy synchronized.",exact=False)).to_be_visible()
    assert json.loads(saved["snapshot"]["local"][key])["items"]==[certificate]
    cert_restore=device()
    cert_restore.goto(base+"/settings")
    cert_restore.wait_for_function("key=>!!localStorage.getItem(key)",arg=key)
    # The restore writes storage before account UI/router state settles.
    # Wait for the actual synchronized UI, then navigate via the app link.
    expect(cert_restore.locator("learnstep-account-cloud").get_by_text("Cloud copy synchronized.",exact=False)).to_be_visible()
    expect(cert_restore).to_have_url(base+"/settings")
    cert_restore.locator("a[data-header-account=manage][href='/profile']").click()
    expect(cert_restore).to_have_url(base+"/profile")
    expect(cert_restore.get_by_text(certificate["id"],exact=True)).to_be_visible()
    expect(cert_restore.get_by_role("button",name="Issue certificate")).to_have_count(0)
    assert cert_restore.evaluate("key=>JSON.parse(localStorage.getItem(key)).items[0]",key)==certificate
    print("FINAL_CERTIFICATE verified eligibility, issuance, print view, cloud restore and no duplicate",flush=True)
    browser.close()
