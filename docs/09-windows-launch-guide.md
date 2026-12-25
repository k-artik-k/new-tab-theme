# 09. Windows Shortcut and Launch Guide

## Application Type & Correct Launch Mechanism

TabOS is **not** a standalone Windows executable, Electron app, or Node.js server. It is a **Chrome Manifest V3 extension** (`chrome_url_overrides.newtab`), so there is **no native launcher binary** and no working directory required at runtime.

Chrome hosts and runs it directly from the unpacked extension folder (`d:\KARTIK\Projs\new-tab-ver-3`). Once installed, the primary launch mechanism is simply opening a New Tab in Chrome (`Ctrl+T`).

This guide covers optional Windows shortcuts for opening TabOS directly from the Desktop, Start menu, or Taskbar—including standalone app-window mode.

---

## Option 1: Open TabOS in Chrome's Default New Tab (Recommended)

Once loaded unpacked at `chrome://extensions`:

- Press `Ctrl+T` in Chrome, **or**
- Click Chrome's taskbar icon, **or**
- Create a shortcut that launches a fresh tab directly:
  - Target: `"C:\Program Files\Google\Chrome\Application\chrome.exe" --new-tab`
  - Start in: `C:\Program Files\Google\Chrome\Application`

---

## Option 2: Dedicated App-Window Shortcut (Looks Like a Standalone App)

Chrome can open an installed extension page in its own minimal window (no address bar or tab strip) using `--app=chrome-extension://<EXTENSION_ID>/index.html`.

### Step 1: Find Your Local Extension ID

Chrome assigns unpacked extension IDs per machine/path (this repository's `manifest.json` intentionally does not include a fixed `key` field):

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. On the **New Tab** (`TabOS`) card, copy the 32-character **ID** (for example `abcdefghijklmnopqrstuvwxyzabcdef`).

### Step 2: Create the Windows Desktop Shortcut

1. Right-click the Desktop → **New** → **Shortcut**.
2. Paste as the location (replace `<EXTENSION_ID>` and adjust the Chrome path if Chrome is installed under `Program Files (x86)` or `%LocalAppData%`):
   ```text
   "C:\Program Files\Google\Chrome\Application\chrome.exe" --app=chrome-extension://<EXTENSION_ID>/index.html
   ```
3. Name it `TabOS` and click **Finish**.

### Step 3: Assign a Custom Icon

Windows shortcuts require `.ico` format (this repository only ships `icons/ter.png`). To use a custom icon:

1. Convert `icons/ter.png` to an `.ico` file locally (e.g. saved at `d:\KARTIK\Projs\new-tab-ver-3\icons\ter.ico`, or choose an icon from Chrome).
2. Right-click the `TabOS` shortcut → **Properties** → **Shortcut** tab → **Change Icon...**
3. Browse to your `.ico` file and click **OK** → **Apply**.

*(Note: `icons/ter.ico` is not included in the repository.)*

### Step 4: Configure Working Directory ("Start in")

Set **Start in** to Chrome's install folder:

```text
C:\Program Files\Google\Chrome\Application
```

(The extension itself is resolved by Chrome via its registered unpacked path—not the shortcut's working directory.)

### Step 5: Pin to Start or Taskbar

- **Start menu:** Right-click the shortcut → **Pin to Start** (or copy it into `%APPDATA%\Microsoft\Windows\Start Menu\Programs`).
- **Taskbar:** Right-click the shortcut → **Show more options** (Windows 11) → **Pin to taskbar**. Note that once launched with `--app=`, Windows groups the window under Chrome unless Chrome assigns a separate app profile; if pinning doesn't show directly on the `.lnk`, launch the shortcut and pin Chrome, or use the **Create Shortcut** method below.

---

## Optional PowerShell Launcher Snippet

Because this repository is documentation-only here and the unpacked Extension ID differs per machine, no hardcoded launcher script is committed. If you want a reusable script (`launch-tabos.ps1`), replace `<EXTENSION_ID>` locally:

```powershell
$extId = '<EXTENSION_ID>'
$chrome = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $chrome) { throw 'Chrome executable not found.' }
Start-Process -FilePath $chrome -ArgumentList "--app=chrome-extension://$extId/index.html" -WorkingDirectory (Split-Path $chrome)
```

---

## Limitations

- **No offline standalone binary:** Chrome (with TabOS enabled) must be installed and running; uninstalling or moving the repository folder breaks the shortcut until reloaded unpacked.
- **Unpacked Extension ID can change:** removing and re-adding the unpacked extension from a different folder path generates a new Extension ID, requiring you to update `--app=chrome-extension://<ID>/index.html`.
- **Single-browser storage:** `localStorage` belongs to the Chrome profile running the extension; opening TabOS in a different Chrome profile or Chromium browser (Edge/Brave) uses a separate store.
- **Window navigation:** in `--app=` mode, quick-launch commands (`s`, `yt`, `gpt`, `claude`, shortcuts) navigate the app window directly via `window.location.assign` / `window.location.href` (there is no tab bar or back button UI unless you press `Alt+Left`).
