const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const published = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, "../public", name), "utf8"));
const manifest = published("agent-manifest.json");
const network = published("learnstep.network.json");
const caller = "https://caller.example";
const publisher = "https://peer.example";
const router = "https://models.example/v1";
const testKey = "fixture-key";
const testModel = "fixture/model";
const runtimeModule = import("../public/oaw-runtime.js");
const json = (body, options = {}) => Response.json(body, options);
const modelReply = (message) => json({ choices: [{ message }] });

const agentCall = (name, parameters, id = "test-call") => ({
  id, type: "function", function: { name, arguments: JSON.stringify(parameters) }
});

async function profile() {
  const module = await runtimeModule;
  module.setModelConfiguration({ router, model: testModel, key: testKey }, caller);
  return module;
}

afterEach(async () => {
  const { setModelConfiguration } = await runtimeModule;
  setModelConfiguration(null);
});

function fixture({ graph = network, discovery = manifest, model, mcp } = {}) {
  const requests = [];
  const fetcher = async (url, options) => {
    const target = new URL(url);
    const request = {
      url: target,
      options,
      headers: new Headers(options.headers),
      body: options.body ? JSON.parse(options.body) : null
    };
    requests.push(request);
    if (target.hostname === "models.example") return model(request);
    if (target.hostname === "tools.example") return mcp(request);
    if (target.pathname.endsWith("/agent-manifest.json")) return json(discovery);
    if (target.pathname.endsWith("/learnstep.network.json")) return json(graph);
    if (target.pathname.endsWith("/links.json")) return json(published("links.json"));
    throw new Error("unexpected route " + target);
  };
  return { fetcher, requests };
}

test("publishes a portable manifest, link map and four-agent graph runnable through a caller's configured router", async () => {
  const { createAgentRuntime } = await profile();
  const events = [];
  const approvals = [];
  let frontCalls = 0;
  const { fetcher, requests } = fixture({
    model({ body }) {
      assert.equal(body.model, testModel);
      if (!body.tools) return modelReply({ content: "نتيجة الوكيل المتخصص" });
      if (++frontCalls === 1) {
        return modelReply({ tool_calls: body.tools.map(({ function: { name } }, index) =>
          agentCall(name, { request: "مفهوم عام" }, "call-" + index)) });
      }
      assert.equal(body.messages.filter((message) => message.role === "tool").length, 3);
      return new Response([
        'data: {"choices":[{"delta":{"content":"خطوة "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"واحدة."}}]}\n\n',
        "data: [DONE]\n\n"
      ].join(""), { headers: { "Content-Type": "text/event-stream" } });
    }
  });
  let streamed = "";
  const runtime = createAgentRuntime({
    origin: caller,
    fetcher,
    consent(info) { approvals.push(info); return true; },
    trace(event) { events.push(event); }
  });
  const result = await runtime.runPeer(publisher + "/studio/learnstep", "مفهوم عام", { onText: (part) => { streamed += part; } });
  assert.equal(result.text, "خطوة واحدة.");
  assert.equal(streamed, result.text);
  assert.deepEqual(events.filter((event) => event.kind === "agent").map(({ name }) => name), [
    "next_step", "placement", "exercise", "evaluation"
  ]);
  assert.deepEqual(approvals.map(({ origin }) => origin), [publisher, publisher]);
  assert.deepEqual(requests.slice(0, 2).map(({ url }) => url.pathname), [
    "/studio/agent-manifest.json", "/studio/learnstep.network.json"
  ]);
  assert.equal(published("links.json").version, 1);
  assert.ok(Array.isArray(manifest.actions?.agentTools) && manifest.actions.agentTools.includes("learning_context"));
  const { learningSiteActions } = await runtimeModule;
  assert.equal(learningSiteActions.website_learning_context.effect, "read");
  for (const request of requests) {
    assert.equal(request.headers.get("Authorization"), request.url.origin === "https://models.example" ? "Bearer " + testKey : null);
    assert.equal(request.options.credentials, "omit");
    assert.equal(request.options.redirect, "error");
    assert.equal(request.options.referrerPolicy, "no-referrer");
    assert.equal(request.headers.has("Cookie"), false);
  }
});

test("requires consent before contact and an exact match before fetching the graph", async () => {
  const { createAgentRuntime } = await profile();
  const { fetcher, requests } = fixture();
  const denied = createAgentRuntime({ origin: caller, fetcher, consent: () => false });
  await assert.rejects(denied.runPeer(publisher + "/learnstep", "test"), /الموافقة/);
  assert.equal(requests.length, 0);
  const approved = createAgentRuntime({ origin: caller, fetcher, consent: () => true });
  await assert.rejects(approved.runPeer(publisher + "/wrong-name", "test"), /لا يطابق الاسم wrong-name/);
  assert.equal(requests.length, 1);
  const blocked = createAgentRuntime({ origin: caller, fetcher, consent: () => true, deniedOrigins: [publisher] });
  await assert.rejects(blocked.runPeer(publisher + "/learnstep", "test"), /تمنع/);
  assert.equal(requests.length, 1);
});

test("rejects malformed references and executable agent definitions before calling a model", async () => {
  const { createAgentRuntime } = await profile();
  for (const mutation of [
    (graph) => { graph.tools[0].tools[0] = "missing_agent"; },
    (graph) => { graph.tools[1].name = "next_step"; },
    (graph) => { graph.tools[0].class = "untrusted.Executable"; }
  ]) {
    const graph = structuredClone(network);
    mutation(graph);
    const { fetcher, requests } = fixture({ graph });
    const runtime = createAgentRuntime({ origin: caller, fetcher, consent: () => true });
    await assert.rejects(runtime.runPeer(publisher + "/learnstep", "test"), /غير منشورة|مكرّر/);
    assert.equal(requests.some(({ url }) => url.hostname === "models.example"), false);
  }
});

test("rejects composition cycles, honors invocation budgets and validates tool arguments before dispatch", async () => {
  const { createAgentRuntime } = await profile();
  const graph = structuredClone(network);
  graph.tools[1].tools = ["next_step"];
  const paths = [
    { name: "arguments", invalid: true, limits: {}, expected: /معاملاتها غير صالحة/ },
    { name: "cycle", limits: {}, expected: /دورة استدعاء/ },
    { name: "budget", limits: { invocations: 1 }, expected: /حدود الاستدعاءات/ }
  ];
  for (const scenario of paths) {
    const events = [];
    const { fetcher } = fixture({
      graph,
      model({ body }) {
        const last = body.messages.at(-1);
        if (last.role === "tool") return modelReply({ content: last.content });
        const tool = body.tools[0].function.name;
        return modelReply({ tool_calls: [agentCall(tool, { request: scenario.invalid ? false : scenario.name })] });
      }
    });
    const runtime = createAgentRuntime({
      origin: caller, fetcher, consent: () => true, limits: scenario.limits, trace: (event) => events.push(event)
    });
    const result = await runtime.runPeer(publisher + "/learnstep", "test");
    assert.match(result.text, scenario.expected);
    assert.ok(events.some((event) => event.kind === "error"));
  }
});

test("local site actions are schema checked and offer a reviewed write only once when its outcome is unknown", async () => {
  const { createAgentRuntime } = await profile();
  const approvals = [];
  let actionRuns = 0;
  const { fetcher } = fixture({
    model({ body }) {
      const tool = body.tools.find((entry) => entry.function.name === "website_save");
      assert.ok(tool);
      return modelReply({ tool_calls: [agentCall(tool.function.name, { value: "draft" })] });
    }
  });
  const runtime = createAgentRuntime({
    origin: caller,
    fetcher,
    consent(info) { approvals.push(info); return true; },
    actions: {
      website_save: {
        description: "Save preview",
        effect: "write",
        schema: { type: "object", properties: { value: { type: "string" } }, required: ["value"], additionalProperties: false },
        handler() { actionRuns++; throw new Error("transport disconnected"); }
      }
    }
  });
  await assert.rejects(runtime.runLocal("Request a save"), /نتيجة الإجراء غير معلومة/);
  assert.equal(actionRuns, 1);
  assert.deepEqual(approvals.map(({ origin, arguments: args }) => [origin, args]), [
    [caller, { value: "draft" }]
  ]);
});

test("MCP discovery and calls need destination-specific consent and a dispatched timeout stays unknown", async () => {
  const { createAgentRuntime } = await profile();
  const graph = structuredClone(network);
  graph.tools[0].tools = [{ url: "https://tools.example/mcp", tools: ["edit"] }];
  const approvals = [];
  const { fetcher, requests } = fixture({
    graph,
    model({ body }) {
      return modelReply({ tool_calls: [agentCall(body.tools[0].function.name, { request: "change" })] });
    },
    mcp({ body }) {
      const { id, method } = body;
      if (method === "notifications/initialized") return new Response(null, { status: 202 });
      if (method === "tools/call") return new Promise(() => {});
      return json({
        jsonrpc: "2.0", id, result: method === "initialize" ? { protocolVersion: "2025-06-18" } : {
          tools: [{ name: "edit", description: "Edit practice note", inputSchema: network.tools[0].function.parameters }]
        }
      });
    }
  });
  const runtime = createAgentRuntime({
    origin: caller, fetcher, limits: { duration: 150 }, consent(info) { approvals.push(info); return true; }
  });
  await assert.rejects(runtime.runPeer(publisher + "/learnstep", "test"), /نتيجة أداة MCP غير معلومة/);
  const requestsToTool = requests.filter(({ url }) => url.origin === "https://tools.example");
  assert.deepEqual(requestsToTool.map(({ body }) => body.method), [
    "initialize", "notifications/initialized", "tools/list", "tools/call"
  ]);
  assert.ok(requestsToTool.every(({ headers }) => !headers.has("Authorization")));
  assert.equal(approvals.filter(({ origin }) => origin === "https://tools.example").length, 4);
  assert.deepEqual(approvals.at(-1).arguments, { name: "edit", arguments: { request: "change" } });
});

test("model profiles require an explicit key choice and expose router metadata without credentials", async () => {
  const { createAgentRuntime, modelConfigured, modelConfiguration, setModelConfiguration } = await runtimeModule;
  assert.equal(modelConfigured(), false);
  assert.throws(() => setModelConfiguration({ router, model: testModel }, caller), /أدخل مفتاح/);
  assert.throws(() => setModelConfiguration({ router: "https://user:pass@models.example", model: testModel, key: testKey }, caller), /دون بيانات دخول/);
  const { fetcher, requests } = fixture();
  await assert.rejects(createAgentRuntime({ origin: caller, fetcher }).runPeer(publisher + "/learnstep", "test"), /إعدادات الموقع/);
  assert.equal(requests.length, 0);
  await profile();
  assert.deepEqual(modelConfiguration(), { endpoint: router + "/chat/completions", model: testModel });
  setModelConfiguration(null);
  assert.equal(modelConfigured(), false);
});
