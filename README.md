# TabOS

Local-first, fully offline terminal new tab extension for Chrome. Zero network calls, zero telemetry, self-hosted `JetBrains Mono`.

## Install

1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this folder
4. Open a new tab

## Commands

Commands work with or without `/`.

- **General:** `help`/`h`/`?`, `clear`/`c`, `time`, `history`, `undo`, `export`, `import`, `reset`, `blur`/`b`, `fact`/`f` (`widget show facts` to enable)
- **Math & converters:** `2+2*3`, `(4-1)^2`, `10km to mi`, `32f to c`, `25% of 400`, `2gb to mb`, `2h to min`
- **Tasks (`t`, `task`, `todo`):** `t`, `t <task>`, `+ <task>`, `done <id>`, `undone <id>`, `t del <id>`, `t restore`, `t move`, `t due`, `t recur`, `t progress`, `t clear`
  - Flags: `!`, `@today|@tmr|@fri|@25-12|@3d`, `daily|weekly|monthly`, `50%`
- **Notes (`n`, `note`, `cat`):** `note`, `note <text>`, `note ls`, `note find <q>`, `note tags`, `note tag <tag>`, `note pin <n>`, `note del <n>`, `note undo`
  - 6+ notes switch to compact title-only view with inline expand, search, clickable checklists, pin, drag-reorder, `Ctrl+Enter` save, and draft auto-save
- **Weather:**
  - `rain` / `r` `[on|off|toggle|mist|light|calm|heavy|storm|intensity|wind|sound|thunder]`
  - `snow` / `sn` `[on|off|toggle|calm|breeze|strong|blizzard|wind|sound|clear|reset]`
- **Config & widgets:** `config`/`cfg`, `accent <color|#hex>`, `widget`/`w` `[list|show|hide|toggle|reset]` (`calendar`, `todo`, `notes`, `facts`)
- **Games:** `game` / `play` `[chicken [easy|medium|hard]|snake|pacman|tetris]`
- **Search & shortcuts:** `s <q>`, `g <q>`, `g: <q>`, `yt`, `gpt`, `claude`, `rd`, `shortcut`/`sc` `[list|add|del|restore]`
