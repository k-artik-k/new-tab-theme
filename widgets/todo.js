(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml, parseDateValue } = root.utils;
  const { appendOutput } = root.core;
  const { normalizeTodo, parseTodoInput, nextRecurringDue, dueClass, formatLine } = root.todoParser;

  const els = {
    list: document.getElementById('todoList'),
    completedList: document.getElementById('completedList'),
    input: document.getElementById('todoInput'),
    inputRow: document.getElementById('todoInputRow'),
    add: document.getElementById('addTodoBtn'),
    completedToggle: document.getElementById('completedToggle'),
    completedToggleBtn: document.getElementById('completedToggleBtn'),
    completedCount: document.getElementById('completedCount'),
  };

  let todos = storage.getJson(storage.keys.todos, []).map(normalizeTodo);
  let filter = 'all';
  let completedExpanded = false;
  let lastDeletedTodo = null;
  let todoVersion = 0;

  let calTimer = null;
  function saveTodos() {
    storage.setJson(storage.keys.todos, todos);
    todoVersion++;
    if (root.core && root.core.updateStatus) root.core.updateStatus();
    clearTimeout(calTimer);
    calTimer = setTimeout(() => {
      if (root.core && root.core.renderCalendar) root.core.renderCalendar();
    }, 300);
  }

  function add(raw) {
    const parsed = parseTodoInput(raw);
    if (!parsed.text) return null;
    const todo = normalizeTodo(parsed);
    todos.push(todo);
    saveTodos();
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
    div.className = `todo-item${todo.done ? ' done' : ''}`;
    div.draggable = true;
    div.dataset.index = index;

    const check = document.createElement('div');
    check.className = 'todo-check';
    check.textContent = todo.done ? 'x' : '';

    const priority = document.createElement('span');
    priority.className = todo.priority === 'high' ? 'todo-priority' : 'todo-priority low';
    priority.textContent = todo.priority === 'high' ? '!' : '-';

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
    if (todo.due) addDetail(details, `due ${todo.due}`, `todo-due ${dueClass(todo.due)}`);
    if (todo.recur !== 'none') addDetail(details, `recur ${todo.recur}`);

    div.append(check, priority, text, del, details);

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
      if (removed) lastDeletedTodo = { todo: removed, index, at: Date.now() };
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
    const filtered = filter === 'all' ? active : active.filter(({ todo }) => todo.priority === filter);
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
      if (mode === 'done') list = list.filter(({ todo }) => todo.done);
      if (mode === 'high' || mode === 'low') list = list.filter(({ todo }) => todo.priority === mode);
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
      if (!todo) appendOutput('example: t buy milk ! @tmr (flags: ! @today @fri weekly)', 'error');
      else appendOutput(`added #${displayNumOf(todos.length - 1)}: ${escapeHtml(todo.text)}${todo.priority === 'high' ? ' [!]' : ''}${todo.due ? ` @${todo.due}` : ''}`, 'success');
      return;
    }
    if (sub === 'done' || sub === 'd' || sub === 'check' || sub === 'ok' || sub === 'finish' || sub === 'complete' || sub === 'toggle' || sub === 'x') {
      const { todo, index, num } = byId(words[2]);
      if (!todo) return appendOutput('usage: done 1  (or t done &lt;id&gt;)', 'error');
      toggle(index);
      appendOutput(`${todo.done ? 'done' : 'updated'}: #${num} ${escapeHtml(todo.text)}`, 'success');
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
      if (removed) lastDeletedTodo = { todo: removed, index, at: Date.now() };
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
      const before = todos.length;
      todos = todos.filter(t => !t.done);
      saveTodos();
      render();
      appendOutput(`cleared ${before - todos.length} completed task(s).`, 'success');
      return;
    }

    // Omitted verb: treat "t buy milk ! @tmr" directly as adding a task
    const added = add(bodyAfterCmd);
    if (added) {
      appendOutput(`added #${displayNumOf(todos.length - 1)}: ${escapeHtml(added.text)}${added.priority === 'high' ? ' [!]' : ''}${added.due ? ` @${added.due}` : ''}`, 'success');
    } else {
      appendOutput('try: t buy milk ! @tmr | t | done 1 | t del 1', 'error');
    }
  }

  function init() {
    const raw = storage.getJson(storage.keys.todos, []);
    if (JSON.stringify(todos) !== JSON.stringify(raw)) saveTodos();
    render();
    if (root.core && root.core.updateStatus) root.core.updateStatus();

    document.querySelectorAll('.todo-filter').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.todo-filter').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        filter = btn.dataset.filter;
        render();
      });
    });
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
        const todo = add(els.input.value);
        if (todo) els.input.value = '';
      } else if (e.key === 'Escape') {
        els.inputRow.style.display = 'none';
        root.core.dom.cmdInput.focus();
      }
    });
  }

  function restoreLastDeleted() {
    if (!lastDeletedTodo) return null;
    const { todo, index } = lastDeletedTodo;
    lastDeletedTodo = null;
    todos.splice(Math.min(index, todos.length), 0, todo);
    saveTodos();
    render();
    return todo;
  }

  root.todo = {
    init,
    handle,
    add,
    undoDelete: restoreLastDeleted,
    lastDeletedAt: () => (lastDeletedTodo ? lastDeletedTodo.at : 0),
    stats: () => ({ active: todos.filter(t => !t.done).length, total: todos.length }),
    all: () => todos.slice(),
    version: () => todoVersion,
  };
})();
