'use strict';

const { app, BrowserWindow, ipcMain } = require('electron');
const { exec, spawn } = require('child_process');
const path = require('path');
const fs   = require('fs');
const os   = require('os');

const CONFIG_PATH        = path.join(app.getPath('userData'), 'config.json');
const SUDO_CACHE_SECONDS = 300;

let mainWindow;
let sudoPassword     = null;
let sudoAuthorizedAt = 0;

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH))
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {}
  return { theme: 'dark', accentColor: '#3b82f6', fontSize: 'normal', refreshInterval: 30 };
}
function saveConfig(cfg) {
  try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2)); } catch {}
}

function createWindow() {
  const cfg = loadConfig();
  mainWindow = new BrowserWindow({
    width: 960, height: 680, minWidth: 800, minHeight: 540,
    title: 'DevManager',
    backgroundColor: cfg.theme === 'light' ? '#f8fafc' : '#0f172a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    autoHideMenuBar: true,
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

function run(cmd, timeoutMs = 5000) {
  return new Promise((resolve) => {
    exec(cmd, { timeout: timeoutMs }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: (stdout || '').trim(), stderr: (stderr || '').trim() });
    });
  });
}

function runWithPassword(cmd, password) {
  return new Promise((resolve) => {
    const args = cmd.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
    const proc = spawn('sudo', ['-S', '-k', '--', ...args], { timeout: 15000 });
    let stdout = '', stderr = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.stdin.on('error', () => {});
    proc.stdin.write(password + '\n');
    proc.stdin.end();
    proc.on('close', (code) => {
      const wrong = stderr.toLowerCase().includes('incorrect password')
                 || stderr.toLowerCase().includes('sorry, try again')
                 || stderr.toLowerCase().includes('authentication failure');
      resolve({ ok: code === 0, stdout: stdout.trim(), stderr: stderr.trim(), code, wrongPassword: wrong && code !== 0 });
    });
    proc.on('error', (err) => {
      resolve({ ok: false, stdout: '', stderr: err.message, code: -1 });
    });
  });
}

async function runPrivileged(cmd) {
  const cacheValid = sudoPassword && (Date.now() - sudoAuthorizedAt) < SUDO_CACHE_SECONDS * 1000;
  if (cacheValid) {
    const r = await run(`sudo -n ${cmd}`);
    if (r.ok) return r;
  }
  if (!sudoPassword) return { ok: false, needsPassword: true };
  const r = await runWithPassword(cmd, sudoPassword);
  if (r.ok) sudoAuthorizedAt = Date.now();
  else if (r.wrongPassword) { sudoPassword = null; sudoAuthorizedAt = 0; }
  return r;
}

ipcMain.handle('sudo-auth', async (_, password) => {
  const test = await runWithPassword('true', password);
  if (test.ok) { sudoPassword = password; sudoAuthorizedAt = Date.now(); return { ok: true }; }
  return { ok: false, error: 'Contraseña incorrecta' };
});

ipcMain.handle('sudo-status', () => ({
  authenticated: sudoPassword !== null && (Date.now() - sudoAuthorizedAt) < SUDO_CACHE_SECONDS * 1000,
  expiresIn: sudoPassword ? Math.max(0, Math.round((SUDO_CACHE_SECONDS * 1000 - (Date.now() - sudoAuthorizedAt)) / 1000)) : 0,
}));

async function getInstalledUnits() {
  const r = await run('systemctl list-unit-files --type=service --no-pager --no-legend 2>/dev/null', 6000);
  const units = new Set();
  if (r.ok) r.stdout.split('\n').forEach((line) => {
    const name = line.trim().split(/\s+/)[0];
    if (name) units.add(name.replace(/\.service$/, ''));
  });
  return units;
}

const KNOWN_SERVICES = [
  { id: 'mysql',          label: 'MySQL',          group: 'database', desc: 'Base de datos relacional' },
  { id: 'mariadb',        label: 'MariaDB',         group: 'database', desc: 'Fork de MySQL' },
  { id: 'postgresql',     label: 'PostgreSQL',      group: 'database', desc: 'Base de datos relacional' },
  { id: 'mongod',         label: 'MongoDB',         group: 'database', desc: 'Base de datos NoSQL' },
  { id: 'redis-server',   label: 'Redis',           group: 'cache',    desc: 'Cache y cola de mensajes' },
  { id: 'redis',          label: 'Redis',           group: 'cache',    desc: 'Cache y cola de mensajes' },
  { id: 'nginx',          label: 'Nginx',           group: 'web',      desc: 'Servidor web / proxy' },
  { id: 'apache2',        label: 'Apache2',         group: 'web',      desc: 'Servidor web' },
  { id: 'docker',         label: 'Docker',          group: 'devops',   desc: 'Contenedores' },
  { id: 'ssh',            label: 'SSH',             group: 'network',  desc: 'Servidor SSH' },
  { id: 'ufw',            label: 'UFW',             group: 'security', desc: 'Firewall' },
  { id: 'fail2ban',       label: 'Fail2ban',        group: 'security', desc: 'Proteccion contra brute force' },
  { id: 'ollama',         label: 'Ollama',          group: 'ai',       desc: 'LLM local (MIA)' },
  { id: 'bluetooth',      label: 'Bluetooth',       group: 'system',   desc: 'Bluetooth' },
  { id: 'cups',           label: 'CUPS',            group: 'system',   desc: 'Sistema de impresion' },
  { id: 'avahi-daemon',   label: 'Avahi',           group: 'network',  desc: 'mDNS / Bonjour' },
  { id: 'NetworkManager', label: 'NetworkManager',  group: 'network',  desc: 'Gestion de red' },
];

async function getServiceStatus(id) {
  const [active, enabled] = await Promise.all([
    run(`systemctl is-active  ${id} 2>/dev/null`, 3000),
    run(`systemctl is-enabled ${id} 2>/dev/null`, 3000),
  ]);
  return { active: active.stdout === 'active', enabled: enabled.stdout === 'enabled' };
}

ipcMain.handle('get-services', async () => {
  const installed = await getInstalledUnits();
  const seen = new Set();
  const present = KNOWN_SERVICES.filter((s) => {
    if (!installed.has(s.id)) return false;
    if (seen.has(s.label))    return false;
    seen.add(s.label);
    return true;
  });
  return Promise.all(present.map(async (s) => {
    try { return { ...s, ...(await getServiceStatus(s.id)), exists: true }; }
    catch { return { ...s, active: false, enabled: false, exists: true }; }
  }));
});

ipcMain.handle('toggle-service',  async (_, id, action) => runPrivileged(`systemctl ${action} ${id}`));
ipcMain.handle('restart-service', async (_, id)         => runPrivileged(`systemctl restart ${id}`));

function parseDesktopFile(filePath, source) {
  try {
    const lines = fs.readFileSync(filePath, 'utf8').split('\n');
    const get = (key) => { const l = lines.find((ln) => ln.startsWith(key + '=')); return l ? l.split('=').slice(1).join('=').trim() : ''; };
    const hidden = get('Hidden').toLowerCase() === 'true' || get('X-GNOME-Autostart-enabled').toLowerCase() === 'false';
    return { file: filePath, id: path.basename(filePath), name: get('Name') || path.basename(filePath, '.desktop'), exec: get('Exec'), comment: get('Comment'), enabled: !hidden, source };
  } catch { return null; }
}

ipcMain.handle('get-autostart', async () => {
  const userDir = path.join(os.homedir(), '.config', 'autostart');
  const entries = [], seen = new Set();
  const readDir = (dir, source) => {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).filter((f) => f.endsWith('.desktop')).forEach((f) => {
      const e = parseDesktopFile(path.join(dir, f), source);
      if (e && !seen.has(e.id)) { seen.add(e.id); entries.push(e); }
    });
  };
  readDir(userDir, 'user');
  readDir('/etc/xdg/autostart', 'system');
  return entries.sort((a, b) => a.name.localeCompare(b.name));
});

ipcMain.handle('toggle-autostart', async (_, entry, enable) => {
  const userDir  = path.join(os.homedir(), '.config', 'autostart');
  const userFile = path.join(userDir, entry.id);
  try {
    if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
    if (!fs.existsSync(userFile)) fs.copyFileSync(entry.file, userFile);
    let content = fs.readFileSync(userFile, 'utf8').split('\n')
      .filter((l) => !l.startsWith('Hidden=') && !l.startsWith('X-GNOME-Autostart-enabled=')).join('\n').trimEnd();
    if (!enable) content += '\nHidden=true\nX-GNOME-Autostart-enabled=false';
    fs.writeFileSync(userFile, content + '\n');
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('get-sysinfo', async () => {
  const [cpu, mem, disk, temp] = await Promise.all([
    run("grep 'cpu ' /proc/stat | awk '{u=($2+$4)*100/($2+$4+$5)} END {printf \"%.1f\",u}'"),
    run("free -m | awk 'NR==2{print $3,$2}'"),
    run("df -BG / | awk 'NR==2{gsub(/G/,\"\",$3);gsub(/G/,\"\",$2);print $3,$2,$5}'"),
    run("cat /sys/class/thermal/thermal_zone0/temp 2>/dev/null || echo 0"),
  ]);
  const [memUsed, memTotal]            = mem.stdout.split(' ').map(Number);
  const [diskUsed, diskTotal, diskPct] = disk.stdout.split(' ');
  const tempC = Math.round(parseInt(temp.stdout) / 1000);
  return {
    cpu: parseFloat(cpu.stdout) || 0, memUsed, memTotal,
    memPct:    memTotal ? Math.round((memUsed / memTotal) * 100) : 0,
    diskUsed:  (diskUsed  || '?') + 'G',
    diskTotal: (diskTotal || '?') + 'G',
    diskPct:   parseInt(diskPct) || 0,
    tempC:     isNaN(tempC) ? null : tempC,
    uptime:    os.uptime(), hostname: os.hostname(), kernel: os.release(),
  };
});

const DEV_TOOLS = [
  { id: 'node',      label: 'Node.js',        group: 'runtime',  cmd: 'node --version' },
  { id: 'npm',       label: 'npm',            group: 'runtime',  cmd: 'npm --version' },
  { id: 'python3',   label: 'Python 3',       group: 'runtime',  cmd: 'python3 --version' },
  { id: 'java',      label: 'Java',           group: 'runtime',  cmd: 'java -version 2>&1 | head -1' },
  { id: 'mvn',       label: 'Maven',          group: 'build',    cmd: 'mvn --version 2>&1 | head -1' },
  { id: 'gradle',    label: 'Gradle',         group: 'build',    cmd: 'gradle --version 2>&1 | head -1' },
  { id: 'git',       label: 'Git',            group: 'vcs',      cmd: 'git --version' },
  { id: 'docker',    label: 'Docker',         group: 'devops',   cmd: 'docker --version' },
  { id: 'compose',   label: 'Docker Compose', group: 'devops',   cmd: 'docker compose version 2>&1 | head -1' },
  { id: 'mysql',     label: 'MySQL Client',   group: 'database', cmd: 'mysql --version' },
  { id: 'psql',      label: 'PostgreSQL CLI', group: 'database', cmd: 'psql --version' },
  { id: 'mongosh',   label: 'MongoDB Shell',  group: 'database', cmd: 'mongosh --version 2>/dev/null || mongo --version 2>/dev/null | head -1' },
  { id: 'redis-cli', label: 'Redis CLI',      group: 'database', cmd: 'redis-cli --version' },
  { id: 'php',       label: 'PHP',            group: 'runtime',  cmd: 'php --version 2>&1 | head -1' },
  { id: 'composer',  label: 'Composer',       group: 'build',    cmd: 'composer --version 2>&1 | head -1' },
  { id: 'code',      label: 'VS Code',        group: 'editor',   cmd: 'code --version 2>&1 | head -1' },
  { id: 'ollama',    label: 'Ollama',         group: 'ai',       cmd: 'ollama --version' },
  { id: 'pip3',      label: 'pip3',           group: 'runtime',  cmd: 'pip3 --version' },
  { id: 'curl',      label: 'curl',           group: 'network',  cmd: 'curl --version 2>&1 | head -1' },
  { id: 'nginx',     label: 'Nginx',          group: 'web',      cmd: 'nginx -v 2>&1' },
  { id: 'go',        label: 'Go',             group: 'runtime',  cmd: 'go version' },
  { id: 'rustc',     label: 'Rust',           group: 'runtime',  cmd: 'rustc --version' },
];

ipcMain.handle('get-devtools', async () =>
  Promise.all(DEV_TOOLS.map(async (t) => {
    const r = await run(t.cmd, 4000);
    return { ...t, installed: r.ok && r.stdout.length > 0, version: r.stdout.replace(/\n.*/s, '').substring(0, 80) };
  }))
);

ipcMain.handle('config-load', () => loadConfig());
ipcMain.handle('config-save', (_, cfg) => { saveConfig(cfg); return true; });
ipcMain.handle('app-version',  () => app.getVersion());
