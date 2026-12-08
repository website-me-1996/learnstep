"""Verify linked progress against a local Workers preview with SQLite storage."""

import json
import os
import re
import unittest

from playwright.sync_api import expect, sync_playwright


class ProgressSyncBrowserTest(unittest.TestCase):
    def test_two_devices_keep_independent_drafts_and_merge_achievements(self):
        base = os.environ.get("LEARNSTEP_URL", "http://localhost:4175").rstrip("/")
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
            first = browser.new_page()
            second = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            first.goto(base + "/#settings")
            first.wait_for_function("window.getLearningResumeTrack && window.LearnStepPreferences")
            first.evaluate("""() => {
                const {growth} = window.LearnerProfiles.storageKeys();
                localStorage.setItem(growth, JSON.stringify({
                    completed: ["html:0"],
                    drafts: {"html:1": "<p>Only on this desktop</p>"}
                }));
                localStorage.setItem("learnstep-stars-v1:default", JSON.stringify(
                    [1, 2, 3, 4, 5, 6].map(n => JSON.stringify(["attempt", "html", "html:0", "step-" + n]))
                ));
              }""")
            first.locator("#syncCreate").click()
            expect(first.locator("#syncShareCode")).to_have_value(re.compile(r"LS1-[a-zA-Z0-9_-]{43}"))
            code = first.locator("#syncShareCode").input_value()

            second.goto(base + "/#settings")
            second.wait_for_function("window.getLearningResumeTrack && window.LearnStepPreferences")
            second.evaluate("""() => {
                const {growth} = window.LearnerProfiles.storageKeys();
                localStorage.setItem(growth, JSON.stringify({
                    completed: ["css:0"],
                    drafts: {"css:1": ".card {color: teal}"}
                }));
              }""")
            second.locator("#syncCode").fill(code)
            with second.expect_event("load"):
                second.locator("#syncConnect").click()
            expect(second.locator("#syncNow")).to_be_visible()
            expect(second.locator('[data-theme-option="violet"] input')).to_be_enabled()
            expect(second.locator("#siteFont option[value=plex]")).to_be_enabled()
            mobile = second.evaluate("""() => JSON.parse(localStorage.getItem(window.LearnerProfiles.storageKeys().growth))""")
            self.assertEqual(mobile["completed"], ["css:0", "html:0"])
            self.assertEqual(mobile["drafts"]["css:1"], ".card {color: teal}")
            self.assertNotIn("html:1", mobile["drafts"])

            with first.expect_event("load"):
                first.locator("#syncNow").click()
            first.wait_for_function("""() => JSON.parse(localStorage.getItem(window.LearnerProfiles.storageKeys().growth)).completed.includes("css:0")""")
            desktop = first.evaluate("""() => JSON.parse(localStorage.getItem(window.LearnerProfiles.storageKeys().growth))""")
            self.assertEqual(desktop["completed"], ["css:0", "html:0"])
            self.assertEqual(desktop["drafts"]["html:1"], "<p>Only on this desktop</p>")
            self.assertNotIn("css:1", desktop["drafts"])
            second.locator("#syncDisconnect").click()
            expect(second.locator("#syncCreate")).to_be_visible()
            self.assertEqual(second.evaluate("localStorage.getItem('learnstep-sync-code-v1:default')"), None)
            self.assertIn("html:0", json.dumps(mobile))
            browser.close()


if __name__ == "__main__":
    unittest.main()
