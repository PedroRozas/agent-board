# agent-board

[![CI](https://github.com/PedroRozas/agent-board/actions/workflows/ci.yml/badge.svg)](https://github.com/PedroRozas/agent-board/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A live board of every Claude Code session running on your machine: what each one is doing right now, the subagents it launched and what each of them was asked and is doing, its context and cost, token usage per model, and how much of your plan's rate limits you have left.

It comes in three views:

- **Web dashboard**: a local page with KPIs, a 30-minute activity timeline, cost per project, tokens per model, a per-session activity log and the detail of each subagent. It also has an **Office** view: a pixel art office where each session works at its own desk and its subagents sit next to it.
- **Pane**: a panel docked inside Claude Code that lists the sessions and opens the detail of the session or subagent you pick.
- **Text**: the same board printed in the conversation. It works anywhere, including headless and remote sessions.

<img alt="agent-board updating live: a second subagent starts, another finishes, a failed tool is marked on the timeline, and cost, tokens and plan usage go up" src="docs/live.gif" width="100%">

<details>
<summary>Dashboard overview, light and dark</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/overview-dark.png">
  <img alt="agent-board dashboard: plan rate limits, KPIs, open sessions, cost by project, tokens by model and a 30-minute timeline of main agents and subagents" src="docs/overview-light.png">
</picture>

</details>

<details>
<summary>Session detail: current request, subagents, tokens by model and activity log</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/session-dark.png">
  <img alt="agent-board session detail with the current request, context, cost, subagents, tokens by model and the tool log" src="docs/session-light.png">
</picture>

</details>

<details>
<summary>Subagent detail: what it was asked, whether it is stuck, its own log and its answer</summary>

<img alt="Opening subagents from the session detail: one is flagged because its Bash command has been running for 7 minutes, another fills its own log until its answer arrives" src="docs/agent-detail.gif" width="100%">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/agent-dark.png">
  <img alt="agent-board subagent detail with its prompt, a stuck warning, its stats, its answer and a log filtered to that subagent" src="docs/agent-light.png">
</picture>

</details>

<details>
<summary>Office view: every session at its own desk, with its subagents beside it</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/office-dark.png">
  <img alt="agent-board office view in pixel art: each session types at its desk under a bubble with its current tool, stuck subagents flash a red bubble with how long they have been stuck, and a session waiting for you sleeps at its desk" src="docs/office-light.png">
</picture>

</details>

<sub>The animations and screenshots use demo data, with time sped up in the animations.</sub>

## Why agent-board?

- **No database, no Docker, no npm install.** Each session writes a small JSON file. The web view only needs Node: it is a single script that uses Node's standard library, starts on demand and stops itself after 30 idle minutes. The pane and text views need nothing.
- **It lives where you work.** Besides the web dashboard, the board opens as a pane inside Claude Code and prints as text, so it also works over SSH and in headless sessions.
- **It shows what each subagent is up to.** Open any subagent to see the prompt it got, its own tool log and its final answer. A running subagent is flagged when a tool has been running for 3 minutes, when it has shown no activity for 3 minutes, or after 3 failed tools in a row.
- **It shows how much of your plan is left.** The 5-hour and weekly rate limits appear with a pace marker, so you can tell whether you are burning through them too fast.
- **It stays on your machine.** The dashboard listens only on `127.0.0.1`, rejects requests for any other host and loads nothing from the internet.
- **English and Spanish.** The pane, the text view and the dashboard come in both languages.

It is a live view of what is running now. If you need history, session replay or analytics over weeks, a tool backed by a database will serve you better.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install agent-board --marketplace PedroRozas/claude-plugins
```

From a shell:

```
claude plugin install agent-board --marketplace PedroRozas/claude-plugins
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `PedroRozas/claude-plugins`, then **Add plugin**.

Answer `y` to add the marketplace, then choose a scope. Install it at the **user** scope so every session publishes its state to the board. Sessions that don't run the plugin won't show up.

## Usage

| Command | What it does |
| --- | --- |
| `/agent-board` or `/agent-board web` | Starts the dashboard if it is not running and opens it in your browser |
| `/agent-board panel` | Opens the board as a pane inside Claude Code |
| `/agent-board text` | Prints the board in the conversation |
| `/agent-board <number>` | Prints the detail of session `<number>` from the list |
| `/agent-board <number>.<agent>` | Prints the detail of subagent `<agent>` of that session, such as `/agent-board 2.1` |

With the language set to Spanish, the command is `/agentes` and `text` also accepts `texto`.

## Configuration

Open `/config` and look for **agent-board**:

| Option | Default | Description |
| --- | --- | --- |
| `language` | `en` | `en` or `es`. Sets the language of the board, its command and the dashboard's initial language |
| `port` | `4317` | Local port of the web dashboard (1024–65535) |

The dashboard also has its own **Language** and **Theme** (System, Light, Dark) selectors next to the title. Your choice is saved in that browser and wins over the `language` option.

## Office view

Switch between **Board** and **Office** next to the dashboard title, or open `http://127.0.0.1:4317/?view=office`. The browser remembers your choice.

- Each session gets a desk when it appears and keeps it while it is on the board, also across reloads.
- The bubble over each agent shows its current tool and file or command. The screen, the nameplate light and the pose tell the state at a glance: typing while it works, asleep when it is waiting for you, an empty chair when it has no signal, and a flashing red bubble on a stuck subagent.
- Up to two subagents sit next to their session; a `+N` sign counts the rest.
- Click an agent, or tab to it and press Enter, to open its detail in a side panel. Esc closes it.
- **Full screen** fits the whole office on the screen, for a second monitor.
- When a subagent is stuck, the tab title starts with ⚠ in both views.
- It is a night office with the dark theme and a day office with the light theme, and it stops animating while the tab is hidden or when your system asks for reduced motion.

## Remote and headless sessions

When the session runs over SSH, or on Linux without a display, the plugin still starts the dashboard. It does not try to open a browser. Instead it prints the board as text along with the dashboard's URL. To see the dashboard from your own machine, forward the port:

```
ssh -L 4317:127.0.0.1:4317 <server>
```

Then open `http://127.0.0.1:4317` locally.

## Requirements

- Claude Code with plugin hooks support.
- macOS, Linux or Windows. The browser opens with `open` on macOS, `xdg-open` on Linux and the default browser handler on Windows.
- Node.js on your `PATH`, for the web dashboard only. The pane and text views don't need it. On macOS and Linux the dashboard starts from your login shell, so a Node installed through nvm or similar is found. On Windows it starts through PowerShell.

## How it works

Each session running the plugin writes a snapshot of its state every 3 seconds to `~/.claude/agent-board/sessions/<session-id>.json` (`%USERPROFILE%\.claude\agent-board\sessions` on Windows). Every view reads those files:

- A session that stops writing shows as **no signal** after 20 seconds.
- It is hidden after 10 minutes.
- Its file is deleted after 24 hours, or when the session ends.

The dashboard is a small Node server (`dashboard/server.mjs`) bound to `127.0.0.1`. It is never exposed to your network, and it shuts itself down after 30 minutes without requests.

## Privacy

Everything stays on your machine. Keep in mind that the snapshot files are plain JSON in your home directory, and that they include:

- the first 200 characters of each session's latest prompt;
- the first 2,000 characters of the prompt each subagent was given and of its final answer;
- short summaries of recent tool calls, such as file names and shell commands.

On macOS and Linux, every session sets `~/.claude/agent-board` and its `sessions` folder to mode `700` when it starts, so other users on the machine cannot read them. On Windows the files inherit the permissions of your user profile.

The dashboard uses your system fonts and loads nothing from the internet.

## Development

```
claude plugin validate .
claude plugin test .
```

To try a local copy, start Claude Code with `claude --plugin-dir <path-to-agent-board>`.

The session and subagent screenshots and `docs/agent-detail.gif` come from demo data in `scripts/demo/scenario.mjs`. To regenerate them you need [`playwright-core`](https://www.npmjs.com/package/playwright-core) with its Chromium, and Python 3 with Pillow for the GIF:

```
PLAYWRIGHT_CORE=<path-to-playwright-core> node scripts/demo/capture.mjs stills
PLAYWRIGHT_CORE=<path-to-playwright-core> node scripts/demo/capture.mjs gif
PLAYWRIGHT_CORE=<path-to-playwright-core> node scripts/demo/capture.mjs check
```

`stills` and `gif` write to `docs/`, or to the folder you pass after the mode. `check` drives the dashboard in the browser and fails if keyboard navigation or older session files break.

## License

MIT. See [LICENSE](LICENSE).
