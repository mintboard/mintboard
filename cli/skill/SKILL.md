---
name: mintboard
description: Use Mintboard (local board game engine) to create a board game from a rulebook, read and edit rules and components, build the digital version, simulate games with the AIs, read AI Playtest reports and train the AIs. Use when the user talks about their board game in Mintboard.
---

# Mintboard

Mintboard runs on the user's computer: the dashboard must be on (`node dashboard/server.mjs` in the Mintboard folder, http://127.0.0.1:4747).

## How to use it

- With the MCP: `mintboard_search` with what you want to do, in plain words → it returns the operation (`op`) and its input. Then `mintboard_call` with `op` and `input`.
- Without the MCP: `npx -y mintboard <area> <action> --g <game> [--key value] --json`. `npx -y mintboard ops search "..."` finds the operation, `npx -y mintboard ops describe <area.action>` shows its input. `--dry-run` shows the call without running it.

## Rules

- Operations that use the AI (they spend the user's subscription or credits) and those that delete answer `da_confermare`: ask the user, and only after their ok repeat with `conferma: true` (CLI: `--conferma`).
- Work only on the games through these operations: never edit Mintboard's own code.
- Typical flow: `giochi.crea` → `regolamento.importa` (wait) → `digital.stato` → `partite.simula` → `playtest.tavolo` → `ia.allena`.
