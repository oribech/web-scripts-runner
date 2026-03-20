# Web Scripts Runner

A Chrome extension that lets you save named JavaScript snippets and run them later from reusable action buttons.

## What it does

- click the **+** button in the popup
- give the action a name
- paste a JavaScript console snippet
- save it
- click the saved **Run** button anytime later on a normal website tab

## Files

- `manifest.json` - Chrome extension manifest (MV3)
- `popup.html` / `popup.css` / `popup.js` - popup UI
- `src/` - storage, execution, and popup controller logic
- `tests/` - local automated tests

## Load it in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select this folder: `/Users/oribecher/Projects/chrome-addons/web-scripts-runner`

## Run tests

```bash
npm install
npm test
```

## Notes

- Saved actions are stored with `chrome.storage.local`
- Scripts run on the current active tab
- Chrome blocks injection on internal pages like `chrome://` and the Chrome Web Store
