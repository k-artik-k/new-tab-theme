# 02. Installation and Usage

## Prerequisites

- **Browser:** Google Chrome (or another Chromium browser supporting Manifest V3 `chrome_url_overrides.newtab`, such as Microsoft Edge or Brave).
- **Disk access:** This repository folder present locally (Chrome loads unpacked extensions directly from disk).
- **Optional (for checks only):** Node.js if you want to run syntax checks (`node --check`). TabOS itself does not require Node.js to run.

## Installation

1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
2. Toggle **Developer mode** on (top-right corner).
3. Click **Load unpacked**.
4. Select the repository root folder containing `manifest.json` (`d:\KARTIK\Projs\new-tab-ver-3`).
5. Confirm **New Tab** (`TabOS`, version `5.1.0`) appears enabled in the extension list.

## Running Locally

TabOS runs with no dev server or build step. Open a new tab (`Ctrl+T`) to launch it.

When modifying files on disk:

1. Return to `chrome://extensions`.
2. Click the **Reload** icon on the TabOS card.
3. Open a **fresh** New Tab (tabs opened prior to reloading may still hold older scripts in memory, which is especially noticeable if files were moved or added).

## How to Open and Use TabOS

Opening a new tab focuses `#cmdInput` automatically. On the first tab of a browser session (unless `config startup off` is set), a brief terminal boot sequence plays (`BIOS v3.7.1 ...` and a progress bar). Pressing any key skips it immediately.

Commands work identically with or without a leading `/`:

- **Command line + history:** Press `Enter` to run. `ArrowUp` / `ArrowDown` walk up to 80 stored commands (only known commands, aliases, shortcuts, `g:` searches, and `?` are saved to history; plain math/unknown strings are not).
- **Autocomplete:** Start typing 1–2 words to open `#autocomplete`. Use `ArrowUp`/`ArrowDown` and `Tab` (or click) to insert. It automatically flips above or below the input line so it never clips off screen.
- **Typo suggestions:** Unrecognized commands run Levenshtein edit distance (`< 3`) against known commands and shortcuts and display a soft amber `warn` hint.

## Command Reference Summary

### General & Data

| Command | Aliases | Behavior |
|---|---|---|
| `help [topic]` | `h`, `?` | Shows two-column command grid for `main`, `todo`, `rain`, `snow`, or `config` |
| `clear` | `cls`, `c` | Clears terminal output |
| `time` | — | Prints current clock text |
| `history` | — | Prints last 20 commands from history |
| `undo` | — | Restores the most recently deleted task or note (single slot, newest timestamp wins) |
| `export` | — | Downloads `tabos-backup.json` |
| `import [json]` | — | Opens a `.json` file picker (or parses inline `{...}` JSON) and reloads after saving |
| `blur [target] [on\|off]` | `b` | Blurs `notes`, `todo`, `terminal`, `facts`, or all panels (`blur all off` clears all) |
| `reset` | — | Prompts `erase all data? (Y/N)`, then removes all TabOS `localStorage` keys and `sessionStorage.tabosBooted` |

### Math, Converters & Search

- **Math:** `2+3*4`, `(4-1)^2`, `10/4`, `7%3`, `2^10` (evaluated by a custom recursive-descent parser — no `eval`).
- **Percentages & units:** `25% of 400`, `10km to mi`, `32f to c`, `0c in k`, `5lb to kg`, `2gb to mb`, `2h to min`, `1gal in l`.
- **Web search & quick launch:**
  - `s <query>` or `g <query>` or `g: <query>` → Google search
  - `yt <query>` → YouTube search
  - `gpt <prompt>` → ChatGPT with `?q=`
  - `claude <prompt>` → Claude with `?q=`
  - `rd <subreddit>` → Reddit `r/<subreddit>`
  - Built-in shortcuts (open directly when typed bare or with `/`): `yt`/`youtube`, `gpt`/`chatgpt`, `claude`, `gemini`, `github`/`gh`, `gitam`, `mail`/`gmail`, `duo`/`duolingo`, `lc`/`leetcode`, `reddit`, `twitter`/`x`, `drive`, `maps`, `notion`.
- **Custom shortcuts:** `shortcut` / `sc list`, `sc add <name> <url> [desc]`, `sc delete|remove|rm|del <name>`, `sc restore <name>`.

### Tasks (`todo`, `t`, `task`, `tasks`)

- `+ <task>` (space required after `+` so `+5` stays math) or `t <task>` or `t add <task>` adds a task.
- Flags: `!` / `!!` / `!high` / `#high` / `#urgent` / `p1` (high priority), `!low` / `#low` / `p2` / `p3`, `priority:high|low`, `@<date>` / `due:<date>` / `by <date>` / `on <date>`, bare `today`/`tomorrow`/`tmr`/`tmrw`, `daily`/`weekly`/`monthly`, `every day|week|month`, `recur:daily|weekly|monthly|none`.
- List: `t`, `t ls`, `t all`, `t ls active|done|high|low`.
- Mutate: `done <id>` (or `t done|d|check|ok|finish|complete|toggle|x <id>`), `undone <id>` (or `t undo|reopen|open <id>`), `t del|rm|remove|drop|- <id>`, `t move|mv <from> <to>`, `t due <id> <date|clear>`, `t recur <id> none|daily|weekly|monthly`, `t clear|clear-done|clean|cdone`, `t restore|undelete`, `t help`.

### Notes (`note`, `notes`, `cat`, `n`)

- `note` opens the empty/draft editor modal; `note <text>` creates a note immediately.
- Subcommands: `note ls|list`, `note find|search <q>`, `note tags`, `note tag <tag>`, `note pin <n>`, `note del|rm|delete <n>`, `note undo`.

### Countdowns (`countdown`, `cd`)

- `cd` / `cd ls|list` lists countdowns.
- `cd <name> <date>` or `cd add <name> <date>` adds one (date is the final whitespace-separated token; accepts `today`, `tmr`, `fri`, `nextweek`, `+10d`, `25-12`, `2027-01-15`).
- `cd del|rm|remove <n>` deletes item `#n` in sorted display order; `cd clear` removes all countdowns.

### Weather & Facts

- `rain` / `r`: `status`, `on`, `off`, `toggle`, `mist`, `light`, `calm`, `heavy`, `storm`, `preset <name>`, `intensity <0-100>`, `wind <dir|deg> [0-100]`, `sound [on|off|toggle]`, `thunder on|off`.
- `snow` / `sn`: `status`, `on`, `off`, `toggle`, `calm`, `breeze`, `strong`, `blizzard` (aliases: `snow`, `snowfall`, `heavy`, `light`, `gentle`, `wind`, `storm`), `wind <-100..100>`, `sound [on|off|toggle]`, `clear` (removes snowballs), `reset` (clears balls, resets roof/ground to `0px`, resets wind offset to `0`).
- `fact` / `f`: `fact` / `fact next` prints a fact to the terminal; `fact mode mixed|science|tech|weird|lore|context|contextual`; `fact cache` prints library counts.

### Config, Widgets & Games

- `config` / `cfg`: show settings, `config user|host|distro <val>`, `config accent <name|#hex|list|reset>`, `config startup on|off`, `config enable|disable <widget>`, `config storage`, `config reset`.
- `accent <color|#hex|list|reset>`: shorthand for `config accent`.
- `widget` / `w`: `list`, `show|on <name>`, `hide|off <name>`, `toggle <name>`, `reset` (`calendar`, `todo`, `notes`, `countdown`, `facts`).
- `game` / `play`: `chicken [easy|medium|hard]`, `snake`, `pacman`, `tetris`.

### Easter Eggs

Minimal terminal easter eggs kept in `terminal/commands.js`: `sudo`, `exit` (brief black `.void-overlay`), `hello` / `hi`, `coffee` (1.5s brown accent), `42`, and `rm -rf /` / `rm -rf` (brief screen shake).

## Interactions & Keyboard Shortcuts

| Context | Input | Action |
|---|---|---|
| Global | Printable key outside editor/inputs/games | Focus `#cmdInput` |
| Global | Hold `Alt` | Temporarily reveal blurred panels |
| Global | Right-click | Disabled globally |
| Terminal | `Enter` / `Tab` / `ArrowUp` / `ArrowDown` | Submit / accept completion / history or completion navigation |
| Terminal | `Escape` | Hide autocomplete; cancel pending `Y/N` confirmation |
| Calendar | Click day with dot marker | Print that day's due tasks in terminal |
| Task panel | Click task text or checkbox | Toggle done (170ms fade for active → done) |
| Task panel | Drag task row | Reorder tasks |
| Task panel | `Escape` in `#todoInput` | Hide inline task input and focus terminal |
| Notes panel | Click card (or header in compact mode) | Open editor (or expand/collapse when `6+` notes) |
| Notes panel | Click checkbox / `#tag` / pin button | Toggle checklist / filter by tag / pin to top |
| Notes modal | `Ctrl+Enter` / `Escape` | Save / close modal |
| Notes modal | `Ctrl+B` / `Ctrl+I` / `Ctrl+K` / `Ctrl+\`` | Wrap selection as bold / italic / link / inline code |
| Snow mode | Hover on snow `>= 1s` + move | Brush/clear snow underneath pointer |
| Snow mode | Hold + drag on snow | Gather and roll a growing snowball |
| Snow mode | Drop/throw from `>= 130px` or fast impact | Splat snowball back into accumulated snow |
| Snow mode | Scroll wheel outside scrollable areas | Adjust wind offset (`±8%` per wheel step) |
| Games | `WASD` / Arrow keys / `Escape` | Move / quit game (`Space` starts, restarts, shoots, or hard-drops in Tetris) |
| Chicken game | Mouse move / Left-click (hold) | Direct 0-lag position tracking / fire bullets |

## Exiting or Resetting TabOS

- **Exit an active game:** Press `Escape`.
- **Turn off weather:** Run `rain off` or `snow off`.
- **Reset widgets:** `widget reset` (restores default visibility: `facts` hidden, others visible).
- **Reset config only:** `config reset`.
- **Wipe all stored data:** Run `reset` and answer `Y` (note: `chickenLeaderboard` is cleared because `storage.keys.leaderboard` is included in `Object.values(storage.keys)`).
- **Disable the extension:** Turn off or remove **New Tab** at `chrome://extensions`.
