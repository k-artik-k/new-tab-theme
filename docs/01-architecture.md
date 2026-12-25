# 01. Architecture

## Overall Architecture

TabOS uses a **shared global namespace (`window.TabOS`) with ordered IIFE scripts** instead of ES modules or a bundler. Each script wraps itself in `(function () { ... })()`, destructures dependencies from `window.TabOS`, keeps private state in closures, and exports its API onto a named property of `window.TabOS`.

Two subsystems are excluded from initial HTML parsing and injected into `<head>` on demand via `terminal/data.js`:

- `snow/` (8 scripts) — loaded when running any `snow` command (except `snow off` while unloaded) or automatically during `boot()` if `snowSettings.enabled` is `true`.
- `games/` (`games/shared.js` plus one requested `games/<name>.js`) — loaded only when running `game <name>`.

```mermaid
flowchart TD
  HTML["index.html (DOM shell + ordered scripts)"]
  subgraph Core["core/"]
    Storage["storage.js -> TabOS.storage"]
    Utils["utils.js -> TabOS.utils"]
    UI["ui.js -> TabOS.core"]
  end
  subgraph Widgets["widgets/"]
    Config["config.js -> TabOS.config"]
    Layout["layout.js -> TabOS.layout"]
    Facts["facts.js -> TabOS.facts"]
    NotesMD["notes-md.js -> TabOS.notesMd"]
    Notes["notes.js -> TabOS.notes"]
    TodoP["todo-parser.js -> TabOS.todoParser"]
    Todo["todo.js -> TabOS.todo"]
    CD["countdown.js -> TabOS.countdown"]
  end
  subgraph Rain["rain/"]
    RAudio["audio.js -> TabOS.rainAudio"]
    RUmb["umbrella.js -> TabOS.rainUmbrella"]
    REng["engine.js -> TabOS.rain"]
  end
  subgraph Term["terminal/"]
    Help["help.js -> TabOS.shortcuts, TabOS.helpData"]
    Data["data.js -> TabOS.terminalData"]
    Cmd["commands.js -> TabOS.commands"]
    Boot["boot.js (calls boot())"]
  end
  subgraph LazySnow["snow/ (lazy-loaded)"]
    Snow["config -> weather, terrain, particles, snowman, physics, audio -> engine"]
  end
  subgraph LazyGames["games/ (lazy-loaded per game)"]
    Games["shared.js -> chicken|snake|pacman|tetris.js"]
  end

  HTML --> Core --> Widgets --> Rain --> Term
  Data -. "loadScript()" .-> LazySnow
  Data -. "loadScript()" .-> LazyGames
```

## Script Load Order (`index.html`)

Because dependencies are resolved immediately when each IIFE executes, order in `index.html` is strict:

1. `core/storage.js` — no TabOS dependencies.
2. `core/utils.js` — no TabOS dependencies.
3. `core/ui.js` — requires `storage`, `utils`.
4. `widgets/config.js` — requires `storage`, `utils`, `core`.
5. `widgets/layout.js` — requires `storage`.
6. `widgets/facts.js` — requires `storage`, `utils`, `core`.
7. `rain/audio.js` — no TabOS dependencies.
8. `rain/umbrella.js` — requires `utils`.
9. `rain/engine.js` — requires `storage`, `utils`, `core`, `rainAudio`, `rainUmbrella`.
10. `widgets/notes-md.js` — requires `utils`.
11. `widgets/notes.js` — requires `storage`, `utils`, `core`, `notesMd`.
12. `widgets/todo-parser.js` — requires `utils`.
13. `widgets/todo.js` — requires `storage`, `utils`, `core`, `todoParser`.
14. `widgets/countdown.js` — requires `storage`, `utils`, `core`.
15. `terminal/help.js` — requires `storage`, `utils`, `core`.
16. `terminal/data.js` — requires `storage`, `utils`, `core`.
17. `terminal/commands.js` — requires `utils`, `core`, `helpData`, `terminalData`, `shortcuts`.
18. `terminal/boot.js` — last script; immediately calls `boot()`.

## Application Lifecycle

```mermaid
sequenceDiagram
  participant B as Browser
  participant Boot as terminal/boot.js
  participant Core as core/ui.js
  participant Mods as Widgets & Rain
  participant Data as terminal/data.js
  participant Snow as snow/engine.js

  B->>Boot: Execute final script at end of body
  Boot->>Core: core.init() (clock, status, calendar, intervals, listeners)
  Boot->>Mods: config.init(), layout.init(), facts.init(), rain.init()
  Boot->>Mods: notes.init(), todo.init(), countdown.init(), commands.init()
  Boot->>Boot: bindInput() (Enter, Tab, Arrows, Esc, focus trap, autocomplete)
  alt snowSettings.enabled === true
    Boot->>Mods: Disable rain if enabled
    Boot->>Data: ensureSnow(true)
    Data->>Snow: Load config -> 6 modules -> engine -> snow.init()
    Snow-->>Boot: snow.setEnabled(true)
  end
  alt config.startupAnim !== false && !sessionStorage.tabosBooted
    Boot->>Boot: Set sessionStorage.tabosBooted='1' & runStartupAnimation()
  else
    Boot->>B: cmdInput.focus()
  end
```

### Runtime Pause & Visibility Handling

- `core/ui.js` stops the 1-second clock interval on `visibilitychange` when `document.hidden` is true, and restarts it while refreshing clock, status, and calendar when visible again.
- `rain/engine.js` and `snow/engine.js` cancel their `requestAnimationFrame` loops when hidden and fade Web Audio gains toward `0`.
- `terminal/boot.js` keeps startup boot animation once per browser tab session using `sessionStorage.tabosBooted`.

## Component Communication

Modules communicate in three lightweight ways:

1. **Direct namespace calls:** e.g., `terminal/commands.js` dispatches to `root.todo.handle()`, `root.rain.handle()`, `root.countdown.handle()`, `root.config.handle()`, `root.facts.handle()`, and `root.terminalData.*`.
2. **Callback guards for late modules:** optional cross-calls check existence before invoking (for example `core/ui.js` checks `root.todo && root.todo.stats` and `root.countdown && root.countdown.render`; `rain/engine.js` checks `root.snow && root.snow.isEnabled`).
3. **Version-gated caching:** `widgets/todo.js` increments an internal `todoVersion` counter on every `saveTodos()`; `core/ui.js`'s `getDueDates()` compares `root.todo.version()` against `cachedTodoVersion` so calendar rebuilds avoid re-scanning tasks unnecessarily.

Notice a subtle coupling: modules like `widgets/notes.js`, `widgets/todo.js`, `widgets/facts.js`, `widgets/config.js`, `rain/engine.js`, and `widgets/countdown.js` capture `const { appendOutput } = root.core;` once at load time, so `root.core.appendOutput` cannot be hot-swapped afterward for those modules.

## Rendering & Layering Flow

The page stacks fixed full-viewport layers by `z-index`:

```text
z-index: 10002  game start / over / win screens
z-index: 10001  game HUD, chicken HP bar, boss HP bar
z-index: 10000  #gameOverlay + #gameCanvas
z-index: 99999  .void-overlay (exit easter egg only)
z-index: 9999   .scanlines (pointer-events: none)
z-index: 120    #autocomplete (direct child of <body>, position: fixed)
z-index: 100    #noteModal (.modal-overlay)
z-index: 12     #snowFrontCanvas (roof snow, snowballs, snowman, puffs)
z-index: 10     .top-bar (header progress + clock)
z-index: 5      .terminal-container, .calendar-panel, .todo-panel,
                .sticky-panel, .countdown-panel, .fact-bar
z-index: 1      #snowBackCanvas (falling snow flakes + bottom snowbank)
z-index: 0      #rainCanvas (drops, lightning, umbrella runoff, splashes)
```

Splitting `snow/` across two canvases lets falling flakes drift behind `.terminal-window` (`z-index: 1`) while accumulated roof snow, snowballs, and the snowman render cleanly in front of the terminal's top border (`z-index: 12`) without intercepting clicks on the terminal body (`pointer-events: none` on the canvases; global pointer listeners inspect coordinates and targets).

Moving `#autocomplete` directly under `<body>` with `position: fixed` prevents `.terminal-window { overflow: hidden }` or `.terminal-container`'s `transform` from clipping the popup behind the title bar.

## Data Flow

```mermaid
flowchart LR
  User["User input (keyboard / mouse / file picker)"]
  Cmd["terminal/commands.js"]
  Widgets["widgets/* (todo, notes, countdown, config, layout, facts)"]
  Weather["rain/ & snow/"]
  Store["core/storage.js"]
  LS[("localStorage")]
  DOM["DOM + Canvas 2D"]

  User --> Cmd
  User --> Widgets
  User --> Weather
  Cmd --> Widgets
  Cmd --> Weather
  Widgets --> Store
  Weather --> Store
  Store <--> LS
  Widgets --> DOM
  Weather --> DOM
```

- All persistent writes go through `localStorage` (JSON via `storage.setJson` or plain string via `storage.setRaw`; note `games/chicken.js` reads/writes `chickenLeaderboard` directly via `localStorage`, and `widgets/notes.js` calls `localStorage.removeItem(storage.keys.noteDraft)` on save/delete).
- `widgets/todo.js` debounces calendar re-renders (`300ms`) after saves while updating `#statusText` immediately.
- `widgets/notes.js` debounces markdown preview updates (`200ms`) while typing in `#noteEditor`, while saving `noteDraft` immediately on each `input` event when creating a new note.

## Lazy-Loading Flow

```mermaid
flowchart TD
  Trigger["snow / game command (or boot with snow enabled)"]
  LS["terminalData.loadScript(src)"]
  Check{"script[data-lazy-src=src] exists?"}
  Loaded{"dataset.loaded === '1'?"}
  Inject["Append <script data-lazy-src> to <head>"]
  Err["onerror: script.remove() & reject"]
  OK["onload: dataset.loaded='1' & resolve"]

  Trigger --> LS --> Check
  Check -- Yes --> Loaded
  Loaded -- Yes --> OK
  Loaded -- No --> Inject
  Check -- No --> Inject
  Inject --> OK
  Inject --> Err
```

- **Snow chain:** `snow/config.js` → `Promise.all([weather, terrain, particles, snowman, physics, audio])` → `snow/engine.js` → `root.snow.init()`.
- **Game chain:** `games/shared.js` → `games/<chicken|snake|pacman|tetris>.js` → `window.startGame(game, option)`.
- Removing failed `<script>` tags on `onerror` prevents later retries from hanging on a dead element.

## External Dependencies

**Zero runtime or build dependencies.** There is no `package.json`, no CDN stylesheet, no remote API, and no third-party library. The single binary font (`fonts/jetbrains-mono.woff2`, 31,432 bytes) and icon (`icons/ter.png`, 383 bytes) are committed locally.

## Key Design Decisions

- **No `Ctrl+K` command palette:** keyboard focus returns directly to `#cmdInput`, keeping a single unified input bar.
- **No build step:** edits take effect after reloading the extension at `chrome://extensions` and opening a new tab.
- **Mutual exclusion of weather engines:** enabling `rain` disables `snow`, and enabling `snow` disables `rain` so the two Canvas loops never compete.
- **Top-anchored terminal (`top: 25vh`):** prevents the title bar from vertically jumping as terminal output grows, keeping `rain`'s umbrella edge and `snow`'s roof collider stationary.
- **Contiguous active todo numbering:** `orderedEntries()` places active items first (`1..N`) and completed items after (`N+1..M`), avoiding confusing gaps like `#1 → #4 → #21`.
- **Single snow color (`#ffffff`):** keeps snow accumulation crisp against `#0a0e14` without color banding or glow noise; only the hidden snowman easter egg introduces minimal charcoal (`#3d3d3a`) and carrot (`#d97757`) accents.
- **Procedural audio:** both `rain/audio.js` and `snow/audio.js` synthesize filtered noise/oscillators with Web Audio so zero `.mp3`/`.wav` assets are needed.
