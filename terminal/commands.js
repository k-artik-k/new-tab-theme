(function () {
  const root = window.TabOS = window.TabOS || {};
  const { escapeHtml, tryMath } = root.utils;
  const core = root.core;
  const { aliases: ALIAS_MAP, catalog, showHelp } = root.helpData;
  const data = root.terminalData;
  const allShortcuts = () => root.shortcuts.all();

  function showHistory() {
    if (!core.state.history.length) return core.appendOutput('no history yet.', 'info');
    const lines = core.state.history.slice(0, 20).map((cmd, i) => `${i + 1}. ${cmd}`).join('\n');
    core.appendOutput(`<pre>${escapeHtml(lines)}</pre>`, 'info');
  }

  function chatGptPromptUrl(prompt) {
    const params = new URLSearchParams();
    params.set('q', prompt);
    return `https://chatgpt.com/?${params.toString()}`;
  }

  function levenshtein(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 99;
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
    }
    return prev[b.length];
  }

  function searchUrl(query, engineOverride) {
    const engine = engineOverride || (root.config && root.config.get ? root.config.get().searchEngine : 'google') || 'google';
    if (engine === 'brave') {
      return { url: `https://search.brave.com/search?q=${encodeURIComponent(query)}`, label: `Brave: "${query}"` };
    }
    return { url: `https://www.google.com/search?q=${encodeURIComponent(query)}`, label: `search: "${query}"` };
  }

  const KNOWN_COMMANDS = ['help', 'clear', 'cls', 'time', 'history', 'widget', 'widgets', 'config',
    'shortcut', 'shortcuts', 'rain', 'snow', 'fact', 'todo', 'countdown', 'game', 'blur', 'reset', 'cat', 'export', 'import', 'undo',
    'accent', 'done', 'undone',
    'sudo', 'exit', 'hello', 'hi', 'coffee', '42',
    'yt', 'gpt', 'claude', 'rd', 'g', 'brave',
    ...Object.keys(ALIAS_MAP)];

  function suggestCommand(word) {
    if (!word || word.length < 2) return null;
    const candidates = [...new Set([...KNOWN_COMMANDS, ...Object.keys(allShortcuts())])];
    let best = null;
    let bestDist = 3;
    for (const c of candidates) {
      const d = levenshtein(word, c);
      if (d > 0 && d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  let coffeeOrigAccent = null;
  let coffeeTimer = null;

  const ZERO_ARG_COMMANDS = new Set(['clear', 'cls', 'c', 'hello', 'hi', '42', 'sudo', 'coffee', 'exit']);

  function handleSlash(commandLine) {
    const lowerLine = commandLine.toLowerCase().trim();
    const words = lowerLine.split(/\s+/).filter(Boolean);
    const rawBase = words[0] || '';
    const base = ALIAS_MAP[rawBase] || rawBase;
    const originalWords = commandLine.split(/\s+/).filter(Boolean);
    const normalizedWords = [base, ...words.slice(1)];

    if (base === 'help') return showHelp(words[1]);
    if (base === 'clear' || base === 'cls') {
      core.dom.output.innerHTML = '';
      return;
    }
    if (base === 'time') return core.appendOutput(escapeHtml(core.dom.clock.textContent), 'info');
    if (base === 'history') return showHistory();

    if (base === 'accent') return root.config.handle(['config', 'accent', ...words.slice(1)], `config accent ${words.slice(1).join(' ')}`);
    if (base === 'done' || base === 'undone') {
      const verb = base === 'undone' ? 'undo' : 'done';
      return root.todo.handle(['todo', verb, words[1]], `todo ${verb} ${words[1] || ''}`);
    }

    if (base === 'widget' || base === 'widgets') return data.handleWidget(normalizedWords);
    if (base === 'config') return root.config.handle(normalizedWords, commandLine);
    if (base === 'shortcut' || base === 'shortcuts') return root.shortcuts.handle(normalizedWords, commandLine);
    if (base === 'rain') {
      const sub = words[1];
      if ((sub === 'on' || sub === 'mist' || sub === 'calm' || sub === 'storm' || sub === 'light' || sub === 'heavy' || (sub === 'toggle' && !root.rain.settings().enabled)) && root.snow && root.snow.isEnabled && root.snow.isEnabled()) {
        root.snow.setEnabled(false);
      }
      return root.rain.handle(normalizedWords);
    }
    if (base === 'snow') return data.handleSnow(normalizedWords);
    if (base === 'fact') return root.facts.handle(normalizedWords);
    if (base === 'todo') return root.todo.handle(normalizedWords, commandLine);
    if (base === 'countdown') return root.countdown.handle(normalizedWords, commandLine);
    if (base === 'game') return data.launchGame(normalizedWords);
    if (base === 'blur') return data.handleBlur(normalizedWords);
    if (base === 'reset') return data.handleReset();
    if (base === 'cat') return data.handleCat(commandLine, normalizedWords);
    if (base === 'undo') return data.handleUndo();
    if (base === 'export') return data.handleExport();
    if (base === 'import') return data.handleImport(commandLine);

    if (base === 'yt' && originalWords.length > 1) {
      const q = commandLine.replace(/^\/?\S+\s+/, '').trim();
      return core.routeTo(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, `YouTube: "${q}"`);
    }
    if (base === 'gpt' && originalWords.length > 1) {
      const q = commandLine.replace(/^\/?\S+\s+/, '').trim();
      return core.routeTo(chatGptPromptUrl(q), `ChatGPT: "${q}"`);
    }
    if (base === 'claude' && originalWords.length > 1) {
      const q = commandLine.replace(/^\/?\S+\s+/, '').trim();
      return core.routeTo(`https://claude.ai/new?q=${encodeURIComponent(q)}`, `Claude: "${q}"`);
    }
    if (base === 'rd' && originalWords.length > 1) {
      const sub = commandLine.replace(/^\/?\S+\s+/, '').trim().replace(/^r\//i, '');
      return core.routeTo(`https://www.reddit.com/r/${encodeURIComponent(sub)}`, `Reddit: r/${sub}`);
    }
    if (base === 'brave' && originalWords.length > 1) {
      const q = commandLine.replace(/^\/?\S+\s+/, '').trim();
      const s = searchUrl(q, 'brave');
      return core.routeTo(s.url, s.label);
    }
    if (base === 'g' && originalWords.length > 1) {
      const q = commandLine.replace(/^\/?\S+\s+/, '').trim();
      const s = searchUrl(q, rawBase === 's' ? undefined : 'google');
      return core.routeTo(s.url, s.label);
    }

    if (base === 'sudo') return core.appendOutput('nice try. you\'re not root here.', 'error');
    if (base === 'exit') {
      core.appendOutput('there is no escape.', 'error');
      const v = document.createElement('div');
      v.className = 'void-overlay';
      v.innerHTML = '<span class="void-text">...</span>';
      document.body.appendChild(v);
      setTimeout(() => v.remove(), 2500);
      return;
    }
    if (base === 'hello' || base === 'hi') {
      const greetings = ['hey there! 👋', 'hello, human.', 'sup.', 'greetings, traveler.', 'yo.', '*waves*'];
      return core.appendOutput(greetings[Math.floor(Math.random() * greetings.length)], 'success');
    }
    if (base === 'coffee') {
      core.appendOutput('brewing... ☕', 'success');
      if (coffeeOrigAccent === null) {
        coffeeOrigAccent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      }
      document.documentElement.style.setProperty('--accent', '#6f4e37');
      clearTimeout(coffeeTimer);
      coffeeTimer = setTimeout(() => {
        if (coffeeOrigAccent !== null) {
          document.documentElement.style.setProperty('--accent', coffeeOrigAccent);
          coffeeOrigAccent = null;
        }
      }, 1500);
      return;
    }
    if (base === '42') return core.appendOutput('the answer to life, the universe, and everything.', 'info');
    if (lowerLine === 'rm -rf /' || lowerLine === 'rm -rf') {
      core.appendOutput('deleting system files...', 'error');
      if (root.utils.prefersReducedMotion && root.utils.prefersReducedMotion()) {
        return core.appendOutput('just kidding. nice try though.', 'success');
      }
      document.body.style.transition = 'transform 0.05s';
      let shakes = 0;
      const shakeIv = setInterval(() => {
        document.body.style.transform = `translateX(${(Math.random() - 0.5) * 8}px)`;
        shakes++;
        if (shakes > 14) { clearInterval(shakeIv); document.body.style.transform = ''; core.appendOutput('just kidding. nice try though.', 'success'); }
      }, 40);
      return;
    }

    const shortcuts = allShortcuts();
    if (shortcuts[lowerLine]) {
      const url = shortcuts[lowerLine].url;
      if (!/^https?:\/\//i.test(url)) {
        core.appendOutput(`blocked: unsafe URL scheme in shortcut /${escapeHtml(lowerLine)}`, 'error');
        return;
      }
      core.appendOutput(`open: ${escapeHtml(shortcuts[lowerLine].desc)}`, 'success');
      setTimeout(() => { window.location.href = url; }, 160);
      return;
    }

    const suggestion = suggestCommand(rawBase);
    core.appendOutput(
      suggestion
        ? `unknown: ${escapeHtml(lowerLine)} · try <span style="color:var(--cyan)">${escapeHtml(suggestion)}</span>`
        : `unknown: ${escapeHtml(lowerLine)} · ?`,
      'warn'
    );
  }

  function handle(raw) {
    const command = raw.trim();
    if (!command) return;

    if (data.hasPendingConfirm()) {
      core.echoCommand(command);
      return data.consumeConfirm(command.trim().toLowerCase());
    }

    // Shortest task add: "+ buy milk ! @tmr" (space required so "+5" stays math)
    if (/^\+\s+\S/.test(command)) {
      core.saveHistory(command);
      core.echoCommand(command);
      const taskText = command.replace(/^\+\s+/, '');
      return root.todo.handle(['todo', 'add', ...taskText.split(/\s+/)], `todo add ${taskText}`);
    }

    const cmdFirstWord = command.replace(/^\//, '').split(/\s+/)[0].toLowerCase();
    const isKnownCmd = KNOWN_COMMANDS.includes(cmdFirstWord) || allShortcuts()[cmdFirstWord] || /^g:\s*/i.test(command) || command === '?';
    if (isKnownCmd) core.saveHistory(command);
    core.echoCommand(command);

    if (command === '?') return showHelp();
    if (command.startsWith('/')) return handleSlash(command.slice(1).trim());

    if (/^g:\s*/i.test(command)) {
      const q = command.replace(/^g:\s*/i, '').trim();
      if (q) return core.routeTo(`https://www.google.com/search?q=${encodeURIComponent(q)}`, `search: "${q}"`);
      return core.appendOutput('usage: g: <query>', 'error');
    }

    const conv = root.utils.tryConvert ? root.utils.tryConvert(command) : null;
    if (conv !== null) return core.appendOutput(`= ${escapeHtml(conv)}`, 'info');
    const math = tryMath(command);
    if (math !== null) return core.appendOutput(`= ${math}`, 'info');

    const lowerCmd = command.toLowerCase().trim();
    const parts = lowerCmd.split(/\s+/);
    const firstWord = parts[0];
    const isZeroArgMatch = ZERO_ARG_COMMANDS.has(firstWord) && parts.length === 1;
    const isMultiArgCmd = KNOWN_COMMANDS.includes(firstWord) && !ZERO_ARG_COMMANDS.has(firstWord);
    if (isZeroArgMatch || isMultiArgCmd || lowerCmd === 'rm -rf /' || lowerCmd === 'rm -rf') {
      return handleSlash(command);
    }

    const shortcuts = allShortcuts();
    if (shortcuts[lowerCmd]) {
      const url = shortcuts[lowerCmd].url;
      if (!/^https?:\/\//i.test(url)) {
        core.appendOutput('blocked: unsafe URL scheme.', 'error');
        return;
      }
      core.appendOutput(`open: ${escapeHtml(shortcuts[lowerCmd].desc)}`, 'success');
      setTimeout(() => { window.location.href = url; }, 160);
      return;
    }

    const suggestion = suggestCommand(firstWord);
    const wordCount = command.split(/\s+/).filter(Boolean).length;
    // Prefer tight 1-edit typo hints over hijacking single-word typos to web search
    if (wordCount === 1 && suggestion && levenshtein(firstWord, suggestion) === 1) {
      return core.appendOutput(`unknown: ${escapeHtml(command)} · try <span style="color:var(--cyan)">${escapeHtml(suggestion)}</span>`, 'warn');
    }

    // Auto-search real queries (rejects random gibberish/greetings)
    if (root.utils.looksLikeQuery && root.utils.looksLikeQuery(command)) {
      const s = searchUrl(command);
      return core.routeTo(s.url, s.label);
    }

    core.appendOutput(
      suggestion
        ? `unknown: ${escapeHtml(command)} · try <span style="color:var(--cyan)">${escapeHtml(suggestion)}</span>`
        : `unknown: ${escapeHtml(command)} · ?`,
      'warn'
    );
  }

  function patternMatches(pattern, query) {
    const p = pattern.toLowerCase().split(/\s+/);
    const q = query.toLowerCase().split(/\s+/);
    for (let i = 0; i < q.length; i++) {
      if (!p[i]) {
        const last = p[p.length - 1] || '';
        return last.startsWith('<') || last.startsWith('[') || last.includes('|');
      }
      if (p[i].startsWith('<') || p[i].includes('|') || p[i].startsWith('[')) {
        if (i === p.length - 1) return true;
        continue;
      }
      if (!p[i].startsWith(q[i])) return false;
    }
    return true;
  }

  function completions(query) {
    const q = query.replace(/^\//, '').toLowerCase();
    if (!q || /^[\d\s+\-*/().%^]+$/.test(q)) return [];
    const parts = q.split(/\s+/);
    const expanded = ALIAS_MAP[parts[0]] ? [ALIAS_MAP[parts[0]], ...parts.slice(1)].join(' ') : q;
    const entries = catalog
      .filter(([usage]) => patternMatches(usage, q) || patternMatches(usage, expanded))
      .map(([usage, desc]) => [usage, { desc }]);
    const shortcutMatches = Object.entries(allShortcuts())
      .filter(([key]) => key.startsWith(q))
      .map(([key, value]) => [key, { desc: value.desc }]);
    const seen = new Set();
    return [...entries, ...shortcutMatches].filter(([k]) => {
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 12);
  }

  function init() {
    root.core.dom.cmdInput.focus();
    data.restoreBlurState();
    if (root.config && root.config.apply) root.config.apply();
  }

  root.commands = {
    init,
    handle,
    completions,
    showHelp,
    confirm: data.confirm,
    cancelConfirm: data.cancelConfirm,
    ensureSnow: data.ensureSnow,
  };
})();
