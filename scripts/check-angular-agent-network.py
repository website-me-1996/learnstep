"""Native Angular UI and real agent runtime; controlled public peer/provider fixtures.
No paid provider, credentials, production backend or user learning records."""
import json
from angular_preview import preview, REPO
from playwright.sync_api import sync_playwright, expect
manifest=json.loads((REPO/"public/agent-manifest.json").read_text())
graph=json.loads((REPO/"public/learnstep.network.json").read_text())
headers={"Access-Control-Allow-Origin":"*","Cross-Origin-Resource-Policy":"cross-origin","Access-Control-Allow-Headers":"authorization,content-type"}
with preview() as base,sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={"width":375,"height":812})
    page.set_default_timeout(10000)
    calls=[];peers=[];errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    def provider(route):
        req=route.request
        if req.method=="OPTIONS":
            route.fulfill(status=204,headers=headers);return
        body=req.post_data_json
        calls.append(body)
        assert req.headers.get("authorization")=="Bearer fixture-key"
        assert "fixture-key" not in json.dumps(body)
        assert "PRIVATE_LEARNER_SENTINEL" not in json.dumps(body)
        tools=body.get("tools",[])
        agents=[t["function"]["name"] for t in tools if t["function"]["name"] in ("placement","exercise","evaluation")]
        if agents and not any(m["role"]=="tool" for m in body["messages"]):
            message={"tool_calls":[{"id":"call-"+n,"type":"function","function":{"name":n,"arguments":json.dumps({"request":"Public HTML concept"})}} for n in agents]}
        else:
            message={"content":"Public HTML exercise."}
        route.fulfill(status=200,json={"choices":[{"message":message}]},headers=headers)
    def peer(route):
        req=route.request
        peers.append(req.url)
        assert "authorization" not in req.headers and "cookie" not in req.headers
        path=req.url.rsplit("/",1)[-1]
        assert path in ("agent-manifest.json","learnstep.network.json"),path
        route.fulfill(status=200,json=manifest if path=="agent-manifest.json" else graph,headers=headers)
    page.route("https://models.example/**",provider)
    page.route("https://peer.example/**",peer)
    page.goto(base+"/favicon.svg")
    page.evaluate("""()=>{localStorage.setItem('learnstep-preferences-v1',JSON.stringify({language:'en'}));localStorage.setItem('test-private-record','PRIVATE_LEARNER_SENTINEL')}""")
    page.goto(base+"/settings")
    panel=page.locator("learnstep-model-panel")
    panel.locator(":scope > details > summary").click()
    panel.get_by_label("Provider URL",exact=True).fill("https://models.example/v1")
    panel.locator("input[type=password]").fill("fixture-key")
    panel.get_by_role("button",name="Enable for this session").click()
    assert not calls and not peers
    assert "fixture-key" not in page.evaluate("JSON.stringify(localStorage)")
    expect(panel.locator("input[type=password]")).to_have_value("")
    panel.locator('[data-network=local]').click()
    expect(panel.locator("[data-network-status]")).to_have_text("Network response received.")
    expect(panel.locator("[data-network-result]")).to_have_text("Public HTML exercise.")
    assert panel.locator("[data-agent]").evaluate_all("els=>els.map(el=>el.dataset.agent)")==["next_step","placement","exercise","evaluation"]
    assert len(calls)==5
    panel.locator(".peer summary").click()
    panel.locator(".peer input").fill("https://peer.example/learnstep")
    panel.locator(".peer textarea").fill("Public HTML topic")
    panel.locator('[data-network=peer]').click()
    dialog=page.get_by_role("dialog")
    expect(dialog).to_have_accessible_name("Approve external contact")
    expect(dialog).to_contain_text("https://peer.example")
    expect(dialog.get_by_role("button",name="Cancel")).to_be_focused()
    assert not peers
    dialog.get_by_role("button",name="Cancel").click()
    expect(panel.locator("[data-network-status]")).to_contain_text("not approved")
    assert not peers and len(calls)==5
    panel.locator('[data-network=peer]').click()
    for count in (0,1):
        expect(dialog).to_be_visible()
        assert len(peers)==count
        dialog.get_by_role("button",name="Allow once").click()
    expect(panel.locator("[data-network-status]")).to_have_text("Network response received.")
    assert len(peers)==2 and len(calls)==10
    assert panel.locator("[data-agent]").count()==4
    panel.locator('[data-network=peer]').click()
    expect(dialog).to_be_visible()
    page.keyboard.press("Escape")
    expect(panel.locator("[data-network-status]")).to_contain_text("not approved")
    assert len(peers)==2
    panel.get_by_role("button",name="Clear settings").click()
    expect(panel.locator('[data-network=local]')).to_be_disabled()
    assert not errors,errors
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    browser.close()
print("Angular agent network: four real runtime roles, peer consent per contact, refusal/Escape, credential isolation, clear and mobile layout passed with provider fixture.")
