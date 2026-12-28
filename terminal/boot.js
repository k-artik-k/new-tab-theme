(function () {
  const root = window.TabOS;
  const { dom, state } = root.core;

  function positionAutocomplete() {
    if (!dom.autocomplete.classList.contains('show')) return;
    const anchor = dom.cmdInput.closest('.input-line') || dom.cmdInput;
    const rect = anchor.getBoundingClientRect();
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    dom.autocomplete.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - 260))}px`;
    dom.autocomplete.style.minWidth = `${Math.min(340, Math.max(240, rect.width))}px`;
    // Open below if above would clip near the top of the screen; otherwise open above cleanly
    if (spaceBelow >= 150 || spaceBelow >= spaceAbove) {
      dom.autocomplete.style.top = `${rect.bottom + gap}px`;
      dom.autocomplete.style.bottom = 'auto';
      dom.autocomplete.style.maxHeight = `${Math.max(80, Math.min(220, spaceBelow))}px`;
    } else {
      dom.autocomplete.style.bottom = `${window.innerHeight - rect.top + gap}px`;
      dom.autocomplete.style.top = 'auto';
      dom.autocomplete.style.maxHeight = `${Math.max(80, Math.min(220, spaceAbove))}px`;
    }
  }

  function showAutocomplete(items, withSlash) {
    state.activeCompletion = 0;
    dom.autocomplete.dataset.slash = withSlash ? '1' : '0';
    dom.autocomplete.innerHTML = items.map(([key, value], i) =>
      `<div class="ac-item ${i === 0 ? 'active' : ''}" data-key="${root.utils.escapeHtml(key)}">
        <span>${withSlash ? '/' : ''}${root.utils.escapeHtml(key)}</span><span class="ac-desc">${root.utils.escapeHtml(value.desc)}</span>
      </div>`
    ).join('');
    dom.autocomplete.classList.add('show');
    positionAutocomplete();
    dom.autocomplete.querySelectorAll('.ac-item').forEach(item => {
      item.addEventListener('click', () => {
        const prefix = dom.autocomplete.dataset.slash === '1' ? '/' : '';
        const clean = item.dataset.key.replace(/\s*(<[^>]+>|\[[^\]]+\]).*$/, '');
        dom.cmdInput.value = `${prefix}${clean} `;
        hideAutocomplete();
        dom.cmdInput.focus();
      });
    });
  }

  function hideAutocomplete() {
    dom.autocomplete.classList.remove('show');
    state.activeCompletion = -1;
  }

  function moveAutocomplete(dir) {
    const items = dom.autocomplete.querySelectorAll('.ac-item');
    if (!items.length) return;
    items[Math.max(state.activeCompletion, 0)].classList.remove('active');
    state.activeCompletion = (state.activeCompletion + dir + items.length) % items.length;
    items[state.activeCompletion].classList.add('active');
    if (items[state.activeCompletion].scrollIntoView) {
      items[state.activeCompletion].scrollIntoView({ block: 'nearest' });
    }
  }

  function acceptAutocomplete() {
    const items = dom.autocomplete.querySelectorAll('.ac-item');
    if (!items.length) return;
    const prefix = dom.autocomplete.dataset.slash === '1' ? '/' : '';
    const key = items[Math.max(state.activeCompletion, 0)].dataset.key;
    const insert = key.replace(/\s*(<[^>]+>|\[[^\]]+\]).*$/, '');
    dom.cmdInput.value = `${prefix}${insert}${insert.endsWith(' ') ? '' : ' '}`;
    hideAutocomplete();
  }

  let historyDraft = '';

  function bindInput() {
    dom.cmdInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        hideAutocomplete();
        historyDraft = '';
        root.commands.handle(dom.cmdInput.value);
        dom.cmdInput.value = '';
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (dom.autocomplete.classList.contains('show')) return moveAutocomplete(-1);
        if (state.historyIndex < state.history.length - 1) {
          if (state.historyIndex === -1) historyDraft = dom.cmdInput.value;
          state.historyIndex++;
          dom.cmdInput.value = state.history[state.historyIndex];
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (dom.autocomplete.classList.contains('show')) return moveAutocomplete(1);
        if (state.historyIndex > 0) {
          state.historyIndex--;
          dom.cmdInput.value = state.history[state.historyIndex];
        } else {
          state.historyIndex = -1;
          dom.cmdInput.value = historyDraft;
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        acceptAutocomplete();
      } else if (e.key === 'Escape') {
        hideAutocomplete();
        if (root.commands.cancelConfirm && root.commands.cancelConfirm()) {
          historyDraft = '';
          dom.cmdInput.value = '';
        }
      }
    });

    dom.cmdInput.addEventListener('input', () => {
      const value = dom.cmdInput.value;
      const trimmed = value.trimStart();
      if (!trimmed || (trimmed.startsWith('/') && trimmed.length < 2) || trimmed.startsWith('+ ')) {
        return hideAutocomplete();
      }
      const withSlash = trimmed.startsWith('/');
      const query = withSlash ? trimmed.slice(1) : trimmed;
      if (query.length >= 1 && query.split(/\s+/).length <= 2) {
        const matches = root.commands.completions(query);
        if (matches.length) showAutocomplete(matches, withSlash);
        else hideAutocomplete();
      } else {
        hideAutocomplete();
      }
    });

    document.addEventListener('keydown', e => {
      if (root.games && root.games.runtime && root.games.runtime.state !== 'idle') return;
      const noteEditor = document.getElementById('noteEditor');
      const todoInput = document.getElementById('todoInput');
      const groupInput = document.getElementById('groupInput');
      const noteSearch = document.getElementById('noteSearch');
      if (e.target === noteEditor || e.target === todoInput || e.target === groupInput || e.target === noteSearch) return;
      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1) dom.cmdInput.focus();
    });

    // Tap-outside-to-close autocomplete & keep anchored on resize/scroll
    document.addEventListener('pointerdown', e => {
      if (!dom.autocomplete.contains(e.target) && e.target !== dom.cmdInput) {
        hideAutocomplete();
      }
    });
    window.addEventListener('resize', positionAutocomplete);
    dom.terminalBody.addEventListener('scroll', positionAutocomplete, { passive: true });
  }

  function boot() {
    root.core.init();
    root.config.init();
    root.layout.init();
    root.facts.init();
    root.rain.init();
    root.notes.init();
    root.todo.init();
    root.countdown.init();
    root.commands.init();
    bindInput();

    // Auto-load snow engine only if user left it enabled
    if (root.storage.loadSnow().enabled) {
      if (root.rain && root.rain.settings && root.rain.settings().enabled) {
        root.rain.setEnabled(false);
      }
      root.commands.ensureSnow(true).then(snow => snow.setEnabled(true)).catch(() => {});
    }

    const config = root.config.get();
    let alreadyBooted = false;
    try { alreadyBooted = sessionStorage.getItem('tabosBooted') === '1'; } catch {}
    const reduced = root.utils.prefersReducedMotion && root.utils.prefersReducedMotion();
    if (config.startupAnim !== false && !alreadyBooted && !reduced) {
      try { sessionStorage.setItem('tabosBooted', '1'); } catch {}
      runStartupAnimation();
    } else {
      dom.cmdInput.focus();
    }
  }

  function runStartupAnimation() {
    const termWindow = document.querySelector('.terminal-window');
    const output = root.core.dom.output;
    const promptEl = document.querySelector('.prompt');
    if (termWindow) termWindow.classList.add('startup-flicker');

    // Hide prompt during boot, show with typing effect after
    if (promptEl) promptEl.style.visibility = 'hidden';

    let skipped = false;
    const timers = [];

    function finishBoot() {
      if (skipped) return;
      skipped = true;
      timers.forEach(t => clearTimeout(t));
      output.innerHTML = '';
      if (termWindow) termWindow.classList.remove('startup-flicker');
      root.core.appendOutput(`welcome, ${root.utils.escapeHtml(root.config.get().user)}.`, 'success');
      if (promptEl) promptEl.style.visibility = 'visible';
    }

    // Skip on first keypress
    document.addEventListener('keydown', finishBoot, { once: true });

    const bootLines = [
      { text: 'BIOS v3.7.1 ................... OK', delay: 80 },
      { text: 'Memory check .................. 640K OK', delay: 180 },
      { text: 'Loading kernel modules ........ done', delay: 300 },
      { text: 'Mounting /dev/brain ........... OK', delay: 420 },
      { text: 'Initializing display server ... OK', delay: 520 },
    ];

    bootLines.forEach(({ text, delay }) => {
      timers.push(setTimeout(() => {
        if (skipped) return;
        root.core.appendOutput(root.utils.escapeHtml(text), 'boot-line');
      }, delay));
    });

    const barDelay = 650;
    const barSteps = 20;
    const barInterval = 40;
    timers.push(setTimeout(() => {
      if (skipped) return;
      const barEl = document.createElement('div');
      barEl.className = 'out-line boot-bar';
      output.appendChild(barEl);
      let step = 0;
      const barTimer = setInterval(() => {
        if (skipped) { clearInterval(barTimer); return; }
        step++;
        const filled = '█'.repeat(step);
        const empty = '░'.repeat(barSteps - step);
        const pct = Math.round((step / barSteps) * 100);
        barEl.textContent = `[${filled}${empty}] ${pct}%`;
        if (step >= barSteps) {
          clearInterval(barTimer);
          timers.push(setTimeout(() => {
            if (skipped) return;
            root.core.appendOutput('Starting terminal service ... ready', 'boot-line');
            timers.push(setTimeout(finishBoot, 400));
          }, 100));
        }
      }, barInterval);
    }, barDelay));
  }

  boot();
})();
