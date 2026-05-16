# Changelog

All notable changes to DevManager are documented here.
Format: [version] — date — description

## [2.0.0] — 2026-05-14

### Added
- Complete UI rewrite: light/dark theme, 6 accent colors, font size selector
- Settings panel (appearance, behavior, updates, about)
- Password-based sudo authentication (modal, 5-minute cache, no pkexec dependency)
- Auth badge in topbar showing remaining session time
- Service group filter chips (database, web, devops, security, ai, system, network)
- Dev Tools panel with group filters and installed count
- CPU temperature from /sys/class/thermal
- systemctl list-unit-files for fast service detection (one call instead of N)
- Event delegation replacing inline onclick handlers (CSP compliant)
- Auto-update infrastructure via electron-updater (requires GitHub release)

### Fixed
- CSP blocking inline event handlers
- Service detection showing wrong active state
- pkexec failing silently on XFCE without polkit agent

### Changed
- IPC channel names unified across main/preload/renderer
- Project structure: src/renderer/ for frontend, src/assets/ for static files

## [1.0.0] — 2026-05-11

### Added
- Initial release
- Systemd service control (start/stop/restart/enable/disable)
- Autostart entries viewer and toggle
- Dev tools detection
- System info panel (CPU, RAM, disk, uptime)
