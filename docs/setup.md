This page shows how to load TabOS in Chrome, reload it after edits, and back up your saved data.

## What you need

- Google Chrome or another Chromium browser that supports Manifest V3 extensions (such as Edge or Brave).
- No Node.js, npm, server, or build step is needed to run TabOS.

## Load the extension

1. Open `chrome://extensions` in your browser.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Pick this project folder (`new-tab-ver-3`, the folder that contains `manifest.json`).
5. Open a new tab. You should see the top progress bar, calendar on the left, notes bottom-left, terminal in the center, and tasks on the right.

After you edit any file, click **Reload** on the TabOS card in `chrome://extensions`, then open a fresh new tab. Already-open tabs can keep old scripts loaded in memory.

## Optional: desktop shortcut on Windows

Not checked: creating and testing a `.lnk` shortcut in this session. You can pin or shortcut Chrome itself with the argument `chrome://newtab` if you want a quick way to open a fresh TabOS tab from your desktop or Start menu.

## Saved settings and storage keys

TabOS saves everything in `localStorage` (plus one `sessionStorage` flag, `tabosBooted`, so the boot animation plays once per browser session). Run `config storage` in the terminal to print this list from `core/storage.js`:

| Key | What it stores |
|---|---|
| `termConfig` | User name, host name, distro label, accent color, boot animation on/off, default search engine (`google` or `brave`). |
| `userShortcuts` | Custom `/shortcut` URLs you added. |
| `disabledShortcuts` | Built-in shortcuts you turned off. |
| `cmdHistory` | Up to 80 recent known commands. |
| `stickyNotes` | Your notes array (`id`, `text`, `pinned`). |
| `noteDraft` | Unsaved text in the new-note editor. |
| `todos` | Your tasks array (`id`, `text`, `done`, `category`, `due`, `recur`, `pinned`, `createdAt`). |
| `todoGroups` | Your task group tab names (defaults: `personal`, `work`, `study`, `errands`). |
| `todoFilter` | Which task group tab is currently selected. |
| `rainSettings` | Rain on/off, intensity, wind angle, wind speed, sound, and thunder. |
| `snowSettings` | Snow on/off, weather preset, wind offset, sound, and `persist`. |
| `snowSnapshot` | Saved roof and ground snow heights when `snow persist on` is enabled. |
| `factMode` | Fact category (`mixed`, `science`, `tech`, `lore`, `context`). |
| `chickenLeaderboard` | Top 10 Chicken Defender scores. |
| `blurState` | Which panels are currently blurred. |
| `widgetVisibility` | Which panels are shown or hidden (`facts` starts hidden). |
| `countdowns` | Saved timers and date countdowns. |

Default values live in `core/storage.js`.

## Back up or reset data

- Run `export` in the terminal to download `tabos-backup.json`.
- Run `import` to pick a saved JSON backup and restore it.
- Run `reset` (and confirm) to wipe saved TabOS data.

## Common setup issues

See [Troubleshooting](troubleshooting.md) if a game fails to load, a reload does not pick up changes, or a panel looks hidden.
