"""Verify Learn Step Native Local Tutor in real Chromium:
1. Old ONNX models (SmolLM2 / Qwen2.5) are completely removed from Settings & runtime.
2. Zero network requests to huggingface.co, .onnx, ort-wasm, or local-tutor-worker.js.
3. Exact error pinpointing + style-tailored Smart Hints + bilingual Q&A in Arabic and English.
4. 14-day study evidence transitions the profile from calibrating to personalized.
"""
import json
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview, REPO

movie = next(l for l in json.loads((REPO / "angular-lessons.json").read_bytes())["lessons"] if l["id"] == "ng-ts-03")

with preview() as base, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for lang in ("ar", "en"):
        context = browser.new_context(viewport={"width": 1280, "height": 840})
        forbidden = []

        def audit(req):
            u = urlsplit(req.url)
            if (u.hostname and ("huggingface.co" in u.hostname or "hf.co" in u.hostname)) or any(
                tok in u.path for tok in (".onnx", "ort-wasm", "local-tutor-worker")
            ):
                forbidden.append(req.url)

        context.on("request", audit)
        page = context.new_page()
        page.set_default_timeout(10000)

        page.goto(base + "/favicon.svg")
        page.evaluate("lang => localStorage.setItem('learnstep-preferences-v1', JSON.stringify({language: lang}))", lang)

        # 1. Settings: Native Coach panel present, old SmolLM2/Qwen2.5 completely gone.
        page.goto(base + "/settings")
        panel = page.locator("fieldset.tutor-panel[data-native-tutor-panel]")
        expect(panel).to_be_visible()
        panel_text = panel.inner_text()
        assert "SmolLM2" not in panel_text and "Qwen2.5" not in panel_text, panel_text
        expect(panel.locator("[data-tutor-calibration]")).to_have_attribute("data-phase", "calibrating")
        panel.locator("[data-native-tutor-style]").select_option("visual")
        page.reload()
        expect(page.locator("[data-native-tutor-style]")).to_have_value("visual")

        # 2. Lesson: exact error pinpointing + Smart Hint + Bilingual Q&A.
        page.goto(base + "/learning-paths/angular/ng-ts-03")
        angular = page.locator("learnstep-angular")
        angular.locator(".toggle-source").click()
        for n in (1, 2):
            expect(angular.locator("h2")).to_contain_text(f"{n} /")
            angular.locator(".advance").click()
        expect(angular.locator("h2")).to_contain_text("3 /")
        wrong = movie["code"].replace("price: number;", "")
        angular.locator("textarea").fill(wrong)
        angular.locator(".advance").click()

        coach = angular.locator("learnstep-attempt-coach")
        hint_btn = coach.get_by_role("button", name="تلميح لمحاولتي" if lang == "ar" else "Hint for my attempt")
        hint_btn.click()
        expect(coach.locator(".native-hint-box")).to_have_attribute("data-source", "learnstep-native")
        expect(coach.locator(".attempt-hint")).to_contain_text("price")

        more_btn = coach.get_by_role("button", name="تلميح أوضح" if lang == "ar" else "More detail")
        more_btn.click()
        expect(coach.locator(".hint-style-tip")).to_be_visible()

        qa = coach.locator("details.intelligence")
        qa.locator("summary").click()
        qa.locator("input").fill("فين المشكلة؟" if lang == "ar" else "where is my error?")
        qa.get_by_role("button", name="اشرح لي" if lang == "ar" else "Explain").click()
        expect(qa.locator("p[role=status]")).to_contain_text("price")

        # 3. Seed 14 days of real study evidence -> flips calibration to personalized.
        page.evaluate("""() => {
          const now = Date.now();
          const day = 86400000;
          const events = [];
          let n = 0;
          for (const d of [13, 11, 9, 6, 3, 0]) {
            for (let j = 0; j < 2; j++) {
              n++;
              events.push({
                track: 'js', lessonId: 'js-23', stepId: 's' + n, concept: 'for loop',
                activity: 'edit', at: now - d * day - j * 1000, kind: 'attempt',
                passed: j === 1, error: j === 0 ? 'output' : null
              });
            }
          }
          localStorage.setItem('learnstep-weekly-v1:default', JSON.stringify(events));
          localStorage.setItem('learnstep-adaptive-v1:default', JSON.stringify([
            { topic: 'loop', method: 'visual', ok: true, at: now - 10 * day, seed: 1 },
            { topic: 'loop', method: 'visual', ok: true, at: now - 8 * day, seed: 2 },
            { topic: 'loop', method: 'visual', ok: true, at: now - 4 * day, seed: 3 },
            { topic: 'loop', method: 'steps', ok: false, at: now - 9 * day, seed: 4 },
            { topic: 'loop', method: 'steps', ok: false, at: now - 5 * day, seed: 5 },
            { topic: 'loop', method: 'steps', ok: false, at: now - 2 * day, seed: 6 }
          ]));
          localStorage.setItem('learnstep-native-tutor-v1', JSON.stringify({ enabled: true, styleMode: 'auto' }));
        }""")
        page.goto(base + "/settings")
        expect(page.locator("[data-tutor-calibration]")).to_have_attribute("data-phase", "personalized")

        assert not forbidden, f"Forbidden ONNX/HF requests: {forbidden}"
        context.close()
    browser.close()

print("NATIVE_TUTOR_OK: zero ONNX/HF assets, AR/EN error pinpointing, smart hints, and 14-day personalization verified")
