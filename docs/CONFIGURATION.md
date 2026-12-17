# Configuration

The language model, tools (MCP servers), the settings page, sign-in and voice. Every setting falls back to an environment variable; see [.env.example](../.env.example) for the full list.

## LLM providers
Chosen on the settings page (MIND), without a redeploy; the environment variables are the defaults (`llm/index.js`):

| Provider | Settings | Defaults from |
|---|---|---|
| `openai-compatible` | model, endpoint, API key | `LLM_MODEL`, `LLM_BASE_URL`, `LLM_API_KEY` (Ollama, vLLM, LiteLLM, OpenRouter…) |
| `openai` | model, API key | `OPENAI_MODEL`, `OPENAI_API_KEY` (api.openai.com; sends `max_completion_tokens`) |
| `anthropic` | model, effort, API key | `ANTHROPIC_MODEL` (default `claude-opus-5-5`), `LLM_EFFORT` (default `low`), `ANTHROPIC_API_KEY` |

Before settings, `LLM_PROVIDER=openai` meant any OpenAI-style endpoint, so it maps to `openai-compatible` unless
`LLM_BASE_URL` is api.openai.com. `LLM_PROVIDER=scripted` still forces the canned lines (tests); they are also the
fallback whenever a provider fails or isn't configured.

The model field suggests the saved provider's own models (its `/models`, or Anthropic's Models API) and takes any id.
**API keys are write-only**: the page never receives them, only whether one is set; leaving a key blank keeps it,
Clear removes it, and "Reset to defaults" keeps keys. With an incident tracker connected they are stored in its hal9000
settings document (served only to its API token, like MCP server headers; see [Optional integrations](INTEGRATIONS.md)). Changing the provider, model, endpoint or key
rebuilds the model on every ship within a minute and starts every conversation afresh (histories are in the old
provider's format). Claude runs at one effort for every call, so the prompt cache stays warm.

**Two questions at once.** Ask something while the 9000 is still working on an earlier question (type while you
talk, or ask again) and it answers both: the new question runs alongside, from the conversation so far, and is told
the earlier one is being handled separately. A third waits its turn. The eye speaks answers one after another in the
order they're ready, never cutting one off (a tap on the lens still stops everything); "One moment." is skipped while
an answer is playing. Both exchanges land in the conversation history.

**Conversation first.** Background model work (situation curation, drilldown suggestions) waits while anyone is in a
conversation turn; drilldown suggestions that would wait more than 25 s are skipped (the quick ones stay).

**Timing.** Every turn logs `TURN <s> answered: <n> model calls <s> (<tokens in, out>), <n> tools <s> — "<question>"`.
Slow answers are almost always model time, not tools: on Ollama Cloud an occasional call takes up to a minute even for
a one-line reply, while the same prompt a moment later takes under a second; a long investigation makes many calls.

**Hedged calls.** If a model call hasn't answered within `LLM_HEDGE_MS` (8 s for quick calls, 25 s otherwise), an
identical second request is sent and the first answer wins.

## Tools (MCP)
The 9000 can use tools from MCP servers mid-conversation. The model decides when (current facts, news,
weather, specific details), the eye says "One moment." and the monitor shows what's happening ("Searching the web for…").
Servers come from `MCP_SERVERS` (a JSON list in `.env`, or the `hal9000-keys` Secret in Kubernetes). With an incident
tracker connected ([Optional integrations](INTEGRATIONS.md)) they can also be managed on the settings page (`/settings`,
TOOLS·MCP); the 9000 picks up changes within a minute. The situation board and alert watch start as soon as Grafana's
tools arrive.

```
MCP_SERVERS=[{"name":"exa","url":"https://mcp.exa.ai/mcp?exaApiKey=...","tools":["web_search_exa","web_fetch_exa"]}]
```

`tools` is an allowlist; without one, only tools the server marks read-only are offered. `internal` lists tools
only the 9000's own code may call (wrapped so only safe operations are used). Optional `headers`
(e.g. `{"Authorization":"Bearer ..."}`) are sent with every request, and an optional `hint` tells the model how to
use that server (datasource ids, cluster names, which metrics are meaningful). Up to 4 tool rounds per question; results are
trimmed to 6,000 characters. Works with every LLM provider. For Grafana, use
[mcp-grafana](https://github.com/grafana/mcp-grafana) and list `alerting_manage_rules` (and `grafana_api_request`, for
traces) as `internal`:

```
MCP_SERVERS=[{"name":"grafana","url":"http://mcp-grafana:8000/mcp","internal":["alerting_manage_rules","grafana_api_request"]}]
```

**Tools load as they are needed** (`brain.js`). With under 40 MCP tools all are offered. With more (the estate's
servers offer over two hundred) a conversation starts with the 9000's own tools plus the MCP tools its instructions
and the servers' notes name (`query_prometheus`, `pods_log`…), and `find_tools`: the model describes what it needs
("pod logs", "search the web") or gives names, and the best matches (plurals folded, filler ignored, a tool's name
weighing more than its description, tools that change things only when the need is to change something) load from
its next step for the rest of the conversation. Smaller requests are faster and cheaper, and OpenAI's limit of 128
tools per request is never reached; past any provider's limit, the most-needed tools are kept and the rest logged.
An MCP tool named like one of the 9000's own (a server's `list_alerts`) is never offered: the 9000's wins.

**What the 9000 can do comes from the servers, not from prose.** Every turn, the persona gets a live "Your access"
paragraph built from the connected servers' own tool lists and the settings (`mcp.access()`): per server, how many
tools only read, which can change things directly, which only through an approved plan, and which changing tools are
switched off. A tool only reads when its server marks it read-only or its name says so (`list_`, `get_`, `search_`…;
many servers mark nothing, and Aiden marks every tool destructive). The paragraph overrides anything a hint, memory or
earlier conversation says about access, so hints should describe how to use a server, never what it may do.

**Slow tools are held, not timed out** (`held/index.js`). Another agent can take minutes to answer. The model's MCP
calls wait in the conversation for `tools.holdSeconds` (20 s); a call still working then is held: the model is told it
is waiting (and not to call it again), the turn ends, and the answer comes back later as an `[Automatic: held call …]`
turn in the room that asked. Slow is told apart from gone: the server must keep answering an MCP ping (every 30 s;
three misses and the call is lost), progress notifications reset the quiet clock, and a call that is alive but silent
for twice the longest it usually takes (learned per tool; `tools.quietMinutes` until then) is said to be quiet, once.
Nothing is given up before `tools.maxWaitMinutes`. The monitors show what the 9000 is waiting on; `waiting_on` lists or
cancels held calls. A call that timed out or was cancelled is never sent again (a changing tool is retried only when
the server said it had lost the session).

## Settings (`/settings`)
Open it from the monitor's **Settings** button (or the `,` key), or go to `/settings`. Every setting defaults to an
environment variable (`config/index.js`). Saving changes needs somewhere to keep them: with an incident tracker connected
([Optional integrations](INTEGRATIONS.md)) they are stored there (`/api/settings/hal9000`), apply within a minute on every
ship without a restart, and survive restarts. Without one, set them in the environment.

| Section | Settings |
|---|---|
| Mind | language model (from the models Ollama offers), reasoning on quick calls, when to re-send a stalled quick or full call |
| Persona | voice for new ships (SAL or HAL) |
| Situation board | most panels at once, survey interval, re-ranking interval, default snooze length |
| Alerts | announce from (critical or warning), check interval, don't repeat an announcement within |
| Tools · MCP servers | any built-in servers from `MCP_SERVERS` (read-only here), and the servers configured in settings (with their internal tools shown), shared with the incident tracker: add, test, choose tools (read-only allowed by default), turn off, remove |

Settings servers are read every minute: new ones connect, changed ones reconnect, removed or turned-off ones are
dropped. One with the same name or address as a built-in server is a duplicate and isn't used (so the model never
sees the same tools twice). Keys and tokens in URLs and headers are masked for people; only the 9000's service token
reads them.

## Sign-in
With `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` and `SESSION_SECRET` set (`auth.js`), every page, the
WebSocket and speech clips need a session; pages redirect to the identity provider (authorization code flow with PKCE)
and back. The session is a signed cookie (12 hours; no server-side store). The phone doesn't sign in itself: the
pairing QR on a signed-in monitor carries a 15-minute signed pass (renewed every 10 minutes) that signs the eye in as
that person for 30 days. The 9000 is told who is asking. `/auth/logout` signs out; `/auth/me` shows who you are.
**Machine access:** `AUTOMATION_TOKEN` (in `hal9000-keys`, at least 32 characters) is accepted as
`Authorization: Bearer <token>` on pages and the WebSocket. It acts as the identity `automation`, never as a person,
each connection is logged (`AUTH automation token: …`), and rotating it means replacing the Secret value and
restarting. It's what evaluations and post-deploy checks use.
Setting only some of the four variables stops the server at startup. With none set there is no sign-in, and the server
listens on 127.0.0.1 only; `OPEN_ACCESS=1` opts in to every interface (anyone who can reach the port can then use it).
Any OpenID Connect provider works; register the redirect `https://<your host>/auth/callback` and set `PUBLIC_URL`.
Keep `OIDC_CLIENT_SECRET` and `SESSION_SECRET` in a secret store (in Kubernetes, the `hal9000-keys` Secret).

## Voice
Chosen by `TTS_PROVIDER` (see `tts/index.js`):

| `TTS_PROVIDER` | Needs | Notes |
|---|---|---|
| `comfyui` | `COMFYUI_URL`, `COMFYUI_TOKEN` | Chatterbox nodes on a ComfyUI server. HAL: Chatterbox Turbo + `voices/hal-9000.wav`; SAL: Chatterbox Turbo + `voices/sal-9000.wav` (both F5-TTS demo voices, chosen by listening test) |
| `browser` | nothing | The eye's built-in speech synthesis; also the fallback for any clip that fails |

The server splits each reply into sentences, synthesizes them in order and serves them at `/tts/<id>`; the eye
plays them through a Web Audio speaker grille and drives the lens glow from their loudness. Repeated lines are cached.
The ComfyUI server needs the [ComfyUI_Fill-ChatterBox](https://github.com/filliptm/ComfyUI_Fill-ChatterBox) nodes installed.
