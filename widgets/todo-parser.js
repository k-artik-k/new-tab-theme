(function () {
  const root = window.TabOS = window.TabOS || {};
  const { clamp, formatDate, parseDateValue, parseLocalDate } = root.utils;

  function makeId() {
    return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizeTodo(todo) {
    const next = {
      id: todo.id || makeId(),
      text: String(todo.text || '').trim() || 'untitled task',
      done: !!todo.done,
      priority: todo.priority === 'high' ? 'high' : 'low',
      due: todo.due || null,
      recur: todo.recur || 'none',
      progress: clamp(todo.progress === undefined ? (todo.done ? 100 : 0) : todo.progress, 0, 100),
      createdAt: todo.createdAt || Date.now(),
    };
    if (!['none', 'daily', 'weekly', 'monthly'].includes(next.recur)) next.recur = 'none';
    return next;
  }

  function parseTodoInput(raw) {
    let text = raw.trim();
    let priority = 'low';
    let due = null;
    let recur = 'none';
    let progress = 0;

    // Priority tokens: !, !!, !high, #high, #urgent, p1 / !low, #low, p2, p3
    if (/(^|\s)(!+|!(?:high|urgent)|#(?:high|urgent)|p1)(?=\s|$)/i.test(text)) priority = 'high';
    text = text.replace(/(^|\s)(!+|!(?:high|urgent|low)|#(?:high|urgent|low)|p[1-3])(?=\s|$)/gi, ' ');
    text = text.replace(/\b(?:priority|prio):(high|low)\b/gi, (_, p) => {
      priority = p.toLowerCase();
      return '';
    });

    // Explicit due dates: due:X, @X, "by X", "on X"
    text = text.replace(/\bdue:([^\s]+)/gi, (m, d) => {
      const parsed = parseDateValue(d);
      if (parsed) { due = parsed; return ''; }
      return m;
    });
    text = text.replace(/(^|\s)@([^\s]+)/g, (m, lead, d) => {
      const parsed = parseDateValue(d);
      if (parsed) { due = parsed; return lead; }
      return m;
    });
    text = text.replace(/(^|\s)(?:by|on)\s+([a-z0-9/-]+)(?=\s|$)/gi, (m, lead, d) => {
      const parsed = parseDateValue(d);
      if (parsed) { due = parsed; return lead; }
      return m;
    });

    // Bare trailing/inline quick dates (today, tomorrow, tmr, tmrw) only if text remains
    const strippedBare = text.replace(/(^|\s)(today|tomorrow|tmr|tmrw)(?=\s|$)/gi, (m, lead, d) => {
      if (!due) due = parseDateValue(d);
      return lead;
    }).replace(/\s+/g, ' ').trim();
    if (strippedBare) text = strippedBare;

    // Recurrence: recur:X, "every day|week|month", standalone daily|weekly|monthly
    text = text.replace(/\brecur:(daily|weekly|monthly|none)\b/gi, (_, r) => {
      recur = r.toLowerCase();
      return '';
    });
    text = text.replace(/\bevery\s+(day|week|month)\b/gi, (_, unit) => {
      recur = unit === 'day' ? 'daily' : `${unit}ly`;
      return '';
    });
    const strippedRecur = text.replace(/(^|\s)(daily|weekly|monthly)(?=\s|$)/gi, (_, lead, r) => {
      if (recur === 'none') recur = r.toLowerCase();
      return lead;
    }).replace(/\s+/g, ' ').trim();
    if (strippedRecur) text = strippedRecur;

    // Progress: NN%
    text = text.replace(/(^|\s)([0-9]{1,3})%(?=\s|$)/g, (_, lead, p) => {
      progress = clamp(p, 0, 100);
      return lead;
    });

    return { text: text.replace(/\s+/g, ' ').trim(), priority, due, recur, progress };
  }

  function nextRecurringDue(todo) {
    const base = parseLocalDate(todo.due) || new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d = base < today ? today : base;
    if (todo.recur === 'daily') d.setDate(d.getDate() + 1);
    if (todo.recur === 'weekly') d.setDate(d.getDate() + 7);
    if (todo.recur === 'monthly') d.setMonth(d.getMonth() + 1);
    return formatDate(d);
  }

  function dueClass(due) {
    const date = parseLocalDate(due);
    if (!date) return '';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.round((date - today) / 86400000);
    if (days < 0) return 'overdue';
    if (days <= 1) return 'due-soon';
    return '';
  }

  function formatLine(todo, index) {
    const done = todo.done ? 'x' : ' ';
    const due = todo.due ? ` due:${todo.due}` : '';
    const recur = todo.recur !== 'none' ? ` recur:${todo.recur}` : '';
    return `${index + 1}. [${done}] ${todo.priority === 'high' ? '!' : '-'} ${todo.text} ${todo.progress}%${due}${recur}`;
  }

  root.todoParser = {
    makeId,
    normalizeTodo,
    parseTodoInput,
    nextRecurringDue,
    dueClass,
    formatLine,
  };
})();
