# 00. Introduction

## Project Overview

**TabOS** (version `5.1.0`) is a Chrome Manifest V3 extension that overrides the browser's New Tab page (`chrome_url_overrides.newtab`) with a terminal-first personal workspace. Opening a new tab immediately places keyboard focus inside a command prompt (`#cmdInput`) surrounded by quiet peripheral widgets: a monthly calendar, task list, markdown notes, optional countdowns, a top bar displaying day/year progress and a 12-hour clock, optional Canvas 2D weather simulations (`rain` and interactive `snow`), and four lazy-loaded retro games.

All code runs locally from the extension directory using vanilla ES6+ JavaScript, CSS custom properties, HTML5 Canvas 2D, and procedural Web Audio. There is no backend, no build toolchain, no npm dependency tree, no external font CDN, and no telemetry.

## Goals and Design Philosophy

TabOS is shaped by five practical rules evident throughout the codebase:

1. **Keyboard first, mouse optional.** Typing any printable character outside an editor/input returns focus to `#cmdInput`. Common commands have 1–2 letter aliases (`t`, `n`, `r`, `sn`, `cd`, `s`, `c`, `h`, `w`, `sc`, `f`, `b`) and work without a leading `/`.
2. **Calm periphery.** Corner widgets sit at `0.58` resting opacity and transition to `1.0` on hover or focus-within so the terminal remains the visual anchor. The `facts` bar is hidden by default, and the `countdown` panel stays hidden whenever empty.
3. **Zero-cost optional subsystems.** Neither `snow/` (8 files) nor `games/` (5 files) is loaded in `index.html`. They are injected dynamically only when invoked (or at boot if `snowSettings.enabled` was left `true`). Launching a single game loads only `games/shared.js` plus that one game's file.
4. **Offline and self-contained.** `manifest.json` declares `"offline_enabled": true` and a strict CSP (`script-src 'self'; object-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self';`). Fonts live in `fonts/jetbrains-mono.woff2`, and weather audio is synthesized in memory using the Web Audio API.
5. **Small, readable modules.** In v5, monolithic root scripts (`game.js`, `commands.js`, `rain.js`, `notes.js`, `todo.js`, `core.js`) were split into six domain directories (`core/`, `widgets/`, `terminal/`, `rain/`, `snow/`, `games/`) so individual files stay roughly 55–578 lines.

## Main Features at a Glance

- **Terminal shell:** slash and slash-less command routing, aliases, autocomplete popup, command history (max 80), typo suggestions, `Y/N` confirmations, offline math parser, unit/percentage converter, custom URL shortcuts, global single-step `undo`, and JSON backup/restore.
- **Tasks (`todo`):** quick-add flag parsing (`!`, `@date`, `daily|weekly|monthly`), contiguous visible numbering for active tasks, priority filters, recurring due-date rollover, drag-to-reorder, collapsible completed section, and calendar due markers.
- **Notes (`notes`):** markdown rendering with checklist toggling, `#tag` extraction/filtering, pinning, search, drag-to-reorder, modal split live preview, formatting shortcuts, and draft auto-save. Automatically switches to compact title-only rows at `6+` notes.
- **Countdowns (`countdown`):** bottom-right list sorted soonest-first with `today`, `<= 3d` warning, and overdue states.
- **Header & calendar:** top bar with live `day X% · year Y%` progress, active/overdue task counts, and a tabular 12-hour clock; Monday-start monthly calendar with clickable due dates.
- **Weather engines:** umbrella-physics `rain` (three depth layers, rounded-edge runoff, swept dry shadow, lightning, procedural audio) and interactive `snow` (two canvases, terminal-roof-first accumulation, `1s` hover-clear dwell, roll-to-grow snowballs, drop-to-splat mounds, hidden 2/3-tier snowman easter egg).
- **Facts:** 28 built-in facts plus 4 contextual time-of-day lines printed directly to the terminal (or typed onto the opt-in `#factBar`).
- **Retro games:** `chicken` (three difficulties including infinite-boss `hard` survival, combo multiplier `x1–x8`, bullet interception, local leaderboard), `snake`, `pacman`, and `tetris`.
- **Privacy:** per-panel `blur` persistence with hold-`Alt` temporary reveal.

## Intended Usage

TabOS is meant to be loaded unpacked in Chrome (or a compatible Chromium browser) as the default New Tab page. Day-to-day usage centers on quick capture (`+ task ! @tmr`, `note text`, `cd exam +10d`), instant calculations (`25% of 400`, `10km to mi`), quick web launches (`s query`, `yt query`, `gpt prompt`, `claude prompt`, `rd sub`, or custom shortcuts), and occasional ambient weather or short games.

## What Makes This Implementation Different

- **No framework or bundler:** every module is a plain IIFE attaching its public surface to `window.TabOS`, keeping load times local and debugging trivial in DevTools.
- **Physical window interaction:** both `rain/` and `snow/` continuously measure `.terminal-window`'s bounding rectangle (`ResizeObserver` + periodic refresh) so rain cascades off its rounded top corners with a dry shadow beneath, and snow accumulates on its top bezel before any bottom drift can grow.
- **Self-contained media:** zero external icon packs, audio files, or remote font requests.

## Note on Legacy Documentation

`docs/Documentation.md` in this repository is an outdated pre-v5 snapshot (it describes the former flat root layout, Google Fonts, `Press Start 2P`, pomodoro timer, and analog clock). All numbered documents (`docs/00-introduction.md` through `docs/09-windows-launch-guide.md`) reflect the actual v5.1.0 implementation.
