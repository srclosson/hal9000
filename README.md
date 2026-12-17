# 9000 Series

An observability assistant you can talk to. It watches your clusters through Grafana (Prometheus, Loki, Jaeger/Tempo),
puts live boards on every screen in the room, investigates alerts and tells you the story out loud, and proposes fixes
that only run after a person approves them.

It runs in two styles. **Ship** mode is a homage to the 9000-series computers: a phone becomes the glowing **eye** that
listens and speaks, and computers and tablets become cockpit-style **monitors**, kept in sync over WebSockets.
**Dashboard** mode (`/dashboard`) shows the same boards and conversation as a plain operations page, with no fiction.

![Ship systems in Descriptive view](screenshots/Screenshot-Systems.png)

| | |
|---|---|
| ![A live board: a latency panel on the situation board, compared with yesterday](screenshots/Screenshot-Board.png) | ![An incident story: error rates by service, error logs, what changed and the next step](screenshots/Screenshot-Pods.png) |
| ![The plain dashboard (`/dashboard`): the same boards without the fiction, with a chat for questions](screenshots/Screenshot-Dashboard.png) | ![Full mode, Simple view](screenshots/Screenshot-Front.png) |

## What it does

- **Situation board.** It surveys every cluster each minute and shows only the problems that need attention, each one
  marked new, worsening or chronic, with its likeliest fix.
- **Live boards on request.** Ask "how is the retail cluster doing?" or "show me latency against yesterday". It
  designs the panels from PromQL, LogQL and traces, and keeps them refreshing.
- **Alert stories.** When an alert fires it collects the evidence in a few seconds (blast radius, what changed, logs,
  traces, restarts), then narrates a guided tour across the monitors.
- **Fixes with a human in the loop.** It changes nothing by itself. A fix is a plan of exact tool calls with a check
  and an undo, and it runs only after a signed-in person approves it on a monitor.
- **Any model, any tools.** Anthropic, OpenAI, or any OpenAI-compatible endpoint (Ollama, vLLM, LiteLLM). Tools come
  from MCP servers. Without a model it falls back to scripted replies.
- **It observes itself.** OpenTelemetry traces, metrics and logs for every answer, Pyroscope profiles, browser
  monitoring with Faro, and a confusion score for its own reasoning.

## Quick start

Needs Node 24 or later.

```bash
npm install
cp .env.example .env
npm start
```

1. Open http://localhost:9000/monitor. It creates a ship (a four-letter room code) and shows a QR code.
2. Scan the QR code with a phone and tap to activate: the phone becomes the eye and speaks the replies.
3. Type to it on the monitor (`/`), or tap the lens on the phone to talk (voice needs HTTPS).

With no model configured it uses scripted replies, so this works with no API key. To make it useful:

- **A model:** set `ANTHROPIC_API_KEY`, or `LLM_PROVIDER=openai` with `LLM_BASE_URL` and `LLM_MODEL` for any
  OpenAI-compatible endpoint.
- **Your telemetry:** add [mcp-grafana](https://github.com/grafana/mcp-grafana) to `MCP_SERVERS`.
  The situation board, live boards and alert watch start once its tools connect.

**Without sign-in, the server only listens on this computer.** To use a phone as the eye on a network you trust, set
`OPEN_ACCESS=1` in `.env`; anyone who can reach the port can then use it. For anything shared, set up sign-in (see
[Deploying](docs/DEPLOYING.md)).

## Documentation

| Guide | What's in it |
|---|---|
| [Using the 9000](docs/USING.md) | The eye and monitors, modes and views, hotkeys, touch, voice commands, the chat drawer |
| [Features](docs/FEATURES.md) | Situation board, live boards and panel design, alert stories, investigations, baselines, timelines, plans and approvals, snoozing |
| [Configuration](docs/CONFIGURATION.md) | Language models, MCP tools, the settings page, sign-in, voice |
| [Deploying](docs/DEPLOYING.md) | Security checklist, container image, Kubernetes with Kustomize, kiosk screens |
| [Observability](docs/OBSERVABILITY.md) | OpenTelemetry, Pyroscope and Faro setup, self-checks, the confusion score |
| [Optional integrations](docs/INTEGRATIONS.md) | An incident tracker and shared memory, a deep-investigation agent, capability requests |
| [Architecture](docs/ARCHITECTURE.md) | Code layout, speed, self-description, adding a model provider, evaluations |
| [Requirements](docs/REQUIREMENTS.md) | The full specification |
| [Canvas](docs/CANVAS.md) | Design notes for editable views |

## Tests

```bash
npm test
```
