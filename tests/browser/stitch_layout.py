"""Run with the same LEARNSTEP_URL and CHROMIUM_PATH as agentic_learning.py."""
import unittest
import agentic_learning as ui
from playwright.sync_api import expect


class WorkspaceTests(unittest.TestCase):
    setUpClass = classmethod(ui.AgenticLearningBrowserTests.setUpClass.__func__)
    open_page = ui.AgenticLearningBrowserTests.open_page
    assert_no_page_overflow = ui.AgenticLearningBrowserTests.assert_no_page_overflow

    def test_navigation_progress_and_language(self):
        page = self.open_page((390, 844), storage={"khotwa-growth-v1": {"completed": ["html-1"]}})
        expect(page.locator("#lsTrackProgress")).to_have_js_property("value", 1)
        expect(page.locator("#sidebar .nav a")).to_have_count(4)
        page.locator("#sidebar a[href='#courses']").click()
        page.locator('.ls-filters [value="done"]').click()
        expect(page.locator(".ls-empty")).to_be_visible()
        page.locator('.ls-filters [value="active"]').click()
        expect(page.locator("#courses [data-course=html]")).to_be_visible()
        page.set_viewport_size({"width": 1366, "height": 840})
        expect(page.locator("#sidebar .nav a")).to_have_count(7)
        page.locator("#sidebar a[href='#progress']").click()
        expect(page.locator(".ls-chart meter")).to_have_count(7)
        page.locator("#siteLanguageToggle").click()
        expect(page.locator(".ls-week h3")).to_have_text("Attempts over the last 7 days")
        self.assert_no_page_overflow(page)

    def test_workshop_viewport_and_sql(self):
        page = self.open_page((390, 844), "/#build-page")
        page.locator("#guidedOptions button").first.click()
        page.locator("#guidedNext").click()
        page.locator("#guidedCode").fill('<main class="invite"></main>')
        page.locator("#guidedCheck").click()
        page.locator("#guidedNext").click()
        for width in (390, 768, 1280):
            page.locator(f'.ls-widths button[value="{width}"]').click()
            self.assertEqual(page.locator("#guidedPreview").evaluate("el=>el.clientWidth"), width)
            self.assert_no_page_overflow(page)
        page.set_viewport_size({"width": 1366, "height": 840})
        page.goto(ui.BASE_URL + "/#practice/sql/student-filter")
        expect(page.locator("#practiceData")).to_have_js_property("open", True)
        self.assert_no_page_overflow(page)


if __name__ == "__main__":
    unittest.main()
