# Mintboard

**The AI board game engine.** From a rulebook to a playable digital game, on your own computer, with the AI agent you prefer.

- Write or import a rulebook (PDF, Word, text): Mintboard reads it and builds rules, components and cards.
- A co-designer chat that edits the game files with you.
- A digital version of your game (Godot), playable against AIs and in the browser.
- AI Playtest: the AIs play hundreds of games and tell you what does not work at a real table (length, waiting, luck, runaway leader).
- Card editor, boards, themes, print-and-play and 3D printing (OpenSCAD).

## Install

**Windows:** download [Mintboard-Setup.exe](https://github.com/mintboard/mintboard/releases/latest/download/Mintboard-Setup.exe) and open it. It installs Mintboard with Node and (optionally) Godot, no admin rights needed, and adds the Mintboard icon to the desktop and Start menu. If Windows shows "Windows protected your PC", choose More info, then Run anyway.

With the terminal (Mac, Linux, or Windows without the installer):

You need [Node.js 22+](https://nodejs.org). No `npm install`: the dashboard has no dependencies.

```
git clone https://github.com/mintboard/mintboard && cd mintboard && node dashboard/server.mjs
```

Open http://127.0.0.1:4747.

- **AI features** (chat, import, digital build) use [Claude Code](https://claude.com/claude-code) installed and logged in on your computer: you pay your own subscription, Mintboard adds nothing.
- **Digital version**: [Godot 4.7](https://godotengine.org/download/archive/4.7.2-stable/) (free, open source). Download the Standard version and the Export templates from the same page.
  - Windows: unzip Godot directly into `%LOCALAPPDATA%\Programs\Godot` (no subfolder), Mintboard finds it there.
  - Mac, Linux or another folder: set the `GODOT_BIN` environment variable to the full path of the Godot program.
  - To play in the browser: open Godot, then Editor > Manage Export Templates > Install from File, and choose the templates you downloaded.
- **3D printing**: [OpenSCAD](https://openscad.org) (a recent snapshot, with the Manifold backend), in `strumenti/openscad/`.

## Games from other people

The digital rules of a game (`digital/*.gd`) are code that runs on your computer with your permissions. The first time a game uses calls that can start programs, touch files outside the game or use the network, the dashboard shows those lines and asks you to confirm; it asks again if the files change. **This is a warning, not a sandbox**: hostile code can hide from the check. Open only games from people you trust.

## Use it with your AI agent

```
npx -y mintboard@latest setup claude-code --yes   # Claude Code
npx -y mintboard@latest setup codex --yes         # Codex
```

This adds the Mintboard MCP and skill to your agent. The dashboard must be running. Without npm, from the Mintboard folder: `node cli/mintboard.mjs setup claude-code --yes` (or `codex`). Then ask, for example: *"create a game with Mintboard from this rulebook"*. Without the MCP, the same operations work from the terminal: `npx -y mintboard <area> <action>`. Details in [cli/README.md](cli/README.md). Operations that spend AI or delete something always ask for your confirmation.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): free for personal, study, research and non-profit use. Commercial use is not allowed without a separate agreement. The Mintboard name and logo (`marchio/`) are not covered by the license. Icons from [game-icons.net](https://game-icons.net) (CC BY 3.0), credits in `digital/strumenti/modelli/icone/CREDITS.md`; fonts in `digital/fonts/LICENZE.md`.

The online version at [mintboard.co](https://mintboard.co) (accounts, AI credits, hosted studios) is a separate service and is not in this repository.
