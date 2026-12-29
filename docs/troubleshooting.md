This page covers real errors and limits visible in the TabOS code, and how to fix each one.

## `failed to load game module` or `failed to load winter snow engine`

- **Why:** Usually an old tab stayed open after you renamed, moved, or reloaded files in `chrome://extensions`, so the tab tried to load a stale script path.
- **Fix:** Click **Reload** on the extension card in `chrome://extensions` and open a new tab. `loadScript` in `terminal/data.js` removes a failed `<script>` tag automatically so later retries can work.

## `blocked: unsafe URL scheme`

- **Why:** `core.routeTo` and shortcut launching only allow `http://` and `https://` URLs.
- **Fix:** Edit or re-add the shortcut with `shortcut add <name> https://...`.

## Snow does not pile up at the bottom of the screen

- **Why:** By design in `snow/engine.js`, `dustGround` runs only while `terrain.isRoofFilled()` returns true.
- **Fix:** Wait for the terminal title bar to fill (or run `snow blizzard` to speed it up). If you ran `snow melt`, wait for melting to finish or run `snow reset`.

## Snow resets on every new tab

- **Why:** `snow persist` is `off` by default, and `saveSnapshot` clears `snowSnapshot` if the terrain is empty.
- **Fix:** Run `snow persist on`.

## A search query showed `unknown:` instead of opening Google or Brave

- **Why:** Single unknown words that are 1 edit away from a known command show a typo hint instead of searching. `looksLikeQuery` in `core/utils.js` also blocks random consonant strings, repeated punctuation, and short greetings like `hi there`.
- **Fix:** Prefix with `s ` (default engine), `g ` (Google), or `brave ` (Brave) to force a search.

## Right-click menu does not appear

- **Why:** `core/ui.js` disables the browser context menu across all of TabOS (`e.preventDefault()` on `contextmenu`), and `style.css` sets `user-select: none` on UI text outside `input`, `textarea`, and `[contenteditable="true"]`.
- **Fix:** Use keyboard shortcuts (`Ctrl+C`, `Ctrl+V`, `Ctrl+X`, `Ctrl+A`) inside text inputs and editors.

## Countdown finished without a sound

- **Why:** `playDoneChime` in `widgets/countdown.js` only plays when the tab is visible and the browser already allows an `AudioContext` to enter the `running` state (browsers block autoplay audio before a user gesture).

## Panels disappear on small windows

- **Why:** Media queries in `style.css` hide the calendar, countdowns, and `factBar` at `<= 900px` wide (and stack tasks above notes), and hide rain and snow canvases at `<= 640px` wide.

## `export` / `import` and cross-device sync

- TabOS saves everything in `localStorage`, so nothing syncs automatically between browsers or profiles.
- Use `export` and `import` to move data manually. `export` includes `notes`, `todos`, `todoGroups`, `countdowns`, `history`, `blurState`, `widgetVisibility`, `factMode`, `noteDraft`, `chickenLeaderboard`, `snowSnapshot`, `shortcuts`, `disabledShortcuts`, `config`, `rain`, and `snow`. Note that `todoFilter` is not included in `export` today.
- Pinned focus tasks are saved as `pinned` inside `todos`, so `export`/`import` keeps them.

## `docs/` reload note

If you notice `help config` showing `enable|disable` even though `config enable|disable` was removed from autocomplete, that row still lives in `terminal/help.js` as a fallback redirect to `widget`.
