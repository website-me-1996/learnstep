"""Check production practice routes with local Python Playwright and Chromium."""
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from angular_preview import preview

TRACKS = ("web", "sql", "csharp", "combined", "angular")


def check(browser, base, track, language):
    page = browser.new_page(viewport={"width": 375, "height": 812})
    page.set_default_timeout(9000)
    errors = []
    mutations = []
    page.on("request", lambda r: mutations.append((r.method,urlsplit(r.url).path)) if urlsplit(r.url).path.startswith("/api/") and r.method not in ("GET","HEAD","OPTIONS") else None)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(base + "/favicon.svg")
    page.evaluate("lang=>localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}))", language)
    path = "/practice/" + track
    page.goto(base + path)
    page.wait_for_selector("a.lab")
    links = page.locator("a.lab")
    rows = links.evaluate_all("items => items.map(a => [a.pathname, a.querySelector('strong').textContent.trim()])")
    assert len(rows) == len({row[0] for row in rows}) == 70
    for index, (url, title) in enumerate(rows):
        try:
            assert url.startswith(path + "/") or (track == "web" and url == "/build-page")
            links.nth(index).evaluate("a => a.click()")
            page.wait_for_selector(".workspace article h2")
            assert page.url == base + url and page.locator("main h1").inner_text().strip()
            if url != "/build-page":
                assert page.locator("main h1").text_content().strip() == title
            assert page.locator("main progress").evaluate("el=>el.max>0 && el.value===0")
            assert not page.locator("main [role=alert]").count()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "horizontal overflow"
            assert not errors, errors
            page.locator("main > a").first.evaluate("a => a.click()")
            page.wait_for_selector("a.lab", state="attached")
            assert page.url == base + path
        except Exception:
            print("Failed", url, language, errors, flush=True)
            raise
    assert not mutations, mutations
    page.close()
    print(track, language, len(rows), "practice entries opened and returned", flush=True)


if __name__ == "__main__":
    with preview() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for track in sys.argv[1:] or TRACKS:
            for language in ("ar", "en"):
                check(browser, base, track, language)
        browser.close()
