(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml } = root.utils;
  const { appendOutput } = root.core;

  const THEME_COLORS = {
    cyan: '#39c5bb',
    red: '#f07178',
    green: '#7fd962',
    blue: '#59c2ff',
    magenta: '#d2a6ff',
    yellow: '#e6b450',
    orange: '#ff8f40',
    pink: '#ff79c6',
    purple: '#bd93f9',
    white: '#ffffff',
  };

  let config = storage.loadConfig();

  const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

  function normalizeConfig() {
    if (!HEX_COLOR_RE.test(config.accent)) config.accent = storage.defaults.config.accent;
    if (config.searchEngine !== 'google' && config.searchEngine !== 'brave') config.searchEngine = 'google';
  }

  function save() {
    normalizeConfig();
    storage.saveConfig(config);
    apply();
  }

  function setAccent(value) {
    const color = THEME_COLORS[value] || value;
    if (!HEX_COLOR_RE.test(color)) return false;
    config.accent = color;
    save();
    return true;
  }

  function apply() {
    normalizeConfig();
    document.documentElement.style.setProperty('--accent', config.accent);
    const promptUser = document.getElementById('promptUser');
    const promptHost = document.getElementById('promptHost');
    const titleEl = document.getElementById('terminalTitle');
    if (promptUser) promptUser.textContent = config.user;
    if (promptHost) promptHost.textContent = config.host;
    if (titleEl) {
      const focus = root.todo && root.todo.pinnedTask ? root.todo.pinnedTask() : null;
      if (focus) {
        const short = focus.text.length > 32 ? `${focus.text.slice(0, 31)}…` : focus.text;
        titleEl.textContent = `${config.user}@${config.host} · ${short}`;
        titleEl.title = focus.text;
        titleEl.classList.add('has-focus');
      } else {
        titleEl.textContent = `${config.user}@${config.host}`;
        titleEl.title = '';
        titleEl.classList.remove('has-focus');
      }
    }
    if (root.layout && root.layout.applyVisibility) root.layout.applyVisibility();
  }

  function show() {
    const taskStats = root.todo ? root.todo.stats() : { active: 0, total: 0 };
    appendOutput(`user: ${escapeHtml(config.user)}`, 'info');
    appendOutput(`host: ${escapeHtml(config.host)}`, 'info');
    appendOutput(`distro: ${escapeHtml(config.distro)}`, 'info');
    appendOutput(`accent: ${escapeHtml(config.accent)}`, 'info');
    appendOutput(`search: ${escapeHtml(config.searchEngine || 'google')}`, 'info');
    appendOutput(`startup: ${config.startupAnim !== false ? 'on' : 'off'}`, 'info');
    appendOutput(`tasks: ${taskStats.active}/${taskStats.total}`, 'info');
  }

  function handle(words, original) {
    const sub = words[1];
    if (!sub) return show();
    if (sub === 'reset') {
      config = { ...storage.defaults.config };
      save();
      return appendOutput('config reset', 'success');
    }
    if (['user', 'host', 'distro'].includes(sub)) {
      const value = original.slice(original.toLowerCase().indexOf(sub) + sub.length).trim();
      if (!value) return appendOutput(`config ${sub} <value>`, 'error');
      config[sub] = value;
      save();
      return appendOutput(`${sub}: ${escapeHtml(value)}`, 'success');
    }
    if (sub === 'accent') {
      const value = words[2];
      if (!value || value === 'list') {
        appendOutput(`accent: ${escapeHtml(config.accent)}`, 'info');
        return appendOutput(Object.keys(THEME_COLORS).join(', '), 'info');
      }
      if (value === 'reset') {
        setAccent(storage.defaults.config.accent);
        return appendOutput('accent reset', 'success');
      }
      if (setAccent(value)) return appendOutput(`accent: ${escapeHtml(config.accent)}`, 'success');
      return appendOutput(`unknown accent: ${escapeHtml(value)}`, 'error');
    }
    if (sub === 'search') {
      const val = (words[2] || '').toLowerCase();
      if (val === 'google' || val === 'brave') {
        config.searchEngine = val;
        save();
        return appendOutput(`search: ${val}`, 'success');
      }
      return appendOutput(`search: ${escapeHtml(config.searchEngine || 'google')} (google|brave)`, 'info');
    }
    if (sub === 'startup') {
      const val = words[2];
      if (val === 'on' || val === 'off') {
        config.startupAnim = val === 'on';
        save();
        return appendOutput(`startup: ${val}`, 'success');
      }
      return appendOutput(`startup: ${config.startupAnim !== false ? 'on' : 'off'}`, 'info');
    }
    if (sub === 'storage') {
      return appendOutput(`<pre>${escapeHtml(storage.describe().join('\n'))}</pre>`, 'info');
    }
    if (sub === 'enable' || sub === 'disable') {
      const widgetName = words[2];
      if (!widgetName) return appendOutput(`config ${sub} <widget>`, 'error');
      if (widgetName === 'terminal') return appendOutput('locked', 'error');
      const visible = sub === 'enable';
      if (root.layout && root.layout.setWidgetVisible(widgetName, visible)) {
        return appendOutput(`${widgetName}: ${visible ? 'on' : 'off'}`, 'success');
      }
      return appendOutput(`unknown widget: ${escapeHtml(widgetName)}`, 'error');
    }
    appendOutput('unknown config option', 'error');
  }

  root.config = {
    init: apply,
    get: () => config,
    colors: () => ({ ...THEME_COLORS }),
    setAccent,
    apply,
    handle,
  };
})();
