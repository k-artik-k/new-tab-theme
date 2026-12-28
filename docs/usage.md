This page lists the commands, keyboard shortcuts, and mouse controls in TabOS.

## Basics

Type into the terminal bar and press `Enter`. Leading slashes (`/help`, `/todo`) are optional.

Common aliases defined in `terminal/help.js`:

- `t`, `task`, `tasks` -> `todo`
- `n`, `note`, `notes` -> `cat`
- `r` -> `rain`, `sn` -> `snow`
- `cd` -> `countdown`, `f` -> `fact`, `b` -> `blur`
- `s` -> `g` (search using your default engine; bare `g` always uses Google)
- `br` -> `brave`
- `c` -> `clear`, `h` -> `help`, `w` -> `widget`, `sc` -> `shortcut`, `cfg` -> `config`, `play` -> `game`

Run `help` (or `?`) for the short command table. Topic tables: `help todo`, `help rain`, `help snow`, `help config`.

## Search, math, and units

- `s <query>` searches your default engine (`config search google|brave`).
- `g <query>` or `g: <query>` always searches Google.
- `brave <query>` or `br <query>` always searches Brave.
- `yt <query>`, `gpt <prompt>`, `claude <prompt>`, `rd <subreddit>` open those sites with your input.
- Plain text that is not a command or 1-letter typo automatically searches the web if `looksLikeQuery` in `core/utils.js` accepts it (it rejects gibberish like `oidhb` or `oidhb,,usrhgi`, and short greetings like `hi there`).
- Zero-argument commands (`clear`, `cls`, `c`, `hello`, `hi`, `42`, `sudo`, `coffee`, `exit`) only run when typed alone. Multi-word phrases like `hello world` or `c programming` search the web instead.
- Math expressions evaluate directly: `2+3*4`, `(4-1)^2`, `10 % 3`.
- Unit and percentage conversions work directly: `25% of 400`, `10km to mi`, `32f to c`, `2gb to mb`, `2h to min`.

## Tasks (`todo` / `t`)

Tasks live in the top 80% of the right column. Active tasks are numbered `#1, #2, ...` from top to bottom.

- `+ buy milk #errands @tmr weekly` adds a task right away (keep the space after `+` so `+5` stays math).
- `t` or `t ls` lists active tasks. `t ls done`, `t ls all`, or `t ls work` filter the output.
- `done <id>` completes a task. `undone <id>` reopens it.
- `t edit <id> <new text>` renames a task and keeps its ID, state, and existing flags if you omit them.
- `t pin <id>` pins one active task as your focus task in the terminal title bar (`t unpin` or completing/deleting it clears the pin).
- `t cat <id> <group|clear>`, `t due <id> <date|clear>`, `t recur <id> none|daily|weekly|monthly`, `t move <from> <to>`, `t del <id>`, `t clear` manage tasks.
- `t group [ls|add|del|reset] <name>` manages group tabs. You can also click `+` beside the tabs to create a group, or click `×` on the active group tab to delete it.
- Flags: `#group` (or `cat:group`), `@today`/`@tmr`/`@fri`/`@+3d`/`@25-12`/`@2026-12-25`, and `daily`/`weekly`/`monthly`.

Click a date with a dot on the calendar to highlight matching tasks in the task list (if the task panel is hidden, TabOS prints those due tasks in the terminal instead).

## Notes (`note` / `cat` / `n`)

- `note` opens a new note modal. `note <text>` adds a note immediately.
- `note ls`, `note edit <n>`, `note find <q>`, `note tags`, `note tag <tag>`, `note pin <n>`, `note del <n>`, `note undo`.
- Cards show `1.`, `2.`, `3.` matching the pinned-first order. At 6 or more notes, cards collapse to title-only rows until clicked and a filter box appears.
- Inside the editor: `Ctrl+Enter` saves, `Ctrl+B` bold, `Ctrl+I` italic, `Ctrl+K` link, `Ctrl+\`` inline code.
- Closing a modified existing note once arms `discard?` on the `x` button for 2.5 seconds; clicking again discards your edit.
- Drag cards to reorder within the same pinned or unpinned section. Click a `- [ ]` checkbox inside a card to toggle it.

## Countdowns (`countdown` / `cd`)

Countdowns sit in the bottom 20% of the right column and stay hidden when empty.

- `cd tea 5m`, `cd break 1h30m`, `cd deploy 2d12h`, `cd nap +15m` create duration timers.
- `cd standup 18:30`, `cd call 6:30pm`, `cd alarm 9am` count down to the next occurrence of that clock time.
- `cd exam 25-12`, `cd demo tmr` count down by calendar date.
- `cd ls`, `cd del <n>`, `cd clear` list or remove countdowns.
- Finished timers pulse once, play a soft chime if audio is already allowed and running in an open tab, and clear when clicked.

## Snow (`snow` / `sn`)

Turning snow on turns rain off.

- `snow on|off|toggle|status` starts, stops, or checks snow.
- Presets: `calm`, `breeze`, `strong`, `blizzard`.
- `snow wind <-100..100>` tilts wind left or right. Scrolling outside scrollable panels also nudges wind.
- `snow melt` melts piled snow down to `0px`. `snow clear` removes snowballs. `snow reset` resets snow and wind.
- `snow persist on|off` saves drifts between tabs (`off` by default so each tab starts fresh).
- `snow sound on|off` toggles procedural Web Audio wind and thud sounds (`off` by default).

Mouse controls in snow mode:

- Hover on snow for `1s`, then move to brush it away.
- Hold and drag on snow to gather and roll a snowball (radius grows from `5px` up to `34px`).
- Drop a ball from `130px` or higher (or fling it hard) to splat it back into snow.
- Stack 2 or 3 balls to form a snowman whose eyes follow the cursor. Click a snowman (without dragging) to collapse it into a mound.

## Rain (`rain` / `r`)

Turning rain on turns snow off.

- `rain on|off|toggle` starts or stops rain.
- Presets: `mist`, `light`, `calm`, `heavy`, `storm`.
- `rain intensity <0-100>`, `rain wind <dir> <spd>`, `rain sound on|off`, `rain thunder on|off`.

## Other commands

- `fact` prints one offline fact from the 28-fact library in `widgets/facts.js` (`fact mode science|tech|lore|context|mixed`).
- `game chicken [easy|medium|hard]`, `game snake`, `game pacman`, `game tetris`. Controls: `WASD`/arrows, `Space` to start/shoot/hard-drop, mouse moves and shoots in Chicken Defender, `Esc` quits.
- `shortcut list|add|delete|restore` manages quick URL commands like `/gh`.
- `widget list|show|hide|toggle|reset <name>` toggles `calendar`, `todo`, `notes`, `countdown`, or `facts`.
- `config`, `config user|host|distro <val>`, `config accent <color|#hex>`, `config search google|brave`, `config startup on|off`, `config storage`, `config reset`. (`config enable|disable <widget>` still works as a fallback to `widget`.)
- `blur [panel] [on|off]` blurs panels; hold `Alt` to peek.
- `undo` restores the last deleted note or task (10-step stack per widget, including `t clear`).
- `history`, `time`, `clear`, `export`, `import`, `reset`.
- Easter eggs kept from earlier versions: `hello`/`hi`, `42`, `coffee`, `sudo`, `exit`, `rm -rf /`.

## Keyboard shortcuts

- `Tab` accepts the highlighted autocomplete item.
- `ArrowUp` / `ArrowDown` moves through autocomplete or command history while keeping your in-progress draft when you return to the bottom.
- `Escape` closes autocomplete, cancels a confirmation prompt, closes a note modal (arming `discard?` when editing a modified note), closes inline inputs, or exits a game.
- `Alt` (hold) reveals blurred panels.
- Typing a normal character key outside inputs automatically focuses `#cmdInput`.
