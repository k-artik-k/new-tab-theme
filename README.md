# TabOS

**TabOS** (v5.1.0) is a local-first, offline Chrome Manifest V3 extension that replaces the browser's New Tab page with a minimal terminal workspace, ambient Canvas 2D weather engines (`rain` and interactive `snow`), tasks, markdown notes, countdowns, and four lazy-loaded retro games.

Everything persists in `localStorage`. There are zero network requests, zero accounts, zero external fonts, and no build step or bundler.

## Why TabOS Exists

Most new-tab extensions either drown the screen in widgets and remote trackers or offer nothing beyond a static wallpaper. TabOS treats opening a tab like opening a quiet terminal: the cursor lands in `#cmdInput` immediately, peripheral panels stay muted until hovered, and every feature runs directly from disk inside the extension package.

## Key Features

- **Terminal & Launcher** — Run commands with or without `/`, alias shortcuts (`t`, `n`, `r`, `sn`, `cd`, `s`, `c`, `h`, `w`, `sc`, `f`, `b`, `cfg`, `play`), slash-less typo suggestions (Levenshtein distance), fixed-position autocomplete popup, offline math parser (`2+3*4`, `(4-1)^2`), unit/percentage converters (`10km to mi`, `32f to c`, `25% of 400`), custom URL shortcuts, global `undo`, and JSON `export`/`import`.
- **Interactive Snow Engine (`snow/`)** — Lazy-loaded dual-canvas snowfall simulation. Starts bare (`0px`), accumulates organically on the `.terminal-window` title bar first, and only fills the bottom edge while the roof is filled. Hovering for `1s` clears snow; holding and dragging rolls snowballs that grow up to `r = 62px`, splat back into mounds when dropped from height (`>= 130px`), and stack into a hidden 2- or 3-tier snowman easter egg whose face tracks the cursor. Supports `calm`, `breeze`, `strong`, `blizzard`, wind angle (`-100..100` or scroll wheel), and procedural Web Audio wind/thud sounds.
- **Umbrella Rain Engine (`rain/`)** — Three-depth Canvas 2D rain where `.terminal-window` acts as an umbrella: drops run across the rounded top edge, cascade down the outer sides, and leave a swept dry shadow below. Supports `mist`, `light`, `calm`, `heavy`, `storm`, directional wind, lightning bolts, and procedural Web Audio rain/thunder.
- **Tasks (`todo`)** — Quick-add syntax (`+ buy milk ! @tmr weekly`), contiguous active numbering (`#1, #2, #3...`), priority filters (`all`, `high`, `low`), recurring schedules (`daily`, `weekly`, `monthly`), due-date badges highlighted on the calendar, drag-to-reorder, and collapsible completed list.
- **Markdown Notes (`notes`)** — Card list with markdown preview modal, split live preview, clickable `- [ ]` checklists, `#tag` extraction/filtering (ignoring `# Heading`), pinning, search, drag-reorder, `Ctrl+Enter` save, draft auto-save, and automatic compact title-only mode at `6+` notes.
- **Countdowns (`countdown`)** — Bottom-right auto-hiding countdown list (`cd <name> <date>`) sorted soonest-first with `today` / `<= 3d` / overdue coloring.
- **Header & Calendar** — Live `day X% · year Y%` progress plus active/overdue task counts on the top left, tabular `JetBrains Mono` 12-hour clock on the top right, and a Monday-start monthly calendar with clickable due-date markers.
- **Facts (`fact`)** — Offline library of 28 curated facts plus 4 time-of-day context tips, printed straight into the terminal (optional bottom-right `#factBar` widget disabled by default).
- **Retro Games (`games/`)** — Per-game lazy-loaded `chicken` (easy/medium/hard survival boss mode, full-screen movement, bullet interception, combo `x1–x8`, local leaderboard), `snake`, `pacman`, and `tetris`.
- **Privacy & Calm UI** — `blur` toggles per panel (hold `Alt` to peek), once-per-session boot animation, globally disabled context menu, and WCAG AA+ contrast on a `#0a0e14` midnight background.

## Screenshots

Screenshots are not yet included in the repository. Suggested captures to add under `docs/images/`:

- `<!-- ![Default Workspace](docs/images/workspace.png) -->` — Default midnight workspace with terminal, calendar, tasks, notes, and countdowns.
- `<!-- ![Interactive Snow](docs/images/snow.png) -->` — Snow accumulating on the terminal title bar with rolled snowballs / snowman.
- `<!-- ![Umbrella Rain](docs/images/rain.png) -->` — `rain storm` cascading off the rounded terminal corners with dry shadow below.
- `<!-- ![Help Grid](docs/images/help.png) -->` — Two-column `help` output grid.

## Technology Stack

- **Platform:** Chrome Extension Manifest V3 (`chrome_url_overrides.newtab`, `offline_enabled: true`)
- **Languages:** HTML5, CSS3 (custom properties), vanilla ES6+ JavaScript (`window.TabOS` IIFE modules)
- **Graphics & Audio:** Canvas 2D API, procedural Web Audio API (zero audio asset files)
- **Typography:** Self-hosted variable `JetBrains Mono` (`fonts/jetbrains-mono.woff2`)
- **Persistence:** Browser `localStorage` (+ `sessionStorage` key `tabosBooted`)
- **Build Tools / Dependencies:** None

## Project Structure

```text
.
├── manifest.json          # MV3 extension manifest (v5.1.0) and strict CSP
├── index.html             # New Tab shell, DOM layout, ordered script tags
├── style.css              # Design tokens, layout, widgets, responsive rules
├── fonts/                 # Self-hosted JetBrains Mono variable WOFF2
├── icons/                 # Extension icon (ter.png)
├── core/                  # storage.js, utils.js, ui.js
├── widgets/               # config.js, layout.js, facts.js, todo*, notes*, countdown.js
├── terminal/              # help.js, data.js, commands.js, boot.js
├── rain/                  # audio.js, umbrella.js, engine.js
├── snow/                  # config, weather, terrain, particles, snowman, physics, audio, engine
├── games/                 # shared.js, chicken.js, snake.js, pacman.js, tetris.js (lazy-loaded)
└── docs/                  # Full technical documentation (00–09)
```

## Install & Run Locally

1. Open `chrome://extensions` in Chrome (or a Chromium-based browser such as Edge or Brave).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder (`d:\KARTIK\Projs\new-tab-ver-3`).
4. Open a new tab. After editing files, click **Reload** on the extension card and open a fresh New Tab.

No `npm install`, server, or compilation step is needed.

## Usage

Commands work with or without a leading `/`:

| Command | Action |
|---|---|
| `help` / `h` / `?` | Minimal command table (`help todo\|rain\|snow\|config`) |
| `t [task]` / `+ <task>` | List active tasks or add (`!`, `@today\|@tmr\|@fri\|@25-12\|@+3d`, `daily\|weekly\|monthly`) |
| `done <id>` / `undone <id>` / `t del <id>` | Complete, reopen, or delete by visible active number (`#1, #2...`) |
| `note [text]` / `note ls\|find\|tags\|tag\|pin\|del\|undo` | Open note modal, quick-add, or browse/manage markdown notes |
| `cd <name> <date>` / `cd ls\|del\|clear` | Add, list, delete, or clear bottom-right countdowns |
| `snow [on\|off\|calm\|breeze\|strong\|blizzard\|wind\|sound\|clear\|reset]` | Control interactive winter snowfall |
| `rain [on\|off\|mist\|light\|calm\|heavy\|storm\|intensity\|wind\|sound\|thunder]` | Control umbrella rain simulation |
| `fact` / `f` / `fact mode <m>` | Print an offline fact straight to the terminal |
| `game <chicken\|snake\|pacman\|tetris>` | Launch a lazy-loaded game (`chicken easy\|medium\|hard`) |
| `s <q>` / `g: <q>` / `yt <q>` / `gpt <q>` / `claude <q>` / `rd <sub>` | Web search and quick launches |
| `shortcut` / `sc list\|add\|delete\|restore` | Manage custom URL shortcuts |
| `accent <color\|#hex>` / `config` / `widget` | Customize accent, identity, startup boot, and widget visibility |
| `blur [notes\|todo\|terminal\|facts] [on\|off]` | Privacy blur (hold `Alt` to peek) |
| `undo` / `export` / `import` / `clear` / `reset` | Restore last deleted note/task, JSON backup, clear screen, or wipe all data |

Offline expressions also evaluate directly: `2+3*4`, `(4-1)^2`, `25% of 400`, `10km to mi`, `32f to c`, `2gb to mb`, `2h to min`.

## Keyboard Shortcuts & Interactions

- **`Tab`** — Accept highlighted autocomplete suggestion.
- **`ArrowUp` / `ArrowDown`** — Navigate autocomplete popup or command history.
- **`Escape`** — Close autocomplete, cancel `Y/N` confirmation, close note modal, close inline task input, or exit active game.
- **`Alt` (hold)** — Temporarily unblur all blurred panels.
- **Note editor:** `Ctrl+Enter` save, `Ctrl+B` bold, `Ctrl+I` italic, `Ctrl+K` link, `Ctrl+\`` inline code.
- **Snow mode:** Hover `>1s` to brush snow away; hold + drag on snow to roll a growing snowball; drag off the top bar or drop from `>= 130px` to splat back into snow; stack 2 or 3 balls for a snowman; scroll wheel outside scrollable panels adjusts wind.
- **Games:** `WASD` / Arrow keys; `Space` to start/restart/shoot (or hard-drop in Tetris); Mouse moves/shoots in Chicken Defender.

## Configuration & Customization

Runtime configuration lives in `localStorage` under `termConfig`, `rainSettings`, `snowSettings`, `widgetVisibility`, `blurState`, `factMode`, `userShortcuts`, `disabledShortcuts`, `todos`, `stickyNotes`, `noteDraft`, `countdowns`, `cmdHistory`, and `chickenLeaderboard`. Use `config`, `accent`, `widget`, `rain`, `snow`, `cd`, or `export`/`import` to edit safely without touching code. See [docs/06-configuration-reference.md](docs/06-configuration-reference.md) for every key, default, and constraint.

## Notes & Limitations

- Local-only storage (`localStorage`): data does not sync across devices or Chrome profiles unless manually moved with `export`/`import`.
- `export` omits `cmdHistory`, `blurState`, `widgetVisibility`, `factMode`, `noteDraft`, and `chickenLeaderboard`.
- Right-click context menu is disabled globally (including inside text inputs).
- On viewports `<= 900px`, calendar, countdowns, and `factBar` hide and panels stack; at `<= 640px`, rain and snow canvases are hidden.
- Existing `docs/Documentation.md` is a legacy pre-v5 snapshot kept from earlier history; refer to the numbered documents below for v5.1.0.

## Detailed Documentation

- [00. Introduction](docs/00-introduction.md)
- [01. Architecture](docs/01-architecture.md)
- [02. Installation and Usage](docs/02-installation-and-usage.md)
- [03. File-by-File Reference](docs/03-file-by-file-reference.md)
- [04. Features and Functionality](docs/04-features-and-functionality.md)
- [05. UI and Design System](docs/05-ui-and-design-system.md)
- [06. Configuration Reference](docs/06-configuration-reference.md)
- [07. Troubleshooting](docs/07-troubleshooting.md)
- [08. Development Guide](docs/08-development-guide.md)
- [09. Windows Shortcut and Launch Guide](docs/09-windows-launch-guide.md)
