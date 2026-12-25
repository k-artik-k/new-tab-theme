# 07. Troubleshooting

Only issues tied to TabOS's actual v5.1.0 implementation are listed below.

---

### `failed to load game module` or `failed to load winter snow engine`
- **Cause:** Most commonly caused by running `game` or `snow` inside a New Tab that was opened **before** reloading the extension (or after files were moved/renamed between versions), so an older `commands.js` in memory tries to load a removed path like `game.js`. Also occurs if a lazy-loaded file under `games/` or `snow/` is missing or throws during fetch.
- **Solution:**
  1. Open `chrome://extensions` and click **Reload** on TabOS.
  2. Open a **fresh** New Tab (`Ctrl+T`) — do not reuse an older tab.
  3. Read the filename inside parentheses in the error message (for example `failed games/shared.js`) and confirm that file exists on disk.
  4. Check DevTools Console (`Ctrl+Shift+J` or `F12`) for syntax/CSP errors. Failed `<script>` tags are removed automatically on `onerror`, so retrying after fixing works without a page reload.

### Rain or snow does not appear
- **Cause 1:** Viewport width is `<= 640px`, where `style.css` hides `.rain-bg` and `.snow-canvas` via `display: none !important`.
- **Cause 2:** Enabling `rain` turns `snow` off, and vice versa.
- **Cause 3:** Browser tab is hidden (`document.hidden`), which pauses both animation loops until visible again.
- **Solution:** Widen the browser window past `640px` and check status via `rain status` or `snow status`.

### Snow is not accumulating along the bottom edge
- **Cause:** By design, bottom accumulation only runs while `.terminal-window`'s roof meets the fill threshold (`avg >= 14px` and `90%` of interior columns `>= 4px`).
- **Solution:** Wait for the roof to fill (faster with `snow blizzard`), or check progress with `snow status` (`roof filling` vs `roof filled`). If you brush snow off the roof below the threshold, adding new bottom snow pauses until the roof refills.

### Cannot grab or roll a snowball (snow clears instead)
- **Cause:** After hovering over snow for `1000ms` (`hoverClearDelayMs`), moving the pointer brushes snow away. Conversely, simply clicking without dragging `>= 6px` does not spawn a ball.
- **Solution:** Move onto the snow and press + hold + drag (`>= 6px`) before the `1s` dwell expires (or move off and back onto the snow to reset the dwell timer).

### Snowball vanished or turned into a mound when dropped
- **Cause:** Dropping or throwing a snowball from `>= 130px` above the surface (`splatHeight`) or impacting at `>= 790px/s` (`splatSpeed`) breaks it back into accumulated snow. Stacking a 4th ball onto a 3-tier snowman (or hitting it faster than `220`) also topples the snowman into a mound.
- **Solution:** Release snowballs lower and more gently when stacking a snowman.

### Snow or rain sound is silent
- **Cause:** Browsers block `AudioContext.resume()` until a user gesture occurs, or `sound` is off (default `false`), or the tab is backgrounded.
- **Solution:** Click anywhere on the page or type `rain sound on` / `snow sound on`. Check that the tab is active and not muted in Chrome.

### Autocomplete does not appear or feels missing
- **Cause:** Autocomplete hides when the input is empty, is a bare `/`, starts with `+ ` (quick task add), contains only math characters (`/^[\d\s+\-*/().%^]+$/`), or has more than 2 whitespace-separated words.
- **Solution:** Type 1–2 words of a command or shortcut name (e.g. `sn`, `note`, `ra`).

### `done 2` or `t del 2` acted on an unexpected task
- **Cause:** Completed tasks sit after active tasks (`1..N` active, `N+1..M` completed). Deleting or completing a task renumbers subsequent active tasks immediately so numbering stays contiguous without gaps.
- **Solution:** Run `t` (or check the `#N` label in the task panel) before deleting/editing multiple items in sequence.

### Markdown code blocks render headings/bold inside ```` ``` ````
- **Cause:** In `widgets/notes-md.js`, fenced code blocks are converted to `<pre><code>` before heading/bold/newline regexes run, so lines inside a fence can still be matched by later rules.
- **Solution:** Current known limitation; avoid raw `# `, `**`, or `- ` prefixes inside fenced note blocks if exact formatting matters.

### Right-click menu will not open in notes editor or links
- **Cause:** `core/ui.js` registers `document.addEventListener('contextmenu', e => e.preventDefault())` globally.
- **Solution:** Use keyboard shortcuts (`Ctrl+C`, `Ctrl+V`, `Ctrl+X`, `Ctrl+A`, `Ctrl+B`, `Ctrl+I`, `Ctrl+K`, `Ctrl+\``) instead of the browser context menu.

### `import` fails with `invalid json` or `invalid backup`
- **Cause:** Malformed JSON syntax, or top-level value is not a plain object (e.g. an array or primitive).
- **Solution:** Validate the JSON file first (or re-export using `export`). Note that `import` reloads the page after `300ms`.

### Boot animation plays again or never plays
- **Cause:** `sessionStorage.tabosBooted` suppresses replays for the rest of the current tab session; `config startup off` disables it permanently.
- **Solution:** Check `config`. Run `config startup on` to enable, or open a fresh session / run `reset` to clear `sessionStorage.tabosBooted`.

### Changes to `manifest.json` or JS files do not appear
- **Cause:** Chrome caches unpacked extension metadata/HTML and keeps existing tabs running their already-loaded scripts.
- **Solution:** Click **Reload** on the extension card at `chrome://extensions`, then open a new tab.

### Corrupted `localStorage` data
- **Solution:** Open DevTools → **Application** → **Local Storage** for the `chrome-extension://` origin to inspect or delete a single key (e.g. `todos` or `rainSettings`), or run `reset` (`Y`) to wipe all TabOS keys cleanly.
