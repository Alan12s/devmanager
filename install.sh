#!/usr/bin/env bash
# DevManager — Install script for Linux Mint / Ubuntu XFCE
# Usage: bash install.sh

set -euo pipefail

INSTALL_DIR="$HOME/.local/share/devmanager"
BIN_DIR="$HOME/.local/bin"
DESKTOP_DIR="$HOME/.local/share/applications"
ICON_SRC="$(dirname "$0")/src/assets/icon.png"

print_header() {
  echo ""
  echo "┌─────────────────────────────────────┐"
  echo "│         DevManager Installer         │"
  echo "│              v2.0.0                  │"
  echo "└─────────────────────────────────────┘"
  echo ""
}

check_node() {
  if ! command -v node &>/dev/null; then
    echo "ERROR: Node.js not found."
    echo "Install with: sudo apt install nodejs npm"
    exit 1
  fi
  local ver
  ver=$(node -e "process.exit(parseInt(process.versions.node.split('.')[0]))" 2>/dev/null; echo $?)
  if [ "$ver" -lt 18 ]; then
    echo "ERROR: Node.js 18+ required. Found: $(node --version)"
    exit 1
  fi
  echo "OK  Node.js $(node --version)"
}

check_pkexec() {
  if ! command -v pkexec &>/dev/null; then
    echo "WARN: pkexec not found. Service control may not work."
    echo "      Install with: sudo apt install policykit-1"
  else
    echo "OK  pkexec found"
  fi
}

install_files() {
  echo ""
  echo "Installing to $INSTALL_DIR..."
  mkdir -p "$INSTALL_DIR"
  rsync -a --exclude node_modules --exclude .git "$(dirname "$0")/" "$INSTALL_DIR/"

  echo "Installing npm dependencies..."
  cd "$INSTALL_DIR"
  npm install --omit=dev --silent
  echo "OK  Dependencies installed"
}

create_launcher() {
  mkdir -p "$BIN_DIR"
  cat > "$BIN_DIR/devmanager" <<'LAUNCHER'
#!/usr/bin/env bash
exec "$(dirname "$(readlink -f "$0")")/../share/devmanager/node_modules/.bin/electron" \
     "$HOME/.local/share/devmanager" "$@"
LAUNCHER
  chmod +x "$BIN_DIR/devmanager"
  echo "OK  Launcher: $BIN_DIR/devmanager"
}

create_desktop_entry() {
  mkdir -p "$DESKTOP_DIR"
  cat > "$DESKTOP_DIR/devmanager.desktop" <<DESKTOP
[Desktop Entry]
Name=DevManager
GenericName=Service Manager
Comment=System services and dev tools manager
Exec=$HOME/.local/bin/devmanager
Icon=$HOME/.local/share/devmanager/src/assets/icon.png
Terminal=false
Type=Application
Categories=Development;System;
Keywords=services;mysql;postgres;docker;autostart;devtools;
StartupNotify=true
DESKTOP
  # Refresh XFCE application menu
  if command -v xdg-desktop-menu &>/dev/null; then
    xdg-desktop-menu install --novendor "$DESKTOP_DIR/devmanager.desktop" 2>/dev/null || true
  fi
  echo "OK  Desktop entry: $DESKTOP_DIR/devmanager.desktop"
}

patch_path() {
  local rc
  for rc in "$HOME/.bashrc" "$HOME/.zshrc" "$HOME/.profile"; do
    [ -f "$rc" ] || continue
    if ! grep -q 'devmanager\|\.local/bin' "$rc" 2>/dev/null; then
      echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$rc"
      echo "OK  Added ~/.local/bin to PATH in $(basename "$rc")"
    fi
  done
}

print_done() {
  echo ""
  echo "┌─────────────────────────────────────┐"
  echo "│    DevManager installed!             │"
  echo "│                                      │"
  echo "│  Terminal:  devmanager               │"
  echo "│  App menu:  Search 'DevManager'      │"
  echo "└─────────────────────────────────────┘"
  echo ""
}

print_header
check_node
check_pkexec
install_files
create_launcher
create_desktop_entry
patch_path
print_done
