# DevManager

System services and dev tools manager for Linux Mint / Ubuntu XFCE.

Built with Electron. No heavy framework — plain HTML, CSS, and vanilla JS.

![version](https://img.shields.io/badge/version-2.0.0-blue)
![platform](https://img.shields.io/badge/platform-Linux-green)
![license](https://img.shields.io/badge/license-MIT-gray)

## Features

- **Services** — Start, stop, restart systemd services. Enable/disable autostart at boot.
  Detects: MySQL, MariaDB, PostgreSQL, MongoDB, Redis, Nginx, Apache2, Docker, SSH,
  UFW, Fail2ban, Ollama, Bluetooth, CUPS, Avahi, NetworkManager.
- **Autostart** — View and toggle every app that launches with your session.
- **Dev Tools** — Detect installed tools and versions: Node, Python, Java, Maven, Git,
  Docker, Compose, PHP, Composer, VS Code, Ollama, Rust, Go, and more.
- **System** — CPU usage, RAM, disk, CPU temperature, uptime, kernel. Auto-refreshes.
- **Settings** — Light/dark theme, 6 accent colors, font size, refresh interval.
- **Sudo auth** — Password entered once in-app, cached 5 minutes. No pkexec/polkit needed.
- **Auto-update** — Checks GitHub releases on launch and offers one-click update.

## Requirements

- Linux (tested on Linux Mint 22 XFCE, kernel 6.x)
- Node.js 18+
- `sudo` access

## Quick start (development)

```bash
git clone https://github.com/YOUR_USER/devmanager.git
cd devmanager
npm install
npm start
```

## Install (production)

```bash
bash install.sh
```

Installs to `~/.local/share/devmanager`, creates launcher at `~/.local/bin/devmanager`,
and registers a `.desktop` entry for the XFCE application menu.

## Build distributable

```bash
# AppImage — portable, no install
npm run build:appimage

# .deb — for Debian/Ubuntu/Mint
npm run build:deb
```

Output in `dist/`.

## Project structure

See [CONTRIBUTING.md](CONTRIBUTING.md) for full technical documentation:
IPC channel reference, sudo auth flow, how to add services/tools, build instructions,
and notes for a potential Windows port.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT
