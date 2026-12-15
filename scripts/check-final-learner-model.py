"""Real Angular UI and real enabled model, on synthetic local journals only."""
import json
import subprocess
import time
from pathlib import Path
from playwright.sync_api import expect
from angular_preview import REPO

def verify_learner_model(page,base,profile):
    fixtures=json.loads(subprocess.check_output(["node","scripts/final-learner-fixtures.mjs",str(int(time.time()*1000))],cwd=REPO))
    key="learnstep-weekly-v1:default"
    # Existing browser context already exercised the actual model. Navigate via SPA
    # where possible; no mock model response or account is used.
    page.evaluate("""({key,events})=>{localStorage.setItem(key,JSON.stringify(events));localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'ar'}));}""",{"key":key,"events":fixtures["sparse"]})
    page.goto(base+"/progress")
    expect(page.locator(".weekly-coaching")).to_be_visible()
    expect(page.locator(".weekly-ai-options")).to_have_count(0)
    results=[]
    for case in fixtures["cases"]:
        page.evaluate("""({key,events})=>{localStorage.setItem(key,JSON.stringify(events));window.dispatchEvent(new Event('steplearn:progress-imported'));}""",{"key":key,"events":case["events"]})
        expect(page.locator(".weekly-insight")).to_have_text(case["expected"]["weakness"])
        before=page.evaluate("key=>localStorage.getItem(key)",key)
        panel=page.locator(".weekly-ai-options")
        panel.locator("summary").click()
        button=panel.get_by_role("button",name="مراجعة التدريب بالمدرّب المحلي")
        plan_node=page.locator("[data-weekly-plan]")
        expect(plan_node).to_have_attribute("data-workout-id",case["expected"]["recommendedId"])
        initial=plan_node.inner_text().strip()
        expect(button).to_be_visible()
        start=time.monotonic()
        button.click()
        agreed=page.locator(".weekly-recommendation").get_by_text("مراجعة المدرّب المحلي وافقت التوصية",exact=True)
        not_confirmed=panel.get_by_text("لم يؤكد المدرّب المحلي التوصية.",exact=False)
        expect(agreed.or_(not_confirmed).first).to_be_visible(timeout=650000 if profile=="balanced" else 230000)
        expect(plan_node).to_have_attribute("data-workout-id",case["expected"]["recommendedId"])
        choice=plan_node.inner_text().strip()
        assert choice==initial,"Model review changed trusted plan"
        options=[p["instruction"] for p in case["plan"]]
        assert choice in options,(case["id"],choice)
        assert page.evaluate("key=>localStorage.getItem(key)",key)==before,"Tutor modified learner journal"
        result={"case":case["id"],"family":case["expected"]["family"],"choice":options.index(choice),"instruction":choice,"modelAgreed":agreed.is_visible(),"ms":round((time.monotonic()-start)*1000),"expected":case["expected"]}
        results.append(result)
        print("REAL_WEEKLY_MODEL",profile,json.dumps(result,ensure_ascii=False),flush=True)
        # Close optional details before the next evidence update.
        if panel.locator("summary").evaluate("el=>el.parentElement.open"):
            panel.locator("summary").click()
    assert len({r["instruction"] for r in results})==3
    page.goto(base+"/dashboard")
    expect(page.locator(".evidence .insight h3")).to_have_text("الصياغة والأقواس")
    expect(page.locator(".next")).to_contain_text("مثال صغير وتصحيح سطر واحد")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    out=Path("build/final-model-evidence");out.mkdir(parents=True,exist_ok=True)
    (out/(profile+"-weekly.json")).write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf8")
