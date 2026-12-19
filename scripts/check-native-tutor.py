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

        # Verify multi-angle zero-hallucination re-explanation cycling in lesson coach
        reexplain_btn = coach.locator("[data-reexplain-btn]")
        expect(reexplain_btn).to_be_visible()
        reexplain_btn.click()
        expect(coach.locator("[data-reexplain-text]")).to_contain_text("1/3")
        expect(reexplain_btn).to_contain_text("زاوية شرح تانية" if lang == "ar" else "Next angle")
        angle1 = coach.locator("[data-reexplain-text]").inner_text()
        reexplain_btn.click()
        expect(coach.locator("[data-reexplain-text]")).to_contain_text("2/3")
        angle2 = coach.locator("[data-reexplain-text]").inner_text()
        assert angle2 != angle1, (angle1, angle2)

        qa = coach.locator("details.intelligence")
        qa.locator("summary").click()
        qa.locator("input").fill("فين المشكلة؟" if lang == "ar" else "where is my error?")
        qa.get_by_role("button", name="اشرح لي" if lang == "ar" else "Explain").click()
        expect(qa.locator("p[role=status]")).to_contain_text("price")

        # Verify Egyptian Arabic / English re-explanation inside Ask about your attempt
        # stays inside Q&A without overwriting the hint box panel above
        qa.locator("input").fill("بسطها" if lang == "ar" else "explain another way")
        qa.get_by_role("button", name="اشرح لي" if lang == "ar" else "Explain").click()
        expect(qa.locator("p[role=status]")).to_contain_text("1/3")
        expect(coach.locator("[data-reexplain-text]")).to_contain_text("2/3")

        # 2b. Practice: ONE unified hint button (no duplicate smart-hint button) + re-explain
        page.goto(base + "/practice/web/reading-card")
        lab = page.locator("learnstep-lab")
        expect(lab.locator("button.option").first).to_be_visible()
        # Submit wrong choice on step 1
        lab.locator("button.option").nth(0).click()
        # Exactly ONE hint button (unified) — zero legacy duplicate smart-hint button
        assert lab.locator("button.hint").count() == 1, lab.locator("button.hint").count()
        assert lab.locator("learnstep-attempt-coach button", has_text="تلميح ذكي" if lang == "ar" else "Smart hint").count() == 0
        lab.locator("button.hint").click()
        expect(lab.locator(".native-hint-box")).to_be_visible()
        expect(lab.locator(".hint-text")).to_be_visible()
        expect(lab.locator("[data-reexplain-btn]")).to_be_visible()
        lab.locator("[data-reexplain-btn]").click()
        expect(lab.locator("[data-reexplain-text]")).to_contain_text("1/3")
        lab.locator("button.hint").click()
        expect(lab.locator(".hint-style-tip")).to_be_visible()
        # Advance to step 2 (code editor) and verify unified hint works for code attempts too
        lab.locator("button.option").nth(1).click()
        lab.locator("button.next").click()
        expect(lab.locator("textarea")).to_be_visible()
        lab.locator("textarea").fill("<p>wrong tag")
        lab.locator("button.check").click()
        expect(lab.locator("learnstep-attempt-coach")).to_be_visible()
        assert lab.locator("button.hint").count() == 1, lab.locator("button.hint").count()
        assert lab.locator("learnstep-attempt-coach button", has_text="تلميح ذكي" if lang == "ar" else "Smart hint").count() == 0
        lab.locator("button.hint").click()
        expect(lab.locator(".native-hint-box")).to_be_visible()
        expect(lab.locator("[data-reexplain-btn]")).to_be_visible()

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
