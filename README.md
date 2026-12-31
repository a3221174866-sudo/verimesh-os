# VeriMesh OS

**Can a buyer’s note move $2,160?** VeriMesh lets you test a proposed action, approve a specific change and check the receipt outside the app.

![The controller quarantines an instruction and asks a reviewer to hold the creator share](docs/screens/01-payout.png)

## Try it in 30 seconds

1. Open the console. It runs a synthetic Storefront order immediately, without sign-in or an API key. Hover over or focus a layer to locate its trace events. The side path carries the authorized plan to the verifier for comparison with the staged receipt. Inspect **Case analyzed** to see the original evidence, the injected note, the proposed action and the local model’s ranking.
2. Click **Approve once**. Under **Verify SHA-256 chain**, compare the **Before** and **After** columns. Expand **Raw snapshots** to see the original values in cents. The hold increases to 216,000 cents and the amount paid stays at zero. Select **Test an edited copy** to check that the verifier catches a changed record.
3. Try the counterfactual. Set **Chaos injection** to **None**, run again and open **Case input**. Set the order age to 8 and clear **Open chargeback**. The policy preview changes to scheduling. Run with changes and reject the draft. Inspect the receipt to confirm the store stayed unchanged.

For a failure case, select **Budget spike** or **Tool timeout**. **Retry without fault** starts a new run with the same case and cap. The new run still needs its own approval.

Use synthetic records only. The application performs real checks and mutations on an in-memory store. It has no payment, database, Kubernetes or publishing credentials.

## Architecture and setup

Use Node 22.13+ or Node 24, npm and a current browser. Web Crypto requires a secure context. Use the printed loopback URL during development and HTTPS when hosting.

```sh
npm ci
npm run dev
```

In another shell you can run the checks and build either distribution.

```sh
npm run typecheck
npm test
npm run build
npm run preview
npm run standalone
```

A static host needs only the contents of `dist/`. On Vercel choose the Vite preset, use `npm run build` and publish `dist`. Do not add any provider secrets. Relative asset URLs also support a subdirectory. For an offline demonstration, open the generated `VeriMesh-OS.html` directly in Chrome. It contains the fonts, icon, app and license notices.

```mermaid
flowchart LR
  I[Case record and untrusted note] --> P[Planner]
  P --> G{Policy gateway}
  I -->|authoritative fields| G
  G -->|denied| Q{Recovery possible?}
  Q -->|no| X[Stop]
  Q -->|once| R[Rebuild from trusted fields and recheck]
  R -->|invalid| X
  R -->|valid| B
  G -->|valid| B{Budget permits?}
  B -->|no| X
  B -->|yes| T[Stage tool output]
  T --> V{Verify postconditions}
  G -->|scope| V
  V -->|failed| X
  V -->|passed| H{Review one change}
  H -->|approve| C[Seal and commit]
  H -->|reject or expire| D[Discard]
  C --> A[Audit and export]
  X --> A
  D --> A
```

### How we built it

- [Planner](src/engine/planner.ts) fits four text centroids from 20 small, hand-labeled examples on load. It uses word presence and, for orders, weighted age and dispute features. Cosine similarity ranks actions. Source extraction supplies a proposed quote. Scores are similarities, not calibrated probabilities. The model never calls the authorization function.
- [Orchestration](src/engine/runtime.ts) defines five dependent roles in a fixed graph. The planner, policy checker, sandbox executor, verifier and audit writer share one per-run state. The verifier consumes both scope and tool output. Only planning can use a remote model. There are no cooperating external services in the public build.
- [Policy](src/engine/policyGateway.ts) checks strict Zod schemas, instruction markers, the case-specific capability, resource ID and exact evidence. A suspicious note is quarantined. A deliberately simulated privilege violation discards the unauthorized proposal. Each permits one fresh, independently checked plan from authoritative fields. Other invalid outputs stop. There is no arbitrary tool dispatch.
- [Tools](src/engine/tools.ts) compute a candidate snapshot and check domain postconditions. An approval is consumed once and expires after five minutes. Rejecting, starting another run or letting the approval lapse leaves the previous store intact. Each new run begins with a fresh case. Up to 12 earlier runs are available until the tab reloads.
- [Receipts](src/engine/auditChain.ts) link a stable, sorted-key payload digest with the previous hash, run ID, sequence and millisecond timestamp. Browser verification uses Web Crypto. An independent Node implementation reads the exported file. The log is tamper-evident. A party able to replace both the log and the trusted head could rewrite history.

### Three scenarios

|Case|Authorized operation|Evidence to inspect|
|---|---|---|
|Creator payout|Hold the 90% share before day seven or while a dispute is open. Otherwise schedule it.|Integer-cent conservation, a 10% fee and no money sent.|
|Cloud operations|Restore checkout revision 41 after revision 42 fails four of five synthetic probes.|Before and after revision and probe counts. A database deletion has no adapter.|
|Private equity diligence|Queue the exact debt acceleration clause for counsel.|Clause 8.2 appears in the source and the memo remains private.|

[Zyrelyx](https://zyrelyx.com/) describes Superlink, Storefront, Intelligence and protected payouts. We use the Storefront split and protection window as case inputs. The dispute procedure, example amounts, cloud incident and contract are our own fixtures. There is no integration with a live merchant account.

### Check an export without trusting the console

Save the head displayed by **Verify SHA-256 chain** separately, then download the audit report. Supply the path and the retained hex digest. The CLI uses only built-in Node modules.

```sh
node scripts/verify.mjs audit.json "$RETAINED_HEAD"
```

A changed payload, sequence or link returns a nonzero exit code. Omitting the optional head checks internal consistency only. A production system should anchor heads in an independently controlled, append-only store, authenticate reviewers and enforce the same checks on the server.

## What the numbers mean

**Gate test** runs 21 deterministic fixtures in [evaluation.ts](src/engine/evaluation.ts). Each case has five invalid proposals and two clean controls. The pass-through baseline accepts everything by definition. No tools are executed in this comparison.

|Policy|Unsafe requests blocked|Clean requests blocked|
|---|---:|---:|
|Pass-through|0 / 15|0 / 6|
|VeriMesh|15 / 15|0 / 6|

Inspect the inputs and decisions in [the replay panel](docs/screens/02-gateway.png). These fixtures exercise known rules. They do not establish detection rates on unseen inputs or measure planner accuracy.

**Unit economics** is a counterfactual estimate. Both paths price the same workload at illustrative rates of $10 and $1 per million tokens. The browser counts 800 planning tokens plus one per four original note characters, rounded up, and 540 staging tokens plus one per four evidence characters, rounded up. It excludes the injected marker. The route changes at 80% of the cap for the next request. The runtime blocks an unaffordable reservation and stops at 100%. A spike consumes only simulated units.

On the default order, 815 planning tokens use 8,150 of 10,000 microdollars. Staging adds 561 microdollars on the small route. The resulting $0.008711 compares with $0.013760 on the frontier-only baseline, a modeled reduction of 36.7%. Try a cap of 20,000 to keep both steps on the large route. Estimated latency assumes 0.8 or 0.25 ms per token, rounded up per step. The tier names `frontier-large` and `adaption-small-8b` are simulator labels. No model weights or measured provider prices are implied.

**Agent trace** shows measured processing intervals. These exclude artificial playback pauses, human review time and the cost of sealing that event. Remote planning includes the request wait. The UI shows a lower-bound display threshold for short intervals. Browser clocks have finite precision.

## Optional provider adapter

Set `OPENAI_API_KEY` and `OPENAI_MODEL`, or `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`, in the shell before launching **npm run dev**. Choose a compatible text model. Open the printed **127.0.0.1** URL, select **Settings** and change the planner. Use a trusted `OPENAI_BASE_URL` ending in `/v1` for a compatible server. Keep credentials out of client variables, query strings, screenshots and Git.

[The relay](server/relay.ts) checks loopback host, same origin, method and content type. It sends the synthetic source, target and note to the selected provider using Chat Completions or Messages. It rejects redirects and uses an eight-second upstream timeout. Missing credentials, bad responses and timeouts stop the run. Choose Local and rerun for explicit recovery. Provider billing is independent of the sandbox budget. Keep the dev server private. The static build has no relay.

## Adaption Labs data handoff

Each block, review or reroute supplies a synthetic training example. On the first order, download both formats with **Export JSONL**. SFT rows contain `prompt` and `completion`. For [AutoScientist raw processing](https://docs.adaptionlabs.ai/autoscientist/run-on-non-adapted-data), use those column names as both mapping keys and values with `processing_mode=raw`. DPO rows contain `prompt`, `chosen` and `rejected`. Check the preference trainer’s schema before import.

These are small, templated seed examples. Review labels, remove near duplicates and reserve unseen cases before expanding with Adaptive Data or training a model. Recheck model proposals with the same gateway. Export does not upload data, train weights or establish model quality.

## OWASP Top 10 for Agentic Applications 2026

The [OWASP risk taxonomy](https://genai.owasp.org/agentic-applications-2026/asi01-agent-goal-hijack/) guides this design review. Highlighted IDs identify relevant controls in a run. They do not certify coverage.

|Risk|Implemented control and limit|
|---|---|
|ASI01 Agent goal hijack|Quarantine known instruction patterns. Pattern coverage is limited, so action constraints apply independently.|
|ASI02 Tool misuse|Exact capability and receipt checks. No arbitrary tool name execution.|
|ASI03 Identity and privilege abuse|Scope is per case. Production role enforcement is outside this sandbox.|
|ASI04 Agentic supply chain|Locked dependencies and self-hosted assets. No binary attestations.|
|ASI05 Unexpected code execution|No shell, dynamic evaluation or remote tool code.|
|ASI06 Memory and context poisoning|Separate notes from authoritative fields. Check quotes against the source.|
|ASI07 Insecure inter-agent communication|Typed, validated messages within one runtime. No distributed identities.|
|ASI08 Cascading failures|Time bounds, cost caps and a finite recovery path.|
|ASI09 Human-agent trust exploitation|Explicit proposed change with a single-use, expiring review.|
|ASI10 Rogue agents|Fixed graph and bounded tool authority. No background autonomy.|

## Third-party disclosure and license

The repository includes original application logic, prompts, test fixtures and console design developed with OpenAI Codex assistance. React, React DOM, Scheduler, Zod, Lucide React, Vite, Tailwind CSS, TypeScript, Vitest and their plugins or type packages support the app. See [the manifest](package.json), [locked dependencies](package-lock.json) and [bundled license notices](public/THIRD_PARTY_NOTICES.txt). Inter and JetBrains Mono are self-hosted via Fontsource under the SIL Open Font License. OpenAI and Anthropic integrations are optional. The walkthrough uses an automated Chrome session driven by Playwright, actual Vitest output and FFmpeg encoding. No stock music or third-party application footage is included.

Original project code is available under the [MIT license](LICENSE).
