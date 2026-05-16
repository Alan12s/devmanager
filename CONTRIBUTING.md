# Contributing to DevManager

## Project structure

```
devmanager/
├── src/
│   ├── main.js          — Electron main process. All IPC handlers, system calls,
│   │                      sudo auth, service detection.
│   ├── preload.js       — Secure bridge (contextBridge). Exposes window.api to renderer.
│   ├── renderer/
│   │   ├── index.html   — App shell. Only structure, no logic.
│   │   ├── style.css    — All styles. CSS custom properties for theming.
│   │   └── app.js       — All renderer logic. Module pattern, no framework.
│   └── assets/
│       ├── icon.png     — App icon (128x128)
│       └── icon.svg     — App icon source
├── package.json
├── .gitignore
├── CHANGELOG.md
├── CONTRIBUTING.md
└── README.md
```

## IPC channel reference

All channels use the `window.api` surface exposed by preload.js.

| Channel (ipcMain.handle) | Called via | Description |
|---|---|---|
| `get-services` | `window.api.getServices()` | List installed+active systemd services |
| `toggle-service` | `window.api.toggleService(id, action)` | start/stop/enable/disable a service |
| `restart-service` | `window.api.restartService(id)` | restart a service |
| `get-autostart` | `window.api.getAutostart()` | List ~/.config/autostart + /etc/xdg/autostart |
| `toggle-autostart` | `window.api.toggleAutostart(entry, bool)` | Enable/disable autostart entry |
| `get-sysinfo` | `window.api.getSysinfo()` | CPU, RAM, disk, temp, uptime |
| `get-devtools` | `window.api.getDevtools()` | Detect installed dev tools + versions |
| `config-load` | `window.api.loadConfig()` | Load config from userData/config.json |
| `config-save` | `window.api.saveConfig(obj)` | Save config to userData/config.json |
| `app-version` | `window.api.getVersion()` | App version string |
| `sudo-auth` | `window.api.sudoAuth(password)` | Validate and cache sudo password |
| `sudo-status` | `window.api.sudoStatus()` | Check if sudo session is active |

## Sudo auth flow

1. User clicks a service action button
2. `ServicesPanel.action()` calls `SudoAuth.ensureAuth()`
3. If no cached password → modal opens, user enters password
4. Password sent to `sudo -S -k -- <cmd>` via stdin (never in process args)
5. If `code === 0` → password cached in RAM for 5 minutes
6. Subsequent actions use `sudo -n` (non-interactive, uses OS credential cache)
7. On expiry → modal reopens automatically

## Adding a new service

In `src/main.js`, add an entry to `KNOWN_SERVICES`:

```js
{ id: 'myservice', label: 'My Service', group: 'web', desc: 'Short description' },
```

Groups: `database` | `web` | `devops` | `network` | `security` | `ai` | `system` | `cache`

## Adding a new dev tool

In `src/main.js`, add an entry to `DEV_TOOLS`:

```js
{ id: 'mytool', label: 'My Tool', group: 'runtime', cmd: 'mytool --version' },
```

## Building for Linux

Requires: `npm install` done, icon at `src/assets/icon.png`.

```bash
# AppImage (portable, no install required)
npm run build:appimage

# .deb (for Debian/Ubuntu/Mint — installs via apt)
npm run build:deb

# Both
npm run build
```

Output goes to `dist/`.

## Auto-update setup (GitHub Releases)

1. Set your repo in `package.json` under `build.publish`:
   ```json
   { "provider": "github", "owner": "YOUR_USER", "repo": "devmanager" }
   ```
2. Tag a release:
   ```bash
   git tag v2.1.0
   git push origin v2.1.0
   ```
3. Build and upload the AppImage + deb to the GitHub release.
   `electron-builder` generates `latest-linux.yml` automatically.
4. The app checks for updates 5 seconds after launch (packaged builds only).

## Windows port

The codebase uses `systemctl`, `/proc/stat`, and `sudo` — all Linux-specific.
A Windows contributor would need to replace:
- `src/main.js` → service detection: use `sc query` / PowerShell `Get-Service`
- `src/main.js` → privileged execution: use `runas` or a UAC elevation helper
- `src/main.js` → system info: use `wmic` or `os` module equivalents
- Autostart: read `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`

The renderer (`index.html`, `style.css`, `app.js`) requires zero changes for Windows.
