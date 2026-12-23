# mintboard

Mintboard from the terminal and from your AI agent: a CLI and a local MCP server for the Mintboard board game engine.

From the Mintboard folder (no npm, no account):

```
node cli/mintboard.mjs setup claude-code --yes   # Claude Code
node cli/mintboard.mjs setup codex --yes         # Codex (CLI, app and IDE extension share the same config)
```

This registers the MCP and installs the skill. Add `--cli` for the skill only, `--dry-run` to see what it would do. If you move the folder, run it again.

By hand, with the full path of the folder:

```
claude mcp add --scope user mintboard -- node /path/to/mintboard/cli/mintboard.mjs mcp
codex mcp add mintboard -- node /path/to/mintboard/cli/mintboard.mjs mcp
```

Or from npm, without the folder path: `npx -y mintboard@latest setup claude-code --yes` (or `codex`). In the examples below, `mintboard` stands for `npx -y mintboard` or `node cli/mintboard.mjs`. The setup registers the exact version you ran: to update, run it again.

The Mintboard dashboard must be running on the same computer (`node dashboard/server.mjs`, http://127.0.0.1:4747; another address with `MINTBOARD_URL`). No account is needed for local use.

- `mintboard <area> <action> [--g game] [--key value] [--json] [--dry-run] [--wait] [--out file] [--conferma]`
- `mintboard ops search "create a game from a rulebook"` · `mintboard ops describe regolamento.importa`
- `mintboard mcp`: stdio MCP with two tools, `mintboard_search` and `mintboard_call`.

Operations that use the AI or delete something need `--conferma` (MCP: `input.conferma = true`), to be given only after the user's ok.

License: PolyForm Noncommercial 1.0.0.
