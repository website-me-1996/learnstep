"""Open every built lesson through the Angular catalog using local Playwright."""
import json
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from angular_preview import ROOT, REPO, preview

READY = {
    "html": ".cm-content", "css": ".cm-content", "js": ".cm-content",
    "database": 'learnstep-db-session [aria-live="polite"]',
    "angular": "learnstep-angular h2", "csharp": "learnstep-csharp h2"
}
COUNTS = {"html":54, "css":94, "js":119, "database":124, "angular":106, "csharp":117}


def check(browser, base, track, lang):
    path = "/learning-paths/" + track
    source = json.loads((REPO / (track + "-lessons.json")).read_bytes())
    lessons = source["lessons"]
    assert len(lessons) == COUNTS[track]
    page = browser.new_page(viewport={"width":375, "height":812})
    page.set_default_timeout(10000)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on("request", lambda r: requests.append(urlsplit(r.url).path))
    mutations = []
    page.on("request", lambda r: mutations.append((r.method,urlsplit(r.url).path)) if urlsplit(r.url).path.startswith("/api/") and r.method not in ("GET","HEAD","OPTIONS") else None)
    page.goto(base + "/favicon.svg")
    page.evaluate("lang=>localStorage.setItem('learnstep-preferences-v1', JSON.stringify({language:lang}))",lang)
    page.goto(base + path)
    page.wait_for_selector(".lesson-list a")
    assert page.evaluate("crossOriginIsolated"), "Expected the local isolation headers"
    urls = [path + "/" + row["id"] for row in lessons]
    assert page.locator(".lesson-list a").evaluate_all("links=>links.map(a=>a.pathname)") == urls
    for i, url in enumerate(urls):
        try:
            page.locator(".lesson-list a").nth(i).evaluate("el=>el.click()")
            page.wait_for_selector(READY[track], state="attached")
            assert page.url == base + url
            heading = page.locator("main h1").inner_text().strip()
            assert heading and (lang != "ar" or heading == lessons[i]["title"].strip()), heading
            assert not page.locator("main [role=alert]").count(), page.locator("main [role=alert]").all_text_contents()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "horizontal overflow"
            assert not errors, errors
            page.locator(".crumbs .back-link").evaluate("el=>el.click()")
            page.wait_for_selector(".lesson-list a", state="attached")
        except Exception:
            print("Failed", url, lang, errors, flush=True)
            raise
    assert requests.count("/curriculum/" + track + "-lessons.json") == 1
    assert not any(p.startswith("/api/") and p!="/api/account/v1/status" for p in requests), requests
    assert not mutations, mutations
    page.reload()
    page.wait_for_selector(".lesson-list a")
    page.goto(base + urls[-1])
    page.reload()
    page.wait_for_selector(READY[track], state="attached")
    assert not errors, errors
    assert not mutations, mutations
    page.close()
    print(track, lang, len(urls), "readers opened, one curriculum request before reload", flush=True)


if __name__ == "__main__":
    with preview() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for track in sys.argv[1:] or COUNTS:
            for lang in ("ar","en"):
                check(browser, base, track, lang)
        browser.close()
