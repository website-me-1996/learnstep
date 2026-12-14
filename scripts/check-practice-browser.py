"""Actual Angular UI and sandbox interaction tests for every authored choice/interact step.
Seed only previous authored reference steps as a disposable checkpoint. This does
not claim those prior code steps were executed in this browser test.
"""
import json
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect
from angular_preview import preview, REPO

labs = json.loads(subprocess.check_output(["node", "scripts/practice-browser-catalog.mjs"], cwd=REPO))
total=sum(s["kind"] in ("choice","interact") for l in labs for s in l["steps"])
assert total==610,"catalog changed"
track=sys.argv[1] if len(sys.argv)>1 else None
if track: labs=[lab for lab in labs if lab["track"]==track]
expected=sum(s["kind"] in ("choice","interact") for l in labs for s in l["steps"])
counts = {"choice":0,"interact":0,"wrong_choices":0}
failures = []
with preview() as base, sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={"width":390,"height":844})
    page.set_default_timeout(7000)
    page.goto(base+"/favicon.svg")
    page.evaluate("""()=>localStorage.setItem('learnstep-preferences-v1', JSON.stringify({language:'en'}))""")
    for lab in labs:
        prior=[]
        key="learnstep-practice-v1:default:"+lab["id"]
        for index,step in enumerate(lab["steps"]):
            kind=step["kind"]
            if kind in ("choice","interact"):
                label=lab["id"]+"/"+step["id"]
                try:
                    page.evaluate("([key,checkpoint])=>localStorage.setItem(key,JSON.stringify(checkpoint))",
                                  [key,{"answers":prior,"cursor":index,"draft":None}])
                    page.goto(base+"/practice/"+lab["track"]+"/"+lab["id"])
                    panel=page.locator("learnstep-lab")
                    progress=panel.locator("progress")
                    expect(progress).to_have_attribute("value",str(index))
                    expect(panel.locator("article small")).to_contain_text(f"{index+1} /")
                    if kind=="choice":
                        options=panel.locator("button.option")
                        expect(options).to_have_count(len(step["options"]))
                        for wrong in range(len(step["options"])):
                            if wrong==step["correct"]: continue
                            options.nth(wrong).click()
                            expect(progress).to_have_attribute("value",str(index))
                            expect(panel.locator("article > p[role=status]")).to_contain_text(step["options"][wrong][1])
                            panel.locator("button.hint").click()
                            expect(panel.locator(".hint-text")).to_contain_text(step["options"][wrong][1])
                            if panel.locator("button.hint").count():
                                panel.locator("button.hint").click()
                                expect(panel.locator(".hint-text")).to_contain_text(step["options"][wrong][1])
                            counts["wrong_choices"]+=1
                            # A new attempt resets the hint stage; no reload needed.
                            expect(options).to_have_count(len(step["options"]))
                        options.nth(step["correct"]).click()
                    else:
                        frame=panel.frame_locator("iframe")
                        selector=lab["interaction"]["selector"]
                        # No synthetic postMessage and no direct invocation of the checker.
                        frame.locator(selector).click()
                    expect(progress).to_have_attribute("value",str(index+1))
                    expect(panel.locator("button.next")).to_be_visible()
                    saved=page.evaluate("key=>JSON.parse(localStorage.getItem(key))",key)
                    assert saved["answers"][-1]["id"]==step["id"]
                    counts[kind]+=1
                except Exception as error:
                    failures.append({"step":label,"error":str(error)[:700]})
                    print("FAIL",label,str(error)[:700],flush=True)
            prior.append({"id":step["id"],"code":None if kind in ("choice","interact") else step.get("reference")})
    browser.close()
print("Practice browser coverage",json.dumps({"track":track,"expected":expected,"counts":counts,"failures":failures},ensure_ascii=False))
assert counts["choice"]+counts["interact"]+len(failures)==expected,"catalog changed or untested step"
assert not failures,failures[:10]
