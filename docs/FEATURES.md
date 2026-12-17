# Features

What the 9000 does with your metrics, logs, traces and alerts. Everything here works with Grafana (Prometheus, Loki, Jaeger/Tempo) reached through the [mcp-grafana](https://github.com/grafana/mcp-grafana) MCP server.

## Situation board (the home screen)
When Grafana is connected, the monitors' home screen is no longer the fixed COM…MEM: it's the **situation board**,
the six clusters most worth attention right now. `home/index.js` surveys the estate every minute (error rate, worst
latency, crash-looping pods, restarts, unready nodes and pending/firing alerts per cluster, plus 30-minute trends),
scores each cluster's concern, and every 5 minutes the 9000 picks the six panels and writes a one-line insight for
each ("13 nodes not ready; latency down 40% suggests possible traffic loss"). Without an LLM the scores decide.

- One panel per cluster, coded RET, GAM, FIN, HLT, K8S…, showing its most telling signal; Simple view shows health
  by colour, Descriptive view the live value, trend and insight.
- It recomposes straight away when an alert fires or resolves. Stories and asked-for boards replace it temporarily;
  **"clear the board"** comes back to it.
- **"Show the ship systems"** brings back COM…MEM; **"show the situation"** / "the main screen" returns.
- Ask "what needs my attention?" and the 9000 explains the board (`get_situation`).

## Live data boards
Ask "how is the retail cluster doing?" and the 9000 puts a live six-panel board on every monitor while it answers:
ERR (error rate), LAT (worst latency), RPS (traffic), CLB (crash-looping pods), RST (restarts, last hour), NOD (nodes not
ready). Other "show me…" requests get an ad-hoc board of up to six panels the model composes from PromQL (each query is
tested first; empty panels are dropped). Boards refresh every 15 s and work with all the usual keys, taps and views:

- **Simple** view: the letters with a status tag: an inverted **CRIT** box (subtle blink), a yellow **CAUTION** chip, or **NON FUNCTION**.
- **Descriptive** view: the live value, a 30-minute trend, or a ranked list (e.g. which pods are crash-looping).
- Say **"clear the board"** / **"show the ship systems"** to bring back COM…MEM.

Panel kinds (the 9000 picks one per panel; ask by name, e.g. "show me a heatmap of API server latency"):

| Kind | Shows |
|---|---|
| `stat` | One live number |
| `timeseries` | Number plus a trend, with warn/crit lines and a "since" marker |
| `graph` | Detailed trend: up to five series with axes, time scale and a legend |
| `list` | One ranked row per series |
| `bargauge` | Segmented gauge per series against a scale, warn/crit marked |
| `table` | Label columns plus the value, worst first, with fault chips |
| `histogram` | A distribution as bars: Prometheus `_bucket` histograms (headline p95, with p50) or many series binned by value |
| `heatmap` | A distribution over time: histogram buckets per time step, or one row per series |
| `state` | State timeline: one band per series, coloured by state (e.g. up/down) |
| `flow` | Data-flow diagram: services as boxes, calls as moving arrows with rate and error %, faults lit yellow/red. Live from the trace service graph (`traces_service_graph_request_total` / `_failed_total`), centred on named services (two hops; shared hubs like redis aren't expanded) or, with none named, on the failing part; or nodes and edges the 9000 writes itself, each with an optional query |
| `trace` | One request as a waterfall: a bar per span, nested by caller, failing spans red, the critical path bright, and a CRITICAL PATH line saying where the time goes by service. From Jaeger (see Traces below), picked once and pinned by id: the slowest recent trace through a service, a failing one, one that also visits another service, or a given id |
| `logs`, `note`, `events` | Live Loki lines; a few words; a timeline |

**Drilldown.** Every data panel's code (with a small ▾) is a button. Click it (or press `d`) for an **Ask SAL/HAL about
this** button, four likely questions, and a box for your own. The first questions come straight from the panel's data
(the faulty service, the top item, the alerting cluster); a few seconds later the 9000 replaces them with sharper ones
of its own (cached per panel and health for two minutes). A question asked this way carries the panel's code, its live
values and its query, so the answer is about that data, and the transcript shows `You · ERR`.

On a `flow` diagram the boxes and arrows are clickable too: a service box opens questions about that service ("Show the
slowest trace through payment-gateway", "Why is it failing?"), an arrow about that call ("Show a failing call from
checkout-api to payment-gateway"). Trace questions put a `TRC` waterfall next to the flow.

**Traces.** `show_trace { service, through?, failing?, traceId? }` adds a `trace` panel to the board on screen (or opens
its own); `find_traces` lists recent slow or failing traces for the model to compare. Both read Jaeger (Grafana
datasource `TRACE_DATASOURCE`, default `jaeger`) through Grafana's `grafana_api_request` MCP tool, which is set as
*internal* on the `mcp-grafana` server in settings: the 9000's code only sends GETs to the Jaeger datasource's read
endpoints, and jq on the MCP server trims each answer. Duplicate spans (some Jaeger setups store every span twice) are
dropped before layout.

You don't have to click: the monitor tells the 9000 which panel you're looking at (the one under your mouse after a
moment's pause, the one open in Single mode, or the last one you drilled into), for two minutes. So "why is that so
high?" spoken to the eye or typed into the console is answered about that panel; naming its code works too.

A panel without a code gets one from its title's initials. Display voice commands only apply to short targets with no
data words, so "show me a detailed graph of memory by pod" reaches the 9000 instead of switching views.

Implemented in `boards/index.js` (curated boards live there); queries go through the Grafana MCP `query_prometheus` tool.

### Panels the 9000 designs (`compose`)
The panel kinds are a vocabulary, not a menu: for each request the 9000 decides how best to show the data, and may
choose something better than what was asked (and says why). Its own designs use kind `compose`, a small visual grammar
the monitors draw in the house style (`boards/compose.js` reads the data, `displays.js` draws it). The model writes a
description, never code, so anything it can describe is safe to draw and looks like it belongs on the ship.

- **layers** (up to five), each a PromQL query with a `label`, `by` (the label naming each series), `unit`, `axis`
  (`right`: its own scale at the right, for a metric in other units, e.g. dBm beside degrees), `shift`
  (minutes back, laid over the present: 1440 = this time yesterday, 10080 = last week), `style` and `hero` (the line
  the eye goes to). Other layers show the hero's series where they have them, so yesterday's telem-api sits under today's.
- **layout** `time` (styles line, dotted, faint, area, step, bars, points), `bars` (one row per series, one bar per
  layer, e.g. every service now against last week; solid, outline, faint) or `scatter` (layer 1 on x, layer 2 on y,
  one point per series, outliers named).
- **headline** `last`, `max`, `min`, `avg`, `change` (the hero against another layer, e.g. "+1.2% VS YESTERDAY") or
  `none`; **refs** (an SLO or limit line), **spans** (a shaded outage or deploy window, times ISO or `-90m`),
  **callouts** (words pinned to the line), **y** (fix the axis), **caption** (what to notice).

**Signals together, with nuance.** Time panels draw ~240 points, each the max (or `over`: avg/min) of its step, so a
30-second spike in an hour is never sampled away. Every trend reports its **context** (peak and when, typical level,
spikes and the longest), drawn above the plot and given to the model, so a spike reads as a spike. **`events`** lays
other signals on the hero line at their times: `logs` (LogQL), `traces` (a service's failing or slow traces; a click
opens the waterfall), `profiles` (reserved for Pyroscope; until it is connected the panel says so). Each marker sits on
the line, so the ones before a rise are at its foot, and its label shows how far the line moved after it (↑0.2).
Labels take separate lanes; crowded ones are grouped (+4).

**Story cards** (`layout: "story"`, `elements`): a card that tells a data story in up to four stacked elements, each
drawn by the same code as a full panel: `trend` (a time chart with layers and events), `trace` (a waterfall),
`logs` (matching lines), `stat` (one number), `note`. Hover, markers and clicks reach the element under the pointer.

**Replay.** During a story tour, the narrated panel's trends draw themselves left to right in step with the
narration (about 0.4 s a word), events appearing as the line reaches them, behind a bright "now" cursor.

**Hover (spec 2.0: function first, design language second).** On trends, a crosshair with a dot on each line and a
tooltip plate: the time, every line's value then, and the events and changes near it. Markers, change marks and fix
strips show their full text and what clicking does. Anything shortened to "…" shows in full on hover (log lines and
labels are sent whole; the screen shortens them), as do panel titles and the footer line.

**Metric browser** (`n`, or Metrics in the 9000 logo menu). Every metric name Prometheus has, for one cluster or all,
filtered as you type (plain text or a regex), each marked counter, histogram or gauge by its name. **Drag a metric onto
a panel** that charts numbers and the 9000 is asked to work it into that panel: he decides how (rate a counter, match
the panel's labels, give it its own scale at the right) and redesigns the panel in place, then says what the two show
together. Drop it anywhere else, or click it, and he shows it on its own. The question goes into the conversation like
any other, so it is clear what was asked. (`GET /api/metrics?cluster=` serves the list, through the Grafana MCP
server's `list_prometheus_label_values`.)

`design_panel` puts one panel up, or with the code of a panel on screen redesigns it in place ("superimpose
yesterday on the VIT panel"); on the situation board, the board becomes the ship's own with that panel replaced.
Naming a panel's code in a question makes it the panel the question is about, with its queries. `show_panels` and
`show_story` take `compose` panels too.

## Alert stories
Ask "what's going on?" or about a specific alert, and the 9000 investigates before it speaks: the alert's query,
threshold and start time, the same signal across the cluster (blast radius), restarts and traffic, dependencies, and
logs. It then builds a story board of up to six panels in narrative order (what is happening, impact, blast radius,
what changed, evidence, next step) and **narrates it as a guided tour**: as each sentence plays, every monitor zooms to
the panel it's about, then returns to where it was. Add `?follow=0` to a monitor's URL to keep it out of tours.

- Story panels can be `timeseries` (with dashed warn/crit threshold lines and a "since" marker), `list`, `stat`,
  `logs` (live Loki lines), `note` (a few words) or `events` (a timeline).
- Alerts come from Grafana via `list_alerts` / `get_alert` (`alerts/index.js`), a read-only wrapper over the
  `alerting_manage_rules` MCP tool, which is configured as `internal` (never offered to the model) because it can
  also create and delete rules.
- Rule write-ups are treated as runbook notes: the 9000 says "the runbook suggests…" and checks them against live data.
- Tool calls are logged on the server (`TOOL name args`).

### Speaking up unprompted
`alerts/watch.js` checks Grafana every 30 s (no LLM involved). When an alert **starts** firing, every ship with
announcements on gets:
1. the alarm: the eye turns red and pulses (even in SAL's blue theme), monitors show a blinking **ALERT** badge and a
   red frame;
2. an immediate heads-up: "Excuse me. The Checkout API High Error Rate alert has just started firing in the retail
   cluster. I am looking into it now.";
3. the investigation and narrated story tour, as if you had asked.

When it **resolves**, the alarm clears and the 9000 says so, waiting until it isn't mid-sentence. Alerts already
firing when the server starts aren't announced, and the same alert isn't re-announced within 10 minutes.

| Say | Result |
|---|---|
| "Acknowledged", "I'm on it", "silence the alarm" | Alarm off (the story carries on) |
| "Mute alerts", "stop announcing alerts", "quiet mode" | No unprompted announcements for this ship |
| "Resume alerts", "turn on alert announcements" | Announcements back on |

Settings: `ALERT_WATCH` (on/off), `ALERT_WATCH_SECONDS` (30), `ALERT_MIN_SEVERITY` (`critical`; or `warning`).
For local testing without touching shared demo data, `ALERT_WATCH_OVERRIDES` names a JSON file
(`{"<rule uid>": "firing"}`) applied to every alert read; never set it in a deployment.

## Investigations: evidence first, then judgement
Stories no longer cost a dozen model round trips. One tool, `investigate` (`evidence/index.js`), takes an alert uid
(or a cluster and service) and gathers in parallel, in code, in a few seconds:

- the alerting signal over the last hour and when it crossed its threshold;
- every service's errors and latency against 30 minutes ago and traffic against an hour ago, flagging what moved;
- rollouts and config changes in the last 2 hours (`changes/index.js`: new ReplicaSets from kube-state-metrics, and
  deploy/scale/config lines from the Kubernetes event log streams);
- restarts, crash-looping pods and unready nodes; failing calls to and from the service from the trace service graph;
- recent error log lines; other active alerts; runbook notes (treated as a hypothesis);
- **alert coverage gaps** (below); and whether the rule itself is broken (a rule that cannot evaluate "fires" on its error).

It hands the model that digest plus ready-made, tested panels (ALR signal, BLR blast radius, CHG what changed, EVD
error logs, FLO data flow, RST restarts), so the model only decides what it means and narrates. A rule with no cluster
label has its cluster found by running its query. A kubernetes story now takes ~7 model calls instead of ~9–12 and
names a cause (for example, storage full on VictoriaLogs starving Tempo, SkyWalking and Hubble).

## Baselines: new, worsening or chronic
The situation board reads every signal now, 30 minutes ago **and at the same time yesterday**, and classes each problem:
*new* (fine yesterday), *worsening* (up 25% in 30 minutes), *chronic* (just as bad yesterday) or *steady*. Chronic
problems rank lower; new ones higher. On the monitors a chronic warning shows an outlined **CHRONIC** tag instead of
the yellow CAUTION chip, a chronic critical shows **CRIT CHRONIC**, and a new one adds **NEW**. Every trend panel
draws yesterday's line faintly (dotted) under today's, and marks changes in its cluster. Ask "is this new?" and the
9000 answers from the comparison.

## Changes on trends
`changes/index.js` turns rollouts (new ReplicaSets) and Kubernetes event lines into changes: each is classified
(DEPLOY, ROLLBACK, SCALE, CONFIG, UPGRADE) and named by its service, a burst of events for one service is one change, a
rollout's own scaling is folded into its deploy, and noise is dropped: pod scheduling, probes, and heartbeats (the same
message three or more times in the window, such as the estate's "scaled up replica set … to desired count" every 30 s).
On a trend, each change is tied to what the panel's line did in the ten minutes after it against the ten before. Only
changes that matter to the panel get words: on a service the panel's query names, or followed by a move (30% or a
threshold crossed), e.g. `DEPLOY CHECKOUT-API V2.4.0 · ↑ +3 MIN`; the rest are short dotted ticks. Click a mark for its
card: when, what kind, each event with its time, what the line did next ("rose 0.4% → 3.1% within 3 min"), and *Ask
SAL/HAL: did this cause it?*. The model hears the marked changes with each panel. In a story tour, a narration about a
change lights its mark (or its row on a "What changed" timeline) and dims the others; the eye sends it as `focusMark`
alongside `focus`. For local testing only, `CHANGES_TEST_FILE` names a JSON file of `[{ cluster, minutesAgo, text }]`
event lines to add (never set in the deployment).

## Timelines: the story over time
Panel kind `timeline` (`timeline/index.js` collects, `boards` reads, `displays.js` draws) puts what happened around an
alert (`alert_uid`) or an incident (`incident`) on one time axis: the signal on top (the alert's own query unless
`query` is given, with its threshold), and below it a lane of events, each with its own mark and colour: the alert firing
(▲ red; "Firing since …" at the left edge when it started before the window), changes in its cluster (◆ yellow), the
alarm on the monitors, the acknowledgement (●), Aiden starting and its finding (○ blue), plans proposed, approved and how
they ended (■ amber; a check that held ▼ green), and the incident's own timeline (status, severity, findings, notes).
The window runs from a little before the first event to now (at least 15 minutes, at most a day). Labels go into the first
lane with room; click an event (mark or words) for its card (the detail behind it: Aiden's finding, a plan's steps, a
change's events) and *Ask SAL/HAL about this*. `investigate` offers it as panel **TML** in alert stories (in place of the
"What changed" list), and a narration about an event lights it.

## Alert coverage
`alert_coverage` (`coverage/index.js`) finds problems no *working* alert rule would catch: a signal past its warning
line in a cluster where every rule querying that metric for that cluster is missing or fails to evaluate. Each gap
comes with a proposed rule (query, threshold, `for`, severity) for a person to review and add in Grafana; the 9000
never creates rules. Gaps also appear in every investigation. Rule details are fetched once (8 at a time) and cached
for 15 minutes, warmed after each survey.

## Fixes, not just problems
Every situation card carries its most likely fix and what it takes, in a strip along the bottom:

| Effort | Meaning |
|---|---|
| **AUTO** (white) | a tool set to "Ask first" can do it: one approval runs it |
| **QUICK** (yellow) | a known small change, minutes of someone's time |
| **PROJECT** (outlined) | real engineering or many steps |
| **INVESTIGATE** (dim) | nothing points to a cause yet; the fix is the one most telling check |

They come from the same curation call that ranks the board, run in full reasoning every few minutes, which now gets,
per cluster: **what is behind each signal** (the worst three services by errors or latency, the crash-looping
containers with their restarts, the nodes not ready: `detail` queries in `home/index.js`), **memory** searched with
those names (score ≥ 0.5, so "hubble-relay crash-looping" finds the expired certificate HAL stored earlier), Aiden's
**runbooks** (from the investigation agent, when connected; see [Optional integrations](INTEGRATIONS.md)), and the **tools a plan may run**. The model gives the single
likeliest fix even when it is not yet confirmed, names the service, pod or node, says what it rests on (memory,
runbook, signals), and only says "investigate" when nothing points to a cause; AUTO is only allowed when an Ask-first
tool exists. Clicking the strip asks the 9000 ("Fix: …"): it confirms the fix with a quick check or two, proposes a
plan when a tool can do it, otherwise says exactly what to do and who would do it, and offers an incident.
`get_situation` and the monitors line include each card's fix, so "what should I do about the board?" leads with
fixes. `DEBUG_FIXES=1` logs the evidence per cluster.

## Fixing things: plans, approved on the monitors
The 9000 changes nothing on its own. Its only way to change anything is `propose_fix`: a **plan** of exact tool calls
(at most six), with the problem and its evidence, what should change, a PromQL **check** (a value that should go below
or above a threshold within some minutes), the risk, and an **undo**. Steps may only use tools set to **Ask first** on
the settings page (Off / Use / Ask first per tool); those are never offered to the model directly, and `mcp.call` refuses
them unless they run as a step of an approved plan. Each step's arguments are checked against the tool's schema.

The plan goes on the board as panel **PLN** (one place beyond the usual six) and the **plan card** opens on the
monitors: every call with its server and arguments, the check, the risk and the undo. A **signed-in person** approves it
there (two clicks: the first arms the button) or by voice from an eye signed in as them ("approve the plan" / "reject the
plan"); never the automation token (with sign-in off, only when `ALLOW_UNSIGNED_APPROVAL=1`, for local testing). The
approval is for exactly the plan shown (a hash); a changed plan is a new plan. Undecided plans expire after
`fixes.expireMinutes` (default 15); a new plan replaces the ship's undecided one. Once approved, the steps run in order
(a failed step stops the rest), then the check is watched; the 9000 says what happened (worked, ran but the change hasn't
shown, failed) and the card offers to propose the undo, as a new plan that needs its own approval. The approval and the
outcome go on the incident it is for (named, or the open one for the alarm's alert); a plan whose check held is
remembered as a fix. `plan_status` lets the model report on it. Code: `fixes/index.js`.

## Snoozing, and an honest board
**The situation board shows only real problems**: a cluster earns a panel with a signal at warning or worse, or
alerts firing or pending, that nobody has snoozed; up to six, most important first. Calm clusters never fill space.
When nothing qualifies, one panel says so: "Nothing needs attention" (or "Nothing new needs attention. N known issues
snoozed"). The 9000 is told the same and never invents a concern.

**Snooze** a known irritant so something else can take its place:

| How | |
|---|---|
| Voice or typed | "snooze gaming for two hours", "snooze this" (the panel you're looking at), "hide GAM until tomorrow", "dismiss the healthtech panel", "snooze the kubernetes alerts for a day"; "unsnooze gaming", "bring gaming back", "unsnooze everything" |
| Drilldown menu | the Snooze row on a panel's menu: 1 hour, 4 hours, 1 day |
| Keyboard | `s` snoozes the selected (or open) panel for 4 hours |
| In conversation | the model's `snooze_problem` / `unsnooze_problem` tools |

A snooze covers one problem: a cluster's signal (or, for a cluster shown only for its alerts, its alerts). It
lasts 4 hours by default, and lifts early if the problem gets worse than when it was snoozed. With an incident tracker
connected, snoozes live there (`/api/snoozes`), so every ship shares them and they survive restarts, with who and why;
otherwise, and whenever it is unreachable, the 9000 keeps them in memory. On a one-off data board, "snooze" or "dismiss" removes that panel; an
empty board returns to the situation board. `get_situation` lists what is snoozed.

**Screen space**: in Full mode panels are laid out in rows that always fill the screen (`layoutRows`): for each
possible number of rows, panels are spread with the extra ones in earlier rows, and the arrangement whose cells come
closest to a comfortable shape wins. On a 16:10 screen: 2 side by side, 3 → 2 over 1, 4 → 2×2, 5 → 3 over 2, 6 → 3×3
rows of 3, 7 → 4 over 3, 8 → 4×2; portrait screens stack. Arrow keys move by position (up/down goes to the nearest
panel in the next row).

## Acknowledging the alarm
When an announced alert fires, the ship alarms: a blinking red **ALERT** badge and frame, the eye's lens blinking red.
**Acknowledge** (the lit footer button, `a`, or saying "acknowledged" / "I've got it"; a corner button appears when the
footer is hidden, as during a story tour) says someone has it. It is one acknowledgement per alert, shared by every
ship: the badge reads `ACK <who> <time>`, the frame and lens calm to a steady glow, and the story, board and Aiden carry
on. It goes on the open incident for that alert (or on one opened for it later, by `alert_uid`) as a timeline entry and
in the incident's `acknowledged_at` / `acknowledged_by` / `detected_at`, so the incident tracker can show the **median time
to acknowledge** next to identify and resolve (all measured from detection where known). The alarm comes back when a
new alert fires, or when this one is still firing `alerts.ackMinutes` (default 30) after it was acknowledged and its
incident hasn't moved on to identified or monitoring. Resolving the alert clears it.

The footer's **Incidents** button shows the alarm's own incident (`INC-0007 · SEV2`), else how many are open (checked
every 30 s); its menu lists them (each a link when `INCIDENTS_PUBLIC_URL` is set), and offers to declare one for an alarm
without one. This needs an incident tracker ([Optional integrations](INTEGRATIONS.md)).
