(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml, formatDate, parseLocalDate, parseDurationOrTime } = root.utils;
  const { appendOutput } = root.core;

  const panel = document.getElementById('countdownPanel');
  const listEl = document.getElementById('countdownList');
  let tickTimer = null;

  function makeId() {
    return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  function normalize(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const label = String(entry.label || '').trim().slice(0, 32);
    if (!label) return null;
    // New timestamp format (supports minutes, hours, clock times, and dates)
    if (typeof entry.targetTs === 'number' && Number.isFinite(entry.targetTs)) {
      return {
        id: entry.id || makeId(),
        label,
        targetTs: entry.targetTs,
        kind: entry.kind === 'timer' ? 'timer' : 'date',
        date: typeof entry.date === 'string' ? entry.date : null,
      };
    }
    // Migrate legacy { date: 'DD-MM-YYYY' } entries
    if (typeof entry.date === 'string') {
      const d = parseLocalDate(entry.date);
      if (d) {
        return { id: entry.id || makeId(), label, targetTs: d.getTime(), kind: 'date', date: entry.date };
      }
    }
    return null;
  }

  let items = storage.getJson(storage.keys.countdowns, []).map(normalize).filter(Boolean);
  const notifiedDone = new Set(items.filter(it => it.kind === 'timer' && remainingMs(it) <= 0).map(it => it.id));

  function playDoneChime() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || document.hidden) return;
    try {
      const ctx = new AC();
      if (ctx.state !== 'running') { ctx.close().catch(() => {}); return; }
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.04, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
      setTimeout(() => ctx.close().catch(() => {}), 500);
    } catch {}
  }

  function save() {
    storage.setJson(storage.keys.countdowns, items);
  }

  function remainingMs(item) {
    if (item.kind === 'date') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(item.targetTs);
      target.setHours(0, 0, 0, 0);
      return target.getTime() - today.getTime();
    }
    return item.targetTs - Date.now();
  }

  function sortedItems() {
    return items.slice().sort((a, b) => remainingMs(a) - remainingMs(b));
  }

  function formatRemaining(item) {
    const ms = remainingMs(item);
    if (item.kind === 'date') {
      const days = Math.round(ms / 86400000);
      if (days === 0) return { text: 'today', cls: 'today' };
      if (days < 0) return { text: `${days}d`, cls: 'overdue' };
      return { text: `${days}d`, cls: days <= 3 ? 'soon' : '' };
    }
    if (ms <= 0) return { text: 'done', cls: 'done' };
    const totalSec = Math.ceil(ms / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (d > 0) return { text: `${d}d ${h}h`, cls: d <= 1 ? 'soon' : '' };
    if (h > 0) return { text: `${h}h ${String(m).padStart(2, '0')}m`, cls: totalSec <= 3600 ? 'soon' : '' };
    return {
      text: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
      cls: totalSec <= 60 ? 'soon' : '',
    };
  }

  function syncTicker() {
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = null;
    const needsTick = !document.hidden && items.some(it => it.kind === 'timer' && remainingMs(it) > -1000);
    if (needsTick) tickTimer = setInterval(render, 1000);
  }

  function render() {
    if (!panel || !listEl) return;
    const view = sortedItems();
    if (!view.length) {
      panel.style.display = 'none';
      listEl.innerHTML = '';
      syncTicker();
      return;
    }
    panel.style.display = '';
    listEl.innerHTML = '';
    view.forEach(item => {
      const rem = formatRemaining(item);
      if (rem.cls === 'done' && !notifiedDone.has(item.id)) {
        notifiedDone.add(item.id);
        playDoneChime();
      }
      const row = document.createElement('div');
      row.className = `cd-row${rem.cls === 'done' ? ' is-done' : ''}`;
      row.title = item.kind === 'date'
        ? (item.date || formatDate(new Date(item.targetTs)))
        : new Date(item.targetTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const label = document.createElement('span');
      label.className = 'cd-label';
      label.textContent = item.label;

      const time = document.createElement('span');
      time.className = `cd-days${rem.cls ? ` ${rem.cls}` : ''}`;
      time.textContent = rem.text;

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'cd-del';
      del.title = 'Remove';
      del.textContent = 'x';
      del.addEventListener('click', e => {
        e.stopPropagation();
        items = items.filter(x => x.id !== item.id);
        save();
        render();
      });

      // One-click dismiss on finished timers
      if (rem.cls === 'done') {
        row.addEventListener('click', () => {
          items = items.filter(x => x.id !== item.id);
          save();
          render();
        });
      }

      row.append(label, time, del);
      listEl.appendChild(row);
    });
    syncTicker();
  }

  function add(label, specRaw) {
    const cleanLabel = String(label || '').trim().slice(0, 32);
    const parsed = parseDurationOrTime(specRaw);
    if (!cleanLabel || !parsed) return null;
    const entry = {
      id: makeId(),
      label: cleanLabel,
      targetTs: parsed.targetTs,
      kind: parsed.kind,
      date: parsed.date || null,
    };
    items.push(entry);
    save();
    render();
    return entry;
  }

  function handle(words, original) {
    const sub = (words[1] || '').toLowerCase();
    const view = sortedItems();

    if (!sub || sub === 'ls' || sub === 'list') {
      if (!view.length) return appendOutput('usage: cd &lt;name&gt; &lt;5m|1h30m|18:30|tmr|25-12&gt;', 'info');
      const lines = view.map((it, i) => `${i + 1}. ${it.label}  ${formatRemaining(it).text}`).join('\n');
      appendOutput(`<pre>${escapeHtml(lines)}</pre>`, 'info');
      return;
    }

    if (sub === 'del' || sub === 'rm' || sub === 'remove') {
      const idx = Number(words[2]) - 1;
      const target = view[idx];
      if (!target) return appendOutput('usage: cd del &lt;n&gt;', 'error');
      items = items.filter(x => x.id !== target.id);
      save();
      render();
      appendOutput(`removed: ${escapeHtml(target.label)}`, 'success');
      return;
    }

    if (sub === 'clear') {
      items = [];
      save();
      render();
      appendOutput('countdowns cleared.', 'success');
      return;
    }

    const parts = original.trim().split(/\s+/).filter(Boolean);
    const startIdx = sub === 'add' ? 2 : 1;
    const argParts = parts.slice(startIdx);
    if (argParts.length < 2) return appendOutput('usage: cd &lt;name&gt; &lt;5m|1h30m|18:30|25-12&gt;', 'error');
    const specToken = argParts[argParts.length - 1];
    const label = argParts.slice(0, -1).join(' ');
    const added = add(label, specToken);
    if (!added) return appendOutput('invalid time/date. try 5m, 1h30m, 18:30, tmr, fri, 25-12', 'error');
    appendOutput(`${escapeHtml(added.label)}: ${formatRemaining(added).text}`, 'success');
  }

  function init() {
    render();
    document.addEventListener('visibilitychange', () => {
      render();
      syncTicker();
    });
  }

  root.countdown = {
    init,
    render,
    handle,
    add,
    all: () => items.slice(),
  };
})();
