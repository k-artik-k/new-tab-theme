(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml, parseDateValue, parseLocalDate } = root.utils;
  const { appendOutput } = root.core;

  const panel = document.getElementById('countdownPanel');
  const listEl = document.getElementById('countdownList');

  function makeId() {
    return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  function normalize(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const label = String(entry.label || '').trim().slice(0, 32);
    const date = typeof entry.date === 'string' && parseLocalDate(entry.date) ? entry.date : null;
    if (!label || !date) return null;
    return { id: entry.id || makeId(), label, date };
  }

  let items = storage.getJson(storage.keys.countdowns, []).map(normalize).filter(Boolean);

  function save() {
    storage.setJson(storage.keys.countdowns, items);
  }

  function daysLeft(dateStr) {
    const target = parseLocalDate(dateStr);
    if (!target) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today) / 86400000);
  }

  function sortedItems() {
    return items.slice().sort((a, b) => daysLeft(a.date) - daysLeft(b.date));
  }

  function formatRemaining(days) {
    if (days === 0) return { text: 'today', cls: 'today' };
    if (days < 0) return { text: `${days}d`, cls: 'overdue' };
    return { text: `${days}d`, cls: days <= 3 ? 'soon' : '' };
  }

  function render() {
    if (!panel || !listEl) return;
    const view = sortedItems();
    if (!view.length) {
      panel.style.display = 'none';
      listEl.innerHTML = '';
      return;
    }
    panel.style.display = '';
    listEl.innerHTML = '';
    view.forEach(item => {
      const rem = formatRemaining(daysLeft(item.date));
      const row = document.createElement('div');
      row.className = 'cd-row';
      row.title = item.date;

      const label = document.createElement('span');
      label.className = 'cd-label';
      label.textContent = item.label;

      const days = document.createElement('span');
      days.className = `cd-days${rem.cls ? ` ${rem.cls}` : ''}`;
      days.textContent = rem.text;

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

      row.append(label, days, del);
      listEl.appendChild(row);
    });
  }

  function add(label, dateRaw) {
    const cleanLabel = String(label || '').trim().slice(0, 32);
    const parsed = parseDateValue(dateRaw);
    if (!cleanLabel || !parsed) return null;
    const entry = { id: makeId(), label: cleanLabel, date: parsed };
    items.push(entry);
    save();
    render();
    return entry;
  }

  function handle(words, original) {
    const sub = (words[1] || '').toLowerCase();
    const view = sortedItems();

    if (!sub || sub === 'ls' || sub === 'list') {
      if (!view.length) return appendOutput('usage: cd &lt;name&gt; &lt;date&gt; (e.g. cd exam +10d)', 'info');
      const lines = view.map((it, i) => {
        const rem = formatRemaining(daysLeft(it.date)).text;
        return `${i + 1}. ${it.label}  ${rem}  (${it.date})`;
      }).join('\n');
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
    if (argParts.length < 2) return appendOutput('usage: cd &lt;name&gt; &lt;date&gt; (e.g. cd exam 25-12)', 'error');
    const dateToken = argParts[argParts.length - 1];
    const label = argParts.slice(0, -1).join(' ');
    const added = add(label, dateToken);
    if (!added) return appendOutput('invalid date. try tmr, fri, +10d, 25-12', 'error');
    const rem = formatRemaining(daysLeft(added.date)).text;
    appendOutput(`${escapeHtml(added.label)}: ${rem} (${added.date})`, 'success');
  }

  root.countdown = {
    init: render,
    render,
    handle,
    add,
    all: () => items.slice(),
  };
})();
