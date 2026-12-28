(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml, parseDateValue } = root.utils;
  const { appendOutput } = root.core;
  const { PRESET_CATEGORIES, cleanCategory, normalizeTodo, parseTodoInput, nextRecurringDue, dueClass, formatLine } = root.todoParser;

  const els = {
    list: document.getElementById('todoList'),
    completedList: document.getElementById('completedList'),
    filters: document.getElementById('todoFilters'),
    groupInputRow: document.getElementById('groupInputRow'),
    groupInput: document.getElementById('groupInput'),
    input: document.getElementById('todoInput'),
    inputRow: document.getElementById('todoInputRow'),
    add: document.getElementById('addTodoBtn'),
    completedToggle: document.getElementById('completedToggle'),
    completedToggleBtn: document.getElementById('completedToggleBtn'),
    completedCount: document.getElementById('completedCount'),
  };

  function loadGroups() {
    const raw = storage.getJson(storage.keys.todoGroups, null);
    if (!Array.isArray(raw)) return PRESET_CATEGORIES.slice();
    const cleaned = [...new Set(raw.map(cleanCategory).filter(g => g && g !== 'all'))];
    return cleaned;
  }

  let todos = storage.getJson(storage.keys.todos, []).map(normalizeTodo);
  let groups = loadGroups();
  const savedFilter = storage.getRaw(storage.keys.todoFilter) || 'all';
  let filter = savedFilter === 'all' || groups.includes(savedFilter) ? savedFilter : 'all';

  function setFilter(next) {
    filter = next === 'all' || groups.includes(next) ? next : 'all';
    storage.setRaw(storage.keys.todoFilter, filter);
    updateTodoPlaceholder();
  }

  function updateTodoPlaceholder() {
    if (!els.input) return;
    els.input.placeholder = filter === 'all' ? '+ task #group @tmr' : `+ #${filter} @tmr`;
  }

  function saveGroups() {
    storage.setJson(storage.keys.todoGroups, groups);
  }

  function addGroup(rawName) {
    const g = cleanCategory(rawName);
    if (!g || g === 'all') return null;
    if (!groups.includes(g)) {
      groups.push(g);
      saveGroups();
    }
    return g;
  }

  function removeGroup(rawName) {
    const g = cleanCategory(rawName);
    if (!g || !groups.includes(g)) return false;
    groups = groups.filter(x => x !== g);
    let touched = false;
    todos.forEach(t => { if (t.category === g) { t.category = ''; touched = true; } });
    if (filter === g) setFilter('all');
    saveGroups();
    if (touched) saveTodos();
    renderFilters();
    render();
    return true;
  }

  function renderFilters() {
    if (!els.filters) return;
    els.filters.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `todo-filter${filter === 'all' ? ' active' : ''}`;
    allBtn.textContent = 'all';
    allBtn.addEventListener('click', () => {
      setFilter('all');
      renderFilters();
      render();
    });
    els.filters.appendChild(allBtn);

    groups.forEach(g => {
      const isActive = filter === g;
      const wrap = document.createElement('span');
      wrap.className = `todo-filter-wrap${isActive ? ' active' : ''}`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `todo-filter${isActive ? ' active' : ''}`;
      btn.textContent = g;
      btn.addEventListener('click', () => {
        setFilter(g);
        renderFilters();
        render();
      });

      wrap.appendChild(btn);
      if (isActive) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'todo-filter-del';
        del.title = `Remove ${g}`;
        del.textContent = '×';
        del.addEventListener('click', e => {
          e.stopPropagation();
          removeGroup(g);
        });
        wrap.appendChild(del);
      }
      els.filters.appendChild(wrap);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'todo-filter todo-group-add';
    addBtn.title = 'New group';
    addBtn.textContent = '+';
    addBtn.addEventListener('click', () => {
      if (!els.groupInputRow) return;
      const open = els.groupInputRow.style.display === 'none';
      els.groupInputRow.style.display = open ? 'block' : 'none';
      if (open && els.groupInput) els.groupInput.focus();
    });
    els.filters.appendChild(addBtn);
  }
  let completedExpanded = false;
  const UNDO_MAX = 10;
  const undoStack = [];
  let todoVersion = 0;

  function pushUndo(entry) {
    undoStack.push(entry);
    if (undoStack.length > UNDO_MAX) undoStack.shift();
  }

  function pinnedTask() {
    return todos.find(t => t.pinned && !t.done) || null;
  }

  let calHighlightTimer = null;
  function highlightByDate(dateStr) {
    const panel = document.getElementById('todoPanel');
    if (panel && panel.classList.contains('widget-hidden')) return false;
    const matches = todos.filter(t => !t.done && t.due === dateStr);
    if (!matches.length) return false;
    if (filter !== 'all' && !matches.some(t => t.category === filter)) {
      setFilter('all');
      renderFilters();
    }
    render();
    const elsFound = [];
    if (els.list && els.list.querySelectorAll) {
      els.list.querySelectorAll('.todo-item').forEach(node => {
        if (node.dataset && node.dataset.due === dateStr) {
          node.classList.add('cal-highlight');
          elsFound.push(node);
        }
      });
    }
    if (elsFound[0] && elsFound[0].scrollIntoView) elsFound[0].scrollIntoView({ block: 'nearest' });
    clearTimeout(calHighlightTimer);
    calHighlightTimer = setTimeout(() => {
      elsFound.forEach(node => node.classList.remove('cal-highlight'));
    }, 2200);
    return true;
  }

  let calTimer = null;
  function saveTodos() {
    storage.setJson(storage.keys.todos, todos);
    todoVersion++;
    if (root.core && root.core.updateStatus) root.core.updateStatus();
    if (root.config && root.config.apply) root.config.apply();
    clearTimeout(calTimer);
    calTimer = setTimeout(() => {
      if (root.core && root.core.renderCalendar) root.core.renderCalendar();
    }, 300);
  }

  function add(raw, fallbackCategory = '') {
    const parsed = parseTodoInput(raw, fallbackCategory);
    if (!parsed.text) return null;
    if (parsed.category) addGroup(parsed.category);
    const todo = normalizeTodo(parsed);
    todos.push(todo);
    saveTodos();
    renderFilters();
    render();
    return todo;
  }

  function toggleById(id) {
    const idx = todos.findIndex(t => t.id === id);
    if (idx >= 0) toggle(idx);
  }

  function toggle(index) {
    const todo = todos[index];
    if (!todo) return;
    if (!todo.done && todo.recur !== 'none') {
      todo.due = nextRecurringDue(todo);
      todo.done = false;
    } else {
      todo.done = !todo.done;
      if (todo.done) todo.pinned = false;
    }
    saveTodos();
    render();
  }

  function reorder(from, to) {
    if (from === to || from < 0 || to < 0 || from >= todos.length || to >= todos.length) return;
    const [moved] = todos.splice(from, 1);
    todos.splice(to, 0, moved);
    saveTodos();
    render();
  }

  function orderedEntries() {
    const active = [];
    const completed = [];
    todos.forEach((todo, index) => {
      if (todo.done) completed.push({ todo, index });
      else active.push({ todo, index });
    });
    const merged = [...active, ...completed];
    merged.forEach((entry, i) => { entry.num = i + 1; });
    return { active, completed, merged };
  }

  function displayNumOf(index) {
    const found = orderedEntries().merged.find(e => e.index === index);
    return found ? found.num : index + 1;
  }

  function createItem(todo, index, num) {
    const div = document.createElement('div');
    div.className = `todo-item${todo.done ? ' done' : ''}${todo.pinned && !todo.done ? ' pinned' : ''}`;
    div.draggable = true;
    div.dataset.index = index;
    div.dataset.id = todo.id;
    div.dataset.due = todo.due || '';

    const check = document.createElement('div');
    check.className = 'todo-check';
    check.textContent = todo.done ? 'x' : '';

    const text = document.createElement('span');
    text.className = 'todo-text';
    text.textContent = todo.text;

    const del = document.createElement('span');
    del.className = 'todo-delete';
    del.textContent = 'x';

    // Use createElement instead of innerHTML to prevent XSS
    const details = document.createElement('div');
    details.className = 'todo-details';
    function addDetail(parent, label, cls) {
      const s = document.createElement('span');
      if (cls) s.className = cls;
      s.textContent = label;
      parent.appendChild(s);
    }
    addDetail(details, `#${num}`);
    if (todo.pinned && !todo.done) addDetail(details, 'focus', 'todo-pin');
    if (todo.category) addDetail(details, todo.category, 'todo-cat');
    if (todo.due) addDetail(details, `due ${todo.due}`, `todo-due ${dueClass(todo.due)}`);
    if (todo.recur !== 'none') addDetail(details, `recur ${todo.recur}`);

    div.append(check, text, del, details);

    const triggerToggle = () => {
      const targetId = todo.id;
      if (!todo.done) {
        if (div.classList.contains('completing')) return;
        div.classList.add('completing');
        setTimeout(() => toggleById(targetId), 170);
      } else {
        toggleById(targetId);
      }
    };
    check.addEventListener('click', e => {
      e.stopPropagation();
      triggerToggle();
    });
    text.addEventListener('click', triggerToggle);
    del.addEventListener('click', e => {
      e.stopPropagation();
      const [removed] = todos.splice(index, 1);
      if (removed) pushUndo({ type: 'delete', items: [{ todo: removed, index }], at: Date.now() });
      saveTodos();
      render();
    });
    div.addEventListener('dragstart', e => {
      div.classList.add('dragging');
      e.dataTransfer.setData('text/plain', String(index));
    });
    div.addEventListener('dragend', () => {
      div.classList.remove('dragging');
    });
    div.addEventListener('dragover', e => e.preventDefault());
    div.addEventListener('drop', e => {
      e.preventDefault();
      const raw = parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (!isNaN(raw) && raw >= 0 && raw < todos.length) reorder(raw, index);
    });
    return div;
  }

  function render() {
    els.list.innerHTML = '';
    els.completedList.innerHTML = '';

    const { active, completed } = orderedEntries();
    const filtered = filter === 'all' ? active : active.filter(({ todo }) => todo.category === filter);
    filtered.forEach(({ todo, index, num }) => els.list.appendChild(createItem(todo, index, num)));
    if (!filtered.length && !active.length) els.list.innerHTML = '<div class="empty-hint">empty</div>';
    else if (!filtered.length) els.list.innerHTML = '<div class="empty-hint">none</div>';

    if (completed.length) {
      els.completedToggle.style.display = 'block';
      els.completedCount.textContent = completed.length;
      els.completedToggleBtn.textContent = `${completedExpanded ? 'v' : '>'} completed (${completed.length})`;
      if (completedExpanded) {
        els.completedList.style.display = 'flex';
        completed.forEach(({ todo, index, num }) => els.completedList.appendChild(createItem(todo, index, num)));
      } else {
        els.completedList.style.display = 'none';
      }
    } else {
      els.completedToggle.style.display = 'none';
      els.completedList.style.display = 'none';
    }
  }

  function byId(id) {
    const normalized = String(id || '').replace(/^#/, '');
    const { merged } = orderedEntries();
    const stable = merged.find(e => e.todo.id === normalized);
    if (stable) return stable;
    const n = Number(normalized);
    if (Number.isInteger(n) && n >= 1 && n <= merged.length) return merged[n - 1];
    return { todo: undefined, index: -1, num: 0 };
  }

  function handle(words, original) {
    const rawParts = original.trim().split(/\s+/).filter(Boolean);
    const bodyAfterCmd = original.trim().replace(/^\/?\S+\s*/, '');
    const sub = (words[1] || '').toLowerCase();

    if (!sub || sub === 'list' || sub === 'ls' || sub === 'l' || sub === 'show' || sub === 'all') {
      const mode = sub === 'all' ? 'all' : (words[2] || 'active');
      let list = orderedEntries().merged;
      if (mode === 'active') list = list.filter(({ todo }) => !todo.done);
      else if (mode === 'done') list = list.filter(({ todo }) => todo.done);
      else if (mode !== 'all') list = list.filter(({ todo }) => !todo.done && todo.category === cleanCategory(mode));
      if (!list.length) return appendOutput('empty', 'info');
      appendOutput(`<pre>${escapeHtml(list.map(({ todo, num }) => formatLine(todo, num)).join('\n'))}</pre>`, 'info');
      return;
    }
    if (sub === 'restore' || sub === 'undelete') {
      const restored = restoreLastDeleted();
      if (restored) appendOutput(`restored: ${escapeHtml(restored.text)}`, 'success');
      else appendOutput('empty', 'info');
      return;
    }
    if (sub === 'help' || sub === '?') {
      if (root.commands && root.commands.showHelp) return root.commands.showHelp('todo');
      return;
    }
    if (sub === 'add' || sub === 'a' || sub === 'new' || sub === '+') {
      const text = rawParts.slice(2).join(' ').trim();
      const todo = add(text);
      if (!todo) appendOutput('example: t buy milk #errands @tmr', 'error');
      else appendOutput(`added #${displayNumOf(todos.length - 1)}: ${escapeHtml(todo.text)}${todo.category ? ` [${escapeHtml(todo.category)}]` : ''}${todo.due ? ` @${todo.due}` : ''}`, 'success');
      return;
    }
    if (sub === 'done' || sub === 'd' || sub === 'check' || sub === 'ok' || sub === 'finish' || sub === 'complete' || sub === 'toggle' || sub === 'x') {
      const { todo, index, num } = byId(words[2]);
      if (!todo) return appendOutput('usage: done 1  (or t done &lt;id&gt;)', 'error');
      toggle(index);
      const left = todos.filter(t => !t.done).length;
      const tail = todo.done ? (left === 0 ? ' · all clear' : ` · ${left} left`) : '';
      appendOutput(`${todo.done ? 'done' : 'updated'}: #${num} ${escapeHtml(todo.text)}${tail}`, 'success');
      return;
    }
    if (sub === 'undo' || sub === 'reopen' || sub === 'open') {
      const { todo, index, num } = byId(words[2]);
      if (!todo) return appendOutput('usage: t undo 1', 'error');
      todo.done = false;
      saveTodos();
      render();
      appendOutput(`reopened: #${num} ${escapeHtml(todo.text)}`, 'success');
      return;
    }
    if (sub === 'delete' || sub === 'del' || sub === 'rm' || sub === 'remove' || sub === 'drop' || sub === '-') {
      const { todo, index, num } = byId(words[2]);
      if (!todo) return appendOutput('t del &lt;id&gt;', 'error');
      const [removed] = todos.splice(index, 1);
      if (removed) pushUndo({ type: 'delete', items: [{ todo: removed, index }], at: Date.now() });
      saveTodos();
      render();
      appendOutput(`deleted: #${num} ${escapeHtml(removed.text)}`, 'success');
      return;
    }
    if (sub === 'move' || sub === 'mv') {
      const fromEntry = byId(words[2]);
      const toEntry = byId(words[3]);
      if (!fromEntry.todo || !toEntry.todo) return appendOutput('usage: t move <from> <to>', 'error');
      reorder(fromEntry.index, toEntry.index);
      appendOutput(`moved: ${fromEntry.num} -> ${toEntry.num}`, 'success');
      return;
    }
    if (sub === 'due') {
      const { todo, num } = byId(words[2]);
      if (!todo) return appendOutput('usage: t due 1 tomorrow|fri|25-12|clear', 'error');
      const next = words[3] === 'clear' ? null : parseDateValue(words[3]);
      if (words[3] !== 'clear' && !next) return appendOutput('invalid due date. try today, tmr, fri, 25-12', 'error');
      todo.due = next;
      saveTodos();
      render();
      appendOutput(`due updated: #${num}${next ? ` -> ${next}` : ' (cleared)'}`, 'success');
      return;
    }
    if (sub === 'group' || sub === 'groups' || sub === 'g') {
      const action = (words[2] || 'ls').toLowerCase();
      if (action === 'ls' || action === 'list') {
        if (!groups.length) return appendOutput('empty', 'info');
        appendOutput(escapeHtml(groups.join(', ')), 'info');
        return;
      }
      if (action === 'add' || action === 'new' || action === '+') {
        const g = addGroup(words[3]);
        if (!g) return appendOutput('usage: t group add &lt;name&gt;', 'error');
        renderFilters();
        appendOutput(`group: ${escapeHtml(g)}`, 'success');
        return;
      }
      if (action === 'del' || action === 'rm' || action === 'remove' || action === '-') {
        const ok = removeGroup(words[3]);
        if (!ok) return appendOutput('group not found.', 'error');
        appendOutput(`removed group: ${escapeHtml(cleanCategory(words[3]))}`, 'success');
        return;
      }
      if (action === 'reset') {
        groups = PRESET_CATEGORIES.slice();
        saveGroups();
        renderFilters();
        appendOutput('groups reset.', 'success');
        return;
      }
      // Shorthand: "t group fitness" adds the group directly
      const g = addGroup(words[2]);
      if (!g) return appendOutput('usage: t group [ls|add|del|reset] &lt;name&gt;', 'error');
      renderFilters();
      appendOutput(`group: ${escapeHtml(g)}`, 'success');
      return;
    }
    if (sub === 'pin' || sub === 'focus' || sub === 'unpin') {
      if (sub === 'unpin' || words[2] === 'clear' || words[2] === 'off' || words[2] === 'none') {
        todos.forEach(t => { t.pinned = false; });
        saveTodos();
        render();
        return appendOutput('focus cleared.', 'info');
      }
      if (!words[2]) {
        const cur = pinnedTask();
        return appendOutput(cur ? `focus: ${escapeHtml(cur.text)}` : 'no focus task · t pin &lt;id&gt;', 'info');
      }
      const { todo, num } = byId(words[2]);
      if (!todo || todo.done) return appendOutput('usage: t pin &lt;active id&gt;', 'error');
      const nextPin = !todo.pinned;
      todos.forEach(t => { t.pinned = false; });
      todo.pinned = nextPin;
      saveTodos();
      render();
      return appendOutput(nextPin ? `focus #${num}: ${escapeHtml(todo.text)}` : 'focus cleared.', 'success');
    }
    if (sub === 'edit' || sub === 'rename') {
      const { todo, num } = byId(words[2]);
      if (!todo) return appendOutput('usage: t edit &lt;id&gt; &lt;new text&gt;', 'error');
      const nextRaw = original.trim().replace(/^\/?\S+\s+\S+\s+\S+\s*/, '').trim();
      if (!nextRaw) return appendOutput('usage: t edit &lt;id&gt; &lt;new text&gt;', 'error');
      const parsed = parseTodoInput(nextRaw, '');
      if (!parsed.text) return appendOutput('usage: t edit &lt;id&gt; &lt;new text&gt;', 'error');
      todo.text = parsed.text;
      if (parsed.category) { addGroup(parsed.category); todo.category = parsed.category; }
      if (parsed.due) todo.due = parsed.due;
      if (parsed.recur !== 'none') todo.recur = parsed.recur;
      saveTodos();
      renderFilters();
      render();
      appendOutput(`edited #${num}: ${escapeHtml(todo.text)}`, 'success');
      return;
    }
    if (sub === 'cat' || sub === 'category') {
      const { todo, num } = byId(words[2]);
      if (!todo) return appendOutput(`usage: t cat <id> <${groups.join('|') || 'name'}|clear>`, 'error');
      const next = words[3] === 'clear' || words[3] === 'none' ? '' : cleanCategory(words[3]);
      if (words[3] !== 'clear' && words[3] !== 'none' && !next) return appendOutput('usage: t cat <id> <name|clear>', 'error');
      if (next) addGroup(next);
      todo.category = next;
      saveTodos();
      renderFilters();
      render();
      appendOutput(`category: #${num} ${next ? `[${escapeHtml(next)}]` : '(cleared)'}`, 'success');
      return;
    }
    if (sub === 'recur') {
      const { todo, num } = byId(words[2]);
      const recur = words[3];
      if (!todo || !['none', 'daily', 'weekly', 'monthly'].includes(recur)) return appendOutput('usage: t recur 1 none|daily|weekly|monthly', 'error');
      todo.recur = recur;
      saveTodos();
      render();
      appendOutput(`recur updated: #${num} -> ${recur}`, 'success');
      return;
    }
    if (sub === 'clear-done' || sub === 'clear' || sub === 'clean' || sub === 'cdone') {
      const removedItems = [];
      todos.forEach((t, idx) => { if (t.done) removedItems.push({ todo: t, index: idx }); });
      if (!removedItems.length) return appendOutput('nothing to clear.', 'info');
      pushUndo({ type: 'clear', items: removedItems, at: Date.now() });
      todos = todos.filter(t => !t.done);
      saveTodos();
      render();
      appendOutput(`cleared ${removedItems.length} completed task(s).`, 'success');
      return;
    }

    // Omitted verb: treat "t buy milk #errands @tmr" directly as adding a task
    const added = add(bodyAfterCmd);
    if (added) {
      appendOutput(`added #${displayNumOf(todos.length - 1)}: ${escapeHtml(added.text)}${added.category ? ` [${escapeHtml(added.category)}]` : ''}${added.due ? ` @${added.due}` : ''}`, 'success');
    } else {
      appendOutput('try: t buy milk #errands @tmr | t | done 1 | t del 1', 'error');
    }
  }

  function init() {
    const raw = storage.getJson(storage.keys.todos, []);
    if (JSON.stringify(todos) !== JSON.stringify(raw)) saveTodos();
    renderFilters();
    updateTodoPlaceholder();
    render();
    if (root.core && root.core.updateStatus) root.core.updateStatus();
    if (root.config && root.config.apply) root.config.apply();

    if (els.groupInput) {
      els.groupInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          const g = addGroup(els.groupInput.value);
          if (g) {
            setFilter(g);
            els.groupInput.value = '';
            els.groupInputRow.style.display = 'none';
            renderFilters();
            render();
          }
        } else if (e.key === 'Escape') {
          els.groupInputRow.style.display = 'none';
          root.core.dom.cmdInput.focus();
        }
      });
    }
    els.completedToggle.addEventListener('click', () => {
      completedExpanded = !completedExpanded;
      render();
    });
    els.add.addEventListener('click', () => {
      els.inputRow.style.display = els.inputRow.style.display === 'none' ? 'block' : 'none';
      if (els.inputRow.style.display === 'block') els.input.focus();
    });
    els.input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const fallback = filter === 'all' ? '' : filter;
        const todo = add(els.input.value, fallback);
        if (todo) els.input.value = '';
      } else if (e.key === 'Escape') {
        els.inputRow.style.display = 'none';
        root.core.dom.cmdInput.focus();
      }
    });
  }

  function restoreLastDeleted() {
    if (!undoStack.length) return null;
    const entry = undoStack.pop();
    const sorted = entry.items.slice().sort((a, b) => a.index - b.index);
    sorted.forEach(({ todo, index }) => {
      todos.splice(Math.min(index, todos.length), 0, todo);
    });
    saveTodos();
    render();
    if (sorted.length === 1) return sorted[0].todo;
    return { text: `${sorted.length} tasks`, count: sorted.length };
  }

  root.todo = {
    init,
    handle,
    add,
    undoDelete: restoreLastDeleted,
    lastDeletedAt: () => (undoStack.length ? undoStack[undoStack.length - 1].at : 0),
    stats: () => ({ active: todos.filter(t => !t.done).length, total: todos.length }),
    groups: () => groups.slice(),
    all: () => todos.slice(),
    pinnedTask,
    highlightByDate,
    version: () => todoVersion,
  };
})();
