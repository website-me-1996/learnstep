"""Run after npm run build:angular with Python Playwright and its browsers installed."""
import os
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1] / "build/angular-app/browser"


class Preview(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not Path(self.translate_path(self.path)).exists():
            self.path = "/index.html"
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            # A navigation can cancel in-flight catalog requests.
            pass

    def log_message(self, *args):
        pass


def exercise(browser, base, language):
    page = browser.new_page(viewport={"width": 375, "height": 812})
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/api/**", lambda route: route.abort())
    page.goto(base + "/favicon.svg")
    page.evaluate("""language => {
      localStorage.setItem('learnstep-preferences-v1', JSON.stringify({language}));
      localStorage.setItem('learnstep-sync-code-v1:default','LS1-'+'A'.repeat(43));
      localStorage.setItem('khotwa-growth-v1', JSON.stringify({
        ideaQueue:[{id:'idea-1',text:'One idea'}],
        completed:['html:16','css:35','js:60','js:62','js:99','js:100','js:44','js:104','js:105'],
        projectData:{todos:['First task'],note:'Saved note',gallery:[
          {id:'gallery-1',src:'data:image/jpeg;base64,AAAA',caption:'My photo',alt:'Demo'}
        ]},
        projectParts:[{id:'lesson-js:60',label:'Arrays',code:'old'},
                      {id:'revision-lesson-js:60',label:'Revision',code:'edited'}]
      }));
    }""", language)
    page.goto(base + "/home")
    page.locator('.header-actions a[href="/project"]').press("Enter")
    page.wait_for_url(base + "/project")
    find = page.locator
    dialog = page.get_by_role("dialog")
    cancel = find("dialog[open] .cancel")
    confirm = find("dialog[open] .confirm")
    key = page.keyboard.press
    home = find('.header-actions a[href="/home"]')
    person = find("main input").first
    person.fill("Changed")
    assert not page.evaluate("window.dispatchEvent(new Event('beforeunload', {cancelable:true}))")
    page.evaluate("history.back()")
    expect(cancel).to_be_focused()
    key("Escape")
    page.wait_for_url(base + "/project")
    expect(person).to_have_value("Changed")
    home.press("Enter")
    expect(dialog).to_have_accessible_name("Leave without saving?" if language == "en" else "تغادر المشروع من غير حفظ؟")
    expect(cancel).to_be_focused()
    key("Shift+Tab")
    expect(confirm).to_be_focused()
    key("Tab")
    expect(cancel).to_be_focused()
    if os.getenv("AXE_SCRIPT"):
        page.add_script_tag(path=os.environ["AXE_SCRIPT"])
        violations = page.evaluate("async()=> (await axe.run('dialog')).violations.map(v=>v.id)")
        assert not violations, violations
    key("Escape")
    expect(home).to_be_focused()
    expect(person).to_have_value("Changed")
    find(".save").click()
    home.press("Enter")
    page.wait_for_url(base + "/home")
    idea = find("learnstep-home-activity").get_by_text("One idea", exact=True)
    idea.locator("..").locator("button").last.press("Enter")
    expect(cancel).to_be_focused()
    confirm.press("Enter")
    expect(idea).to_have_count(0)
    page.go_back()
    expect(person).to_have_value("Changed")
    tasks = find('[data-tool="todos"]')
    tasks.locator("summary").click()
    remove = tasks.locator("button").last
    remove.press("Enter")
    expect(dialog).to_have_accessible_description("First task")
    cancel.press("Enter")
    expect(remove).to_be_focused()
    expect(tasks.locator("bdi")).to_have_text("First task")
    remove.press("Enter")
    expect(cancel).to_be_focused()
    confirm.press("Enter")
    expect(tasks.locator("bdi")).to_have_count(0)
    expect(tasks.locator("summary")).to_be_focused()
    gallery = find('[data-tool="gallery"]')
    gallery.locator("summary").click()
    gallery.locator("figure button").press("Enter")
    expect(dialog).to_have_accessible_description("My photo")
    key("Escape")
    expect(gallery.locator("figure button")).to_be_focused()
    gallery.locator("figure button").press("Enter")
    expect(cancel).to_be_focused()
    confirm.press("Enter")
    expect(gallery.locator("figure")).to_have_count(0)
    parts = find("learnstep-project-tools > details:not([data-tool])")
    parts.locator(":scope > summary").click()
    parts.locator("details > summary").first.click()
    find(".restore").press("Enter")
    expect(cancel).to_be_focused()
    confirm.press("Enter")
    expect(parts.locator("textarea")).to_have_value("old")
    note = find('[data-tool="note"]')
    note.locator("summary").click()
    note.locator("textarea").fill("Unsaved")
    note.locator("summary").click()
    settings = find('.header-actions a[href="/settings"]')
    settings.press("Enter")
    expect(cancel).to_be_focused()
    confirm.press("Enter")
    page.wait_for_url(base + "/settings")
    find(".unlink").press("Enter")
    expect(cancel).to_be_focused()
    key("Escape")
    expect(find(".unlink")).to_be_focused()
    find(".unlink").press("Enter")
    expect(cancel).to_be_focused()
    confirm.press("Enter")
    expect(find(".create")).to_be_focused()
    assert page.evaluate("localStorage.getItem('learnstep-sync-code-v1:default')") is None
    assert page.evaluate("JSON.parse(localStorage.getItem('khotwa-growth-v1')).projectData.note") == "Saved note"
    # The real deferred editor must warn on unsaved changes only.
    for track, lesson in [("html", "html-01-introduction"), ("css", "css-01-introduction"), ("js", "js-01-js-introduction")]:
        page.goto(base + "/learning-paths/" + track + "/" + lesson)
        editor = find(".cm-content").first
        editor.click()
        page.keyboard.insert_text("draft")
        home.press("Enter")
        expect(cancel).to_be_focused()
        key("Escape")
        expect(editor).to_contain_text("draft")
        save = page.get_by_role("button", name="Save draft" if language == "en" else "حفظ المسودة", exact=True)
        save.click()
        expect(find("learnstep-web-editor p[role=status]").last).to_have_text(
            "Draft saved locally" if language == "en" else "تم حفظ المسودة على الجهاز")
        home.press("Enter")
        page.wait_for_url(base + "/home")
        page.go_back()
        expect(editor).to_contain_text("draft")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    if not (ROOT / "index.html").is_file():
        raise SystemExit("Build Angular first")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Preview, directory=str(ROOT))) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        for name in sys.argv[1:] or ["chromium", "firefox", "webkit"]:
            browser = getattr(pw, name).launch(executable_path=os.getenv(name.upper() + "_PATH"))
            for lang in ["ar", "en"]:
                exercise(browser, "http://127.0.0.1:" + str(server.server_port), lang)
                print(name, browser.version, lang, "passed", flush=True)
            browser.close()
        server.shutdown()
