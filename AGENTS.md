# AGENTS.md

Scope: entire repo.

Purpose: MV3 Chrome extension that saves named JS snippets and runs them on the active tab from the popup.

Structure:
- `manifest.json` — MV3 config and permissions
- `popup.html` / `popup.css` / `popup.js` — popup UI entry
- `src/scripts-store.js` — storage + validation (`savedScripts`)
- `src/execution.js` — tab checks + script injection
- `src/popup-controller.js` — popup behavior
- `tests/` — Vitest coverage

Rules:
- Keep it MV3 and framework-free unless asked otherwise.
- Keep the current UX simple: `+` opens editor; saved items show `Run`, `Edit`, `Delete`.
- Run user code only through `chrome.scripting.executeScript` in `MAIN` world.
- Preserve restricted-page guards (`chrome://`, Chrome Web Store, etc.).
- Keep storage backward-compatible; prefer additive changes.
- For behavior changes, update/add tests and run `npm test`.
- Append a one-line entry to `CHANGELOG.md` for every change, newest first.
- `CLAUDE.md` should remain a symlink to this file.
