<p align="center"><img src="assets/icon-256.png" width="112" alt=""></p>
<h1 align="center">Fruit Terminal</h1>
<p align="center">Every agent. One terminal.<br><a href="https://terminal.fruitlabs.online">Website</a> · <a href="https://github.com/fruit-labs-org/fruit-labs-terminal/releases/latest">Download</a> · <a href="https://github.com/fruit-labs-org/fruit-labs-terminal/issues">Report a problem</a></p>

A fast, free terminal for people who run many coding agents at once. It shows who is working, who is done and who needs you.

![Sessions in groups, each with its status](docs/sessions.png)

> **Early version (0.1).** It is written in [Blood](https://blood-lang.org), a young language that is itself in early development. Expect rough edges, and please tell us about them.

## Get it

| System | File | Note |
| --- | --- | --- |
| Mac, Apple silicon, macOS 15 or newer | `.dmg` | Not notarized by Apple yet. The first time: System Settings, Privacy & Security, Open Anyway. |
| Windows 11, 64-bit | `.zip` | Not signed yet, so Windows may ask before the first start. |
| Linux, x86-64 and ARM, Wayland or X11 | `.tar.gz` or `.deb` | Needs a Vulkan driver. |

Every file on the [release page](https://github.com/fruit-labs-org/fruit-labs-terminal/releases/latest) has a `.sha256` next to it.

## What it does

- **Status for every session.** A turning wheel means working, green means done, orange means it needs you. You can get a notification, too.
- **Groups, tabs and splits.** One group per project, several tabs per session, search across all of them. The sidebar folds away.
- **Mission Control.** All sessions on one screen, live.
- **One button for each agent.** Claude Code, Codex, OpenCode, Gemini CLI, Cursor Agent, Copilot CLI, Aider and Amp are found when installed. Add, change or remove buttons as you like.
- **Files in tabs.** `fruit-terminal open photo.jpg` also opens PDFs, music, video and text. Word files open on a Mac.
- **A browser pane** (Mac and Linux) with cookies, sign-ins and a private mode: `fruit-terminal browse localhost:3000`.
- **SSH that remembers.** `fruit-terminal ssh you@server` saves the server. On Mac and Linux it also sets up a key.
- **Automations.** Saved commands that run when you ask, at start, every few minutes or once a day.
- **Remote access.** Open the whole terminal in the browser of a phone or another computer. Off until you turn it on.
- **62 themes, 5 fonts**, and settings that are backed up and can be brought back.

![Mission Control](docs/mission-control.png)

## Keys

| | Mac | Windows and Linux |
| --- | --- | --- |
| All commands | `Cmd+Shift+P` | `Ctrl+Shift+P` |
| New session | `Cmd+Shift+T` | `Ctrl+Alt+N` |
| Next session that needs you | `Cmd+J` | `Ctrl+Shift+J` |
| Mission Control | `Cmd+E` | `Ctrl+Alt+E` |
| Search sessions | `Cmd+Shift+F` | `Ctrl+Alt+F` |
| Sidebar | `Cmd+B` | `Ctrl+Shift+B` |

All keys can be changed in the settings file.

## For your agents: the local MCP server

An agent can open sessions, run commands in them, wait for them and read web pages. You see every step in your windows.

```
claude mcp add fruit-terminal -- "/Applications/Fruit Terminal.app/Contents/MacOS/fruit-terminal" mcp
```

Any other tool that speaks MCP can start the same program with `mcp`. In Settings you choose how far it goes: off, only reading, or full control.

| Tool | What it does |
| --- | --- |
| `list_sessions` | Every session with its group, agent, folder and status |
| `read_session` | The latest lines of a session |
| `wait_for_session` | Waits until a session is done or needs input |
| `new_session` | Opens a session, with an agent or a command |
| `send_to_session`, `press_key` | Types into a session |
| `focus_session` | Brings a session to the front |
| `read_web_page`, `inspect_dom` | The text or the structure of a web page |

## Privacy and safety

- No account and no tracking.
- **Remote access is not encrypted** (plain HTTP) and gives full control of your terminal to anyone with its private key. Use it only on a network you trust. You can make a new key at any time.
- On a Mac the browser pane does not use your own Chrome. The first time, it asks to download Google's Chrome for Testing (about 200 MB, checked against a fixed fingerprint) into its own folder. On Linux it uses the Chromium or Chrome from your package manager. It is not ready on Windows.
- Found a security problem? Please use [private reporting](https://github.com/fruit-labs-org/fruit-labs-terminal/security/advisories/new), not an issue.

## Build it yourself

You need [Blood](https://blood-lang.org) 0.0.26.

```
blood test src/*_tests.blood
blood build --release fruit.main -o build/fruit-terminal
scripts/package-mac.sh        # or package-linux.sh, package-windows.ps1
```

What Linux and Windows need on top is written down in [the build file](.github/workflows/build.yml).

## Thanks

The terminal core is a fork of [Blood](https://github.com/anomalyco/blood)'s own open source terminal, by Anomaly. Thank you for sharing it. Our code and theirs are MIT licensed ([ours](LICENSE), [theirs](LICENSE-BLOOD.txt)); everything else that comes with the app is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
