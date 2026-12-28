# TabOS

TabOS (`v5.2.0`) is a Chrome extension that replaces your New Tab page with a terminal, tasks, notes, countdowns, a calendar, weather effects, and four small games. Everything runs offline and saves inside your browser's `localStorage` (browser storage on your machine). There are no accounts, no trackers, no build step, and no external network requests until you run a web search or open a shortcut.

It is built for people who want a fast, keyboard-first new tab with quiet visual extras like interactive snowfall and umbrella-style rain.

## What it can do

- Run commands, search Google or Brave, evaluate math, and convert units from the terminal bar.
- Track tasks in custom groups with due dates, recurring schedules, undo, and one pinned focus task in the title bar.
- Keep markdown notes with live preview, checklists, `#tags`, pinning, search, and compact title-only cards once you have 6 or more notes.
- Show countdowns and timers (`30s`, `5m`, `1h30m`, `18:30`, `tmr`, `25-12`) in the bottom-right corner below the task list.
- Run two optional Canvas 2D weather engines: umbrella rain (`rain/`) and interactive snowfall (`snow/`) where snow piles on the terminal top bar and rolls into snowballs.
- Play four lazy-loaded games: Chicken Defender, Snake, Pac-Man, and Tetris.
- Blur panels for privacy (hold `Alt` to peek) and export or import your data as JSON.

There are no screenshots checked into this repo yet.

## How it works

1. Chrome loads `index.html`, `style.css`, and the core scripts from `core/`, `widgets/`, `rain/`, and `terminal/`.
2. `terminal/boot.js` starts each module, puts focus in `#cmdInput`, and loads `snow/` only if you left it turned on.
3. Commands go through `handle` in `terminal/commands.js`, which routes built-ins, math, unit conversions, shortcuts, typo hints, and web searches.
4. Games (`games/`) and the snow engine (`snow/`) load only when you ask for them.
5. Every module reads and writes browser storage through `core/storage.js`.

## Documentation

- [Setup](docs/setup.md) — how to load the extension, back up data, and see storage keys.
- [Usage](docs/usage.md) — commands, shortcuts, task flags, notes, countdowns, snow, rain, and games.
- [How it works](docs/how-it-works.md) — step-by-step flow for the main actions and a diagram of the parts.
- [Code map](docs/code-map.md) — where to look when you want to change something.
- [Troubleshooting](docs/troubleshooting.md) — common errors and limits.
