# 04. Features and Functionality

This document covers every **currently implemented** feature in TabOS v5.1.0. There are no planned features listed as implemented.

---

## 1. Terminal Command Shell & Launcher

- **What it does:** Executes slash and slash-less commands, evaluates math and unit conversions, launches URLs and web searches, provides autocomplete, keeps command history, and handles `Y/N` confirmations.
- **How it works:** `terminal/commands.js` `handle()` runs input through a deterministic pipeline: pending `Y/N` confirmation → `+ <task>` shorthand → history save (if recognized) → `?` → leading `/` → `g:` search prefix → `utils.tryConvert()` → `utils.tryMath()` → slash-less `KNOWN_COMMANDS` (or `rm -rf`) → `shortcuts.all()` lookup → Levenshtein typo suggestion (`dist < 3`). `terminal/boot.js` positions `#autocomplete` in viewport-fixed coordinates directly under `<body>` and flips it above/below the input line dynamically.
- **Relevant files:** `terminal/commands.js`, `terminal/help.js`, `terminal/data.js`, `terminal/boot.js`, `core/utils.js`, `core/ui.js`.
- **Interactions:** Typing, `Tab`, `ArrowUp`/`ArrowDown`, `Escape`, click outside popup to dismiss, click item to insert.
- **Configuration:** `cmdHistory`, `userShortcuts`, `disabledShortcuts`, `termConfig.startupAnim`.
- **Known limitations:** Unknown/typo inputs and math expressions are not recorded in command history. Custom shortcuts cannot override built-in commands with the same name when typed without `/`.

## 2. Header Progress, Clock & Calendar

- **What it does:** Top bar displays live `day X% · year Y%` progress (plus `N active` and amber `M overdue` counts when nonzero) and a 12-hour tabular clock (`HH:MM:SS AM/PM` with dimmed seconds/AM/PM). Left panel renders a Monday-start monthly calendar with dot indicators on dates holding incomplete due tasks.
- **How it works:** `core/ui.js` ticks `updateClock()` every `1000ms` (paused while `document.hidden`), triggers `updateStatus()` once per minute using exact midnight-to-midnight and Jan-1-to-Jan-1 durations (DST and leap-year accurate), and refreshes `#countdownPanel` at midnight. `getDueDates()` caches task dates keyed by `root.todo.version()`.
- **Relevant files:** `core/ui.js`, `index.html`, `style.css`.
- **Interactions:** Clicking any calendar day with a due marker prints that day's tasks to the terminal.
- **Configuration:** Calendar visibility via `widget show|hide|toggle calendar`.
- **Known limitations:** Calendar only displays the current month (no prev/next month navigation). Calendar hides at viewports `<= 900px`.

## 3. Tasks (`todo`)

- **What it does:** Tracks tasks with priority (`high`/`low`), due dates, recurring rollover (`daily`, `weekly`, `monthly`), inline add input, filters, drag-reorder, and a collapsible completed list.
- **How it works:** `widgets/todo-parser.js` strips natural-language flags from input text. `widgets/todo.js` computes `orderedEntries()` so active tasks appear first as `#1, #2, #3...` and completed tasks follow as `#N+1..#M`. Completing a task waits `170ms` during the `.completing` slide/fade transition and invokes `toggleById(targetId)` so deleting a sibling mid-fade cannot toggle the wrong task. Recurring tasks keep `done: false` and advance their due date from `max(due, today)`.
- **Relevant files:** `widgets/todo.js`, `widgets/todo-parser.js`, `core/storage.js`, `style.css`.
- **Interactions:** `+` button opens `#todoInput`, filter buttons (`all`, `high`, `low`), click text/checkbox to toggle, hover `x` to delete, drag rows to reorder, toggle completed drawer, CLI `t`/`+`/`done`/`undone`/`undo`.
- **Configuration:** `localStorage.todos`, widget visibility (`widget toggle todo`), privacy blur (`blur todo`).
- **Known limitations:** Progress bars and `%` task progress were removed in v5.1.0. `t clear` removes all completed tasks without saving them to `undo`. Single-slot `undo` is shared with notes (most recent delete wins).

## 4. Markdown Notes (`notes`)

- **What it does:** Displays persistent markdown notes with inline checklist toggling, `#tag` pills, pinning to top, search filtering, drag-to-reorder, compact title-only accordion at `6+` notes, modal editing with split preview, and unsaved draft auto-save.
- **How it works:** `widgets/notes-md.js` escapes HTML before applying markdown regexes and validates link URLs through `new URL()` allowing only `http:` and `https:`. `extractTags()` matches `#tag` tokens preceded by start-of-string, whitespace, `,`, or `(` so `# Heading` is ignored. `widgets/notes.js` switches `.note-card` items to `.compact` when `notes.length >= 6` and reveals `#noteSearch` when compact or searching.
- **Relevant files:** `widgets/notes.js`, `widgets/notes-md.js`, `core/storage.js`, `style.css`.
- **Interactions:** Click `+` or run `note` to open modal; click cards to edit (or expand/edit in compact mode); click checkboxes, `#tag` pills (toggles search), or pin button (`*` / `·`); drag cards to reorder; modal `Ctrl+Enter`/`Ctrl+B`/`Ctrl+I`/`Ctrl+K`/`Ctrl+\``/`Escape`.
- **Configuration:** `localStorage.stickyNotes`, `noteDraft` (max 20,000 chars per note), widget visibility (`widget toggle notes`), blur (`blur notes`).
- **Known limitations:** Markdown regexes still run inside already-wrapped `<pre><code>` fenced blocks (e.g. `#` or `**` inside a code fence may transform). Single-slot undo.

## 5. Countdowns (`countdown`)

- **What it does:** Displays upcoming/overdue target dates sorted soonest-first in the bottom-right corner (`today` in accent, `<= 3d` yellow, `< 0d` red). Hidden automatically when empty.
- **How it works:** `widgets/countdown.js` stores `{ id, label, date }` in `DD-MM-YYYY` format validated by `core/utils.js`. `daysLeft()` computes `Math.round((target - todayMidnight) / 86400000)`. CSS shifts `.countdown-panel` upward (`bottom: 58px`) whenever `#factBar` is visible via `body:has(#factBar:not(.widget-hidden))`.
- **Relevant files:** `widgets/countdown.js`, `core/storage.js`, `core/ui.js`, `index.html`, `style.css`.
- **Interactions:** `cd <name> <date>`, `cd add <name> <date>`, `cd` / `cd ls`, `cd del <n>`, `cd clear`, or hover `x` button on any row.
- **Configuration:** `localStorage.countdowns`, `widget toggle countdown`.
- **Known limitations:** Label truncated to 32 chars. Hidden at viewports `<= 900px`. No `undo` for deleted countdowns.

## 6. Offline Facts (`fact`)

- **What it does:** Outputs one curated fact or time-of-day tip directly into the terminal. Optionally animates on `#factBar` when that widget is explicitly shown.
- **How it works:** `widgets/facts.js` stores 28 static strings across `science`, `tech`, `lore`, and `contextual`, plus 4 hour-based strings in `contextFact()`. `show()` skips the `16ms` typewriter timer whenever `layout.isVisible('facts')` is `false`.
- **Relevant files:** `widgets/facts.js`, `widgets/layout.js`.
- **Interactions:** `fact` / `f` / `fact next`, `fact mode <m>`, `fact cache`, `widget show facts`.
- **Configuration:** `localStorage.factMode`, `widgetVisibility.facts` (default `false`).
- **Known limitations:** Small fixed offline pool (repeats are expected).

## 7. Umbrella Rain Engine (`rain`)

- **What it does:** Full-viewport Canvas 2D rainfall in three depth layers where `.terminal-window` acts as an umbrella: drops splash on top, runoff beads slide across the rounded top corners (`cornerR = 8`) and cascade off the outer sides, windward walls trickle down, lightning bolts fork above the window, and an exact wind-swept shadow stays dry underneath.
- **How it works:** `rain/engine.js` caps updates at `~50fps` with clamped `dtScale`, scales drop pool (`170 + intensity * 5.6`), and coordinates `rain/umbrella.js` (`evenodd` clip polygon + segment-vs-rect collision) and `rain/audio.js` (procedural brown-ish noise + sawtooth thunder). Enabling rain turns off `snow`.
- **Relevant files:** `rain/engine.js`, `rain/umbrella.js`, `rain/audio.js`, `core/storage.js`, `style.css`.
- **Interactions:** `rain` CLI commands (no pointer physics).
- **Configuration:** `localStorage.rainSettings` (`enabled`, `intensity`, `windDirection`, `windSpeed`, `sound`, `thunder`). Presets: `mist`, `light`, `calm`, `heavy`, `storm`.
- **Known limitations:** Hidden at `<= 640px`. Web Audio requires user interaction before browsers allow playback.

## 8. Interactive Winter Snow Engine (`snow`)

- **What it does:** Lazy-loaded dual-canvas snowfall simulation. Starts bare (`0px`), builds smooth white accumulation on `.terminal-window`'s top edge first, and only begins accumulating along the bottom viewport edge while the roof meets the fill threshold (`avg >= 14px`, `90%` of interior columns `>= 4px`).
- **How it works:**
  - `snow/particles.js` pools up to `760` soft pre-rendered pebble sprites across 3 size tiers with vertical alpha fading and motion streaks when `|vx| > 110`.
  - `snow/terrain.js` maintains `3px`-wide `Float32Array` heightmaps with Gaussian deposition, slope relaxation, and scalloped roof overhang rendering. Resamples only when width changes `> 4px`.
  - `snow/engine.js` waits `1000ms` (`hoverClearDelayMs`) of hover dwell before brushing snow away on movement, and starts a tiny snowball (`r >= 5px`) once the user holds and drags `>= 6px`.
  - `snow/physics.js` keeps the terminal roof solid while rolling (growing `7.5px/s` plus scoop bonus up to `r = 62px`), allows free dragging past left/right edges (no invisible walls), splats balls dropped `>= 130px` or hitting at `>= 790px/s` back into mounds, stacks 2- or 3-tier snowmen (twig arms, scarf on 3-tier, cursor-tracking pebble eyes & 3D carrot nose), and topples a 3-tier snowman into a mound when struck by a 4th ball or fast collision (`> 220`).
  - Adaptive FPS runs at `30fps` ambient and `60fps` during motion/input (`1400ms` hold). Enabling snow turns off `rain`.
- **Relevant files:** `snow/config.js`, `snow/weather.js`, `snow/terrain.js`, `snow/particles.js`, `snow/snowman.js`, `snow/physics.js`, `snow/audio.js`, `snow/engine.js`.
- **Interactions:** Hover `>1s` to clear, hold+drag to roll/move/throw snowballs, scroll wheel (outside scrollable panels) to adjust wind, `snow` CLI commands (`calm|breeze|strong|blizzard`, `wind <-100..100>`, `sound`, `clear`, `reset`).
- **Configuration:** `localStorage.snowSettings` (`enabled`, `weather`, `windOffset`, `sound`).
- **Known limitations:** Hidden at `<= 640px`. Turning snow off and back on always starts fresh from `0px`. Enabling `boot()` auto-resume passes an unused `{ silentIntro: false }` second argument to `setEnabled()`.

## 9. Retro Games (`games`)

- **What it does:** Four full-screen Canvas 2D arcade games lazy-loaded individually on demand:
  - **`chicken`:** side-scrolling wave shooter (`easy`/`medium`/`hard`), 2 enemy waves + boss (infinite respawning boss in `hard` survival), full-screen X/Y movement, zero-lag cursor tracking, bullet-vs-enemy-shot interception (`+5 * combo`), combo multiplier `x1–x8`, no-hit bonus (`+300`), HP bonus (`hp * 60`), and top-10 `localStorage` leaderboard.
  - **`snake`:** `28×20` grid, `105ms` move interval, `+10` per food.
  - **`tetris`:** `10×20` board, 7 shapes, `620ms` gravity, hard drop (`Space`), `lines² × 100` scoring.
  - **`pacman`:** `28×23` maze, wrap tunnels, 4 ghosts with scatter/chase/frightened AI, power pellets (`+50`, 70 ticks), ghost capture (`+200`).
- **Relevant files:** `games/shared.js`, `games/chicken.js`, `games/snake.js`, `games/tetris.js`, `games/pacman.js`, `terminal/data.js`.
- **Interactions:** `WASD`/Arrows, `Space`, mouse move + left-click hold (Chicken), `Escape` to exit.
- **Configuration:** Only `chickenLeaderboard` persists.
- **Known limitations:** `snake`, `tetris`, and `pacman` do not save high scores. `games/chicken.js` bypasses `TabOS.storage` and accesses `localStorage.chickenLeaderboard` directly.

## 10. Privacy Blur, Backup & Customization

- **What it does:** Blurs sensitive panels (`notes`, `todo`, `terminal`, `facts`), temporarily reveals all blurred panels while holding `Alt`, changes `--accent` and prompt identity (`user@host`), toggles widget visibility, and exports/imports JSON backups.
- **Relevant files:** `terminal/data.js`, `widgets/config.js`, `widgets/layout.js`, `core/ui.js`, `core/storage.js`, `style.css`.
- **Configuration:** `blurState`, `termConfig`, `widgetVisibility`.
- **Known limitations:** `export` includes `notes`, `todos`, `countdowns`, `shortcuts`, `disabledShortcuts`, `config`, `rain`, and `snow`, but omits `cmdHistory`, `blurState`, `widgetVisibility`, `factMode`, `noteDraft`, and `chickenLeaderboard`. `import` reloads the page after `300ms` to reinitialize modules.
