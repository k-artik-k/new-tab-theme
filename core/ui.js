(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml, formatDate, parseLocalDate } = root.utils;

  const dom = {
    cmdInput: document.getElementById('cmdInput'),
    output: document.getElementById('output'),
    autocomplete: document.getElementById('autocomplete'),
    terminalBody: document.getElementById('terminalBody'),
    clock: document.getElementById('clock'),
    statusText: document.getElementById('statusText'),
    calendarTitle: document.getElementById('calTitle'),
    calendarDays: document.getElementById('calDays'),
  };

  const state = {
    history: storage.getJson(storage.keys.history, []),
    historyIndex: -1,
    activeCompletion: -1,
  };

  function appendOutput(html, cls = '') {
    const div = document.createElement('div');
    div.className = `out-line ${cls}`;
    div.innerHTML = html;
    dom.output.appendChild(div);
    dom.terminalBody.scrollTop = dom.terminalBody.scrollHeight;
  }

  function echoCommand(command) {
    const div = document.createElement('div');
    div.className = 'cmd-echo';
    div.textContent = `$ ${command}`;
    dom.output.appendChild(div);
  }

  function saveHistory(command) {
    state.history.unshift(command);
    if (state.history.length > 80) state.history.pop();
    storage.setJson(storage.keys.history, state.history);
    state.historyIndex = -1;
  }

  let lastDayKey = '';
  let lastMinuteKey = '';

  function updateClock() {
    const now = new Date();
    const rawH = now.getHours();
    const m = now.getMinutes();
    const s = now.getSeconds();
    const ampm = rawH >= 12 ? 'PM' : 'AM';
    const h12 = rawH % 12 || 12;
    const hh = String(h12).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    dom.clock.innerHTML = `<span class="clock-hm">${hh}<span class="clock-colon">:</span>${mm}</span><span class="clock-sec">${ss}</span><span class="clock-ampm">${ampm}</span>`;
    const minKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${rawH}-${m}`;
    if (minKey !== lastMinuteKey) {
      lastMinuteKey = minKey;
      updateStatus();
    }
    const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (dayKey !== lastDayKey) {
      lastDayKey = dayKey;
      if (root.countdown && root.countdown.render) root.countdown.render();
    }
  }

  function timeProgress(now) {
    const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const dayExact = ((now - startDay) / (nextDay - startDay)) * 100;
    const dayPct = Math.floor(dayExact);
    const startYear = new Date(now.getFullYear(), 0, 1);
    const nextYear = new Date(now.getFullYear() + 1, 0, 1);
    const yearPct = Math.floor(((now - startYear) / (nextYear - startYear)) * 100);
    return { dayPct, dayExact, yearPct };
  }

  function updateStatus() {
    if (!dom.statusText) return;
    const now = new Date();
    const { dayPct, dayExact, yearPct } = timeProgress(now);
    const dayBarFill = document.getElementById('dayBarFill');
    if (dayBarFill) dayBarFill.style.width = `${Math.min(100, Math.max(0, dayExact)).toFixed(2)}%`;
    const todayStr = formatDate(now);
    const active = root.todo && root.todo.stats ? root.todo.stats().active : 0;
    const overdue = root.todo && root.todo.all ? root.todo.all().filter(t => {
      if (t.done || !t.due) return false;
      const d = parseLocalDate(t.due);
      const today = parseLocalDate(todayStr);
      return d && today && d < today;
    }).length : 0;
    let html = `day <span class="status-num">${dayPct}%</span> · year <span class="status-num">${yearPct}%</span>`;
    if (active > 0) html += ` · ${active} active`;
    if (overdue > 0) html += ` · <span class="status-due">${overdue} overdue</span>`;
    dom.statusText.innerHTML = html;
  }

  let cachedTodoVersion = null;
  let cachedDueDates = {};

  function getDueDates() {
    if (!root.todo || !root.todo.all) {
      cachedTodoVersion = null;
      cachedDueDates = {};
      return cachedDueDates;
    }
    const version = root.todo.version ? root.todo.version() : null;
    if (version !== null && version === cachedTodoVersion) return cachedDueDates;
    const dueDates = {};
    root.todo.all().forEach(todo => {
      if (todo.due && !todo.done) {
        dueDates[todo.due] = dueDates[todo.due] || [];
        dueDates[todo.due].push(todo.text);
      }
    });
    cachedTodoVersion = version;
    cachedDueDates = dueDates;
    return cachedDueDates;
  }

  let calOffset = 0;

  function renderCalendar() {
    const now = new Date();
    const viewDate = new Date(now.getFullYear(), now.getMonth() + calOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    dom.calendarTitle.textContent = `[ ${months[month].toLowerCase()} ${year} ]`;
    dom.calendarDays.innerHTML = '';

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay + 6) % 7;
    const today = isCurrentMonth ? now.getDate() : -1;

    const dueDates = getDueDates();

    for (let i = 0; i < startOffset; i++) {
      const el = document.createElement('div');
      el.className = 'cal-day empty';
      el.textContent = '.';
      dom.calendarDays.appendChild(el);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const el = document.createElement('div');
      const dayOfWeek = (startOffset + d - 1) % 7;
      el.className = 'cal-day';
      if (d === today) el.classList.add('today');
      if (dayOfWeek >= 5) el.classList.add('weekend');

      const dateStr = formatDate(new Date(year, month, d));
      if (dueDates[dateStr]) {
        el.classList.add('has-due');
        el.title = dueDates[dateStr].join(', ');
        el.addEventListener('click', () => {
          if (root.todo && root.todo.highlightByDate && root.todo.highlightByDate(dateStr)) return;
          const tasks = dueDates[dateStr].map(t => `\u2022 ${t}`).join('\n');
          appendOutput(`<pre>due ${escapeHtml(dateStr)}:\n${escapeHtml(tasks)}</pre>`, 'info');
        });
      }
      el.textContent = d;
      dom.calendarDays.appendChild(el);
    }
  }

  function routeTo(url, message) {
    if (!/^https?:\/\//i.test(url)) {
      appendOutput('blocked: unsafe URL scheme.', 'error');
      return;
    }
    appendOutput(escapeHtml(message), 'success');
    setTimeout(() => {
      window.location.assign(url);
    }, 160);
  }

  let clockInterval = null;

  function startCoreIntervals() {
    clearInterval(clockInterval);
    clockInterval = setInterval(updateClock, 1000);
  }

  function initCore() {
    updateClock();
    updateStatus();
    renderCalendar();
    startCoreIntervals();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearInterval(clockInterval);
      } else {
        updateClock();
        updateStatus();
        renderCalendar();
        startCoreIntervals();
      }
    });

    // Allow native right-click inside editors, inputs, and links; keep ambient workspace clean
    document.addEventListener('contextmenu', e => {
      if (e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable="true"], a')) return;
      e.preventDefault();
    });

    const calPrev = document.getElementById('calPrev');
    const calNext = document.getElementById('calNext');
    if (calPrev) calPrev.addEventListener('click', () => { calOffset--; renderCalendar(); });
    if (calNext) calNext.addEventListener('click', () => { calOffset++; renderCalendar(); });
    if (dom.calendarTitle) {
      dom.calendarTitle.addEventListener('click', () => {
        if (calOffset !== 0) { calOffset = 0; renderCalendar(); }
      });
    }

    // ALT key blur reveal
    document.addEventListener('keydown', e => {
      if (e.key === 'Alt') document.body.classList.add('alt-reveal');
    });
    document.addEventListener('keyup', e => {
      if (e.key === 'Alt') document.body.classList.remove('alt-reveal');
    });
  }

  root.core = {
    dom,
    state,
    init: initCore,
    appendOutput,
    echoCommand,
    saveHistory,
    updateClock,
    updateStatus,
    renderCalendar,
    routeTo,
  };
})();
