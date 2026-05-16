'use strict';

// ─────────────────────────────────────────────────────────────────
// Sudo Auth — password modal + badge
// ─────────────────────────────────────────────────────────────────
const SudoAuth = (() => {
  let pendingResolve = null;

  function init() {
    const overlay = document.getElementById('modal-overlay');
    const input   = document.getElementById('sudo-password');
    const confirm = document.getElementById('modal-confirm');
    const cancel  = document.getElementById('modal-cancel');
    const badge   = document.getElementById('auth-badge');

    // Badge click opens modal
    badge.addEventListener('click', () => open());

    // Cancel
    cancel.addEventListener('click', () => {
      close();
      if (pendingResolve) { pendingResolve(false); pendingResolve = null; }
    });

    // Confirm
    confirm.addEventListener('click', () => submit());
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });

    // Close on overlay click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        close();
        if (pendingResolve) { pendingResolve(false); pendingResolve = null; }
      }
    });

    // Poll auth status every 30s to update badge
    updateBadge();
    setInterval(updateBadge, 30000);
  }

  async function submit() {
    const input    = document.getElementById('sudo-password');
    const errorEl  = document.getElementById('modal-error');
    const confirm  = document.getElementById('modal-confirm');
    const password = input.value;

    if (!password) { errorEl.textContent = 'Ingresa tu contrasena.'; return; }

    confirm.disabled    = true;
    confirm.textContent = 'Verificando...';
    errorEl.textContent = '';

    const r = await window.api.sudoAuth(password);

    confirm.disabled    = false;
    confirm.textContent = 'Autenticar';

    if (r.ok) {
      input.value = '';
      close();
      updateBadge();
      Toast.show('Autenticado correctamente', 'success');
      if (pendingResolve) { pendingResolve(true); pendingResolve = null; }
    } else {
      errorEl.textContent = r.error || 'Contrasena incorrecta.';
      input.select();
    }
  }

  function open() {
    const overlay = document.getElementById('modal-overlay');
    const input   = document.getElementById('sudo-password');
    document.getElementById('modal-error').textContent = '';
    overlay.classList.add('visible');
    setTimeout(() => input.focus(), 50);
  }

  function close() {
    document.getElementById('modal-overlay').classList.remove('visible');
    document.getElementById('sudo-password').value = '';
  }

  async function updateBadge() {
    const badge = document.getElementById('auth-badge');
    const label = document.getElementById('auth-label');
    try {
      const s = await window.api.sudoStatus();
      if (s.authenticated) {
        badge.className = 'auth-badge authed';
        label.textContent = `Auth ${Math.floor(s.expiresIn / 60)}m`;
      } else {
        badge.className = 'auth-badge';
        label.textContent = 'Autenticar';
      }
    } catch {}
  }

  // Returns true if already authed, else opens modal and waits
  async function ensureAuth() {
    const s = await window.api.sudoStatus();
    if (s.authenticated) return true;
    return new Promise((resolve) => {
      pendingResolve = resolve;
      open();
    });
  }

  return { init, ensureAuth, updateBadge };
})();

'use strict';

// ─────────────────────────────────────────────────────────────────
// Config & Theme
// ─────────────────────────────────────────────────────────────────
const Config = (() => {
  let current = {};

  const GROUP_COLORS = {
    database: '#22c55e', web: '#3b82f6', devops: '#8b5cf6',
    network: '#06b6d4', security: '#ef4444', ai: '#f59e0b',
    system: '#94a3b8', cache: '#f97316', runtime: '#3b82f6',
    build: '#8b5cf6', vcs: '#f59e0b', editor: '#06b6d4',
  };

  async function load() {
    current = await window.api.loadConfig();
    applyTheme(current.theme || 'dark');
    applyAccent(current.accentColor || '#3b82f6');
    applyFontSize(current.fontSize || 'normal');

    const th = document.getElementById('setting-theme');
    if (th) th.value = current.theme || 'dark';
    const fs = document.getElementById('setting-fontsize');
    if (fs) fs.value = current.fontSize || 'normal';
    const rf = document.getElementById('setting-refresh');
    if (rf) rf.value = String(current.refreshInterval ?? 30);

    document.querySelectorAll('.swatch').forEach((s) => {
      s.classList.toggle('active', s.dataset.color === (current.accentColor || '#3b82f6'));
    });
    return current;
  }

  async function save() {
    current.theme           = document.getElementById('setting-theme').value;
    current.fontSize        = document.getElementById('setting-fontsize').value;
    current.refreshInterval = parseInt(document.getElementById('setting-refresh').value) || 30;
    await window.api.saveConfig(current);
    applyTheme(current.theme);
    applyFontSize(current.fontSize);
    Toast.show('Configuracion guardada', 'success');
    SystemPanel.startPolling(current.refreshInterval);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    current.theme = theme;
  }

  function applyAccent(color) {
    document.documentElement.style.setProperty('--accent', color);
    document.documentElement.style.setProperty('--accent-hover', color);
    const r = parseInt(color.slice(1,3),16), g = parseInt(color.slice(3,5),16), b = parseInt(color.slice(5,7),16);
    document.documentElement.style.setProperty('--accent-dim', `rgba(${r},${g},${b},0.15)`);
    current.accentColor = color;
    window.api.saveConfig(current);
  }

  function applyFontSize(size) {
    const map = { small: '13px', normal: '14px', large: '15px' };
    document.documentElement.style.fontSize = map[size] || '14px';
  }

  function get(key) { return current[key]; }
  function getGroupColor(group) { return GROUP_COLORS[group] || '#94a3b8'; }

  return { load, save, applyTheme, applyAccent, get, getGroupColor };
})();

// ─────────────────────────────────────────────────────────────────
// Toast
// ─────────────────────────────────────────────────────────────────
const Toast = (() => {
  function show(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }
  return { show };
})();

// ─────────────────────────────────────────────────────────────────
// Navigation
// ─────────────────────────────────────────────────────────────────
const Nav = (() => {
  const onActivate = {
    services:  () => ServicesPanel.onActivate(),
    autostart: () => AutostartPanel.onActivate(),
    tools:     () => ToolsPanel.onActivate(),
    system:    () => SystemPanel.onActivate(),
    settings:  () => SettingsPanel.onActivate(),
  };

  function init() {
    document.querySelectorAll('.nav-item[data-panel]').forEach((btn) => {
      btn.addEventListener('click', () => switchTo(btn.dataset.panel));
    });
  }

  function switchTo(name) {
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    const btn   = document.querySelector(`.nav-item[data-panel="${name}"]`);
    const panel = document.getElementById(`panel-${name}`);
    if (btn)   btn.classList.add('active');
    if (panel) panel.classList.add('active');
    if (onActivate[name]) onActivate[name]();
  }

  return { init, switchTo };
})();

// ─────────────────────────────────────────────────────────────────
// Topbar sysinfo
// ─────────────────────────────────────────────────────────────────
const Topbar = (() => {
  function fmt(sec) {
    const h = Math.floor(sec/3600), m = Math.floor((sec%3600)/60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }
  async function refresh() {
    try {
      const s = await window.api.getSysinfo();
      document.getElementById('meta-host').innerHTML   = `<b>${s.hostname}</b>`;
      document.getElementById('meta-mem').innerHTML    = `RAM <b>${s.memUsed}/${s.memTotal} MB</b>`;
      document.getElementById('meta-uptime').innerHTML = `Up <b>${fmt(s.uptime)}</b>`;
    } catch {}
  }
  function startPolling(sec) {
    refresh();
    setInterval(refresh, (sec || 30) * 1000);
  }
  return { startPolling };
})();

// ─────────────────────────────────────────────────────────────────
// Services panel
// ─────────────────────────────────────────────────────────────────
const ServicesPanel = (() => {
  let data = [], activeGroup = 'all', loading = false;

  function renderFilterBar() {
    const bar = document.getElementById('services-filter');
    const groups = ['all', ...new Set(data.map((s) => s.group))];
    bar.innerHTML = groups.map((g) => `
      <button class="filter-chip ${g === activeGroup ? 'active' : ''}" data-group="${g}">
        ${g.charAt(0).toUpperCase() + g.slice(1)}
      </button>`).join('');
    bar.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => { activeGroup = chip.dataset.group; renderFilterBar(); renderGrid(); });
    });
  }

  function renderGrid() {
    const grid     = document.getElementById('services-grid');
    const filtered = activeGroup === 'all' ? data : data.filter((s) => s.group === activeGroup);
    document.getElementById('services-count').textContent = filtered.length;

    if (!filtered.length) { grid.innerHTML = '<div class="loader">No hay servicios para este filtro.</div>'; return; }

    grid.innerHTML = filtered.map((s) => {
      const color = Config.getGroupColor(s.group);
      return `
        <div class="service-card ${s.active ? 'active-card' : ''}" id="sc-${s.id}" data-service-id="${s.id}">
          <div class="sc-header">
            <span class="sc-group-dot" style="background:${color}"></span>
            <span class="sc-title">${s.label}</span>
          </div>
          <div class="sc-desc">${s.desc}</div>
          <div class="sc-status">
            <span class="status-dot ${s.active ? 'on' : 'off'}"></span>
            <span>${s.active ? 'Activo' : 'Inactivo'}</span>
            ${s.enabled ? '<span class="sc-enabled-tag">autostart</span>' : ''}
          </div>
          <div class="sc-actions">
            ${s.active
              ? `<button class="btn btn-danger btn-sm" data-action="stop" data-id="${s.id}">Stop</button>`
              : `<button class="btn btn-success btn-sm" data-action="start" data-id="${s.id}">Start</button>`
            }
            <button class="btn btn-warning btn-sm" data-action="restart" data-id="${s.id}" ${!s.active?'disabled':''} title="Restart">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            </button>
            <button class="btn btn-ghost btn-sm" data-action="${s.enabled?'disable':'enable'}" data-id="${s.id}" title="${s.enabled?'Deshabilitar autostart':'Habilitar autostart'}">
              ${s.enabled ? 'Deshab.' : 'Hab.'}
            </button>
          </div>
        </div>`;
    }).join('');

    // Event delegation — one listener on the grid instead of inline onclick
    grid.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!btn.disabled) action(btn.dataset.id, btn.dataset.action);
      });
    });
  }

  async function load() {
    if (loading) return;
    loading = true;
    document.getElementById('services-grid').innerHTML = '<div class="loader">Detectando servicios instalados...</div>';
    try {
      data = await window.api.getServices();
      document.getElementById('services-count').textContent = data.length;
      renderFilterBar();
      renderGrid();
    } catch (e) {
      document.getElementById('services-grid').innerHTML = `<div class="loader">Error: ${e.message}</div>`;
    }
    loading = false;
  }

  async function action(serviceId, act) {
    const authed = await SudoAuth.ensureAuth();
    if (!authed) return;

    const card = document.getElementById(`sc-${serviceId}`);
    if (card) card.style.opacity = '0.5';

    const r = act === 'restart'
      ? await window.api.restartService(serviceId)
      : await window.api.toggleService(serviceId, act);

    if (card) card.style.opacity = '1';

    // Log full response for debugging
    console.log(`[action] ${serviceId} ${act} →`, JSON.stringify(r));

    if (r.needsPassword) {
      // Cache expired mid-session, re-auth
      SudoAuth.ensureAuth().then((ok) => { if (ok) action(serviceId, act); });
      return;
    }
    if (r.wrongPassword) {
      Toast.show('Contrasena incorrecta — reautenticandose...', 'error', 4000);
      SudoAuth.ensureAuth().then((ok) => { if (ok) action(serviceId, act); });
      return;
    }
    if (r.ok) {
      Toast.show(`${serviceId}: ${act} OK`, 'success');
      SudoAuth.updateBadge();
      await load();
    } else {
      Toast.show(`Error: ${r.stderr || 'fallo el comando'}`, 'error', 5000);
    }
  }

  function init() {
    document.getElementById('btn-refresh-services').addEventListener('click', load);
    load();
  }
  function onActivate() {}

  return { init, load, action, onActivate };
})();


// ─────────────────────────────────────────────────────────────────
// Autostart panel
// ─────────────────────────────────────────────────────────────────
const AutostartPanel = (() => {
  let data = [];

  function render() {
    const list = document.getElementById('autostart-list');
    if (!data.length) { list.innerHTML = '<div class="loader">No se encontraron entradas de autostart.</div>'; return; }
    list.innerHTML = data.map((entry, i) => `
      <div class="autostart-item">
        <div class="ai-info">
          <div class="ai-name">${entry.name}</div>
          <div class="ai-exec">${entry.exec || entry.comment || entry.id}</div>
        </div>
        <span class="ai-source ${entry.source}">${entry.source}</span>
        <label class="toggle" title="${entry.enabled ? 'Desactivar' : 'Activar'} al inicio">
          <input type="checkbox" ${entry.enabled ? 'checked' : ''} data-idx="${i}">
          <span class="toggle-track"></span>
        </label>
      </div>`).join('');

    list.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', () => toggle(parseInt(cb.dataset.idx), cb.checked, cb));
    });
  }

  async function load() {
    document.getElementById('autostart-list').innerHTML = '<div class="loader">Leyendo entradas de autostart...</div>';
    try { data = await window.api.getAutostart(); render(); }
    catch (e) { document.getElementById('autostart-list').innerHTML = `<div class="loader">Error: ${e.message}</div>`; }
  }

  async function toggle(idx, enable, cb) {
    const entry = data[idx];
    const r = await window.api.toggleAutostart(entry, enable);
    if (r.ok) { data[idx].enabled = enable; Toast.show(`${entry.name}: ${enable ? 'activado' : 'desactivado'}`, 'success'); }
    else { cb.checked = !enable; Toast.show(`Error: ${r.error}`, 'error', 5000); }
  }

  function init()       { document.getElementById('btn-refresh-autostart').addEventListener('click', load); }
  function onActivate() { load(); }
  return { init, onActivate };
})();

// ─────────────────────────────────────────────────────────────────
// Dev Tools panel
// ─────────────────────────────────────────────────────────────────
const ToolsPanel = (() => {
  let data = [], activeGroup = 'all';

  function renderFilterBar() {
    const bar = document.getElementById('tools-filter');
    const groups = ['all', 'installed', ...new Set(data.map((t) => t.group))];
    bar.innerHTML = groups.map((g) => `
      <button class="filter-chip ${g === activeGroup ? 'active' : ''}" data-group="${g}">
        ${g.charAt(0).toUpperCase() + g.slice(1)}
        ${g === 'installed' ? `(${data.filter((t) => t.installed).length})` : ''}
      </button>`).join('');
    bar.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => { activeGroup = chip.dataset.group; renderFilterBar(); renderGrid(); });
    });
  }

  function renderGrid() {
    const grid = document.getElementById('tools-grid');
    let filtered = data;
    if (activeGroup === 'installed') filtered = data.filter((t) => t.installed);
    else if (activeGroup !== 'all')  filtered = data.filter((t) => t.group === activeGroup);

    grid.innerHTML = filtered.map((t) => `
      <div class="tool-card ${t.installed ? 'installed' : 'missing'}">
        <div style="flex:1;min-width:0">
          <div class="tool-label">${t.label}</div>
          <div class="tool-version">${t.installed ? t.version.substring(0,36) : 'No instalado'}</div>
          <div class="tool-group">${t.group}</div>
        </div>
        <span class="status-dot ${t.installed ? 'on' : 'off'}"></span>
      </div>`).join('');
  }

  async function load() {
    document.getElementById('tools-grid').innerHTML = '<div class="loader">Detectando herramientas...</div>';
    try { data = await window.api.getDevtools(); renderFilterBar(); renderGrid(); }
    catch (e) { document.getElementById('tools-grid').innerHTML = `<div class="loader">Error: ${e.message}</div>`; }
  }

  function init()       { document.getElementById('btn-refresh-tools').addEventListener('click', load); }
  function onActivate() { if (!data.length) load(); }
  return { init, onActivate };
})();

// ─────────────────────────────────────────────────────────────────
// System panel
// ─────────────────────────────────────────────────────────────────
const SystemPanel = (() => {
  let pollingTimer = null;

  function fmt(sec) {
    const d = Math.floor(sec/86400), h = Math.floor((sec%86400)/3600), m = Math.floor((sec%3600)/60);
    return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  }
  function pClass(pct) { return pct >= 90 ? 'danger' : pct >= 70 ? 'warn' : ''; }

  async function refresh() {
    try {
      const s    = await window.api.getSysinfo();
      const grid = document.getElementById('system-grid');
      if (!grid) return;
      grid.innerHTML = `
        <div class="si-card">
          <div class="si-label">CPU Usage</div>
          <div class="si-value">${s.cpu.toFixed(1)}<span style="font-size:14px;color:var(--text2)">%</span></div>
          <div class="progress"><div class="progress-fill ${pClass(s.cpu)}" style="width:${Math.min(s.cpu,100)}%"></div></div>
        </div>
        <div class="si-card">
          <div class="si-label">Memoria RAM</div>
          <div class="si-value">${s.memUsed}<span style="font-size:14px;color:var(--text2)"> / ${s.memTotal} MB</span></div>
          <div class="si-sub">${s.memPct}% usado</div>
          <div class="progress"><div class="progress-fill ${pClass(s.memPct)}" style="width:${s.memPct}%"></div></div>
        </div>
        <div class="si-card">
          <div class="si-label">Disco (/)</div>
          <div class="si-value">${s.diskUsed}<span style="font-size:14px;color:var(--text2)"> / ${s.diskTotal}</span></div>
          <div class="si-sub">${s.diskPct}% usado</div>
          <div class="progress"><div class="progress-fill ${pClass(s.diskPct)}" style="width:${s.diskPct}%"></div></div>
        </div>
        ${s.tempC != null ? `
        <div class="si-card">
          <div class="si-label">Temperatura CPU</div>
          <div class="si-value" style="color:${s.tempC>80?'var(--red)':s.tempC>60?'var(--yellow)':'var(--green)'}">
            ${s.tempC}<span style="font-size:14px">°C</span>
          </div>
        </div>` : ''}
        <div class="si-card">
          <div class="si-label">Uptime</div>
          <div class="si-value" style="font-size:18px">${fmt(s.uptime)}</div>
        </div>
        <div class="si-card">
          <div class="si-label">Hostname</div>
          <div class="si-value" style="font-size:16px">${s.hostname}</div>
        </div>
        <div class="si-card">
          <div class="si-label">Kernel</div>
          <div class="si-value" style="font-size:13px;margin-top:4px">${s.kernel}</div>
        </div>`;
    } catch {}
  }

  function startPolling(sec) {
    if (pollingTimer) clearInterval(pollingTimer);
    refresh();
    if (sec > 0) {
      pollingTimer = setInterval(() => {
        if (document.getElementById('panel-system').classList.contains('active')) refresh();
      }, sec * 1000);
    }
  }

  function init()       { document.getElementById('btn-refresh-system').addEventListener('click', refresh); }
  function onActivate() { refresh(); }
  return { init, onActivate, startPolling };
})();

// ─────────────────────────────────────────────────────────────────
// Settings panel
// ─────────────────────────────────────────────────────────────────
const SettingsPanel = (() => {
  function init() {
    document.getElementById('btn-save-settings').addEventListener('click', () => Config.save());

    document.getElementById('setting-theme').addEventListener('change', (e) => Config.applyTheme(e.target.value));

    document.getElementById('accent-swatches').addEventListener('click', (e) => {
      const sw = e.target.closest('.swatch');
      if (!sw) return;
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      Config.applyAccent(sw.dataset.color);
    });
  }

  function onActivate() {
    window.api.getVersion().then((v) => {
      const el = document.getElementById('about-version');
      if (el) el.textContent = `v${v}`;
    });
    const pl = document.getElementById('about-platform');
    if (pl) pl.textContent = 'Linux';
  }

  return { init, onActivate };
})();

// ─────────────────────────────────────────────────────────────────
// Bootstrap
// ─────────────────────────────────────────────────────────────────
async function bootstrap() {
  await Config.load();

  window.api.getVersion().then((v) => {
    const el = document.getElementById('sidebar-version');
    if (el) el.textContent = `v${v}`;
  });

  SudoAuth.init();
  Nav.init();
  ServicesPanel.init();
  AutostartPanel.init();
  ToolsPanel.init();
  SystemPanel.init();
  SettingsPanel.init();

  const interval = Config.get('refreshInterval') ?? 30;
  Topbar.startPolling(interval);
  SystemPanel.startPolling(interval);
}

document.addEventListener('DOMContentLoaded', bootstrap);
