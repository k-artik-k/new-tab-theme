# 03. File-by-File Reference

Every project file in version `5.1.0` (excluding `.git/` and legacy `docs/Documentation.md`) is documented below with its responsibility, internal contents, key exports/symbols, dependencies, consumers, and modification impact.

---

## Root & Configuration Files

### `manifest.json` (23 lines, 631 bytes)
- **Responsibility:** Chrome Extension Manifest V3 metadata, New Tab override, icons, offline flag, and CSP.
- **Contents:** `manifest_version: 3`, `name: "New Tab"`, `short_name: "TabOS"`, `version: "5.1.0"`, `chrome_url_overrides.newtab: "index.html"`, `icons.128` and `action.default_icon.128` pointing to `icons/ter.png`, `offline_enabled: true`, and `content_security_policy.extension_pages: "script-src 'self'; object-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self';"`.
- **Dependencies / Consumers:** Read by Chrome when loading/reloading the extension.
- **Modification impact:** Changing `version`, CSP, or icon paths requires reloading the extension at `chrome://extensions`. Adding any external script/font origin would be blocked by CSP unless explicitly widened.

### `index.html` (196 lines, 8,039 bytes)
- **Responsibility:** New Tab DOM skeleton and strict synchronous script load order.
- **Contents:** Scanline overlay, `#rainCanvas`, `#snowBackCanvas`, `#snowFrontCanvas`, `.top-bar` (`#statusText`, `#clock`), `.terminal-container` (`#terminalTitle`, `#output`, `#promptUser`, `#promptHost`, `#cmdInput`), `#calendarPanel` (`#calTitle`, `#calDays`), `#todoPanel`, `#stickyPanel` (`#noteSearch`, `#notesContainer`), `#noteModal`, `#autocomplete` (direct child of `<body>`), `#countdownPanel`, `#factBar`, `#gameOverlay` (HUD, health/boss bars, start/over/win screens), and 18 ordered `<script>` tags.
- **Dependencies / Consumers:** Loads `style.css`, `icons/ter.png`, and all eager JS modules (`core/`, `widgets/`, `rain/`, `terminal/`). Every `document.getElementById` call in JS expects matching IDs here.
- **Modification impact:** Renaming an ID or reordering `<script>` tags can break module initialization immediately.

### `style.css` (278 lines, 20,976 bytes)
- **Responsibility:** Complete stylesheet, `@font-face` declaration, design tokens, layout geometry, widget themes, animations, privacy blur, and responsive breakpoints.
- **Contents:** Self-hosted `JetBrains Mono` `@font-face`, scrollbar styles, `:root` palette/font tokens, canvas z-index stacking, game overlay styles, top bar, top-anchored terminal, `.help-*` grid, `#autocomplete`, calm `0.58` resting opacity rules, calendar, todo, notes, markdown rendering, modal, countdowns, fact bar, keyframe animations (`blink`, `fadeIn`, `termFlicker`, `voidPulse`), `.blurred`/`.alt-reveal`, and `@media(max-width:900px)` / `@media(max-width:640px)`.
- **Dependencies / Consumers:** Linked from `index.html`; uses `fonts/jetbrains-mono.woff2`.
- **Modification impact:** Changing `.terminal-container` positioning or `.terminal-window` border radius affects `rain/umbrella.js` and `snow/` roof geometry (though both re-measure the bounding rect dynamically). Removing `.widget-hidden` or `.blurred` breaks layout/privacy toggles.

### `README.md`
- **Responsibility:** Concise project overview, quick install, command table, limitations, and index to `docs/`.
- **Dependencies / Consumers:** Entry point for humans browsing the repo.
- **Modification impact:** Documentation only.

### `.gitignore` (1 line, 8 bytes)
- **Responsibility:** Ignores `.vscode/`.
- **Modification impact:** Affects git tracking only.

### `fonts/jetbrains-mono.woff2` (31,432 bytes)
- **Responsibility:** Self-hosted variable monospace font (`font-weight: 100 900`, `font-display: swap`).
- **Dependencies / Consumers:** Referenced by `@font-face` in `style.css`.
- **Modification impact:** Removing or renaming falls back to `'Fira Code','Cascadia Code',monospace`.

### `icons/ter.png` (383 bytes)
- **Responsibility:** Browser favicon, extension action icon, and `128` icon entry in `manifest.json`.
- **Dependencies / Consumers:** Referenced by `manifest.json` and `index.html`.
- **Modification impact:** Removing breaks extension icon loading in Chrome.

### `docs/Documentation.md` (1,292 lines, 87,412 bytes)
- **Responsibility:** Legacy pre-v5 documentation kept from earlier repository history. Out of date relative to v5.1.0; superseded by `docs/00-*.md` through `docs/09-*.md`.

---

## `core/` — Persistence, Pure Utilities & Shell UI

### `core/storage.js` (125 lines, 3,598 bytes)
- **Responsibility:** Centralized `localStorage` keys, default objects, safe JSON helpers, and typed config/weather loaders.
- **Contents:** `DEFAULT_CONFIG`, `DEFAULT_RAIN`, `DEFAULT_SNOW`, `keys` (14 keys: `termConfig`, `userShortcuts`, `disabledShortcuts`, `cmdHistory`, `stickyNotes`, `noteDraft`, `todos`, `rainSettings`, `snowSettings`, `factMode`, `chickenLeaderboard`, `blurState`, `widgetVisibility`, `countdowns`), `safeJson`, `setJson`, `getRaw`, `setRaw`, `loadConfig` (type-checks keys & slices strings to 50 chars), `saveConfig`, `loadRain` (plain-object guard), `saveRain`, `loadSnow` (plain-object guard), `saveSnow`, and `describe()`.
- **Exports:** `TabOS.storage`.
- **Dependencies:** None.
- **Consumers:** `core/ui.js`, `widgets/config.js`, `widgets/layout.js`, `widgets/facts.js`, `widgets/notes.js`, `widgets/todo.js`, `widgets/countdown.js`, `rain/engine.js`, `snow/engine.js`, `terminal/help.js`, `terminal/data.js`, `terminal/boot.js`.
- **Modification impact:** Renaming any string in `keys` orphans existing user data. Removing keys from `keys` excludes them from `reset`.

### `core/utils.js` (216 lines, 6,844 bytes)
- **Responsibility:** Stateless helper functions for clamping, escaping, date parsing, random selection, math evaluation, and unit/percentage conversion.
- **Contents:** `clamp`, `escapeHtml`, `formatDate` (`DD-MM-YYYY`), `parseDateValue` (`today`/`tod`/`td`, `tomorrow`/`tmr`/`tmrw`/`tom`, `nextweek`/`week`, `[in|+]Nd`, weekdays, `YYYY-MM-DD`, `D-M-YYYY`, `D-M`), `parseLocalDate`, `pick`, `parseExpr` (recursive-descent parser handling `+`, `-`, `*`, `/`, `%`, `**`, parentheses, unary signs, power exponent cap `> 300`), `tryConvert` (`X% of Y`, temperature `c/f/k`, length, weight, volume, time, binary byte sizes `b/kb/mb/gb/tb`), and `tryMath`.
- **Exports:** `TabOS.utils`.
- **Dependencies:** None.
- **Consumers:** Almost every module across `core/`, `widgets/`, `rain/`, `snow/`, and `terminal/`.
- **Modification impact:** Changing `formatDate` format (`DD-MM-YYYY`) breaks stored due dates in `todos`, `countdowns`, and calendar matching.

### `core/ui.js` (224 lines, 7,576 bytes)
- **Responsibility:** Core DOM cache, terminal output/history, top-bar clock and day/year progress, Monday-start calendar with due markers, safe URL routing, visibility pause/resume, global context-menu disable, and `Alt` blur-reveal toggle.
- **Contents:** `dom`, `state` (`history`, `historyIndex`, `activeCompletion`), `appendOutput`, `echoCommand`, `saveHistory` (max 80 entries), `updateClock`, `timeProgress`, `updateStatus` (`day X% · year Y%` + active/overdue counts), `getDueDates` (cached by `todo.version()`), `renderCalendar`, `routeTo` (`http(s)` check + 160ms redirect), `startCoreIntervals`, `initCore`.
- **Exports:** `TabOS.core`.
- **Dependencies:** `storage`, `utils`; optionally reads `todo` and `countdown`.
- **Consumers:** Every widget, weather engine, and terminal module.
- **Modification impact:** High impact — `appendOutput`, `dom`, and `state` are destructured at load time across the app.

---

## `widgets/` — Workspace Panels & Settings

### `widgets/config.js` (125 lines, 4,528 bytes)
- **Responsibility:** Identity (`user`, `host`, `distro`), accent color presets/hex validation, startup animation toggle, widget enable/disable proxy, storage summary, and config reset.
- **Contents:** `THEME_COLORS` (10 presets: `cyan`, `red`, `green`, `blue`, `magenta`, `yellow`, `orange`, `pink`, `purple`, `white`), `HEX_COLOR_RE` (`3`, `4`, `6`, or `8` hex digits), `normalizeConfig`, `save`, `setAccent`, `apply`, `show`, `handle`.
- **Exports:** `TabOS.config`.
- **Dependencies:** `storage`, `utils`, `core`; calls `layout.applyVisibility()` and `layout.setWidgetVisible()`.
- **Consumers:** `terminal/commands.js`, `terminal/boot.js`, `terminal/data.js` (`export`).
- **Modification impact:** Changing `apply()` affects prompt text, window title, `--accent`, and widget visibility application.

### `widgets/layout.js` (63 lines, 1,626 bytes)
- **Responsibility:** Persisted show/hide visibility for optional panels.
- **Contents:** `TOGGLE_WIDGETS` (`calendar`, `todo`, `notes`, `countdown`, `facts`), `DEFAULT_HIDDEN` (`Set(['facts'])`), `visibility`, `saveVisibility`, `isVisible`, `applyVisibility`, `setWidgetVisible`, `toggleWidget`, `resetVisibility`.
- **Exports:** `TabOS.layout`.
- **Dependencies:** `storage`.
- **Consumers:** `widgets/config.js`, `widgets/facts.js`, `terminal/data.js` (`handleWidget`), `terminal/boot.js`.
- **Modification impact:** Adding/renaming widget IDs requires matching DOM selectors in `index.html` and updating `DEFAULT_HIDDEN` if hidden by default.

### `widgets/facts.js` (129 lines, 5,284 bytes)
- **Responsibility:** Offline fact library, `fact` terminal output, and optional `#factBar` typewriter animation.
- **Contents:** `FACT_LIBRARY` (`science`: 8, `tech`: 8, `lore`: 7, `contextual`: 5), `contextFact` (4 time-of-day messages), `getFact`, `typeFact` (16ms interval), `show` (prints to `#factBar` only when visible, returns fact string), `setMode`, `handle`, `init` (populates synchronously if hidden).
- **Exports:** `TabOS.facts`.
- **Dependencies:** `storage`, `utils`, `core`; checks `layout.isVisible('facts')`.
- **Consumers:** `terminal/commands.js`, `terminal/boot.js`.
- **Modification impact:** Self-contained.

### `widgets/notes-md.js` (89 lines, 3,724 bytes)
- **Responsibility:** Escaped markdown-to-HTML converter, safe URL sanitizer, `#tag` extractor/renderer, and card title truncator.
- **Contents:** `sanitizeLinkHref` (decodes entities, enforces `http:`/`https:` via `URL`), `renderMarkdown` (fenced code blocks, tables, `<hr>`, blockquotes, `h1–h3`, `- [ ]`/`- [x]` checkboxes, bold, italic, inline code, `<ul><li>`, safe links, `<br>`), `extractTags` (regex ignoring `# Heading`), `renderTags`, `truncate`.
- **Exports:** `TabOS.notesMd`.
- **Dependencies:** `utils.escapeHtml`.
- **Consumers:** `widgets/notes.js`.
- **Modification impact:** Because `renderMarkdown` escapes HTML first, keep `escapeHtml(md)` at the top to preserve XSS safety. Note fenced code blocks are currently not shielded from later inline regexes.

### `widgets/notes.js` (429 lines, 15,970 bytes)
- **Responsibility:** Notes state, card UI (normal & `6+` compact accordion), modal editor with split preview, draft auto-save, pinning, search, drag-reorder, single-slot undo, checklist toggling, and `note` CLI subcommands.
- **Contents:** `makeId`, `normalizeNote` (upgrades legacy string entries), `save`, `saveDraft`, `clearDraft`, `notesShouldBlur`, `setBlurred`, `toggleChecklist`, `togglePin`, `orderedNotes` (pinned first), `reorder`, `deleteByIndex`, `restoreLastDeleted`, `bindCardInteractions`, `render` (`COMPACT_THRESHOLD = 6`), `updateTitleCount`, `addNote` (20,000-char cap), `open`, `close`, `saveEditor`, `togglePreviewMode`, `updatePreview`, `wrapSelection`, `handleSub` (returns `true` on every handled branch so `handleCat` never creates bogus notes), `init`.
- **Exports:** `TabOS.notes`.
- **Dependencies:** `storage`, `utils`, `core`, `notesMd`.
- **Consumers:** `terminal/data.js` (`handleCat`, `handleUndo`, `handleExport`, `setBlurred`), `terminal/boot.js`.
- **Modification impact:** Changing `lastDeletedAt()` / `undoDelete()` contracts affects global `undo` in `terminal/data.js`.

### `widgets/todo-parser.js` (116 lines, 4,154 bytes)
- **Responsibility:** Pure task normalization, natural-language flag parsing, recurrence calculation, due-date status classification, and CLI line formatting.
- **Contents:** `makeId`, `normalizeTodo` (strips legacy `progress` on normalize), `parseTodoInput` (priority tokens, explicit/bare due dates, recurrence keywords), `nextRecurringDue`, `dueClass` (`overdue`, `due-soon`, `''`), `formatLine(todo, num)`.
- **Exports:** `TabOS.todoParser`.
- **Dependencies:** `utils`.
- **Consumers:** `widgets/todo.js`.
- **Modification impact:** Changing token regexes changes both inline panel input and CLI `t` / `+` parsing.

### `widgets/todo.js` (358 lines, 13,978 bytes)
- **Responsibility:** Tasks store, contiguous visible numbering, DOM rendering (active list, priority filters, collapsible completed list), drag-reorder, `170ms` completion fade, single-slot undo, and `todo` CLI handler.
- **Contents:** `saveTodos` (bumps `todoVersion`, updates status immediately, debounces calendar render `300ms`), `add`, `toggleById` (safe against mid-fade deletion), `toggle`, `reorder`, `orderedEntries` (active `1..N`, completed `N+1..M`), `displayNumOf`, `createItem` (uses `createElement`/`textContent` — no `innerHTML` for user text), `render`, `byId` (matches stable `todo.id` first, then 1-based visual number), `handle`, `restoreLastDeleted`, `init`.
- **Exports:** `TabOS.todo`.
- **Dependencies:** `storage`, `utils`, `core`, `todoParser`; notifies `core.updateStatus()` and `core.renderCalendar()`, calls `commands.showHelp('todo')`.
- **Consumers:** `core/ui.js`, `widgets/config.js`, `terminal/commands.js`, `terminal/data.js`, `terminal/boot.js`.
- **Modification impact:** Removing `version()` breaks cache invalidation in `core/ui.js`'s calendar due markers.

### `widgets/countdown.js` (150 lines, 4,833 bytes)
- **Responsibility:** Bottom-right countdown widget and `cd` / `countdown` command handler.
- **Contents:** `makeId`, `normalize` (validates date via `parseLocalDate`, caps label to 32 chars), `save`, `daysLeft`, `sortedItems` (soonest-first), `formatRemaining` (`today`, `<= 3d` → `soon`, `< 0` → `overdue`), `render` (auto-hides `#countdownPanel` when empty; hover `x` deletes), `add`, `handle` (`ls`, `del`, `clear`, `add`, shorthand `cd <name> <date>`).
- **Exports:** `TabOS.countdown`.
- **Dependencies:** `storage`, `utils`, `core`.
- **Consumers:** `core/ui.js` (midnight refresh), `terminal/commands.js`, `terminal/data.js` (`export`/`import`), `terminal/boot.js`.
- **Modification impact:** Self-contained; keep `render()` exported for midnight refreshes.

---

## `terminal/` — Command Registry, Lazy Loading & Boot

### `terminal/help.js` (246 lines, 9,270 bytes)
- **Responsibility:** Command alias map, built-in and custom shortcut registry/CRUD, autocomplete catalog, and minimal two-column `help` renderer.
- **Contents:** `ALIAS_MAP` (18 aliases), `BUILTIN_SHORTCUTS` (21 entries mapping to 14 distinct destinations), `catalog` (42 autocomplete usage rows), `HELP_SECTIONS` (`main`, `todo`, `rain`, `snow`, `config`), `allShortcuts`, `saveShortcuts`, `listShortcuts`, `handleShortcut`, `showHelp`.
- **Exports:** `TabOS.shortcuts` (`all`, `user`, `disabled`, `handle`), `TabOS.helpData` (`aliases`, `catalog`, `showHelp`).
- **Dependencies:** `storage`, `utils`, `core`.
- **Consumers:** `terminal/commands.js`, `terminal/data.js` (`export`).
- **Modification impact:** Adding a new command typically requires adding it here (alias, `catalog`, and `HELP_SECTIONS`) as well as in `terminal/commands.js`.

### `terminal/data.js` (350 lines, 13,084 bytes)
- **Responsibility:** Dynamic script loader (`snow/`, `games/`), game launcher, snow loader/mutual-exclusion wrapper, widget/note/undo/blur/reset commands, `Y/N` confirmation state, and JSON `export`/`import`.
- **Contents:** `loadScript` (caches loaded tags, removes failed tags on `onerror`), `loadGameModule`, `launchGame`, `ensureSnow`, `handleSnow`, `handleWidget`, `handleCat`, `handleUndo`, `applyImportedData`, `handleExport` (`tabos-backup.json`), `handleImport` (inline JSON or file picker, reloads after 300ms), `confirm`, `consumeConfirm`, `cancelConfirm`, `hasPendingConfirm`, `blurTargets`, `setBlurred`, `saveBlurState`, `restoreBlurState`, `handleBlur`, `handleReset`.
- **Exports:** `TabOS.terminalData`.
- **Dependencies:** `storage`, `utils`, `core`; calls `notes`, `todo`, `countdown`, `layout`, `rain`, `snow`, `config`, `shortcuts`.
- **Consumers:** `terminal/commands.js`.
- **Modification impact:** Any new module under `snow/` or `games/` must be added to `ensureSnow` or `loadGameModule` here.

### `terminal/commands.js` (290 lines, 12,426 bytes)
- **Responsibility:** Primary command dispatcher, `history`, Levenshtein typo suggester, quick-search URL builders, easter eggs, autocomplete matching, and terminal init.
- **Contents:** `showHistory`, `chatGptPromptUrl`, `levenshtein`, `KNOWN_COMMANDS`, `suggestCommand`, `handleSlash`, `handle` (pending confirm → `+ ` task add → history save → `?` → `/` → `g:` → converter → math → slash-less command → shortcut → amber typo hint), `patternMatches`, `completions` (capped at 12 deduplicated matches), `init`.
- **Exports:** `TabOS.commands` (`init`, `handle`, `completions`, `showHelp`, `confirm`, `cancelConfirm`, `ensureSnow`).
- **Dependencies:** `utils`, `core`, `helpData`, `terminalData`, `shortcuts`; dispatches to `config`, `todo`, `rain`, `facts`.
- **Consumers:** `terminal/boot.js`, `widgets/todo.js` (`showHelp('todo')`).
- **Modification impact:** Core routing hub — forgetting to include a new command in `KNOWN_COMMANDS` disables slash-less execution and history recording.

### `terminal/boot.js` (248 lines, 9,914 bytes)
- **Responsibility:** Autocomplete popup positioning/interaction, input keyboard bindings, module boot sequence, auto-loading `snow/` if previously enabled, and once-per-session startup boot animation.
- **Contents:** `positionAutocomplete` (fixed viewport coords with dynamic above/below flip), `showAutocomplete`, `hideAutocomplete`, `moveAutocomplete`, `acceptAutocomplete`, `bindInput` (skips auto-focus while editors/inputs or games are active), `boot`, `runStartupAnimation` (skippable on first keydown).
- **Exports:** None (executes `boot()` immediately).
- **Dependencies:** `core`, `config`, `layout`, `facts`, `rain`, `notes`, `todo`, `countdown`, `commands`, `storage`, `utils`; checks `games.runtime.state`.
- **Consumers:** Executed last by `index.html`.
- **Modification impact:** Boot order matters — `layout.init()` runs before `facts.init()` so `facts.init()` knows whether `#factBar` is hidden.

---

## `rain/` — Umbrella Rain Engine

### `rain/audio.js` (74 lines, 2,587 bytes)
- **Responsibility:** Procedural Web Audio rain ambient noise and thunder synthesizer.
- **Contents:** `ensure` (3s looped brown-ish noise filtered through 260Hz highpass + 1600Hz lowpass), `update` (gain scaled by intensity, muted when disabled/hidden), `playThunder` (sawtooth sweep `76Hz → 24Hz` through 400Hz lowpass).
- **Exports:** `TabOS.rainAudio`.
- **Dependencies:** Browser `AudioContext`.
- **Consumers:** `rain/engine.js`.
- **Modification impact:** Self-contained; no external audio files.

### `rain/umbrella.js` (236 lines, 7,405 bytes)
- **Responsibility:** `.terminal-window` obstacle geometry, segment collision testing, swept dry-shadow clipping polygon, top-edge runoff beads, side-wall trickles, and falling edge drips.
- **Contents:** `refresh`, `clear`, `getObstacle`, `spawnRunoff` (max 140), `spawnWallTrickle` (max 60), `hit` (top, left, right, inside), `applyClip` (`evenodd` cutout polygon following wind slope), `drawRoofAndDrips` (uses `cornerR = 8` matching `.terminal-window`, detaches drips max 110).
- **Exports:** `TabOS.rainUmbrella`.
- **Dependencies:** `utils.clamp`.
- **Consumers:** `rain/engine.js`.
- **Modification impact:** `cornerR = 8` should stay synchronized with `.terminal-window`'s `border-radius: 8px` in `style.css`.

### `rain/engine.js` (407 lines, 13,460 bytes)
- **Responsibility:** Rain configuration, presets, three-depth raindrop simulation, crown splashes, lightning bolts, animation loop (`~50fps` cap), `ResizeObserver`, visibility pause, and `rain` CLI handler.
- **Contents:** `PRESETS` (`light`, `mist`, `calm`, `heavy`, `storm`), `save`, `resize`, `directionToDegrees` (compass names or degrees), `getWindVector`, `spawnDrop` (max `170 + intensity * 5.6`), `spawnSplash` (max 220), `makeBolt`, `drawBolt`, `step`, `startLoop`, `stopLoop`, `setEnabled` (disables `snow` when turned on), `setSound`, `update`, `describe`, `handle`, `init`.
- **Exports:** `TabOS.rain`.
- **Dependencies:** `storage`, `utils`, `core`, `rainAudio`, `rainUmbrella`; checks `snow.isEnabled()` / `snow.setEnabled(false)`.
- **Consumers:** `terminal/commands.js`, `terminal/data.js`, `terminal/boot.js`, `snow/engine.js`.
- **Modification impact:** Changing `settings()` or `setEnabled()` impacts mutual exclusion with `snow/`.

---

## `snow/` — Interactive Winter Engine (Lazy-Loaded)

### `snow/config.js` (55 lines, 2,275 bytes)
- **Responsibility:** Single source of truth for snow palette, weather presets, terrain rates/caps, physics constants, and FPS/pool budgets.
- **Contents:** `palette` (`snow: '#ffffff'`, `coal: '#3d3d3a'`, `carrot: '#d97757'`), `weather` (`calm`, `breeze`, `strong`, `blizzard`), `terrain` (`cellWidth: 3`, `groundMaxCap: 72`, `roofMaxCap: 56`, `roofFillAvg: 14`, `roofFillCoverage: 0.9`, `roofFillMinCol: 4`, `roofFrostRate: 0.14`, `groundFrostRate: 0.11`, `maxSlope: 1.15`, `relaxRate: 0.07`), `physics` (`hoverClearDelayMs: 1000`, `gravity: 2450`, `splatHeight: 130`, `splatSpeed: 790`, `maxSnowballs: 16`, `minBallRadius: 5`, `maxBallRadius: 62`, `rollGrowPerSec: 7.5`, etc.), `perf` (`ambientFps: 30`, `activeFps: 60`, `activeHoldMs: 1400`, `maxPuffs: 100`, `maxFlakes: 760`, `minFlakes: 120`).
- **Exports:** `TabOS.snowConfig`.
- **Dependencies:** None.
- **Consumers:** All other `snow/` modules.
- **Modification impact:** Loaded first before the parallel `Promise.all` of the other snow scripts.

### `snow/weather.js` (73 lines, 2,607 bytes)
- **Responsibility:** Smooth weather state interpolation, layered sinusoidal gusts, and user wind offset (`-1..1`).
- **Contents:** Class `WeatherController`: `setPreset` (maps aliases like `storm → blizzard`, `light → calm`), `setWindOffset`, `adjustWind`, `update`, `getWindPx`, `getNormalizedWindStrength`, `getSlopeX`, `describe`.
- **Exports:** `TabOS.SnowWeather`.
- **Dependencies:** `snowConfig`.
- **Consumers:** `snow/engine.js` (instance shared with `particles` and `physics`).

### `snow/terrain.js` (391 lines, 15,115 bytes)
- **Responsibility:** Heightmap accumulation arrays for both the terminal roof and bottom viewport edge, Gaussian deposition, plowing, avalanche-style slope relaxation, and pure-white quadratic-curve rendering.
- **Contents:** `clamp`, `resample`, class `TerrainSimulation`: `initGround`, `syncRoof` (resamples only when width changes > 4px), `reset`, `dustRoof`, `dustGround`, `isRoofFilled`, `hasGroundSnow`, `getSurfaceY`, `getSurfaceHeight`, `getSlope`, `depositSpread`, `deposit`, `addMound`, `plow`, `relaxArray`, `update`, `fillPureSnow`, `drawGround`, `drawRoof` (includes scalloped overhang lip scaling from `0px`).
- **Exports:** `TabOS.SnowTerrain`.
- **Dependencies:** `snowConfig`.
- **Consumers:** `snow/engine.js`, `snow/particles.js`, `snow/physics.js`.

### `snow/particles.js` (305 lines, 11,063 bytes)
- **Responsibility:** Pooled organic snowflake sprites, pointer turbulence, roof/ground deposition triggers, loose snow puff pool, vertical alpha fading, and wind streak elongation.
- **Contents:** `makePebbleSprite` (6 pre-rendered soft oval offscreen canvases), class `ParticleSystem`: `createFlake` (3 size classes), `respawn`, `resize`, `emitPuffs`, `update` (deposits on roof always; deposits on ground only when `roofFilled`), `verticalFade` (top `95px`, bottom `230px`), `drawBack`, `drawPuffs`.
- **Exports:** `TabOS.SnowParticles`.
- **Dependencies:** `snowConfig`, `terrain`, `weather`.
- **Consumers:** `snow/engine.js`, `snow/physics.js`.

### `snow/snowman.js` (146 lines, 5,046 bytes)
- **Responsibility:** Snowball and stacked snowman Canvas 2D rendering.
- **Contents:** `drawBall`, `drawTwigArms` (drawn on 2-tier base or 3-tier mid), `drawScarf` (3-tier only, `#d97757`), `drawFace3D` (pebble eyes + 3D perspective carrot nose tracking `lookX`/`lookY`), `drawAll` (sorts `base → mid → head`, adds subtle `rgba(0,0,0,0.06)` overlap seam between stacked balls).
- **Exports:** `TabOS.snowmanDraw`.
- **Dependencies:** `snowConfig.palette`.
- **Consumers:** `snow/physics.js`.

### `snow/physics.js` (505 lines, 18,410 bytes)
- **Responsibility:** Snowball rigid-body simulation, gathering, solid-roof rolling growth, free dragging off edges, splat-to-mound from height/speed, ball-to-ball collisions, 2/3-tier snowman stacking, 4th-ball topple, and cursor look smoothing.
- **Contents:** Class `SnowballPhysics`: `clear`, `makeBall` (evicts oldest loose ball to mound at `maxSnowballs`), `findById`, `hasChild`, `getChild`, `hitTest`, `splatIntoSnow`, `gather`, `pickUp`, `moveGrabbed`, `releaseGrabbed`, `detachSubtree`, `toppleIntoMound`, `tryStack`, `recomputeRoles`, `update`, `draw` (delegates to `snowmanDraw.drawAll`).
- **Exports:** `TabOS.SnowballPhysics`.
- **Dependencies:** `snowConfig`, `terrain`, `particles`, `weather`, `audio`, `snowmanDraw`.
- **Consumers:** `snow/engine.js`.

### `snow/audio.js` (117 lines, 4,083 bytes)
- **Responsibility:** Procedural Web Audio wind loop, brush noise, and soft landing thud.
- **Contents:** Class `SnowAudio`: `ensure` (2.5s looped buffer + bandpass filter), `setEnabled`, `updateWind`, `playBrush` (95ms rate limit), `playThud`, `dispose` (ramps wind gain to `0`).
- **Exports:** `TabOS.SnowAudio`.
- **Dependencies:** Browser `AudioContext`.
- **Consumers:** `snow/engine.js`, `snow/physics.js`.

### `snow/engine.js` (463 lines, 18,397 bytes)
- **Responsibility:** Orchestrator for dual canvases (`#snowBackCanvas`, `#snowFrontCanvas`), adaptive `30`/`60fps` loop, global pointer/wheel/resize/visibility listeners, `1s` hover-clear dwell timer, `ResizeObserver`, persistence, and `snow` CLI handler.
- **Contents:** Class `SnowEngine`: `init`, `isEnabled`, `save`, `resize`, `syncRoofRect`, `markActive`, `isBlockedTarget`, `isScrollableTarget`, `isOnRoofSnow`, `getSnowSurfaceAt`, `updateCursor`, `recordPointerSample`, `bindGlobalListeners`, `startLoop`, `stopLoop`, `frame`, `setEnabled` (always starts fresh from `0px` bare bezel, disables `rain`), `handle`.
- **Exports:** `TabOS.snow` (singleton `new SnowEngine()`).
- **Dependencies:** `storage`, `utils`, `core`, `snowConfig`, `SnowWeather`, `SnowTerrain`, `SnowParticles`, `SnowAudio`, `SnowballPhysics`; interacts with `rain`.
- **Consumers:** `terminal/data.js`, `terminal/commands.js`, `terminal/boot.js`, `rain/engine.js`.

---

## `games/` — Retro Arcade Games (Lazy-Loaded per Game)

### `games/shared.js` (229 lines, 7,423 bytes)
- **Responsibility:** Shared overlay DOM references, palette, `requestAnimationFrame` arcade loop, game registry, sprite helpers, keyboard/mouse dispatch, and global `window.startGame` / `window.exitGame`.
- **Contents:** `els`, `ctx`, `C` (10 colors), `registry`, `runtime` (`animId`, `mode`, `state`, `keys`, `activeGame`, `arcadeOver`, `arcadeWin`), `resize`, `cancelLoop`, `clearCanvas`, `px`, `drawText`, `drawSprite`, `spriteSize`, `hideScreens`, `setGameIntro`, `arcadeEnd`, `arcadeLoop`, `startArcade`, `exitGame`, `onKeyDown`, `onKeyUp`.
- **Exports:** `TabOS.games`, `window.startGame`, `window.exitGame`.
- **Dependencies:** Expects `#gameOverlay` and related IDs in `index.html`.
- **Consumers:** Loaded first by `terminal/data.js`; read by all 4 game files and `terminal/boot.js` (checks `runtime.state`).

### `games/chicken.js` (577 lines, 18,818 bytes)
- **Responsibility:** Side-scrolling shooter with 3 difficulties (`easy`, `medium`, `hard` infinite-boss survival), full-screen 0-lag mouse tracking or `WASD`/Arrows, combo multiplier (`x1–x8`), bullet-vs-enemy-shot interception, starfield, particles, and local leaderboard.
- **Contents:** `CHICKEN_DIFFICULTY`, pixel sprites (`chickenSprite`, `birdSmall`, `birdMed`, `bossSprite`), stars, chicken update/draw/shoot, enemy/boss AI, collisions, particles, safe `JSON.parse` leaderboard (`chickenLeaderboard`, top 10), `chickenLoop`, `gameOver`, `gameWin`, `G.register('chicken', ...)`.
- **Dependencies:** `TabOS.games`, `localStorage` key `chickenLeaderboard`.
- **Consumers:** Registered in `games/shared.js`; launched via `game chicken [easy|medium|hard]`.

### `games/snake.js` (70 lines, 2,758 bytes)
- **Responsibility:** Classic `28×20` grid snake game (`105ms` step, `+10` per food, wall/self collision).
- **Contents:** `placeSnakeFood`, `G.register('snake', { setup, update, draw, onKeyDown })`.
- **Dependencies:** `TabOS.games`.

### `games/tetris.js` (123 lines, 3,683 bytes)
- **Responsibility:** `10×20` Tetris with 7 tetrominoes, rotation, soft/hard drop (`Space`), `620ms` gravity, and quadratic line scoring (`lines² × 100`).
- **Contents:** `TETRIS_SHAPES`, `cloneShape`, `rotateShape`, `collides`, `spawnPiece`, `move`, `mergePiece`, `G.register('tetris', ...)`.
- **Dependencies:** `TabOS.games`.

### `games/pacman.js` (172 lines, 7,128 bytes)
- **Responsibility:** `28×23` maze chase game with horizontal wrap-around tunnels, 4 ghosts with scatter/chase/frightened states, power pellets (`o`, 70-tick frightened timer), pellet win condition, and ghost eating (`+200`).
- **Contents:** `PAC_MAP`, `walkable`, `G.register('pacman', ...)`.
- **Dependencies:** `TabOS.games`. (Note: references `C.magenta || '#d2a6ff'`; falls back to `'#d2a6ff'`.)
