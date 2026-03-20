# AGENTS.md

Scope: entire repo.

Purpose: MV3 Chrome extension that saves named JS snippets and runs them on the active tab from the popup.

Structure:
- `manifest.json` — MV3 config, `userScripts`, host permissions
- `popup.html` / `popup.css` / `popup.js` — popup UI entry
- `src/scripts-store.js` — storage + validation (`savedScripts`)
- `src/execution.js` — active-tab checks + `chrome.userScripts.execute()`
- `src/popup-controller.js` — popup behavior
- `tests/` — Vitest coverage

Rules:
- Keep it MV3 and framework-free unless asked otherwise.
- Keep the current UX simple: `+` opens editor; saved items show `Run`, `Edit`, `Delete`.
- Execute user snippets through `chrome.userScripts.execute()`; prefer `MAIN`, fall back to `USER_SCRIPT` for CSP-heavy sites.
- Preserve restricted-page guards and clear enablement guidance for User Scripts.
- Keep storage backward-compatible; prefer additive changes.
- For behavior changes, update/add tests and run `npm test`.
- Append a one-line entry to `CHANGELOG.md` for every change, newest first.
- `CLAUDE.md` should remain a symlink to this file.
