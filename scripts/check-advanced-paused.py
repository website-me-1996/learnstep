"""Release regression: the paused model is visible but never loads."""
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview
from urllib.parse import urlsplit

with preview() as base, sync_playwright() as pw:
    browser=pw.chromium.launch()
    for lang in ("ar","en"):
        context=browser.new_context()
        page=context.new_page()
        model_requests=[]
        def audit(req):
            u=urlsplit(req.url)
            if u.hostname and ("huggingface.co" in u.hostname or "hf.co" in u.hostname or u.path.endswith(".onnx")):
                model_requests.append(u.path)
        context.on("request",audit)
        page.goto(base+"/favicon.svg")
        page.evaluate("""lang=>{
          localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:lang}));
          localStorage.setItem('learnstep-tutor-profile','advanced');
          localStorage.setItem('learnstep-local-tutor','on');
        }""",lang)
        page.goto(base+"/settings")
        panel=page.locator("fieldset.tutor-panel")
        opt=panel.locator("option[value=advanced]")
        expect(opt).to_have_count(1)
        # Playwright's generic enabled-state matcher does not reliably classify
        # native <option> elements. Check the actual DOM property and the native
        # CSS disabled pseudo-class; both must hold, not just an ARIA label.
        expect(opt).to_have_js_property("disabled", True)
        assert opt.evaluate("option => option.matches(':disabled')"), "Advanced option is selectable"
        for active in ("light", "balanced"):
            enabled_option=panel.locator(f"option[value={active}]")
            expect(enabled_option).to_have_js_property("disabled", False)
            assert enabled_option.evaluate("option => option.matches(':enabled')"), active
        expect(opt).to_contain_text("قريبًا" if lang=="ar" else "Coming soon")
        expect(panel.locator("[data-advanced-coming-soon] button")).to_be_disabled()
        expect(panel.locator("select")).to_have_value("light")
        assert page.evaluate("localStorage.getItem('learnstep-local-tutor')")== "off"
        # Direct worker messages must also fail before any model asset request.
        result=page.evaluate("""()=>new Promise((resolve,reject)=>{
          const w=new Worker('/local-tutor-worker.js',{type:'module'});
          const timer=setTimeout(()=>{w.terminate();reject(Error('pause guard timeout'))},20000);
          w.onmessage=({data})=>{if(data.id!==1)return;clearTimeout(timer);w.terminate();resolve(data)};
          w.onerror=()=>{clearTimeout(timer);w.terminate();reject(Error('worker startup error'))};
          w.postMessage({id:1,profile:'advanced'});
        })""")
        assert result.get("failed") and result.get("reason")=="advanced_coming_soon",result
        assert not model_requests,model_requests
        context.close()
    browser.close()
print("ADVANCED_PAUSED: bilingual disabled UI, saved opt-in reset, direct worker refusal, zero model requests")
