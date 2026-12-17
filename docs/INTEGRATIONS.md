# Optional integrations

Everything on this page is optional and off unless configured. Without these integrations, settings come from environment variables (the settings page can't save changes), snoozes are kept in memory, there is no incident tracker, and the 9000 does its own investigations.

The incident tracker and the investigation agent are StackGen products (StackGen Incidents and Aiden for SRE). The memory server is any MCP vector store.

## StackGen Incidents and memory
With `INCIDENTS_URL` and `INCIDENTS_TOKEN` set (`incidents/index.js`), the 9000 works with
StackGen Incidents. Set `INCIDENTS_PUBLIC_URL` to the address people open it at, for links from the monitors:

- **"Open a SEV2 incident for this"**: `open_incident` declares it, attaching the evidence the 9000 last gathered
  (within 30 minutes), credited to "<you> via HAL 9000". Also `list_incidents`, `update_incident` (status, severity,
  cause, resolution) and `add_incident_note`. It offers an incident when a story shows a real problem, and only opens
  one when asked.
- **Memory in every investigation**: `investigate` adds "What StackGen already knows" (past incidents, causes, fixes,
  chronic issues, other agents' investigations), retrieved within a 500-token budget. `recall_memory` answers "have we
  seen this before?" and "what fixed it?". It reports only what is recorded and says when no fix is.
- **Memory first** (`memory/index.js`): with a memory MCP server in settings (`mcp-qdrant`, tools `qdrant_find` /
  `qdrant_store`; names set under MEMORY, `qdrant-find` spelling works too), every question is preceded by a memory
  search (the question plus the alarm and the panel it is about, at most 2.5 s, typically under 1 s) and the results go
  in front of it, so each answer starts from what is already known. Incidents writes its memories to the same store,
  so one search covers both. The model gets `recall` (search again) and `remember` (store a fact, with kind, cluster,
  service, date and author in Incidents' metadata shape) and is told to store anything that will matter again without
  being asked; Aiden's findings and what each approved plan did are stored automatically. The memory server's raw tools
  are taken as internal whatever its allowlist, so the model only reaches memory through those two (and Incidents'
  `recall_memory` is not offered alongside). Without a memory server, answers start as before.

## Aiden, the deep investigator
`aiden/index.js` connects Aiden for SRE (StackGen's AI SRE) as the 9000's deep investigator. The 9000 answers in seconds;
Aiden takes minutes, with several agents and its own verification. When an alert fires, the 9000 tells the quick story
and, in parallel, asks Aiden to investigate the same alert (once, whichever ships hear it). Panel **AID** joins the
story board (one place beyond the usual six) and follows it: finding the alert, queued, investigating with a clock,
then its findings. The result is spoken on every ship that heard the alert or shows the panel, goes into the chat with
*Open in Aiden* and the full findings, onto the open incident for that alert (incidents carry `alert_uid`; one declared
later gets the result too), and into memory. `aiden_investigate { alert_uid }` lets the model start one on request.

Aiden is an MCP server configured in settings (any name). Aiden's alerts don't carry the Grafana rule uid, so the 9000
matches on the title (Aiden's read `<rule title> : <summary>`), preferring the same service and namespace; when Aiden
hasn't ingested a new alert yet, the 9000 asks it to sync and keeps looking for five minutes. Four of its tools must be
set as **internal** on that server (only the 9000's code calls them): `sre__sre_list_alerts`, `sre__sre_sync_alerts`,
`sre__sre_start_investigation`, `sre__sre_get_investigation`. Every Aiden tool is marked destructive, so none is offered
to the model unless allowlisted. Settings: `aiden.workspace` (`AIDEN_WORKSPACE`; empty turns Aiden off), `AIDEN_URL` (where its links point) and
`aiden.autoInvestigate` (on / off).

## Capability requests: build, try, then ship
When a question can't be answered because something doesn't exist (a service sends no traces, a metric is missing,
the monitors can't draw what's needed), the 9000 says so and offers to have it built. He never approves, merges or
deploys his own work: two gates, each held by a signed-in person.

**Gate 1, "may I build it?"** A plan (the usual plan card) whose first step is the built-in `aiden_request_change`
{ repository, kind (instrumentation, panel, feature), title, need, reason, change }, followed by steps telling the
owners a request is in progress (team chat, issue: "Ask first" tools). Approving only lets Aiden work: the workflow
named in Settings → Capabilities (default `capability-request`) makes the change on a branch and opens a pull request.
A run still going is followed through its Aiden session; one waiting for an approval in Guild is reported.

**Gate 2, "ship what you tried?"** A deployer outside the 9000 builds the branch and puts up a preview, then records it
here (address, exact image digest, eval scores against production). Every ship's monitor then shows the **Ready to
try** card (key `y`): what was missing, the change, the build, evals (and anything that regressed), who has tried it.
**Try it** goes through `/try/<id>`, which records who opened which build. Then:
- **Ship what I tried** (two clicks, only for someone who tried this build) pins its digest; the deployer can report
  only that digest as shipped, anything else is refused and announced.
- **Send feedback** goes to Aiden on the same session and pull request; the old preview is torn down and a new one
  built when the branch updates.
- **Reject** asks Aiden to close the pull request; the preview is torn down. Untried previews expire after
  `capabilities.trialHours` (default 72) and are torn down.

Sandboxes, by kind (the record's `sandbox`, for the deployer): `preview_app` (a preview 9000 at its own address, run
with `HAL_PREVIEW=1`), `preview_service` (a preview copy of the service in its own namespace, telemetry tagged
`deployment.environment=preview`); `in_place` (a view preset tried on the requester's monitor) comes with the canvas.
Branch code is never loaded into the normal monitor, which carries the person's sign-in.

Requests are kept in StackGen Incidents (scope `hal9000-capabilities`) so a trial survives restarts (only from inside
the cluster; `CAPABILITIES_TEST_FILE` keeps them in a file for local testing).

### The deployer interface
The 9000 does not build or deploy previews. A deployer (CI with its own scoped credentials) uses the bearer token in
Settings → Capabilities → Deployer token:

| Call | What it does |
|---|---|
| `GET /api/capabilities` | every request with `wants`: `preview` (build the PR's branch), `ship` (merge and roll out exactly `digest`), `teardown` (remove the preview at `url`) |
| `POST /api/capabilities/<id>/preview` `{ url, digest, evals?: { prod, preview, regressed: [] } }` | the preview is up (https, `sha256:` digest): ready to try |
| `POST /api/capabilities/<id>/shipped` `{ digest }` | rolled out; refused unless it is the approved digest |
| `POST /api/capabilities/<id>/torn-down` `{ url? }` | a preview is gone |
| `POST /api/capabilities/<id>/merged` | the PR merged (when no GitHub token is set here) |

The deployer cannot approve: shipping is decided only on a monitor of the real 9000.

No deployer ships with the 9000. Any CI that can reach the 9000 and build previews can use the API above.

### Preview mode (`HAL_PREVIEW=1`)
A preview 9000 sees what the real one sees and changes nothing: only read tools are offered and changing calls are
refused, no plans (so no requests or approvals), no alert announcements or automatic Aiden investigations, no writes
to StackGen Incidents (incidents, timelines, settings, request records), memory writes go to a scratch collection
(`HAL_PREVIEW_COLLECTION`, default `hal9000-preview`). Its monitors show PREVIEW; its capability API answers 503.
