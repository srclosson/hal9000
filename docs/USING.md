# Using the 9000

The eye, the monitors, and how to drive them by keyboard, touch and voice.

## Using it
1. On the computer, open http://localhost:9000/monitor. It creates a ship (a 4-letter room code) and shows a QR code.
2. Scan the QR with the phone and tap to activate. Without sign-in (OIDC) the server only listens on this computer;
   to reach it from a phone on a network you trust, set `OPEN_ACCESS=1` in `.env` (anyone who can reach the port can then use it). The phone becomes the eye and speaks the replies.
3. For more monitors, use "Copy link for another monitor". Each monitor keeps its own mode and view.

Talk to the computer by tapping the lens on the phone (needs HTTPS), or type on a monitor (`/`).
**Double-tap the lens for talk mode:** hands-free conversation where the eye listens again after every reply.
A chime and a faintly glowing grille show it's on; double-tap again (or say "that will be all") to end it.
It also ends by itself after 5 minutes of silence.
HAL/SAL switches the red or blue theme on every screen. Alert pulses the eye.

### Modes and views
A monitor shows either all the systems (**Full** mode) or one system filling the screen (**Single** mode),
each as just its three letters (**Simple** view) or as an animated graphic (**Descriptive** view).
Systems, in order: 1 COM, 2 NAV, 3 GDE, 4 HIB, 5 ATM, 6 MEM, 7 EYE, 8 JUP (eight systems lay out 4 × 2).

- **EYE** is what the 9000 sees: the phone's front camera through a fisheye, with a blinking LIVE mark. The eye only
  turns its camera on while some monitor shows this panel in Descriptive view (and the tab is visible), sends about
  five small JPEG frames a second through the server, which passes them straight to those monitors and stores
  nothing; the lens brightens slightly while it is looking. The phone asks for camera permission the first time
  (after the activation tap on browsers that need one). Say **"show me what you see"** or "show the camera".
- **JUP** is Jupiter becoming Lucifer, after *2010*: a 90-second loop in which monoliths double across the planet into
  a black spot that swallows its bands, Jupiter collapses, flashes, and a small new sun burns in its place, with Europa
  orbiting throughout. Drawn in code, no film footage. Say **"show Jupiter"** or "show Lucifer".
- Both open in Descriptive view when asked for by voice, and switch from a data board back to the ship systems.

### Hotkeys
The 9000 had no mouse, so everything works from the keyboard. Hotkeys pause while you type in the text box.

| Key | Full mode | Single mode |
|---|---|---|
| `1`–`6` | Open that system | Switch to that system |
| `0` | — | Back to Full |
| `q` / `x` | `x` closes the pairing screen | Back to Full |
| `z` | Switch every panel Simple ↔ Descriptive | Back to Full |
| `←` `→` | Move the selection in reading order (wraps) | Previous / next system (wraps) |
| `↑` `↓` | Move the selection up / down its column (wraps) | Previous / next system (wraps) |
| `Enter` / `Space` | Open the selected system | Switch Simple ↔ Descriptive |
| `/` | Type to the computer (shows the console in bare mode) | — |
| `h` | Bare: hide / show the header and console | — |
| `t` | Chat: open / close the conversation drawer (also: click or drag the transcript line up; Esc closes) | — |
| `a` | Acknowledge the alarm (also: the Acknowledge button, or say "acknowledged" / "I've got it") | Same |
| `i` | Open / close the incidents menu | — |
| `m` | Open / close the 9000 logo menu | Same |
| `n` | Open / close the metric browser (drag a metric onto a panel; Esc closes) | Same |
| `p` | Open / close the plan card (a fix waiting for approval, or the latest) | Same |
| `y` | Open / close the Ready to try card (a capability request waiting to be tried and shipped) | Same |
| `f` | Full screen on / off (no browser UI) | Full screen on / off |
| `[` / `]` | Previous / next view (situation, ship systems, recent boards and stories) | Same |
| `v` | Open / close the view picker | — |
| `d` | Drill down: suggested questions about the selected (or open) data panel; then `1`–`4` asks one, Enter asks generally, typing asks your own, Esc/`q`/`x`/`d` closes | Same |

In the text box, `Enter` sends; `Enter` on an empty box leaves it and returns to hotkeys.
`Esc` is left to the browser, which uses it to exit full screen. On the eye, `f` toggles full screen too.
The pointer hides after 3 seconds without movement.

### View picker
The ▾ after the MET clock lists every view the ship can show: **Situation**, **Ship systems**, and each board or
story shown recently (up to 8), with the current one highlighted. Picking one shows it on every monitor in the
ship, live again; `[` and `]` step back and forward through the same list.

### Touch
| Where | Tap | Result |
|---|---|---|
| Full | The 9000 logo | Its menu: HAL or SAL, Simple ↔ Descriptive, conversation, full screen, hide header and console, connect the eye, settings |
| Full | A panel | Open it in Single mode |
| Single | Anywhere | Switch Simple ↔ Descriptive (use a key or your voice to go back) |

### Voice (or typed) commands
Start with a display verb, optionally after "HAL," or "SAL,". Every monitor in the ship follows, and the computer confirms aloud.

| Say | Result |
|---|---|
| "Return to the overview", "go back", "show all systems" | Full mode |
| "Show navigation", "open hibernation", "zoom in on memory" | Single mode on that system |
| "Switch to descriptive" / "switch to simple" | Change view |
| "Show me the atmosphere in descriptive view" | Both at once |
| "That will be all", "goodbye", "stop listening" | Talk mode off |
| "Let's talk", "start talk mode" | Talk mode on |
| "Clear the board", "dismiss the panels" | Remove a live data board (back to the situation board) |
| "Show the ship systems" / "show the situation" | COM…MEM instead of the situation board / back again |
| "Acknowledged" / "mute alerts" / "resume alerts" | Silence an alarm / stop or resume alert announcements |

Anything else ("What is navigation?") is conversation and goes to the LLM.

### URL options
A monitor reopens as it was left: `?room=ABCD&single=NAV&view=descriptive&bare=1`.
For a dedicated screen with no browser UI at all:

```bash
open -na "Google Chrome" --args --kiosk --user-data-dir="$HOME/.chrome-9000" "http://localhost:9000/monitor?bare=1"
```

## The chat drawer
Drag the transcript line at the bottom of a monitor up (or click it, or press `t`) to open the conversation as a
thread. It takes its own slot, so the board shrinks and re-lays itself out instead of being covered, and it docks at
the bottom, left or right (drag its grip to a side of the screen, or back to the bottom; or use the buttons in its
corner). A side dock starts at the width a square board leaves over on a wide monitor. In the thread: your questions on the right (typed or spoken, and the panel they were about), SAL/HAL's replies on the left
with the steps taken ("Searching the traces for checkout-api") and a chip that brings back the board the answer put
up. While the 9000 works, a reply-in-progress bubble lists its steps. The drawer snaps to a third, two-thirds or most
of the screen, and each monitor remembers its height. The thread comes from the server (the last 100 messages per
ship, in memory), so every monitor in a ship shows the same conversation, including a late joiner.

## Look and fonts
The monitors follow the Discovery cockpit screens as recreated by The HAL Project: muted solid fields, white hairline
graphics, small extended-face codes, monospaced data, and health as inverted tags (CRIT, CAUTION, NON FUNCTION)
rather than flashing panels. Fonts: extended capitals for codes and tags (Eurostile Extended where installed, else
Michroma), Share Tech Mono for data and the console, thin Futura (or Jost) for signage, Gill Sans for the nameplate.
Palette and font tokens are in `public/base.css`; all drawing is in `public/displays.js`.

## HTTPS
Over plain `http://<lan-ip>` the phone works as an eye, but browsers block these without HTTPS:
installing it as an app, the offline cache, keeping the screen awake, and voice input.
Serve it behind TLS to unlock all of them.
