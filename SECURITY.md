# Security

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting ("Report a vulnerability" in the Security tab) or write to info@mintboard.co. We reply within 7 days.

## How the local dashboard protects you

- It listens on `127.0.0.1:4747` only and answers only requests whose `Host` is this computer: other websites open in your browser cannot drive it (no CSRF, no DNS rebinding).
- With `HOST=0.0.0.0` other computers on your network can only play (`/gioca/`, `/motore/`, `/api/stanze`); the editor, the AI chat and the files stay on your PC.
- Files you upload are served with `X-Content-Type-Options: nosniff`, and HTML/SVG/XML ones with `Content-Security-Policy: sandbox`, so they cannot run scripts as the dashboard.
- The dashboard never writes hidden folders of a game (`.claude`, `.git`…), and Claude Code runs without the game's own settings, with hooks disabled and only the Read, Write, Edit, Glob and Grep tools.
- The MCP tool `regolamento.importa` reads only `.md`, `.txt`, `.pdf` and `.docx` files outside hidden folders.
- Game code (`digital/*.gd`) with calls that can touch your PC or the network, write any file, or load code from an address that is not written out in full runs only after you confirm it in the dashboard, once per game and file version. This is a warning, not a sandbox: open only games from people you trust.
- The dashboard page runs only Mintboard's own scripts (`Content-Security-Policy`), so text hidden in a game you received cannot start others.
- The game page opens only packages served by the dashboard, never other files of a game.
- A ready-made web build or package inside a game you received is refused: only the ones exported on your PC open.

---

# Sicurezza

Per segnalare una vulnerabilità non aprire una issue pubblica: usa la segnalazione privata di GitHub (scheda Security, "Report a vulnerability") o scrivi a info@mintboard.co. Rispondiamo entro 7 giorni.
