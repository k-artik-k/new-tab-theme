# 05. UI and Design System

All values below are taken directly from `style.css`, `snow/config.js`, `rain/`, and `games/shared.js`.

## Layout Structure

TabOS uses a full-viewport (`overflow: hidden`) fixed-position workspace built around a top-anchored central terminal:

```text
+-------------------------------------------------------------------+
| ▸ day 77% · year 98% · 2 active                  06:24:12 PM      |  .top-bar (36px)
+-------------------------------------------------------------------+
| [ december 2026 ]                                  [ tasks ]   +  |
|  Mo Tu We Th Fr Sa Su         +------------------------+  [all]   |
|   ...                         |  o o o   user@tabos    |  tasks   |
|                               +------------------------+  ...     |
|                               |  $ help                |          |
|                               |  ...                   |          |
|                               +------------------------+          |
| [ notes.md ] [ 2 ] +          (top: 25vh, width: 44%)    exam  2d |
|  note cards...                                           trip 10d |
+-------------------------------------------------------------------+
```

Exact panel coordinates (desktop `> 900px`):

- **`.top-bar`:** `top: 0; left: 0; right: 0; height: 36px; padding: 0 20px; background: rgba(13,17,23,.92); border-bottom: 1px solid var(--border);`
- **`.terminal-container`:** `top: 25vh; left: 50%; transform: translateX(-50%); width: 44%; min-width: 480px; max-width: 740px;` (`.terminal-body`: `min-height: 112px; max-height: 50vh; padding: 16px;`)
- **`.calendar-panel`:** `top: 52px; left: 20px;` (7 columns × `24px`, `gap: 1px`)
- **`.todo-panel`:** `top: 52px; right: 20px; width: 260px; max-height: 60vh;` (`.todo-list`: `max-height: 34vh`, `.completed-list`: `max-height: 15vh`)
- **`.sticky-panel`:** `bottom: 16px; left: 16px; width: 280px; max-height: 45vh;` (`.notes-container`: `max-height: 40vh`)
- **`.countdown-panel`:** `bottom: 16px; right: 20px; max-width: 260px; max-height: 22vh;` (shifts to `bottom: 58px` via `body:has(#factBar:not(.widget-hidden))` when `#factBar` is shown)
- **`.fact-bar`:** `bottom: 16px; right: 16px; max-width: 420px;` (hidden by default via `.widget-hidden`)

Top-anchoring `.terminal-container` at `top: 25vh` prevents the window's top edge from moving as terminal output grows, keeping both `rain`'s umbrella edge and `snow`'s roof snowbank stationary.

## Typography

- **Font family:** `--font: 'JetBrains Mono','Fira Code','Cascadia Code',monospace;`
- **Font file:** self-hosted variable WOFF2 at `fonts/jetbrains-mono.woff2` (`font-weight: 100 900`, `font-display: swap`).
- **Numeric alignment:** `font-variant-numeric: tabular-nums` on `.status-text`, `.clock`, `.cal-day`, and `.cd-row`.
- **Size scale:**
  - `16px` / `14px` / `13px`: markdown preview headings (`h1`/`h2`/`h3`), modal close (`16px`)
  - `14px`: `+` icon buttons, game subtitle
  - `13px`: `.terminal-body`, `.prompt`, `.cmd-input`, `.clock`, `.distro-icon`, `.game-hud`, `.void-text`
  - `12px`: `.top-bar`, `.cmd-echo`, `.help-row`, `.autocomplete-popup`, `.note-editor`, `.note-preview`, `.fact-bar`, `.modal-header`, `.game-press`
  - `11px`: `.status-text`, `.clock-sec`, `.terminal-title`, `.help-foot`, `.cal-title`, `.todo-title`, `.todo-item`, `.todo-input`, `.sticky-title`, `.note-card`, `.cd-row`, `.modal-btn`, `.boot-line`, `.boot-bar`, `.game-controls`, `.game-health-bar`, `.game-boss-bar`, `.game-leaderboard`
  - `10px`: `.clock-ampm`, `.cal-day`, `.empty-hint`, `.todo-completed-toggle`, `.note-search`, `.note-card-toggle`, `.note-card-pin`, `.note-card-edit`, `.cd-del`, `.modal-toggle-preview`, `.game-esc`, `.game-title`
  - `9px`: `.cal-day-header`, `.todo-filter`, `.todo-priority`, `.todo-details`, `.note-tag`

## Color Palette & Design Tokens (`:root` in `style.css`)

| Token | Hex | Role |
|---|---|---|
| `--bg` | `#0a0e14` | Primary midnight background, game canvas background |
| `--bg2` | `#0d1117` | Panel/card/modal surfaces (`rgba(13,17,23,.97)` on terminal, `.92` on top bar) |
| `--bg3` | `#151b23` | Title bar, inputs, buttons, code blocks, autocomplete popup |
| `--fg` | `#c2c0bc` | Primary readable text |
| `--fg2` | `#8390a0` | Muted labels, secondary text, inactive controls |
| `--accent` | `#39c5bb` | Default accent (user-customizable via `accent <color\|#hex>`) |
| `--green` | `#7fd962` | Success output, bold markdown, healthy chicken HP, snake body |
| `--red` | `#f07178` | Errors, delete actions, high-priority `!`, overdue dates/countdowns, boss bar |
| `--yellow` | `#e6b450` | Warnings, due-soon dates/countdowns, pinned notes, markdown headings |
| `--blue` | `#59c2ff` | Info output, links, Tetris blocks, Pac-Man walls |
| `--magenta` | `#d2a6ff` | Italic markdown |
| `--cyan` | `#95e6cb` | Inline code, note tags, typo suggestions, game text |
| `--orange` | `#ff8f40` | Palette token (available for future/custom styling) |
| `--border` | `#1f2935` | Hairline 1px borders across panels, inputs, and modals |

### Computed Accent & Weather Colors

- **Prompt parts:** `.user` uses `--accent`; `.host` applies `filter: brightness(.86)`; `.path` applies `filter: brightness(1.2) saturate(.75)`.
- **Rain canvas:** drops `#9dd7e8`, roof runoff `#b4e5f4`, edge drips `#b8e8f6`, splashes `#c5ecf7`, lightning glow `rgba(170,215,245,α)` + core `rgba(220,240,255,α)`.
- **Snow canvas (`snow/config.js`):** pure single-color snow `#ffffff`; hidden snowman pebble eyes & twig arms `#3d3d3a`; carrot nose & 3-tier scarf `#d97757`; subtle stacked overlap seam `rgba(0,0,0,0.06)`.
- **Games (`games/shared.js`):** local `C` palette (`bg: #0a0e14`, `white: #e8e8e8`, `cream: #f5f0e0`, `green: #7fd962`, `blue: #59c2ff`, `red: #f07178`, `yellow: #e6b450`, `cyan: #95e6cb`, `dim: #565b66`, `dark: #1e2630`).
- **Contrast:** `--fg`/`--bg` (`#c2c0bc`/`#0a0e14`) = `10.65:1`; `--fg2`/`--bg` (`#8390a0`/`#0a0e14`) = `5.95:1`; `--fg2`/`--bg2` = `5.82:1`; `--fg2`/`--bg3` = `5.33:1`; default `--accent`/`--bg` = `9.10:1` (all above WCAG AA `4.5:1`).

### Accent Presets (`widgets/config.js`)

`cyan` (`#39c5bb`), `red` (`#f07178`), `green` (`#7fd962`), `blue` (`#59c2ff`), `magenta` (`#d2a6ff`), `yellow` (`#e6b450`), `orange` (`#ff8f40`), `pink` (`#ff79c6`), `purple` (`#bd93f9`), `white` (`#ffffff`). Custom 3-, 4-, 6-, or 8-digit hex codes are also accepted.

## Visual Effects & Calm Hierarchy

- **Scanlines (`.scanlines`):** fixed `repeating-linear-gradient` with `rgba(0,0,0,.022)` every `2px` (`z-index: 9999; pointer-events: none`).
- **Peripheral dimming:** `.calendar-panel`, `.todo-panel`, `.sticky-panel`, `.countdown-panel`, and `.fact-bar` sit at `opacity: .58` and transition (`0.22s ease`) to `opacity: 1` on `:hover` or `:focus-within`.
- **Privacy blur:** `.blurred` applies `filter: blur(8px); pointer-events: none` (hover drops to `blur(3px)` and re-enables pointer events). Holding `Alt` adds `body.alt-reveal`, forcing `filter: blur(0)`.
- **Scrollbars:** thin `7px` rounded translucent slate thumb (`rgba(131,144,160,.32)` / `.5` hover) matching dark surfaces.
- **Terminal shadow:** `box-shadow: 0 10px 36px rgba(0,0,0,.52)` with `border-radius: 8px`.
- **Help grid (`.help-table`):** `display: flex; flex-direction: column; gap: 4px;` with `.help-row` as `grid-template-columns: 150px 1fr; gap: 12px;`, `--accent` command column, `--fg2` description column, and hairline-separated `.help-foot`.

## Animations

| Name / Class | Definition | Used By |
|---|---|---|
| `blink` | Opacity `1 → 0 → 1` (`1.2s infinite`) | `.game-press` |
| `fadeIn` | `opacity: 0, translateY(4px) → 1, 0` (`0.2s` / `0.16s` / `0.12s`) | `.terminal-body>*`, `.autocomplete-popup.show`, `.modal`, `.void-text` |
| `termFlicker` | Brief opacity dips (`0.45s ease-in-out`) | `.startup-flicker` during session boot |
| `voidPulse` | Opacity `0 → 1 → .85` (`2s ease-in-out`) | `.void-overlay` (`exit` easter egg) |
| `.todo-item.completing` | `opacity: 0; transform: translateX(6px)` + strikethrough (`0.18s` CSS / `170ms` JS delay) | Task completion |

Note: `terminal/boot.js` adds/removes `.prompt-typing` on `.prompt` after boot, though no `.prompt-typing` CSS rule is currently defined in `style.css` (cosmetic no-op).

## Background Rendering

- **Rain (`#rainCanvas`, `z-index: 0`):** drawn directly behind all panels. Terminal window stays dry using `ctx.clip('evenodd')` against the window + swept wind shadow polygon.
- **Snow (`#snowBackCanvas` `z-index: 1`, `#snowFrontCanvas` `z-index: 12`):** falling organic pebble sprites and bottom snowbank render behind panels; terminal roof snow, snowballs, snowman, and loose puffs render above the terminal border. TabOS background (`#0a0e14`) is never replaced.

## Responsive Behavior

- **`@media (max-width: 900px)`:** hides `.calendar-panel`, `.countdown-panel`, and `.fact-bar`; repositions `.terminal-container` to `top: 60px; width: calc(100vw - 28px); min-width: 0; max-width: none;` (`max-height: 36vh`); stacks `.todo-panel` (`bottom: 200px; max-height: 24vh; opacity: .9`) and `.sticky-panel` (`bottom: 14px; max-height: 22vh; opacity: .9`).
- **`@media (max-width: 640px)`:** hides `.rain-bg` and `.snow-canvas` (`display: none !important`); reduces `.top-bar` horizontal padding to `12px`.

## CSS Organization & Customizing Appearance

`style.css` uses compact single-line rules grouped by comment headers (`Game overlay`, `Top bar`, `Terminal`, `Autocomplete`, `Calendar`, `Todo list`, `Notes`, `Shared markdown styles`, `Modal`, `Countdown`, `Fact bar`, `Animations & boot`, `Blur / privacy`, `Responsive / narrow viewports`).

To customize appearance:

1. **Quick accent change (no code edit):** run `accent <preset>` or `accent #hex`.
2. **Change global colors or surfaces:** edit `:root` tokens at the top of `style.css`.
3. **Change resting opacity of corner panels:** adjust `opacity:.58` under the `Peripheral calm hierarchy` comment.
4. **Change font:** replace `fonts/jetbrains-mono.woff2` and update `@font-face` + `--font` in `style.css`.
5. **Change snow appearance:** edit `snow/config.js` `palette` and `terrain`/`weather` constants.
