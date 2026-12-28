This page explains how TabOS starts up and walks through the main user actions in code.

## Big picture

TabOS attaches every module to one global object (`window.TabOS`) with no bundler and no server. `index.html` loads `core/`, `widgets/`, `rain/`, and `terminal/` in order, while `snow/` and `games/` load later on demand through `loadScript` in `terminal/data.js`.

```mermaid
flowchart LR
  HTML["index.html"] --> Core["core/ (storage, utils, ui)"]
  HTML --> Widgets["widgets/ (config, layout, todo, notes, countdown, facts)"]
  HTML --> Rain["rain/ (audio, umbrella, engine)"]
  HTML --> Term["terminal/ (help, data, commands, boot)"]
  Term -->|"lazy load"| Snow["snow/ (8 modules)"]
  Term -->|"lazy load"| Games["games/ (shared + 1 game)"]
  Core <--> LS["localStorage"]
  Widgets <--> LS
  Rain <--> LS
  Snow <--> LS
```

## Booting a new tab

1. `index.html` loads the scripts in dependency order, ending with `terminal/boot.js`.
2. `boot` in `terminal/boot.js` initializes `core`, `config`, `layout`, `facts`, `rain`, `notes`, `todo`, `countdown`, and `commands`, then calls `bindInput`.
3. If `storage.loadSnow().enabled` is true, `boot` turns rain off and calls `ensureSnow(true)` in `terminal/data.js` to load the 8 `snow/` files.
4. If `startupAnim` is on, this is the first tab in the session (`sessionStorage` key `tabosBooted`), and `prefers-reduced-motion` is false, `runStartupAnimation` plays. Otherwise `#cmdInput` gets focus right away.

## Running a command

1. You press `Enter`. `bindInput` in `terminal/boot.js` hides autocomplete, clears `historyDraft`, and calls `root.commands.handle` in `terminal/commands.js`.
2. If a `Y/N` prompt is waiting (for example after `reset`), `data.consumeConfirm` handles it first.
3. Input starting with `+ ` (plus followed by a space and text) goes straight to `root.todo.handle` as an add command.
4. `handle` checks `tryConvert` and `tryMath` in `core/utils.js` for unit conversions and math.
5. Exact zero-argument commands (`ZERO_ARG_COMMANDS`) only match single words; multi-arg known commands and saved shortcuts call `handleSlash`.
6. For a single unknown word with Levenshtein edit distance `1` from a known command, TabOS shows a typo hint instead of searching.
7. Otherwise, if `looksLikeQuery` in `core/utils.js` accepts the text, `handle` calls `core.routeTo` in `core/ui.js` to open Google or Brave (checking the URL scheme is `http`/`https` first).

## Adding, pinning, and completing a task

1. `add` in `widgets/todo.js` passes raw text to `parseTodoInput` in `widgets/todo-parser.js` to pull out `#group`, `@date`, and recurrence flags.
2. `normalizeTodo` creates the task record with `pinned: false`, and `addGroup` creates the group tab automatically if it is new.
3. `saveTodos` writes `todos` to `localStorage`, bumps `todoVersion` (used to cache calendar due dates), updates the top bar status, calls `config.apply` to refresh the title bar focus task, and debounces `renderCalendar`.
4. `t pin <id>` clears `pinned` on all other tasks and sets it on the target. `apply` in `widgets/config.js` prints `user@host · <task>` in `#terminalTitle`.
5. Completing a task via checkbox or `done <id>` calls `toggle` in `widgets/todo.js`: recurring tasks move `due` forward and stay open, while normal tasks mark `done = true` and clear `pinned`.
6. Clicking a due date on the calendar calls `highlightByDate` in `widgets/todo.js`, switching the filter to `all` if needed, scrolling to the first matching row, and adding `.cal-highlight` for 2.2 seconds.

## Interactive snowfall

1. Running `snow on` calls `handleSnow` in `terminal/data.js`, which turns rain off and loads `snow/config.js`, six worker modules in parallel, and then `snow/engine.js`.
2. `SnowEngine.init` binds window pointer, wheel, resize, and visibility events and watches `.terminal-window` with `ResizeObserver`.
3. Every animation frame (`30` FPS idle, `60` FPS while interacting, `15` FPS under `prefers-reduced-motion`), `frame` updates `SnowWeather`, `SnowTerrain`, `SnowParticles`, `SnowballPhysics`, and `SnowAudio`.
4. `dustRoof` fills the terminal title bar from `0px` first. `dustGround` adds snow to the bottom edge only while `isRoofFilled()` is true. Ground height can grow past the viewport height (`height + 24`), and `body.snow-deep` adds dark panel backings once average ground depth passes 14% of viewport height.
5. `shedRoofEdges` drains snow off the left and right corners of the title bar so no flat edge wall forms. `applyWindDrift` lifts spindrift puffs off drifts taller than `9px`.
6. Hovering on snow starts a `1000ms` dwell timer (`hoverClearDelayMs`). Moving after that clears snow; holding and dragging rolls a snowball with a distinct 14-point smoothed curve (`shape`, `aspectX`, `aspectY`) that rotates as it moves.
7. Dropping a ball from `130px` or higher (or above `splatSpeed: 790`) turns it back into a snow mound. Clicking a 2- or 3-tier snowman without dragging (`< 6px`) calls `collapseSnowman`.
8. When `snow persist on` is set, `saveSnapshot` writes `snowSnapshot` every 5 seconds and on tab hide, skipping writes and deleting stale snapshots when the terrain is completely empty.

## Umbrella rain and lazy games

- `rain/engine.js` draws three drop depths behind the terminal (`#rainCanvas`). `rain/umbrella.js` reads `.terminal-window` bounds so drops hit the top edge, run down the rounded sides, and leave a dry shadow below.
- `launchGame` in `terminal/data.js` loads `games/shared.js` and then the chosen game script (`games/<name>.js`). Both register under `window.TabOS.games`, and `loadScript` removes a failed `<script>` tag so retries work.
