"""Run with Miniflare 4.20260730.0 on NODE_PATH, Python Playwright and Firefox installed."""
import json
import os
import subprocess
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from angular_preview import REPO, preview

WORKER = """
const { Miniflare } = require("miniflare");
(async()=>{
  const mf = new Miniflare({
    host:"127.0.0.1", port:0, durableObjectsPersist:false, modules: true, scriptPath:"sync-worker.js", compatibilityDate:"2024-11-01",
    durableObjects:{LEARNER_PROGRESS:{className:"LearnerProgress",useSQLite:true}}
  });
  console.log((await mf.ready).origin);
  process.stdin.resume();
  process.stdin.on("end",async()=>{await mf.dispose();process.exit(0)});
})().catch(e=>{console.error(e);process.exit(1)});
"""
ENDPOINT = "/api/progress/v1"
STAR_KEY = "learnstep-stars-v1:default"


def run(browser, app, worker):
    writes = []

    def proxy(route):
        request = route.request
        if urlsplit(request.url).path == "/api/account/v1/status":
            route.fulfill(json={"configured":False,"account":None})
            return
        assert urlsplit(request.url).path == ENDPOINT
        headers = {k: v for k, v in request.headers.items() if k in
                   ("authorization", "content-type", "if-match")}
        if request.method == "PUT":
            body = request.post_data
            assert set(json.loads(body)) == {"v", "iv", "encoding", "data"}
            assert "PRIVATE" not in body
            writes.append(body)
        reply = client.fetch(worker + ENDPOINT, method=request.method, headers=headers,
                             data=request.post_data_buffer, max_redirects=0)
        assert reply.ok, reply.status
        route.fulfill(response=reply)

    def device(lessons, track):
        page = browser.new_context().new_page()
        page.set_default_timeout(8000)
        page.route("**/api/**", proxy)
        page.goto(app + "/favicon.svg")
        page.evaluate("""([lessons,track,key])=>{
          localStorage.setItem("learnstep-preferences-v1",JSON.stringify({language:"en"}));
          localStorage.setItem("khotwa-v1", JSON.stringify({statsVersion:2,lessons}));
          localStorage.setItem("khotwa-growth-v1",JSON.stringify({
            completed:[track+":0"],drafts:{private:"PRIVATE-"+track}}));
          localStorage.setItem(key,JSON.stringify([JSON.stringify(["attempt",track,"one","edit"])]));
        }""", [lessons,track,STAR_KEY])
        page.goto(app + "/settings")
        return page

    first = device(5,"html")
    second = device(8,"css")
    first.locator(".create").click()
    first.locator(".reveal").click()
    code = first.locator("learnstep-sync-panel input[readonly]").input_value()
    second.locator("learnstep-sync-panel input[type=password]").fill(code)
    second.locator(".join").click()
    second.locator(".now").wait_for()
    assert len(writes) == 2
    first.locator("learnstep-sync-panel input[type=checkbox]").check()
    # Simulate expiry without sleeping for the production cooldown.
    first.evaluate("localStorage.removeItem('learnstep-sync-time-v1:default')")
    first.locator('.header-actions a[href="/progress"]').click()
    first.wait_for_function("JSON.parse(localStorage.getItem('khotwa-v1')).lessons===8")
    for page, track in [(first,"html"), (second,"css")]:
        growth = page.evaluate("JSON.parse(localStorage.getItem('khotwa-growth-v1'))")
        assert set(growth["completed"]) == {"html:0","css:0"}
        assert growth["drafts"] == {"private":"PRIVATE-"+track}
        assert len(page.evaluate("key=>JSON.parse(localStorage.getItem(key))",STAR_KEY)) == 2
    assert len(writes)==2
    print("Merged completion and stars, kept drafts private, no redundant upload",flush=True)
    expect(first.locator(".progress-card strong").first).to_have_text("8")
    first.reload()
    expect(first.locator(".progress-card strong").first).to_have_text("8")
    print("Automatic import visible before and after reload")
    home = second.context.new_page()
    home.route("**/api/**", proxy)
    home.goto(app+"/home")
    expect(home.locator(".home-stats dd").first).to_have_text("8")
    first.evaluate("localStorage.setItem('khotwa-v1',JSON.stringify({statsVersion:2,lessons:11}))")
    first.goto(app+"/settings")
    first.locator(".now").click()
    first.locator("learnstep-sync-panel [role=status]").filter(has_text="Progress synced").wait_for()
    second.locator(".now").click()
    expect(home.locator(".home-stats dd").first).to_have_text("11")
    assert len(writes)==3
    print("Other tab refreshed without reload after the second merge")


if __name__ == "__main__":
    server = subprocess.Popen(["node","-e",WORKER],cwd=REPO,stdin=subprocess.PIPE,
                              stdout=subprocess.PIPE,text=True)
    try:
        origin = server.stdout.readline().strip()
        assert origin.startswith("http://127.0.0.1:"), "Local worker failed"
        with preview() as base, sync_playwright() as pw:
            client = pw.request.new_context()
            browser = pw.firefox.launch(executable_path=os.getenv("FIREFOX_PATH"))
            run(browser,base,origin)
            browser.close()
    finally:
        server.stdin.close()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()
            server.wait()
