# 06. Configuration Reference

TabOS stores all user configuration and data in browser `localStorage` (plus one `sessionStorage` flag) and keeps static tuning constants inside `snow/config.js`, `rain/engine.js`, and `manifest.json`.

---

## `localStorage` Keys (`core/storage.js`)

| Key | Format | Default | Used By | Safe Edit Method |
|---|---|---|---|---|
| `termConfig` | JSON object | See below | `widgets/config.js`, `terminal/boot.js` | `config ...`, `accent ...` |
| `rainSettings` | JSON object | See below | `rain/engine.js` | `rain ...` |
| `snowSettings` | JSON object | See below | `snow/engine.js`, `terminal/boot.js`, `terminal/data.js` | `snow ...` |
| `widgetVisibility` | JSON object `{ [id]: boolean }` | `{}` (`facts` defaults hidden; others visible) | `widgets/layout.js` | `widget show\|hide\|toggle\|reset` |
| `blurState` | JSON object `{ [target]: boolean }` | `{}` | `terminal/data.js`, `widgets/notes.js` | `blur [target] [on\|off]` |
| `factMode` | Raw string | `'mixed'` | `widgets/facts.js` | `fact mode <name>` |
| `userShortcuts` | JSON `{ [name]: { url, desc } }` | `{}` | `terminal/help.js` | `sc add\|delete` |
| `disabledShortcuts` | JSON `string[]` | `[]` | `terminal/help.js` | `sc delete\|restore` |
| `cmdHistory` | JSON `string[]` (max 80) | `[]` | `core/ui.js`, `terminal/commands.js` | Automatic |
| `todos` | JSON array of task objects | `[]` | `widgets/todo.js` | `t` / `+` / `done` / task panel |
| `stickyNotes` | JSON array of `{ id, text, pinned }` | `[]` | `widgets/notes.js` | `note` / notes panel |
| `noteDraft` | Raw string | Absent | `widgets/notes.js` | Automatic while drafting new note |
| `countdowns` | JSON array of `{ id, label, date }` | `[]` | `widgets/countdown.js` | `cd` / hover `x` |
| `chickenLeaderboard` | JSON array of `{ score, date }` (max 10) | `[]` | `games/chicken.js` | Automatic on Chicken game end |

### `sessionStorage` Key

| Key | Value | Purpose |
|---|---|---|
| `tabosBooted` | `'1'` | Prevents the startup boot animation from replaying on every new tab in the same browser session. Cleared by `reset`. |

---

## Detailed Schemas

### `termConfig` (`storage.defaults.config`)

| Field | Default | Allowed Values | Notes |
|---|---|---|---|
| `user` | `'user'` | String (sliced to 50 chars on load) | Displayed in prompt and title bar |
| `host` | `'tabos'` | String (sliced to 50 chars on load) | Displayed in prompt and title bar |
| `distro` | `'tabos'` | String (sliced to 50 chars on load) | Shown by `config` |
| `accent` | `'#39c5bb'` | Preset name (`cyan`, `red`, `green`, `blue`, `magenta`, `yellow`, `orange`, `pink`, `purple`, `white`) or valid 3/4/6/8-digit hex | Invalid hex falls back to `'#39c5bb'` |
| `startupAnim` | `true` | Boolean | Controls once-per-session boot animation |

### `rainSettings` (`storage.defaults.rain`)

| Field | Default | Allowed Values | Notes |
|---|---|---|---|
| `enabled` | `false` | Boolean | Turning `true` turns `snow` off |
| `intensity` | `45` | Number `0–100` (clamped) | Controls spawn rate, drop pool, alpha, splash chance, and audio gain |
| `windDirection` | `105` | Number `0–360` (clamped) or compass alias (`right`/`e`/`0`, `downright`/`se`/`45`, `down`/`s`/`90`, `downleft`/`sw`/`135`, `left`/`w`/`180`, `upleft`/`nw`/`225`, `up`/`n`/`270`, `upright`/`ne`/`315`) | `90` = straight down, `135` = down-left, `45` = down-right |
| `windSpeed` | `20` | Number `0–100` (clamped) | Scales horizontal wind slope |
| `sound` | `false` | Boolean | Synthesized rain & thunder audio |
| `thunder` | `true` | Boolean | Forks lightning only when `intensity > 35` |

Built-in rain presets (`rain/engine.js`):

| Preset | `intensity` | `windDirection` | `windSpeed` | `thunder` |
|---|---:|---:|---:|---|
| `mist` | `18` | `100` | `8` | `false` |
| `light` | `22` | `98` | `10` | `false` |
| `calm` | `38` | `104` | `15` | `false` |
| `heavy` | `72` | `118` | `36` | `false` |
| `storm` | `86` | `132` | `52` | `true` |

### `snowSettings` (`storage.defaults.snow`)

| Field | Default | Allowed Values | Notes |
|---|---|---|---|
| `enabled` | `false` | Boolean | Turning `true` auto-loads `snow/` on boot and disables `rain` |
| `weather` | `'calm'` | `'calm'`, `'breeze'`, `'strong'`, `'blizzard'` (aliases: `snow`, `snowfall`, `heavy`, `light`, `gentle`, `wind`, `storm`) | Unknown values fall back to `'calm'` |
| `windOffset` | `0` | Number `-1..1` (CLI `snow wind` takes `-100..100`) | Adjusted by `±0.08` per wheel step |
| `sound` | `false` | Boolean | Synthesized wind, brush, and thud |

### `widgetVisibility` (`widgets/layout.js`)

Allowed IDs: `calendar`, `todo`, `notes`, `countdown`, `facts`. Only `facts` defaults to `false`; all others default to `true` (`countdown` still hides its DOM container when it contains zero items). `terminal` is locked and rejected by `config enable|disable terminal`.

### `blurState` (`terminal/data.js`)

Allowed keys: `notes`, `todo`, `terminal`, `facts` (booleans).

### `factMode` (`widgets/facts.js`)

Allowed values: `mixed`, `science`, `tech`, `weird`, `lore` (`weird`/`internet` map to `lore`), `context`, `contextual`.

### `todos` item schema (`widgets/todo-parser.js`)

- `id`: generated `t<base36><rand>` string
- `text`: trimmed string (fallback `'untitled task'`)
- `done`: boolean
- `priority`: `'high'` or `'low'`
- `due`: `DD-MM-YYYY` string or `null`
- `recur`: `'none'`, `'daily'`, `'weekly'`, or `'monthly'`
- `createdAt`: numeric timestamp (`Date.now()`)

### `stickyNotes` item schema (`widgets/notes.js`)

- `id`: generated `n<base36><rand>` string
- `text`: trimmed string (capped to 20,000 chars on add/save)
- `pinned`: boolean

### `countdowns` item schema (`widgets/countdown.js`)

- `id`: generated `c<base36><rand>` string
- `label`: trimmed string (capped to 32 chars)
- `date`: validated `DD-MM-YYYY` string

---

## Static Source Configuration

### `snow/config.js`

- **`palette`:** `snow: '#ffffff'`, `coal: '#3d3d3a'`, `carrot: '#d97757'`.
- **`weather`:** `density`, `fallSpeed`, `baseWind`, `gustAmp`, `gustFreq`, `turbulence`, `roofAccum`, `groundAccum` for each preset (`calm`: density `2.5`, `breeze`: `3.6`, `strong`: `5.0`, `blizzard`: `7.0`).
- **`terrain`:** `cellWidth: 3`, `groundMaxCap: 72`, `roofMaxCap: 56`, `roofFillAvg: 14`, `roofFillCoverage: 0.9`, `roofFillMinCol: 4`, `roofFrostRate: 0.14`, `groundFrostRate: 0.11`, `maxSlope: 1.15`, `relaxRate: 0.07`.
- **`physics`:** `hoverClearDelayMs: 1000`, `gravity: 2450`, `splatHeight: 130`, `splatSpeed: 790`, `maxSnowballs: 16`, `minBallRadius: 5`, `maxBallRadius: 62`, `rollGrowPerSec: 7.5`, `restitution: 0.0`, `groundFriction: 0.86`, `rollingResistance: 0.96`, `airDrag: 0.994`, `collapseImpulse: 220`, `maxThrowSpeed: 980`.
- **`perf`:** `ambientFps: 30`, `activeFps: 60`, `activeHoldMs: 1400`, `maxPuffs: 100`, `maxFlakes: 760`, `minFlakes: 120`.

### `manifest.json`

- `content_security_policy.extension_pages`: `"script-src 'self'; object-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self';"`
- `offline_enabled`: `true`
- `version`: `"5.1.0"`

### Changing Settings Safely

- Prefer CLI commands (`config`, `accent`, `widget`, `rain`, `snow`, `cd`, `sc`, `blur`, `fact`) so validation runs automatically.
- Back up before bulk edits with `export` (`tabos-backup.json`). Remember `export` does not capture `cmdHistory`, `blurState`, `widgetVisibility`, `factMode`, `noteDraft`, or `chickenLeaderboard`.
- If editing `snow/config.js`, reload the extension at `chrome://extensions` and open a fresh New Tab so the lazy-loaded scripts are re-fetched cleanly.
- If a `localStorage` JSON value is manually corrupted, `loadConfig()`, `loadRain()`, `loadSnow()`, `safeJson()`, and Chicken's `getLeaderboard()` fall back cleanly to defaults.
