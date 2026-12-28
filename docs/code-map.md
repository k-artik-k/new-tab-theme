This page tells you which file to open when you want to change a specific part of TabOS.

## Where to look

| If you want to change... | Look in... |
|---|---|
| Extension version, icon, permissions, or CSP | `manifest.json` |
| Page structure or initial script load order | `index.html` |
| Colors, fonts, 80/20 right dock, spacing, or `snow-deep` | `style.css` |
| `localStorage` key names or default settings | `core/storage.js` |
| Date, duration, math, unit, or search-query rules | `core/utils.js` |
| Clock, `day % · year %` status, `#dayBarFill`, calendar, or right-click rules | `core/ui.js` |
| Accent colors, user/host prompt, focus title bar text, or search engine setting | `widgets/config.js` |
| Which widgets can be hidden and default visibility | `widgets/layout.js` |
| Task parsing (`#group`, `@date`, `recur`) | `widgets/todo-parser.js` |
| Task list UI, custom groups, `t pin`, `t edit`, undo, or calendar highlight | `widgets/todo.js` |
| Markdown rendering (code blocks, tags, checklists) | `widgets/notes-md.js` |
| Note cards, compact mode, editor modal, `discard?` guard, or `note edit` | `widgets/notes.js` |
| Timers, date countdowns, or completion chime | `widgets/countdown.js` |
| Fact library or fact categories | `widgets/facts.js` |
| Command aliases, built-in shortcuts, autocomplete list, or `help` tables | `terminal/help.js` |
| Command routing, `ZERO_ARG_COMMANDS`, typo check, or easter eggs | `terminal/commands.js` |
| History draft saving, autocomplete positioning, global focus, or startup boot | `terminal/boot.js` |
| Lazy loading (`snow/`, `games/`), `widget`, `undo`, `export`/`import`, or `reset` | `terminal/data.js` |
| Snow speeds, limits, colors, FPS, or dwell time | `snow/config.js` |
| Snow weather presets and gusts | `snow/weather.js` |
| Roof/ground snow accumulation, melt, wind drift, edge shedding, or snapshots | `snow/terrain.js` |
| Falling flakes and puff particles | `snow/particles.js` |
| Snowball shapes, rolling, throwing, splat, stacking, or snowman collapse | `snow/physics.js` |
| Snowman face, scarf, arms, and wobble rendering | `snow/snowman.js` |
| Rain presets, streaks, splashes, lightning, or rain loop | `rain/engine.js` |
| Terminal window rain-umbrella collision geometry | `rain/umbrella.js` |
| Rain or snow procedural Web Audio | `rain/audio.js`, `snow/audio.js` |
| Game canvas overlay, shared palette (`C`), or game loop helpers | `games/shared.js` |
| Individual game logic and scores | `games/chicken.js`, `games/snake.js`, `games/pacman.js`, `games/tetris.js` |

## Folder and file overview

- `manifest.json` — Chrome MV3 config (`v5.2.0`), offline flag, and strict CSP (`script-src 'self'`, `font-src 'self'`).
- `index.html` — New Tab markup, `#rightDock` (80% tasks / 20% countdowns), canvas layers, and ordered script tags.
- `style.css` — All styles, theme variables, panel opacity, focus borders, and responsive rules.
- `fonts/jetbrains-mono.woff2` — Self-hosted variable JetBrains Mono font.
- `icons/ter.png` — 128px extension icon.
- `core/` — Shared helpers: `storage.js` (keys and defaults), `utils.js` (parsers and filters), `ui.js` (clock, status, calendar, safe routing).
- `widgets/` — Workspace panels: `config.js`, `layout.js`, `facts.js`, `todo-parser.js`, `todo.js`, `notes-md.js`, `notes.js`, `countdown.js`.
- `terminal/` — Command layer: `help.js` (aliases, catalog, tables), `data.js` (lazy loaders, backup, undo, reset), `commands.js` (dispatcher), `boot.js` (startup, input, autocomplete).
- `rain/` — Ambient rain: `audio.js`, `umbrella.js`, `engine.js`.
- `snow/` — Interactive snow (lazy-loaded): `config.js`, `weather.js`, `terrain.js`, `particles.js`, `snowman.js`, `physics.js`, `audio.js`, `engine.js`.
- `games/` — Arcade games (lazy-loaded): `shared.js`, `chicken.js`, `snake.js`, `pacman.js`, `tetris.js`.
- `docs/` — This documentation set.
