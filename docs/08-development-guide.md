# 08. Development Guide

TabOS has no build system, package manager, or compiler. You edit plain HTML/CSS/JS files directly and test them by reloading the unpacked extension in Chrome.

---

## Understanding the Execution Model

1. Chrome loads `index.html` for every new tab under `script-src 'self'` and `font-src 'self'`.
2. Each `<script>` tag executes synchronously in order, reading/writing `window.TabOS`.
3. `terminal/boot.js` runs last and invokes `boot()`.
4. Optional modules under `snow/` and `games/` are injected into `<head>` only when requested via `terminalData.loadScript()`.

Keep new code free of external CDN URLs, inline `<script>` blocks (blocked by CSP), and `eval`/`new Function` (blocked by CSP).

---

## Common Changes

### Add a New Command

1. **Implementation:** put logic inside the owning module (e.g. `widgets/` or `terminal/data.js`).
2. **Registration (`terminal/commands.js`):**
   - Add the canonical name to `KNOWN_COMMANDS` (enables slash-less execution, history logging, and typo suggestions).
   - Add an `if (base === '<name>') return ...;` branch inside `handleSlash()`.
3. **Discoverability (`terminal/help.js`):**
   - Optional short alias in `ALIAS_MAP`.
   - Usage entry in `catalog` (powers autocomplete).
   - Row in `HELP_SECTIONS` (`main` or relevant topic).
4. **Input escaping:** always pass user-supplied strings through `root.utils.escapeHtml()` before calling `core.appendOutput()`, or build nodes with `document.createElement` + `textContent`.

### Add a New Widget Panel

1. Add the container element with a unique `id` to `index.html` (and a `<script>` tag in dependency order before `terminal/boot.js`).
2. Create `widgets/<name>.js` wrapped in an IIFE exporting `root.<name> = { init, ... }`.
3. If data persists, add the key (and default if structured) to `core/storage.js` `keys` and `describe()`, plus `handleExport()` / `applyImportedData()` in `terminal/data.js` if it should be backed up.
4. Register `{ id: '<name>', selector: '#<panelId>' }` in `widgets/layout.js` `TOGGLE_WIDGETS` (and `DEFAULT_HIDDEN` if hidden by default).
5. Style the panel in `style.css`, adding it to the `opacity: .58` calm-hierarchy selector list and `@media (max-width: 900px)` rules so narrow viewports never overlap.
6. Call `root.<name>.init()` inside `boot()` in `terminal/boot.js`.

### Add a New Game

1. Create `games/<name>.js` registering against `window.TabOS.games`:
   ```js
   (function () {
     const G = window.TabOS.games;
     G.register('<name>', {
       setup() { /* reset state */ },
       update(ts) { /* advance frame */ },
       draw() { /* render to G.ctx */ },
       onKeyDown(e) { /* handle key while active */ },
     });
   })();
   ```
   (For custom loops like `chicken`, implement `start(option)` and `stop()`, plus optional `onMouseMove`/`onMouseDown`/`onMouseUp`.)
2. Add `<name>` to `allowed` in `launchGame()` (`terminal/data.js`) and `setGameIntro()` (`games/shared.js`).
3. Update `catalog` and `HELP_SECTIONS.main` in `terminal/help.js`.

### Add or Modify a Snow Module

1. Create `snow/<module>.js` attaching to `window.TabOS`.
2. Add `loadScript('snow/<module>.js')` to `ensureSnow()` in `terminal/data.js` (keep `snow/config.js` first and `snow/engine.js` last).
3. Keep all tuneable constants inside `snow/config.js`.
4. Avoid allocations inside `frame()`, `update()`, and `draw()` loops; follow the pre-allocated pool pattern in `snow/particles.js`.

### Add or Remove Assets

- **Fonts:** place `.woff2` under `fonts/`, update `@font-face` in `style.css`, keep `font-src 'self'` CSP intact.
- **Icons:** replace `icons/ter.png` or update `manifest.json` (`icons.128`, `action.default_icon.128`) and `<link rel="icon">` in `index.html`.
- **Audio:** prefer procedural Web Audio (`rain/audio.js`, `snow/audio.js`) to keep extension size minimal.

### Change Styling

- Edit tokens under `:root` in `style.css`.
- If you change `.terminal-window`'s `border-radius`, update `cornerR = 8` in `rain/umbrella.js` to match.
- Keep `#autocomplete` as a direct child of `<body>` with `position: fixed; z-index: 120`.
- Maintain WCAG AA contrast (`>= 4.5:1`) for primary/muted text against `--bg`, `--bg2`, and `--bg3`.

### Add New Interactions

- Global keyboard handlers should ignore events when `#noteEditor`, `#todoInput`, `#noteSearch`, or a game (`root.games.runtime.state !== 'idle'`) is active.
- Keep global pointer listeners passive where possible and respect `isBlockedTarget()` / `isScrollableTarget()` in `snow/engine.js` so panels remain clickable and scrollable.

---

## Debugging & Verification

### In Chrome

1. Reload the extension at `chrome://extensions`.
2. Open a fresh New Tab and press `F12` / `Ctrl+Shift+I`.
3. Inspect:
   - **Console:** runtime errors, CSP violations, failed lazy script paths.
   - **Application → Local Storage:** inspect persisted JSON values.
   - **Elements / Performance:** check Canvas `requestAnimationFrame` work and verify `snow/`/`games/` scripts only appear in `<head>` once invoked.
4. Note: `window.TabOS` is exposed globally, so you can inspect live state directly in Console (e.g. `TabOS.todo.all()`, `TabOS.rain.settings()`, `TabOS.snow.terrain.isRoofFilled()`).

### Quick CLI Syntax Check (Optional, Node.js)

From the repository root in PowerShell:

```powershell
Get-ChildItem -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit 1 } }
```

This catches syntax errors across all 31 `.js` files without adding any tooling to the repository.

### Pre-Release Checklist

1. Bump `"version"` in `manifest.json`.
2. Verify all `<script src>` paths in `index.html`, lazy-load paths in `terminal/data.js`, and `getElementById` references match `index.html`.
3. Test `help`, `todo` (`+`, `done`, `undone`, `t del`, `undo`), `note` (`ls`, `tags`, `pin`, modal preview, compact `6+` view), `cd` (`add`, `ls`, `del`, `clear`), `fact`, `rain storm`/`off`, `snow`/`blizzard`/`off`, and all four games in a fresh New Tab.
4. Confirm zero external requests appear in DevTools → **Network**.
