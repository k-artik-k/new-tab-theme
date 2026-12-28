(function () {
  const root = window.TabOS = window.TabOS || {};
  const { formatDate, parseDateValue, parseLocalDate } = root.utils;

  const PRESET_CATEGORIES = ['personal', 'work', 'study', 'errands'];

  function makeId() {
    return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  }

  function cleanCategory(value) {
    const c = String(value || '').trim().toLowerCase().replace(/^#/, '').replace(/[^a-z0-9_-]/g, '').slice(0, 16);
    return c || '';
  }

  function normalizeTodo(todo) {
    const next = {
      id: todo.id || makeId(),
      text: String(todo.text || '').trim() || 'untitled task',
      done: !!todo.done,
      category: cleanCategory(todo.category),
      due: todo.due || null,
      recur: todo.recur || 'none',
      pinned: !!todo.pinned,
      createdAt: todo.createdAt || Date.now(),
    };
    if (!['none', 'daily', 'weekly', 'monthly'].includes(next.recur)) next.recur = 'none';
    return next;
  }

  function parseTodoInput(raw, fallbackCategory = '') {
    let text = raw.trim();
    let category = '';
    let due = null;
    let recur = 'none';

    // Category tokens: #work, #study, cat:errands, c:personal, category:work
    text = text.replace(/\b(?:category|cat|c):([a-z0-9_-]+)/gi, (_, c) => {
      if (!category) category = cleanCategory(c);
      return '';
    });
    text = text.replace(/(^|\s)#([a-z][a-z0-9_-]*)(?=\s|$)/gi, (_, lead, c) => {
      if (!category) category = cleanCategory(c);
      return lead;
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

    if (!category && fallbackCategory) category = cleanCategory(fallbackCategory);

    return { text: text.replace(/\s+/g, ' ').trim(), category, due, recur };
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

  function formatLine(todo, num) {
    const done = todo.done ? 'x' : ' ';
    const cat = todo.category ? ` [${todo.category}]` : '';
    const due = todo.due ? ` due:${todo.due}` : '';
    const recur = todo.recur !== 'none' ? ` recur:${todo.recur}` : '';
    return `${num}. [${done}] ${todo.text}${cat}${due}${recur}`;
  }

  root.todoParser = {
    PRESET_CATEGORIES,
    makeId,
    cleanCategory,
    normalizeTodo,
    parseTodoInput,
    nextRecurringDue,
    dueClass,
    formatLine,
  };
})();
