"""Run against a running Vite dev or preview server with Python Playwright.

    LEARNSTEP_URL=http://localhost:4173 python tests/browser/agentic_learning.py

Use CHROMIUM_PATH to select a system Chromium and LEARNSTEP_SCREENSHOTS
to save screenshots of the verified layouts.
"""

import json
import os
from pathlib import Path
import re
import shutil
import tempfile
import unittest

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("LEARNSTEP_URL", "http://localhost:4173").rstrip("/")
SCREENSHOTS = os.environ.get("LEARNSTEP_SCREENSHOTS")
TRACKS = {"html": "HTML", "css": "CSS", "js": "JavaScript", "database": "SQL"}
VIEWS = ("home", "courses", "lesson", "project", "progress", "settings", "practice", "practice-lab", "build-page")


class AgenticLearningBrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        browser_path = os.environ.get("CHROMIUM_PATH") or shutil.which("chromium")
        cls.browser = cls.playwright.chromium.launch(executable_path=browser_path)
        cls.addClassCleanup(cls.browser.close)

    def open_page(self, viewport=(1440, 900), path="/", storage=None):
        width, height = viewport
        context = self.browser.new_context(
            viewport={"width": width, "height": height},
            is_mobile=width < 600,
            has_touch=width < 600,
        )
        self.addCleanup(context.close)
        if storage:
            context.add_init_script(
                "if (window.top === window && !sessionStorage.getItem('browser-test-seeded')) {"
                f"for (const [key, value] of Object.entries({json.dumps(storage)})) "
                "localStorage.setItem(key, JSON.stringify(value));"
                "sessionStorage.setItem('browser-test-seeded', '1');}"
            )
        page = context.new_page()
        page.set_default_timeout(7000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        self.addCleanup(lambda: self.assertEqual(errors, []))
        response = page.goto(BASE_URL + path)
        self.assertEqual(response.status, 200)
        return page

    def nav(self, page, view):
        return page.locator(f'nav a[data-nav-view="{view}"]')

    def assert_view(self, page, selected, route=None):
        if route:
            expect(page).to_have_url(re.compile(f"#{route}$"))
        for view in VIEWS:
            panel = page.locator(f"#{view}[data-learning-view]")
            if view == selected:
                expect(panel).to_be_visible()
            else:
                expect(panel).to_be_hidden()

    def assert_no_page_overflow(self, page):
        # Local editor and roadmap controls may scroll within their panels.
        page.evaluate("document.fonts.ready")
        viewport, document_width = page.evaluate(
            "[document.documentElement.clientWidth, document.documentElement.scrollWidth]"
        )
        self.assertLessEqual(document_width, viewport + 1)

    def screenshot(self, page, name):
        if SCREENSHOTS:
            folder = Path(SCREENSHOTS)
            folder.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=folder / f"{name}.png", animations="disabled")

    def test_responsive_views_keyboard_and_history(self):
        for viewport in [(1440, 900), (390, 844), (320, 700)]:
            with self.subTest(viewport=viewport):
                page = self.open_page(viewport)
                self.assert_view(page, "home")
                self.assert_no_page_overflow(page)
                expect(page.locator("html")).to_have_attribute("dir", "rtl")
                continue_button = page.locator("#continue")
                expect(continue_button).to_be_in_viewport()
                self.screenshot(page, f"home-{viewport[0]}")

                utilities = page.locator("#learningUtilities")
                summary = utilities.locator("summary").first
                expect(utilities).to_have_js_property("open", False)
                summary.press("Enter")
                expect(utilities).to_have_js_property("open", True)
                expect(page.locator("#focusBtn")).to_be_visible()
                summary.press("Enter")
                expect(utilities).to_have_js_property("open", False)
                expect(page.locator("#focusBtn")).to_be_hidden()

                continue_button.press("Enter")
                self.assert_view(page, "lesson", "lesson")
                expect(self.nav(page, "lesson")).to_have_attribute("aria-current", "page")
                self.assert_no_page_overflow(page)
                self.screenshot(page, f"lesson-{viewport[0]}")

                self.nav(page, "courses").press("Enter")
                self.assert_view(page, "courses", "courses")
                self.assert_no_page_overflow(page)
                self.nav(page, "project").click()
                self.assert_view(page, "project", "project")
                self.assert_no_page_overflow(page)
                self.nav(page, "progress").click()
                self.assert_view(page, "progress", "progress")
                self.assert_no_page_overflow(page)

                page.go_back()
                self.assert_view(page, "project", "project")
                page.go_forward()
                self.assert_view(page, "progress", "progress")
                page.reload()
                self.assert_view(page, "progress", "progress")

    def test_all_six_tracks_open_and_specialized_routes_reload(self):
        page = self.open_page((390, 844), "/#courses")

        search = page.locator("#roadSearch")
        search.fill("Flexbox")
        expect(page.locator('#roadList [data-road-course="css"]').first).to_be_visible()
        page.locator("#clearRoadSearch").click()
        expect(search).to_have_value("")
        for track, name in TRACKS.items():
            page.locator(f'#courses button[data-course="{track}"]').click()
            page.locator(f'#roadList [data-road-course="{track}"]').first.click()
            self.assert_view(page, "lesson", "lesson")
            expect(page.locator("#level")).to_contain_text(name)
            expect(page.locator("#guideTitle")).not_to_be_empty()
            self.assert_no_page_overflow(page)
            self.nav(page, "courses").click()

        for track in ("angular", "csharp"):
            page.locator(f'#courses button[data-{track}-open]').click()
            self.assert_view(page, "lesson", track)
            panel = page.locator(f"#{track}CoursePanel")
            expect(panel).to_be_visible()
            expect(page.locator(f"#{track}LessonTitle")).not_to_be_empty()
            self.assert_no_page_overflow(page)
            page.go_back(wait_until="commit")
            self.assert_view(page, "courses", "courses")
            page.go_forward(wait_until="commit")
            self.assert_view(page, "lesson", track)
            page.reload()
            self.assert_view(page, "lesson", track)
            expect(panel).to_be_visible()
            expect(page.locator(f"#{track}LessonTitle")).not_to_be_empty()
            self.nav(page, "courses").click()
            self.assert_view(page, "courses", "courses")

    def test_angular_restores_the_step_and_its_file_after_reload(self):
        page = self.open_page((390, 844), "/#angular")
        expect(page.locator("#angularLessonTitle")).not_to_be_empty(timeout=20000)
        expected_file = "src/app/models/movie.model.ts"
        expect(page.locator("#angularCurrentPath")).to_have_text(expected_file)
        page.locator("#angularRun").evaluate("(button) => button.click()")
        expect(page.locator("#angularLessonFeedback")).to_contain_text("تابع لخطوة التطبيق")
        expect(page.locator("#angularNext")).to_be_disabled()

        page.evaluate("""() => {
          window.angularStepSaved = false;
          window.addEventListener('steplearn:progress-saved', () => { window.angularStepSaved = true; }, {once:true});
        }""")
        page.locator("#angularLessonDots [role='button']").nth(2).press("Enter")
        expect(page.locator("#angularLessonDots [aria-current='step']")).to_have_attribute("aria-label", re.compile("خطوة 3"))
        page.wait_for_function("window.angularStepSaved")
        page.reload()
        expect(page.locator("#angularLessonDots [aria-current='step']")).to_have_attribute("aria-label", re.compile("خطوة 3"), timeout=20000)
        expect(page.locator("#angularCurrentPath")).to_have_text(expected_file)
        self.assert_no_page_overflow(page)

    def test_legacy_project_and_lesson_progress_survive_reload(self):
        current_lesson = "html:1"
        stored_code = "<!DOCTYPE html>\n<html lang=\"ar\"><body>مسودة قديمة</body></html>"
        curriculum = json.loads((Path(__file__).resolve().parents[2] / "html-lessons.json").read_text())
        base_code = curriculum["lessons"][1]["code"]
        page = self.open_page(
            storage={
                "khotwa-v1": {
                    "course": "html",
                    "htmlLesson": 1,
                    "htmlStepVersion": 2,
                    "lessons": 7,
                    "examples": 29,
                    "statsVersion": 2,
                },
                "khotwa-growth-v1": {
                    "completed": ["html-1"],
                    "baseCodes": {current_lesson: base_code},
                    "drafts": {current_lesson: stored_code},
                    "lessonFlow": {current_lesson: {"current": 2, "unlocked": 2}},
                    "projectParts": [{"id": "legacy-part", "label": "لبنة محفوظة", "course": "html"}],
                },
            }
        )
        page.locator("#continue").click()
        expect(page.locator("#lessonDots")).to_have_attribute("aria-valuenow", "3")
        expect(page.locator("#code")).to_have_value(stored_code)
        page.reload()
        self.assert_view(page, "lesson", "lesson")
        expect(page.locator("#code")).to_have_value(stored_code)

        self.nav(page, "project").click()
        expect(page.locator("#projectParts")).to_contain_text("لبنة محفوظة")
        self.nav(page, "progress").click()
        expect(page.locator("#lessons")).to_have_text("٧")
        expect(page.locator("#examples")).to_have_text("٢٩")
        self.nav(page, "courses").click()
        expect(page.locator('#roadList [data-road-course="html"][data-road-index="0"]')).to_contain_text("مهارة مكتملة")

    def test_editor_layout_control_preserves_choice(self):
        page = self.open_page(path="/#lesson")
        tool_menu = page.locator("details").filter(has=page.locator("#layoutToggleBtn"))
        button = page.locator("#layoutToggleBtn")
        expect(button).to_be_hidden()
        tool_menu.locator("summary").click()
        button.click()
        expect(page.locator(".editor-preview-split")).to_have_attribute("data-layout-orientation", "stacked")
        page.reload()
        self.assert_view(page, "lesson", "lesson")
        expect(page.locator(".editor-preview-split")).to_have_attribute("data-layout-orientation", "stacked")

    def test_native_answer_check_and_agent_guided_retry(self):
        page = self.open_page()
        page.locator("#continue").click()
        agent = page.locator('[data-learning-agent="web"]')
        expect(agent.locator("[data-agent-approach]")).not_to_be_empty()

        run = page.locator("#run")
        code = page.locator("#code")
        progress = page.locator("#lessonDots")
        run.click()
        expect(progress).to_have_attribute("aria-valuenow", "2")

        code.fill("<body>محاولة</body>")
        run.click()
        expect(progress).to_have_attribute("aria-valuenow", "2")
        feedback = agent.locator("[data-agent-feedback]")
        expect(feedback).to_be_visible()
        expect(feedback).not_to_be_empty()
        expect(feedback).not_to_contain_text("<!DOCTYPE html>")
        expect(feedback).to_contain_text("السطر")
        expect(feedback).to_contain_text("<body>")
        code.fill("<!DOCTYPE html>")
        expect(feedback).not_to_contain_text("<body>")

        run.click()
        expect(progress).to_have_attribute("aria-valuenow", "3")
        page.reload()
        expect(progress).to_have_attribute("aria-valuenow", "3")

    def test_learner_profiles_keep_coaching_and_progress_separate(self):
        page = self.open_page(path="/#lesson")
        progress = page.locator("#lessonDots")
        profile = page.locator("#learnerProfileButton")
        agent = page.locator('[data-learning-agent="web"]')
        feedback = agent.locator("[data-agent-feedback]")
        run = page.locator("#run")
        code = page.locator("#code")

        run.click()
        expect(progress).to_have_attribute("aria-valuenow", "2")
        code.fill("<body>محاولة المتعلم الأول</body>")
        run.click()
        expect(feedback).to_be_visible()
        default_feedback = feedback.text_content()

        profile.click()
        page.locator("#learnerNameInput").fill("متعلم إضافي")
        page.locator('#learnerCreateForm button[type="submit"]').click()
        expect(profile).to_contain_text("متعلم إضافي")
        expect(progress).to_have_attribute("aria-valuenow", "1")
        run.click()
        expect(progress).to_have_attribute("aria-valuenow", "2")
        expect(feedback).to_be_hidden()
        code.fill("")
        run.click()
        expect(feedback).to_be_visible()
        expect(feedback).not_to_have_text(default_feedback)

        profile.click()
        page.locator(".learner-profile-row").filter(has_text="المتعلم الحالي").locator("button").click()
        expect(profile).to_contain_text("المتعلم الحالي")
        expect(progress).to_have_attribute("aria-valuenow", "2")
        expect(feedback).to_have_text(default_feedback)

    def test_local_model_replaces_the_failed_attempt_hint_without_advancing(self):
        page = self.open_page()
        worker_requests = []
        external_requests = []
        page.on("request", lambda request: external_requests.append(request.url)
                if not request.url.startswith(BASE_URL) and not request.url.startswith(("data:", "blob:"))
                else None)

        def serve_worker(route):
            worker_requests.append(route.request.url)
            route.fulfill(
                content_type="text/javascript",
                headers={"Cross-Origin-Embedder-Policy": "credentialless"},
                body="""
                    self.onmessage = ({ data }) => {
                        const { id, assessment } = data;
                        if (!assessment) return self.postMessage({ id, choice: null });
                        const receivedDraft = assessment.excerpt.includes('draft-held-on-device');
                        self.postMessage(receivedDraft ? { id, choice: 1 } : { id, failed: true });
                    };
                """,
            )

        page.context.route(re.compile(r"/local-tutor-worker(?:-[\w-]+)?\.js(?:\?.*)?$"), serve_worker)
        page.locator("#continue").click()
        run = page.locator("#run")
        code = page.locator("#code")
        progress = page.locator("#lessonDots")
        agent = page.locator('[data-learning-agent="web"]')
        feedback = agent.locator("[data-agent-feedback]")

        run.click()
        expect(progress).to_have_attribute("aria-valuenow", "2")
        code.fill("<body>draft-held-on-device</body>")
        run.click()
        expect(feedback).to_be_visible()
        expect(feedback).not_to_contain_text("تلميح النموذج المحلي")
        self.assertEqual(worker_requests, [])

        toggle = page.locator("#localTutorToggle")
        toggle.click()
        page.locator("#localTutorAction").click()
        expect(page.locator("#localTutorStatus")).to_contain_text("جاهز")
        page.keyboard.press("Escape")
        run.click()
        expect(feedback).to_contain_text("تلميح النموذج المحلي")
        expect(feedback).to_contain_text("draft-held-on-device")
        expect(feedback).to_contain_text("إعلان نوع المستند")
        expect(progress).to_have_attribute("aria-valuenow", "2")
        self.assertEqual(len(worker_requests), 1)
        self.assertEqual(external_requests, [])

        toggle.click()
        page.locator("#localTutorAction").click()
        page.keyboard.press("Escape")
        expect(feedback).not_to_contain_text("تلميح النموذج المحلي")
        code.fill("<!DOCTYPE html>")
        run.click()
        expect(progress).to_have_attribute("aria-valuenow", "3")

    def test_arabic_idea_guidance_isolates_latin_and_keeps_code_ltr(self):
        page = self.open_page(viewport=(390, 844), path="/#lesson")
        page.locator(".lesson-tools > summary").click()
        page.locator("#tinkerModeBtn").click()
        field = page.locator("#tinkerIdeaInput")
        expect(field).to_have_attribute("dir", "auto")
        field.fill("جرّب JavaScript ثم شغّل المثال")
        page.locator("#tinkerIdeaForm button").click()
        self.nav(page, "project").click()
        item = page.locator("#projectIdeaList .idea-queue-item").filter(has_text="JavaScript")
        details = item.locator("xpath=ancestor::details").first
        if details.count() and not details.evaluate("(node) => node.open"):
            details.locator("summary").first.click()
        expect(item.locator('bdi[dir="ltr"]')).to_have_text("JavaScript")
        item.locator("[data-open-idea]").click()
        expect(page.locator("#hint bdi[dir=ltr]")).to_have_text("JavaScript")
        expect(page.locator("#code")).to_have_attribute("dir", "ltr")
        self.assert_no_page_overflow(page)

    def test_local_model_teaches_before_and_after_execution_and_reviews_actual_attempts(self):
        page = self.open_page((390, 844), "/#courses")
        page.context.route(re.compile(r"/local-tutor-worker(?:-[\w-]+)?\.js(?:\?.*)?$"), lambda route: route.fulfill(
            content_type="text/javascript",
            headers={"Cross-Origin-Embedder-Policy": "credentialless"},
            body="""
              self.onmessage = ({ data }) => {
                if (data.cancel !== undefined) return;
                const {id, assessment, compose} = data;
                if (!assessment) return self.postMessage({id, choice: null});
                if (compose) self.postMessage({id, choice: 1, partial: true});
                self.postMessage({id, choice: 1, text: 'Not Arabic'});
              };
            """,
        ))
        page.locator('#courses button[data-course="js"]').click()
        page.locator('#roadList [data-road-course="js"]').first.click()
        page.locator("#localTutorToggle").click()
        page.locator("#localTutorAction").click()
        expect(page.locator("#localTutorStatus")).to_contain_text("جاهز")
        page.keyboard.press("Escape")
        agent = page.locator('[data-learning-agent="web"]')
        agent.locator("[data-agent-hint]").click()
        expect(agent.locator("[data-agent-feedback]")).to_contain_text("تلميح النموذج المحلي")
        page.locator("#run").click()
        benefit = page.locator("#stepBenefit")
        expect(benefit).to_be_visible()
        expect(benefit.locator("pre code")).to_contain_text("console.log(price)")
        expect(benefit).to_contain_text("شرح اختار أسلوبه النموذج المحلي")
        benefit.get_by_role("button", name="توضيح أكثر").click()
        expect(benefit.locator(".local-teaching-detail")).to_contain_text("جرّب الآن")
        expect(benefit.locator(".local-teaching-detail")).to_contain_text("توضيح اختاره النموذج المحلي")

        self.nav(page, "courses").click()
        page.locator('#courses button[data-course="html"]').click()
        page.locator('#roadList [data-road-course="html"]').first.click()
        editor_tab = page.locator('.mobile-tab-btn[data-tab="editor"]')
        editor_tab.click()
        page.locator("#run").click()
        editor_tab.click()
        page.locator("#code").fill("<body>wrong</body>")
        page.locator("#run").click()
        editor_tab.click()
        page.locator("#code").fill("<!DOCTYPE html>")
        page.locator("#run").click()
        expect(page.locator("#lessonDots")).to_have_attribute("aria-valuenow", "3")
        self.nav(page, "progress").click()
        weekly = page.locator("#weeklyCoach")
        expect(weekly).to_contain_text("تدريبك آخر ٧ أيام")
        expect(weekly).to_contain_text("المحاولات ٢")
        expect(weekly).to_contain_text("الخطوات الناجحة ١")
        expect(weekly).to_contain_text("النموذج المحلي اختار التدريب وفق سجلّك الفعلي")
        expect(weekly).to_contain_text("غير كافية")
        expect(weekly.get_by_role("button", name="افتح الدرس للمراجعة ←")).to_be_visible()
        self.assert_no_page_overflow(page)
        page.reload()
        expect(page.locator("#weeklyCoach")).to_contain_text("المحاولات ٢")

    def test_appearance_and_language_settings_on_a_small_phone(self):
        page = self.open_page((320, 740))
        first = page.locator('nav a[data-nav-view]').first
        expect(first).to_have_attribute("href", "#progress")
        expect(first.locator("svg")).to_be_visible()
        expect(page.locator("#home > .learner-status-link")).to_be_visible()
        page.locator("#siteSettingsLink").click()
        self.assert_view(page, "settings", "settings")
        expect(page.locator("#settingsViewTitle")).to_have_text("إعدادات الموقع")
        expect(page.locator('#siteThemeChoices input:enabled')).to_have_count(3)
        expect(page.locator('#siteThemeChoices [data-locked="true"]')).to_have_count(3)
        expect(page.locator('#siteFont option:enabled')).to_have_count(3)
        expect(page.locator('#siteFontUnlocks svg')).to_have_count(2)
        page.locator('[data-theme-option="emerald"]').click()
        expect(page.locator("html")).to_have_attribute("data-theme", "emerald")
        self.assertIn("blur(", page.locator(".settings-panel").first.evaluate("el=>getComputedStyle(el).backdropFilter"))
        page.locator("#siteFont").select_option("noto")
        page.locator("#siteFontSize").select_option("extra-large")
        page.locator("#siteLineSpacing").select_option("roomy")
        expect(page.locator("html")).to_have_attribute("data-site-spacing", "roomy")
        self.assertIn("Noto Sans Arabic", page.locator("body").evaluate("el=>getComputedStyle(el).fontFamily"))
        self.assertEqual(page.locator("html").evaluate("el=>getComputedStyle(el).fontSize"), "20px")
        self.assert_no_page_overflow(page)
        self.screenshot(page, "settings-emerald-mobile")
        page.locator("#siteLanguageToggle").click()
        expect(page.locator("#settingsViewTitle")).to_have_text("Site settings")
        expect(page.locator("html")).to_have_attribute("dir", "ltr")
        expect(first).to_have_text("My progress")
        expect(page.locator("html")).to_have_attribute("data-theme", "emerald")
        expect(page.locator("#siteFontSize")).to_have_value("extra-large")
        self.assert_no_page_overflow(page)
        self.nav(page, "progress").click()
        expect(page.locator("#progressViewTitle")).to_have_text("Learner status")
        expect(page.locator("#learnerEvaluations #weeklyCoach")).to_contain_text("Your last 7 days of practice")
        expect(page.locator("#project #weeklyCoach")).to_have_count(0)
        self.nav(page, "lesson").click()
        expect(page.locator("#lessonViewTitle")).to_have_text("Lessons")
        expect(page.locator("#englishLessonNotice")).to_be_hidden()
        expect(page.locator("#guideCopy")).to_contain_text("HTML tags describe each part")
        expect(page.locator("#run")).to_have_text("Run code")
        expect(page.locator("#code")).to_have_attribute("dir", "ltr")
        self.nav(page, "home").click()
        expect(page.locator("#localTutorToggle")).to_have_accessible_name("Download model")
        expect(page.locator("#localTutorToggle + #siteLanguageToggle")).to_be_visible()
        self.assert_no_page_overflow(page)
        page.locator("#siteSettingsLink").click()
        page.locator("#resetSitePreferences").click()
        expect(page.locator("#settingsViewTitle")).to_have_text("إعدادات الموقع")
        expect(page.locator("html")).to_have_attribute("dir", "rtl")
        expect(page.locator("html")).to_have_attribute("data-theme", "classic")
        expect(page.locator("#siteFontSize")).to_have_value("normal")

    def test_local_coach_ring_moves_only_before_readiness(self):
        page = self.open_page((320, 740), path="/#lesson")
        requests = []

        def serve_worker(route):
            requests.append(route.request.url)
            route.fulfill(
                content_type="text/javascript",
                headers={"Cross-Origin-Embedder-Policy": "credentialless"},
                body="""
                    self.onmessage = ({ data }) => {
                      self.postMessage({ progress: 42 });
                      setTimeout(() => self.postMessage({ id: data.id, choice: null }), 850);
                    };
                """,
            )

        page.context.route(re.compile(r"/local-tutor-worker(?:-[\w-]+)?\.js(?:\?.*)?$"), serve_worker)
        trigger = page.locator("#localTutorToggle")
        ring = trigger.locator(".local-tutor-ring")
        dialog = page.locator("#localTutorDialog")
        expect(trigger).to_have_attribute("data-tutor-state", "off")
        expect(ring).to_have_css("animation-name", "local-tutor-ring-spin")
        initial_color = trigger.evaluate("button => getComputedStyle(button).color")
        page.emulate_media(reduced_motion="reduce")
        expect(ring).to_have_css("animation-name", "none")
        page.emulate_media(reduced_motion="no-preference")
        trigger.click()
        expect(dialog).to_be_visible()
        expect(page.locator("#localTutorStatus")).to_contain_text("١٦٠")
        self.assertEqual(requests, [])
        page.locator("#localTutorAction").click()
        expect(trigger).to_have_attribute("data-tutor-state", "loading")
        expect(page.locator("#localTutorDownload")).to_have_attribute("value", "42")
        expect(trigger).to_have_attribute("data-tutor-state", "ready")
        expect(ring).to_have_css("animation-name", "none")
        expect(trigger).to_have_attribute("data-tutor-ready", "true")
        self.assertNotEqual(trigger.evaluate("button => getComputedStyle(button).color"), initial_color)
        self.assertEqual(len(requests), 1)
        page.keyboard.press("Escape")
        self.assert_view(page, "lesson", "lesson")
        self.assert_no_page_overflow(page)
        self.screenshot(page, "local-coach-ready-small-mobile")
        page.reload()
        expect(trigger).to_have_attribute("data-tutor-state", "standby")
        expect(trigger).to_have_attribute("data-tutor-ready", "true")
        expect(ring).to_have_css("animation-name", "none")

    def test_correct_answer_earns_a_star_and_respects_success_sound(self):
        page = self.open_page(path="/#lesson")
        page.context.add_init_script("""
          window.testNotes = [];
          const Audio = window.AudioContext;
          if (Audio) {
            const original = Audio.prototype.createOscillator;
            Audio.prototype.createOscillator = function() {
              const oscillator = original.call(this);
              const start = oscillator.start.bind(oscillator);
              oscillator.start = (...args) => { window.testNotes.push(oscillator.frequency.value); start(...args); };
              return oscillator;
            };
          }
        """)
        page.reload()
        run, code = page.locator("#run"), page.locator("#code")
        expect(run.locator("svg.site-icon")).to_be_visible()
        dots = page.locator("#lessonDots")
        run.click()
        expect(dots).to_have_attribute("aria-valuenow", "2")
        code.fill("<body>Try ⭐</body>")
        expect(code).to_have_value("<body>Try ⭐</body>")
        run.click()
        expect(page.locator("#progress [data-star-count]")).to_have_text("٠")
        expect(dots).to_have_attribute("aria-valuenow", "2")
        code.fill("<!DOCTYPE html>")
        run.click()
        expect(page.locator("#rewardToast")).to_have_class("reward-toast is-visible")
        expect(page.locator("#progress [data-star-count]")).to_have_text("١")
        expect(dots).to_have_attribute("aria-valuenow", "3")
        page.wait_for_function("[523,659,784].every(n=>testNotes.some(f=>Math.round(f)===n))")
        page.locator("#siteSettingsLink").click()
        page.locator("#siteSuccessSound").uncheck()
        page.locator("#previewSuccessSound").click()
        expect(page.locator("#sitePreferencesStatus")).to_contain_text("فعّل صوت التشجيع")
        before = page.evaluate("testNotes.length")
        self.nav(page, "lesson").click()
        snippet = page.locator(".lesson-target pre.lesson-code").text_content()
        code.fill("<!DOCTYPE html>\n" + snippet)
        run.click()
        expect(dots).to_have_attribute("aria-valuenow", "4")
        expect(page.locator("#progress [data-star-count]")).to_have_text("٢")
        self.assertEqual(page.evaluate("testNotes.length"), before)
        self.nav(page, "progress").click()
        page.reload()
        expect(page.locator("#progress [data-star-count]")).to_have_text("٢")

    def test_csharp_trace_keeps_its_native_completion_gate(self):
        page = self.open_page(path="/#csharp")
        self.assert_view(page, "lesson", "csharp")
        step_count = page.locator("#csharpStepCount")
        next_step = page.locator("#csharpNext")
        expect(next_step).to_be_enabled()
        next_step.click()
        expect(next_step).to_be_disabled()
        page.locator("#csharpStepRun").click()
        expect(next_step).to_be_enabled()
        next_step.click()
        expect(step_count).to_contain_text("خطوة ٣")

        agent = page.locator('[data-learning-agent="csharp"]')
        expect(agent.locator("[data-agent-approach]")).not_to_be_empty()
        code = page.locator("#csharpCode")
        run = page.locator("#csharpRun")
        code.fill('Console.WriteLine("محاولة");')
        run.click()
        expect(agent.locator("[data-agent-feedback]")).to_be_visible()
        expect(next_step).to_be_disabled()
        code.fill('Console.WriteLine("بدأت");')
        run.click()
        expect(next_step).to_be_enabled()
        expect(page.locator("#csharpOutput")).to_contain_text("بدأت")
        next_step.click()
        expect(step_count).to_contain_text("خطوة ٤")
        page.reload()
        expect(step_count).to_contain_text("خطوة ٤")

    def test_model_and_peer_requests_require_explicit_actions(self):
        page = self.open_page(path="/#lesson")
        model_calls = []
        peer_calls = []
        model_key = "model-test-key"
        private_draft = "LearnerDraftForThisBrowserOnly"
        reply = "راقب أثر التعديل الصغير قبل تغيير سطر آخر."
        headers = {"Access-Control-Allow-Origin": "*"}

        def model_response(route):
            model_calls.append(route.request)
            route.fulfill(
                json={"choices": [{"message": {"content": reply}}]}, headers=headers
            )

        manifest = {"networks": [{"name": "guide", "front_man": "guide", "hocon": "guide.json"}]}
        graph = {"tools": [{
            "name": "guide",
            "instructions": "Answer in Arabic.",
            "function": {"description": "Explain one concept."},
            "tools": [],
        }]}

        def peer_response(route):
            peer_calls.append(route.request)
            result = manifest if route.request.url.endswith("/agent-manifest.json") else graph
            route.fulfill(json=result, headers=headers)

        page.route("https://provider.example/v1/chat/completions", model_response)
        page.route("https://peer.example/**", peer_response)
        agent = page.locator('[data-learning-agent="web"]')
        page.locator("#code").fill(f"<h1>{private_draft}</h1>")
        agent.locator("[data-agent-support] > summary").click()
        action = agent.locator("[data-agent-model]")
        expect(action).to_be_hidden()

        page.locator("#siteSettingsLink").click()
        page.locator("#siteModelSettings").click()
        expect(page.locator("#oaw-dialog")).to_be_visible()
        page.locator("#oaw-model-router").fill("https://provider.example/v1")
        page.locator("#oaw-model-name").fill("test-model")
        page.locator("#oaw-model-key").fill(model_key)
        page.locator("#oaw-model-save").click()
        expect(page.locator("#oaw-model-status")).to_contain_text("test-model")
        expect(page.locator("#oaw-model-key")).to_have_value("")
        self.assertNotIn(model_key, page.evaluate("JSON.stringify(localStorage) + JSON.stringify(sessionStorage)"))
        self.assertEqual(model_calls, [])

        page.locator("#oaw-peer-settings > summary").click()
        page.locator("#oaw-peer-url").fill("https://peer.example/guide")
        page.locator("#oaw-peer-request").fill("اشرح دور عنوان الصفحة")
        peer_run = page.locator("#oaw-peer-run")
        peer_run.click()
        consent = page.locator("#oaw-consent")
        expect(consent).to_be_visible()
        expect(page.locator("#oaw-consent-origin")).to_have_text("https://peer.example")
        self.assertEqual(peer_calls, [])
        page.locator("#oaw-consent-deny").click()
        expect(peer_run).to_be_enabled()
        self.assertEqual(peer_calls, [])
        self.assertEqual(model_calls, [])

        peer_run.click()
        expect(page.locator("#oaw-consent-purpose")).to_contain_text("دليل الوكلاء")
        page.locator("#oaw-consent-allow").click()
        expect(page.locator("#oaw-consent-purpose")).to_contain_text("تعريف شبكة الوكلاء")
        self.assertEqual(len(peer_calls), 1)
        page.locator("#oaw-consent-allow").click()
        expect(page.locator("#oaw-peer-result")).to_have_text(reply)
        self.assertEqual(len(peer_calls), 2)
        for request in peer_calls:
            self.assertIsNone(request.header_value("authorization"))
            self.assertIsNone(request.post_data)

        page.locator("#oaw-close").click()
        self.nav(page, "lesson").click()
        expect(action).to_be_visible()
        action.click()
        expect(agent.locator("[data-agent-model-output]")).to_have_text(reply)
        self.assertEqual(len(model_calls), 2)
        for request in model_calls:
            self.assertEqual(request.header_value("authorization"), f"Bearer {model_key}")
            self.assertNotIn(private_draft, request.post_data)
            self.assertNotIn(model_key, request.post_data)

        page.reload()
        expect(action).to_be_hidden()

    def test_guided_web_build_uses_the_same_page_from_outline_to_download(self):
        page = self.open_page((320, 740))
        page.locator("#home a[href='#practice']").click()
        page.locator("#practiceList a[href='#build-page']").click()
        expect(page).to_have_url(re.compile(r"#build-page$"))
        expect(self.nav(page, "practice")).to_have_attribute("aria-current", "page")
        expect(page.locator("#guidedSketch")).to_be_visible()
        expect(page.locator("#guidedForm")).to_be_hidden()
        options = page.locator("#guidedOptions button")
        next_step = page.locator("#guidedNext")
        editor = page.locator("#guidedCode")
        preview = page.frame_locator("#guidedPreview")

        def run(code):
            editor.fill(code)
            page.locator("#guidedCheck").click()

        options.nth(1).click()
        expect(page.locator("#guidedStatus")).to_contain_text("دعوة لإيه")
        expect(next_step).to_be_hidden()
        options.nth(0).click()
        next_step.click()
        run('<main class="invite"></main>')
        next_step.click()
        run('<h1 style="color: red">ورشة البرمجة</h1>')
        expect(next_step).to_be_hidden()
        run("<h1>ورشة البرمجة</h1>")
        expect(preview.locator("h1")).to_have_text("ورشة البرمجة")
        expect(preview.locator("head style")).to_have_count(0)
        next_step.click()
        run("<p>الجمعة والسبت</p>")
        next_step.click()
        run("<button id='details-button'>التفاصيل</button>")
        next_step.click()
        run('<p id="details-message"></p>')
        next_step.click()
        expect(page.locator("#guidedForm")).to_be_hidden()
        expect(page.locator("#guidedMeasure")).to_be_visible()
        initial_width = preview.locator("main").evaluate("(el) => el.getBoundingClientRect().width")
        options.nth(0).click()
        expect(page.locator("#guidedForm")).to_be_hidden()
        options.nth(1).click()
        run("font-size: 80%;")
        expect(next_step).to_be_hidden()
        run("max-width: 80%;")
        expect(page.locator("#guidedCompare")).to_be_visible()
        expect(preview.locator("main")).to_have_css("max-width", "80%")
        narrower_width = preview.locator("main").evaluate("(el) => el.getBoundingClientRect().width")
        self.assertLess(narrower_width, initial_width)
        page.locator("[data-guided-compare='before']").click()
        expect(preview.locator("main")).to_have_css("max-width", "none")
        page.locator("[data-guided-compare='after']").click()
        expect(preview.locator("main")).to_have_css("max-width", "80%")
        next_step.click()
        options.nth(0).click()
        run("margin-inline: auto")
        expect(preview.locator("main")).to_have_css("margin-inline-start", re.compile(r"^[1-9][\d.]*px$"))
        next_step.click()
        run("box-sizing: border-box;")
        next_step.click()
        options.nth(1).click()
        run("padding: 18px;")
        next_step.click()
        run("background-color: #efe;")
        next_step.click()
        run("padding: 18px;")
        expect(next_step).to_be_hidden()
        run("padding: 14px;")
        expect(preview.locator("main")).to_have_css("padding", "14px")
        page.locator("[data-guided-compare='before']").click()
        expect(preview.locator("main")).to_have_css("padding", "18px")
        next_step.click()
        run('const button = document.getElementById("details-button");')
        next_step.click()
        run('const message = document.querySelector("#details-message");')
        next_step.click()
        run('button.addEventListener("click", () => {});')
        next_step.click()
        run('message.textContent = "قاعة <أ>";')
        next_step.click()
        page.reload()
        expect(next_step).to_be_hidden()
        expect(preview.locator("#details-message")).to_be_empty()
        preview.get_by_role("button", name="التفاصيل").click()
        expect(preview.locator("#details-message")).to_have_text("قاعة <أ>")
        next_step.click()
        expect(page.locator("#guidedStepTitle")).to_have_text("صفحة الدعوة جاهزة")
        expect(page.locator("#home [data-star-count]")).to_have_text("١")
        self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"))
        with page.expect_download() as saved:
            page.locator("#guidedDownload").click()
        downloaded = saved.value
        self.assertEqual(downloaded.suggested_filename, "learn-step-invitation.html")
        exported = Path(downloaded.path()).read_text()
        self.assertIn('<html lang="ar" dir="rtl">', exported)
        self.assertIn("padding: 14px;", exported)
        self.assertNotIn("postMessage", exported)
        with tempfile.TemporaryDirectory() as directory:
            exported_file = Path(directory) / downloaded.suggested_filename
            downloaded.save_as(exported_file)
            standalone = page.context.new_page()
            standalone.set_default_timeout(7000)
            standalone.goto(exported_file.as_uri())
            standalone.get_by_role("button", name="التفاصيل").click()
            expect(standalone.locator("#details-message")).to_have_text("قاعة <أ>")
            standalone.close()

    def test_guided_web_resumes_a_profile_draft_and_switches_language(self):
        page = self.open_page(path="/#build-page")
        page.locator("#guidedOptions button").first.click()
        page.locator("#guidedNext").click()
        draft = '<main class="invite">'
        page.locator("#guidedCode").fill(draft)
        page.locator("#siteLanguageToggle").click()
        expect(page.locator("html")).to_have_attribute("dir", "ltr")
        expect(page.locator("#guidedBuildTitle")).to_have_text("Build a page from scratch")
        expect(page.locator("#guidedCount")).to_have_text("Step 2 of 17")
        expect(page.locator("#guidedCode")).to_have_value(draft)
        expect(page.locator("#guidedCode")).to_have_attribute("dir", "ltr")
        page.evaluate("window.LearnerProfiles.create('Second learner')")
        page.reload()
        expect(page.locator("#guidedCount")).to_have_text("Step 1 of 17")
        expect(page.locator("#guidedForm")).to_be_hidden()
        page.evaluate("window.LearnerProfiles.activate('default')")
        page.reload()
        expect(page.locator("#guidedCode")).to_have_value(draft)

    def test_practice_catalog_separates_tracks_and_translates_on_mobile(self):
        page = self.open_page((320, 740), "/#practice")
        expect(self.nav(page, "practice")).to_have_attribute("aria-current", "page")
        for track in ("web", "sql", "csharp", "angular", "combined"):
            page.locator(f'#practiceTracks a[href="#practice/{track}"]').click()
            expect(page.locator("#practiceList > li")).to_have_count(70)
            self.assert_no_page_overflow(page)
        page.locator("#siteLanguageToggle").click()
        expect(page.locator("#practiceTitle")).to_have_text("Practical exercises")
        expect(page.locator("#practiceTrackTitle")).to_have_text("C# + SQL")
        expect(page.locator("html")).to_have_attribute("dir", "ltr")
        self.assert_no_page_overflow(page)

    def test_practice_web_uses_the_learners_html_and_compares_measured_style(self):
        page = self.open_page((390, 844), "/#practice/web/reading-card")
        self.assert_view(page, "practice-lab", "practice/web/reading-card")
        editor = page.locator("#practiceCode")
        run = page.locator("#practiceRun")
        next_step = page.locator("#practiceNext")
        page.locator("#practiceOptions button").nth(1).click()
        next_step.click()
        editor.fill("<h2>كتاب جديد</h2>")
        run.click()
        next_step.click()
        editor.fill("<p>هنا نص قصير للتجربة.</p>")
        run.click()
        next_step.click()
        preview = page.frame_locator("#practiceFrame")
        expect(preview.locator("h2")).to_have_text("كتاب جديد")
        editor.fill("line-height: 1.75;")
        run.click()
        expect(preview.locator("p")).to_have_css("line-height", "28px")
        expect(page.locator("#practiceMeasure")).to_contain_text("28px")
        page.locator("[data-practice-compare='before']").click()
        expect(preview.locator("p")).to_have_css("line-height", "normal")
        next_step.click()
        expect(page.locator("#practiceNextLab")).to_have_attribute("href", "#practice/web/form-label")
        self.nav(page, "practice").click()
        expect(page.locator("#practiceList a[href$='/reading-card']")).to_contain_text("تم")

    def test_study_guide_and_local_choices_do_not_start_downloads(self):
        page = self.open_page((390, 844), "/#settings")
        requests = []
        page.on("request", lambda request: requests.append(request.url) if "huggingface.co" in request.url else None)
        page.locator('[data-setting="coachPanel"]').click()
        page.locator("#coachSettings").click()
        page.locator("#modelChoice").select_option("balanced")
        expect(page.locator("#localTutorStatus")).to_contain_text("٥٢٥")
        page.keyboard.press("Escape")
        page.reload()
        expect(page.locator("#modelChoice")).to_have_value("balanced")
        self.assertEqual(requests, [])
        page.goto(BASE_URL + "/#practice/web/faq")
        page.locator("#learningUtilities > summary").click()
        expect(page.locator("#studyTask")).to_have_text(page.locator("#practiceTask").inner_text())
        page.locator("#studyGo").click()
        expect(page.locator("#learningUtilities")).to_have_js_property("open", False)
        self.assert_no_page_overflow(page)

    def test_studio_uses_real_breakpoints_without_reloading_preview(self):
        page = self.open_page(path="/#lesson")
        page.locator(".lesson-tools > summary").click()
        page.locator("#tinkerModeBtn").click()
        page.locator("#expandCode").click()
        editor = page.locator("#code")
        editor.fill('<style>main{display:flex}@media(max-width:600px){main{flex-direction:column}}</style>'
                    '<main><button>A</button><input></main>')
        page.keyboard.press("Escape")
        frame = page.frame_locator("#preview")
        row = frame.locator("main")
        page.locator("#expandResult").click()
        expect(row).to_have_css("flex-direction", "row")
        frame.locator("input").fill("keep me")
        for width, direction in [(600, "column"), (601, "row"), (1440, "row")]:
            page.locator("#viewportPixels").fill(str(width))
            expect(row).to_have_css("flex-direction", direction)
            expect(page.locator("#preview")).to_have_css("width", f"{width}px")
        page.locator('[data-preview-size="mobile"].preview-device-btn').click()
        expect(row).to_have_css("flex-direction", "column")
        page.locator("#expandResult").click()
        expect(frame.locator("input")).to_have_value("keep me")
        expect(editor).to_have_value(re.compile("display:flex"))
        self.assert_no_page_overflow(page)

    def test_practice_html_accepts_safe_class_and_rejects_missing_close(self):
        page = self.open_page((390, 844), "/#practice/web/faq")
        editor = page.locator("#practiceCode")
        run = page.locator("#practiceRun")
        next_step = page.locator("#practiceNext")
        page.locator("#practiceOptions button").nth(1).click()
        next_step.click()
        editor.fill('<button id="question" onclick="alert(1)">س؟</button>')
        run.click()
        expect(next_step).to_be_hidden()
        expect(page.locator("#practiceFeedback")).to_contain_text("onclick")
        editor.fill('<button id="question" class="question">س؟</button>')
        run.click()
        expect(next_step).to_be_visible()
        expect(page.frame_locator("#practiceFrame").locator("#question")).to_have_class("question")
        page.reload()
        expect(page.frame_locator("#practiceFrame").locator("#question")).to_have_class("question")
        page.goto(BASE_URL + "/#practice/web/html-heading")
        page.locator("#practiceOptions button").nth(0).click()
        next_step.click()
        editor.fill("<h1>Workshop")
        run.click()
        expect(next_step).to_be_hidden()
        expect(page.locator("#practiceFeedback")).to_contain_text("</h1>")
        page.locator("#practiceHint > summary").click()
        expect(page.locator("#practiceHintText")).to_contain_text("</h1>")
        editor.fill('<h1 class="heading">Workshop</h1>')
        run.click()
        expect(next_step).to_be_visible()

    def test_practice_sql_runs_queries_and_restores_a_draft(self):
        page = self.open_page((390, 844), "/#practice/sql/student-filter")
        editor = page.locator("#practiceCode")
        run = page.locator("#practiceRun")
        next_step = page.locator("#practiceNext")
        page.locator("#practiceOptions button").nth(1).click()
        next_step.click()
        editor.fill("SELECT Name FROM Students;")
        run.click()
        expect(page.locator("#practiceFeedback")).to_have_attribute("data-kind", "retry")
        expect(page.locator("#practiceFeedback")).to_contain_text("راجع الأعمدة بعد SELECT")
        expect(next_step).to_be_hidden()
        editor.fill("SELECT Name, Score FROM Students;")
        run.click()
        expect(page.locator("#practiceVisual tbody tr")).to_have_count(6)
        next_step.click()
        draft = "SELECT Name, Score FROM Students WHERE Score >= 80;"
        editor.fill(draft)
        page.reload()
        expect(editor).to_have_value(draft)
        run.click()
        expect(page.locator("#practiceVisual tbody tr")).to_have_count(4)
        expect(page.locator("#practiceVisual")).to_contain_text("Hana")
        page.locator("[data-practice-compare='before']").click()
        expect(page.locator("#practiceVisual tbody tr")).to_have_count(6)
        self.assert_no_page_overflow(page)

    def test_practice_combines_actual_csharp_and_parameterized_sql(self):
        page = self.open_page((390, 844), "/#practice/combined/workshop-registration")
        next_step = page.locator("#practiceNext")
        editor = page.locator("#practiceCode")
        run = page.locator("#practiceRun")
        page.locator("#practiceOptions button").first.click()
        next_step.click()
        editor.fill("INSERT INTO Registrations (Name) VALUES (@name);")
        run.click()
        next_step.click()
        editor.fill("Console.WriteLine(guest);")
        run.click()
        expect(page.locator("#practiceFeedback")).to_have_attribute("data-kind", "retry", timeout=95000)
        expect(page.locator("#practiceFeedback")).to_contain_text("أول اختلاف في سطر الناتج")
        expect(next_step).to_be_hidden()
        editor.fill("Console.WriteLine(guest.Trim());")
        run.click()
        expect(next_step).to_be_visible(timeout=95000)
        expect(page.locator("#practiceVisual tbody tr")).to_have_count(3)
        expect(page.locator("#practiceVisual tbody tr").last).to_contain_text("Hana")
        next_step.click()
        expect(page.locator("#practiceStepCount")).to_have_text("اكتمل التمرين")

    def test_external_settings_can_run_the_site_network_and_a_grounded_action(self):
        page = self.open_page((390, 844), "/#settings")
        calls = []

        def provider(route):
            body = route.request.post_data_json
            calls.append(body)
            tools = [entry["function"]["name"] for entry in body.get("tools", [])]
            if tools and not any(entry["role"] == "tool" for entry in body["messages"]):
                self.assertIn("website_learning_context", tools)
                self.assertIn("exercise", tools)
                response = {"tool_calls": [
                    {"id": "context", "type": "function",
                     "function": {"name": "website_learning_context", "arguments": "{}"}},
                    {"id": "exercise", "type": "function",
                     "function": {"name": "exercise", "arguments": '{"request":"HTML practice"}'}}
                ]}
            elif any(entry["role"] == "tool" for entry in body["messages"]):
                messages = [entry["content"] for entry in body["messages"] if entry["role"] == "tool"]
                self.assertTrue(any("Angular" in result for result in messages))
                response = {"content": "غيّر عنوانًا واحدًا وشاهد المعاينة."}
            else:
                response = {"content": "درّب المتعلّم على عنوان واحد."}
            route.fulfill(json={"choices": [{"message": response}]}, headers={"Access-Control-Allow-Origin": "*"})

        page.route("https://provider.example/v1/chat/completions", provider)
        page.locator("#siteModelSettings").click()
        page.locator("#oaw-local-run").click()
        expect(page.locator("#oaw-local-status")).to_contain_text("فعّل النموذج")
        self.assertEqual(calls, [])
        page.locator("#oaw-model-router").fill("https://provider.example/v1")
        page.locator("#oaw-model-name").fill("test-model")
        page.locator("#oaw-model-keyless").check()
        page.locator("#oaw-model-save").click()
        page.locator("#oaw-local-run").click()
        expect(page.locator("#oaw-local-result")).to_have_text("غيّر عنوانًا واحدًا وشاهد المعاينة.")
        page.locator("#oaw-local-trace > summary").click()
        expect(page.locator("#oaw-local-trace-list")).to_contain_text("website_learning_context")
        expect(page.locator("#oaw-local-trace-list")).to_contain_text("exercise")
        self.assertEqual(len(calls), 3)


if __name__ == "__main__":
    unittest.main(verbosity=2)
