(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml } = root.utils;
  const core = root.core;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-lazy-src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === '1') return resolve();
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', () => reject(new Error(`failed ${src}`)), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.dataset.lazySrc = src;
      script.onload = () => { script.dataset.loaded = '1'; resolve(); };
      script.onerror = () => {
        script.remove();
        reject(new Error(`failed ${src}`));
      };
      document.head.appendChild(script);
    });
  }

  function loadGameModule(game) {
    return loadScript('games/shared.js')
      .then(() => loadScript(`games/${game}.js`))
      .then(() => {
        if (typeof window.startGame !== 'function') throw new Error('game module missing');
      });
  }

  function launchGame(words) {
    const game = (words[1] || 'chicken').toLowerCase();
    const option = words[2] || 'medium';
    const allowed = ['chicken', 'snake', 'pacman', 'tetris'];
    if (!allowed.includes(game)) return core.appendOutput(`unknown game: ${escapeHtml(game)}. available: ${allowed.join(', ')}`, 'error');
    core.appendOutput(`launching ${escapeHtml(game)}${game === 'chicken' ? ` ${escapeHtml(option)}` : ''}...`, 'success');
    loadGameModule(game).then(() => {
      setTimeout(() => window.startGame(game, option), 160);
    }).catch(err => {
      const detail = err && err.message ? ` (${escapeHtml(err.message)})` : '';
      core.appendOutput(`failed to load game module${detail}.`, 'error');
    });
  }

  let snowLoadPromise = null;

  function ensureSnow(silent = false) {
    if (root.snow && root.snow.initialized) return Promise.resolve(root.snow);
    if (snowLoadPromise) return snowLoadPromise;
    snowLoadPromise = loadScript('snow/config.js')
      .then(() => Promise.all([
        loadScript('snow/weather.js'),
        loadScript('snow/terrain.js'),
        loadScript('snow/particles.js'),
        loadScript('snow/snowman.js'),
        loadScript('snow/physics.js'),
        loadScript('snow/audio.js'),
      ]))
      .then(() => loadScript('snow/engine.js'))
      .then(() => {
        if (!root.snow) throw new Error('snow engine missing');
        root.snow.init();
        return root.snow;
      })
      .catch(err => {
        snowLoadPromise = null;
        if (!silent) core.appendOutput('failed to load winter snow engine.', 'error');
        throw err;
      });
    return snowLoadPromise;
  }

  function handleSnow(words) {
    const sub = (words[1] || '').toLowerCase();
    if (sub === 'off' && (!root.snow || !root.snow.initialized)) {
      const cfg = storage.loadSnow();
      cfg.enabled = false;
      storage.saveSnow(cfg);
      return core.appendOutput('snow: off', 'info');
    }
    ensureSnow(false).then(snow => {
      if (['on', 'calm', 'breeze', 'strong', 'blizzard'].includes(sub) || !sub || (sub === 'toggle' && !snow.isEnabled())) {
        if (root.rain && root.rain.settings && root.rain.settings().enabled) {
          root.rain.setEnabled(false);
        }
      }
      snow.handle(words);
    }).catch(() => {});
  }

  function handleWidget(words) {
    const action = words[1] || 'list';
    const name = words[2];
    const widgets = root.layout && root.layout.widgets ? root.layout.widgets() : [];
    if (action === 'list') {
      const lines = widgets.map(widget => `${widget}: ${root.layout.isVisible(widget) ? 'on' : 'off'}`).join('\n');
      core.appendOutput(`<pre>${escapeHtml(lines)}</pre>`, 'info');
      return;
    }
    if (action === 'reset') {
      if (root.layout && root.layout.resetVisibility) root.layout.resetVisibility();
      core.appendOutput('widgets reset.', 'success');
      return;
    }
    if (!name || !widgets.includes(name)) {
      core.appendOutput(`widgets: ${escapeHtml(widgets.join(', '))}`, 'info');
      core.appendOutput('usage: /widget show|hide|toggle <name>', 'info');
      return;
    }
    if (action === 'show' || action === 'on') {
      root.layout.setWidgetVisible(name, true);
      core.appendOutput(`${name}: on`, 'success');
      return;
    }
    if (action === 'hide' || action === 'off') {
      root.layout.setWidgetVisible(name, false);
      core.appendOutput(`${name}: off`, 'success');
      return;
    }
    if (action === 'toggle') {
      root.layout.toggleWidget(name);
      core.appendOutput(`${name}: ${root.layout.isVisible(name) ? 'on' : 'off'}`, 'success');
      return;
    }
    core.appendOutput('usage: /widget list|show|hide|toggle|reset', 'info');
  }

  function handleCat(commandLine, words) {
    if (root.notes && root.notes.handleSub && root.notes.handleSub(words, commandLine)) return;
    const text = commandLine.replace(/^\/?(cat|notes?|n)\b/i, '').trim();
    if (!text) {
      if (root.notes && root.notes.openNew) root.notes.openNew();
      return;
    }
    if (root.notes && root.notes.add) {
      root.notes.add(text);
      core.appendOutput(`note: ${escapeHtml(text.slice(0, 40))}${text.length > 40 ? '...' : ''}`, 'success');
    }
  }

  function handleUndo() {
    const nt = root.notes && root.notes.lastDeletedAt ? root.notes.lastDeletedAt() : 0;
    const tt = root.todo && root.todo.lastDeletedAt ? root.todo.lastDeletedAt() : 0;
    if (!nt && !tt) return core.appendOutput('empty', 'info');
    if (nt >= tt) {
      const r = root.notes.undoDelete();
      return core.appendOutput(`restored note: ${escapeHtml(r.text.split('\n')[0].slice(0, 32))}`, 'success');
    }
    const r = root.todo.undoDelete();
    return core.appendOutput(`restored task: ${escapeHtml(r.text)}`, 'success');
  }

  function applyImportedData(data) {
    if (!data || typeof data !== 'object') return false;
    if (Array.isArray(data.notes)) storage.setJson(storage.keys.notes, data.notes);
    if (Array.isArray(data.todos)) storage.setJson(storage.keys.todos, data.todos);
    if (Array.isArray(data.todoGroups)) storage.setJson(storage.keys.todoGroups, data.todoGroups);
    if (Array.isArray(data.countdowns)) storage.setJson(storage.keys.countdowns, data.countdowns);
    if (Array.isArray(data.history)) storage.setJson(storage.keys.history, data.history.slice(0, 80));
    if (data.blurState && typeof data.blurState === 'object' && !Array.isArray(data.blurState)) storage.setJson(storage.keys.blurState, data.blurState);
    if (data.widgetVisibility && typeof data.widgetVisibility === 'object' && !Array.isArray(data.widgetVisibility)) storage.setJson(storage.keys.widgetVisibility, data.widgetVisibility);
    if (typeof data.factMode === 'string') storage.setRaw(storage.keys.factMode, data.factMode);
    if (typeof data.noteDraft === 'string') storage.setRaw(storage.keys.noteDraft, data.noteDraft);
    if (Array.isArray(data.chickenLeaderboard)) storage.setJson(storage.keys.leaderboard, data.chickenLeaderboard.slice(0, 10));
    if (data.snowSnapshot && typeof data.snowSnapshot === 'object') storage.setJson(storage.keys.snowSnapshot, data.snowSnapshot);
    if (data.shortcuts && typeof data.shortcuts === 'object') storage.setJson(storage.keys.userShortcuts, data.shortcuts);
    if (Array.isArray(data.disabledShortcuts)) storage.setJson(storage.keys.disabledShortcuts, data.disabledShortcuts);
    if (data.config && typeof data.config === 'object') storage.saveConfig({ ...storage.defaults.config, ...data.config });
    if (data.rain && typeof data.rain === 'object') storage.saveRain({ ...storage.defaults.rain, ...data.rain });
    if (data.snow && typeof data.snow === 'object') storage.saveSnow({ ...storage.defaults.snow, ...data.snow });
    return true;
  }

  function handleExport() {
    const data = {
      notes: root.notes ? root.notes.all() : [],
      todos: root.todo ? root.todo.all() : [],
      todoGroups: root.todo && root.todo.groups ? root.todo.groups() : storage.getJson(storage.keys.todoGroups, []),
      countdowns: root.countdown ? root.countdown.all() : [],
      history: storage.getJson(storage.keys.history, []),
      blurState: storage.getJson(storage.keys.blurState, {}),
      widgetVisibility: storage.getJson(storage.keys.widgetVisibility, {}),
      factMode: storage.getRaw(storage.keys.factMode) || 'mixed',
      noteDraft: storage.getRaw(storage.keys.noteDraft) || '',
      chickenLeaderboard: storage.getJson(storage.keys.leaderboard, []),
      snowSnapshot: storage.getJson(storage.keys.snowSnapshot, null),
      shortcuts: root.shortcuts ? root.shortcuts.user() : {},
      disabledShortcuts: root.shortcuts ? root.shortcuts.disabled() : [],
      config: root.config ? root.config.get() : {},
      rain: root.rain && root.rain.settings ? root.rain.settings() : storage.loadRain(),
      snow: storage.loadSnow(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tabos-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    core.appendOutput('exported tabos-backup.json', 'success');
  }

  function handleImport(commandLine) {
    const inline = commandLine.replace(/^\/?import\s*/i, '').trim();
    if (inline.startsWith('{')) {
      try {
        if (applyImportedData(JSON.parse(inline))) {
          core.appendOutput('imported', 'success');
          return setTimeout(() => location.reload(), 300);
        }
      } catch {
        return core.appendOutput('invalid json', 'error');
      }
    }
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.addEventListener('change', () => {
      const file = picker.files && picker.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          if (applyImportedData(JSON.parse(String(reader.result || '')))) {
            core.appendOutput('imported', 'success');
            setTimeout(() => location.reload(), 300);
          } else {
            core.appendOutput('invalid backup', 'error');
          }
        } catch {
          core.appendOutput('invalid json', 'error');
        }
      };
      reader.readAsText(file);
    });
    picker.click();
  }

  let pendingConfirm = null;

  function confirm(message, callback) {
    if (pendingConfirm) {
      core.appendOutput('answer the pending confirmation first.', 'error');
      return false;
    }
    pendingConfirm = { callback };
    core.dom.cmdInput.disabled = true;
    core.dom.cmdInput.placeholder = 'type Y/N...';
    core.appendOutput(message, 'info');
    setTimeout(() => { core.dom.cmdInput.disabled = false; core.dom.cmdInput.focus(); }, 50);
    return true;
  }

  function consumeConfirm(answer) {
    if (!pendingConfirm) return false;
    const callback = pendingConfirm.callback;
    pendingConfirm = null;
    core.dom.cmdInput.placeholder = '';
    if (answer === 'y' || answer === 'yes') callback();
    else core.appendOutput('cancelled.', 'info');
    return true;
  }

  function cancelConfirm() {
    if (!pendingConfirm) return false;
    pendingConfirm = null;
    core.dom.cmdInput.placeholder = '';
    core.appendOutput('cancelled.', 'info');
    return true;
  }

  function blurTargets() {
    return {
      notes: [document.getElementById('stickyPanel')].filter(Boolean),
      todo: [document.getElementById('todoPanel')].filter(Boolean),
      terminal: [document.getElementById('output')].filter(Boolean),
      facts: [document.getElementById('factBar')].filter(Boolean),
    };
  }

  function setBlurred(key, on) {
    if (key === 'notes' && root.notes && root.notes.setBlurred) {
      root.notes.setBlurred(on);
      return;
    }
    (blurTargets()[key] || []).forEach(el => el.classList.toggle('blurred', on));
  }

  function saveBlurState() {
    const state = {};
    Object.entries(blurTargets()).forEach(([key, group]) => {
      state[key] = group.some(el => el.classList.contains('blurred'));
    });
    storage.setJson(storage.keys.blurState, state);
  }

  function restoreBlurState() {
    const state = storage.getJson(storage.keys.blurState, {});
    Object.entries(state).forEach(([key, blurred]) => {
      setBlurred(key, !!blurred);
    });
  }

  function handleBlur(words) {
    const sub = words[1];
    const action = words[2];
    const targets = blurTargets();

    if (!sub) {
      const allBlurred = Object.values(targets).every(group => group.length && group.every(el => el.classList.contains('blurred')));
      Object.keys(targets).forEach(key => setBlurred(key, !allBlurred));
      saveBlurState();
      core.appendOutput(allBlurred ? 'blur disabled.' : 'blur enabled.', 'success');
      return;
    }
    if (sub === 'all' && action === 'off') {
      Object.keys(targets).forEach(key => setBlurred(key, false));
      saveBlurState();
      core.appendOutput('all blur disabled.', 'success');
      return;
    }
    if (targets[sub]) {
      const on = action !== 'off';
      setBlurred(sub, on);
      saveBlurState();
      core.appendOutput(`${sub} blur ${on ? 'enabled' : 'disabled'}.`, 'success');
      return;
    }
    core.appendOutput('usage: /blur [notes|todo|terminal|facts] [on|off]', 'error');
  }

  function handleReset() {
    confirm('erase all data? (Y/N)', () => {
      core.appendOutput('resetting...', 'error');
      setTimeout(() => {
        Object.values(storage.keys).forEach(k => localStorage.removeItem(k));
        try { sessionStorage.removeItem('tabosBooted'); } catch {}
        location.reload();
      }, 450);
    });
  }

  root.terminalData = {
    loadScript,
    launchGame,
    ensureSnow,
    handleSnow,
    handleWidget,
    handleCat,
    handleUndo,
    handleExport,
    handleImport,
    handleBlur,
    handleReset,
    restoreBlurState,
    confirm,
    consumeConfirm,
    cancelConfirm,
    hasPendingConfirm: () => !!pendingConfirm,
  };
})();
