# Learn Step for the Open Agentic Web Challenge

Learn Step teaches programming and web development through one practical step at a time, in Arabic or English. Four roles cooperate during an exercise. Placement estimates the learner’s level, exercise design chooses one practical task, evaluation interprets the verifier’s outcome and offers a progressive hint, and next-step guidance recommends practice or progression.

## Published network

| URL on the site | Purpose |
| --- | --- |
| `/agent-manifest.json` | Discovery metadata, the `learnstep` network entry, its front agent, and model and peer policies |
| `/learnstep.network.json` | Resolved Neuro SAN network in JSON with four agents and callable input schemas |
| `/links.json` | Versioned map for publisher-owned named links |
| `/oaw-runtime.js` | Browser module for loading, validating, and executing the network |
| `/learnstep` | Network reference that another agentic website can resolve through the manifest |

The browser runtime uses the exact network name in the last component of a peer URL. The preceding directory supplies `agent-manifest.json`, and the selected entry supplies the resolved graph URL. The published JSON is public data with credential-free CORS. The front agent is `next_step` and accepts `{"request":"a public learning question"}`.

The profile is based on Open Agentic Web MVP 0.3. [Official specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)

## Test in a browser

1. Open the site, follow **خطوتك التالية** (Your next step), and run the lesson. If the verifier catches an error, follow the generated hint and retry. After success, select the next step. This part uses the existing lesson verifier and works without provider setup.
2. Open **إعدادات الموقع ← الذكاء الاصطناعي ← إعداد المزوّد الخارجي** (Site settings → AI models → External model settings). Enter an OpenAI-compatible HTTPS endpoint, a tool-calling model, and the endpoint’s key. A keyless option is available for compatible endpoints that accept unauthenticated requests. Select **جرّب شبكة Learn Step** (Try the Learn Step network) to send a built-in public HTML practice request and inspect its agent calls and curriculum action.
3. From the same dialog, expand **استخدام شبكة متوافقة** (Use a compatible network). Enter a different origin’s exact published network URL and a public sample request. Approve each contact to fetch its published artifacts, then inspect the reply and **سجل التنفيذ** (Execution log). On a second compatible host, use the Learn Step network reference to verify incoming interoperability.
4. Try the same request again and deny the first contact. The origin receives no request. Enter a network name absent from its manifest to verify that its graph remains unused. Use **مسح الإعدادات** (Clear settings) to remove the active model and cancel its in-flight requests.

The optional model hint sends only the published track and concept. The learn-by-doing flow keeps code, predictions, identity, and progress in the existing browser learning state. The chosen router receives its own key directly. Peer artifacts and MCP requests use credentials-omitted fetches, and peer agents run on the caller’s selected router and execution limits. The peer prompt is the text provided explicitly in the network dialog. The interface asks for the destination and purpose before external contact and shows MCP arguments before dispatch. Redirecting artifact or MCP URLs require their canonical URL.

The runtime supports resolved JSON, streamed OpenAI-compatible output and tool calls, a constrained JSON Schema subset, declarative peer links, registered same-site actions, and MCP Streamable HTTP with the `2025-06-18` protocol. Coded-tool bundles and authenticated MCP are outside this implementation. Peer execution and optional model analogies use a visitor-configured router.

## On-device exercise feedback

Open the circular coach button next to the language switch and select **حمّل النموذج المحلي** (Download the model). The first download is about 160 MB. The ring stops and changes color when the WebAssembly worker is ready. Once ready, ask for a hint with **اطلب تلميحًا**, or run an exercise with an incorrect answer to see an adaptive hint. C# retains its explicit fourth-tier solution reveal.

The model receives the verifier’s error category, public concept, and a short excerpt of the attempt inside the browser. It ranks three approved tutoring actions. The visible Arabic hint comes from the selected action and cannot contain raw model-generated code. The native verifier still determines correctness and progression. Standard hints remain available when the model is disabled or cannot load. Inference and student data stay on the device. The pinned model files are downloaded from Hugging Face and cached by the browser. [Model and license](https://huggingface.co/onnx-community/SmolLM2-135M-Instruct-ONNX)

After a successful check or observation, the benefit card shows an explanation tied to the executed step, with a separate worked example. **توضيح أكثر** requests an additional clarification and one experiment. The worker first ranks three teaching angles using the local model and then attempts a short, bounded Arabic narration. SmolLM2 is primarily English-oriented; if its Arabic is unsuitable, the UI explicitly identifies the model-selected Arabic explanation instead of claiming it is freely generated. Examples come from checked programming facts or clearly labeled illustrative experiments. Model output is displayed as text, never run as code.

The **تقدّمك** view contains **تدريبك آخر ٧ أيام**. A separate timestamped journal per learner records native attempt outcomes, predictions and hint requests on this device, with bounded retention. It does not store code, prompts, or generated text. The report distinguishes repeated difficulties across different steps from isolated errors; when there is not enough evidence, it says so. The local model chooses one five-minute review exercise from evidence-derived candidates. Historical untimestamped progress is preserved but not reinterpreted as a recent week. Opening the recommended lesson preserves the learner's saved draft and progress.

For a clean install on a CPU-only build machine, use `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci` to skip unused native CUDA binaries.

## Verification and submission

- Run `npm test` for the existing curriculum and progress fixtures plus the guided-agent and browser-runtime tests. The runtime fixtures use a streamed provider double and an MCP double to verify graph resolution, calls, consent, budgets, and key isolation.
- Run `npm run build` and `npm run preview`, then use `python tests/browser/agentic_learning.py` with Python Playwright and Chromium. The default URL is `http://localhost:4173`. The browser suite covers the three viewport sizes, restored learner data, the optional model, and consent to use a peer.
- Check that the public judging deployment serves the JSON routes as JSON and permits cross-origin reads. The configured OpenRouter default requires a credential. The on-device coach helps with lessons, and the test button runs the published network through the external provider. A live default endpoint that runs the network without a visitor key is still needed to demonstrate the default-inference check in section 6 of the MVP specification.
- A Devpost entry needs a public site URL, an English project description or translation, one or more screenshots, and a public YouTube demo under two minutes narrated by the entrant. A recording can show the next-step home, one unsuccessful and then successful exercise, and a peer consent and result. The published submission deadline is January 11, 2027 at 18:00 Cairo time. [Devpost overview](https://cognizant-agenticweb.devpost.com/) · [Official rules](https://cognizant-agenticweb.devpost.com/rules)
