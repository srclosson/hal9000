# Architecture

How the code is laid out, how the 9000 describes itself, how fast it is, and how to extend and evaluate it.

## Layout
- `server.js`: static files, `/qr.svg`, `/api/lan`, and the `/ws` room relay (state merge + broadcast)
- `brain.js`: the 9000's persona + per-room conversation history (append-only; resets after 30 exchanges, 30 idle minutes, or a HAL/SAL switch)
- `commands.js`: voice/typed display commands, handled before the LLM
- `fixes/`: plans (propose_fix), approval by a signed-in person, running the steps, the check, records
- `aiden/`: Aiden for SRE as the deep investigator (match alerts, start and follow investigations, the AID panel)
- `traces/`: Jaeger traces through Grafana (find_traces; the waterfall layout and critical path for `trace` panels)
- `alerts/`: read-only alert access (list_alerts, get_alert) for alert stories; `watch.js` speaks up when alerts fire
- `home/`: the situation board: estate survey, concern scoring, curation
- `boards/`: live data boards (curated cluster health, ad-hoc panels) refreshed from Grafana
- `mcp/`: MCP client: connects to `MCP_SERVERS` and the servers in settings (synced every minute), exposes allowed tools, runs them
- `tts/`: pluggable speech (`comfyui.js`; browser speech is the fallback)
- `llm/`: pluggable providers (`anthropic.js`, `openai-compatible.js`, `scripted.js`)
- `public/eye.html`: the faceplate: black slab, metal trim, layered lens, mesh speaker (CSS only, no images)
- `public/monitor.html`, `public/displays.js`: Discovery-style displays, modes, views and hotkeys
- `docs/REQUIREMENTS.md`: the full specification

## Speed
The opening model call of each turn uses low reasoning effort (`LLM_FAST_EFFORT`, default `low`; or a separate
`LLM_FAST_MODEL`). Most conversation ends there; investigations think in full from the second call on. Situation
curation and drilldown suggestions use the quick path too. Typical times: chat 0.6–2 s, cluster health ~5 s,
"what needs attention" ~2.5 s, a full story 35–80 s (mostly model time).

## The 9000 on itself (`self/index.js`)
"Introduce yourself", "where are you running", "when were you trained", "what can you see", "what is the status of
your systems" and "walk me through your architecture" are answered from live facts, not scripted lines:

- `describe_self` reads the 9000's make-up now: version and uptime, the language model in use (Settings → Mind), the
  voice, the ship's eye and monitors, where it runs (`HOSTED_ON` plus pod, namespace and node from the
  downward API), each tool server and whether it is connected, memory, Incidents, Aiden, which tools a plan may run,
  and its telemetry. The training date is the knowledge cutoff of the model it names.
- `look` turns the eye's front camera on just long enough for one settled frame (the first few are skipped while
  exposure adjusts; six seconds at most), has the language model in use describe it, and puts the camera back as it
  was. Nothing is stored; the frame does go to the model provider. Introductions use it to mention something about
  the person ("I can see you're in a blue shirt"). Models without vision say so.
- A tour of its architecture is composed by the model with `show_story`: a flow diagram of its parts (manual nodes
  and edges, as `describe_self` reports them) and narrated notes, so it changes by itself when the model, voice or
  servers do. Flow diagrams with loops (eye ⇄ server) are laid out without them, and note panels shrink their text to fit.

## Evaluations
`node evals/run.mjs [ws://host]` asks the cases in `evals/cases.json` against a live estate and scores each: the
right tools used, the answer mentions what it must, length and time limits, no fallback reply. It writes
`evals/report-<time>.json`. `--only id,id` runs some; `--scenario "cause,words" [--ask "..."]` scores one question
after someone has caused a fault in the estate (the script never causes one). With sign-in on, set `EVAL_TOKEN`
to the automation token (or `EVAL_COOKIE` to a session cookie). Baseline (2026-10-20): 10/10 passed (including `slow-trace`).

## Adding an LLM provider
To add another provider, drop a module in `llm/` exposing `create(config)` → `{ name, send(system, messages, tools), toolResults(calls, results), describeError(err) }` and register it in `llm/index.js`. `send` returns `{ reply, message }`, or `{ toolCalls, message }` when the model wants tools.
