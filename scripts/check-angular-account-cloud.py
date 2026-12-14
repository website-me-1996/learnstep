"""Two isolated browsers, mock account API. No production identity or database."""
import json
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
    panel.get_by_role("button",name="Allow cloud backup").click()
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
    browser.close()
