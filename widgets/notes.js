(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml } = root.utils;
  const { appendOutput } = root.core;
  const { renderMarkdown, extractTags, renderTags, truncate } = root.notesMd;

  function makeId() {
    return `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  function normalizeNote(entry) {
    if (typeof entry === 'string') return { id: makeId(), text: entry, pinned: false };
    return {
      id: (entry && entry.id) || makeId(),
      text: String((entry && entry.text) || '').trim(),
      pinned: !!(entry && entry.pinned),
    };
  }

  let notes = storage.getJson(storage.keys.notes, []).map(normalizeNote).filter(n => n.text);
  let editingId = null;
  let editingOriginalText = '';
  let discardArmed = false;
  let discardTimer = null;
  let previewActive = false;
  let previewDebounce = null;
  let searchQuery = '';
  const UNDO_MAX = 10;
  const undoStack = [];
  const COMPACT_THRESHOLD = 6;
  const expandedIds = new Set();

  const els = {
    panel: document.getElementById('stickyPanel'),
    container: document.getElementById('notesContainer'),
    search: document.getElementById('noteSearch'),
    modal: document.getElementById('noteModal'),
    editor: document.getElementById('noteEditor'),
    preview: document.getElementById('notePreview'),
    togglePreview: document.getElementById('togglePreview'),
    add: document.getElementById('addNoteBtn'),
    save: document.getElementById('saveNoteBtn'),
    remove: document.getElementById('deleteNoteBtn'),
    close: document.getElementById('modalClose'),
  };

  function save() {
    storage.setJson(storage.keys.notes, notes);
  }

  function saveDraft() {
    if (editingId === null) storage.setRaw(storage.keys.noteDraft, els.editor.value);
  }

  function clearDraft() {
    localStorage.removeItem(storage.keys.noteDraft);
  }

  function notesShouldBlur() {
    return !!storage.getJson(storage.keys.blurState, {}).notes;
  }

  function setBlurred(on) {
    els.panel.classList.toggle('blurred', on);
  }

  function toggleChecklist(noteId, checkIndex) {
    const note = notes.find(n => n.id === noteId);
    if (!note) return;
    let seen = 0;
    note.text = note.text.replace(/^- \[([ xX])\]/gm, (m, state) => {
      if (seen++ !== checkIndex) return m;
      return state.toLowerCase() === 'x' ? '- [ ]' : '- [x]';
    });
    save();
    render();
  }

  function togglePin(noteId) {
    const note = notes.find(n => n.id === noteId);
    if (!note) return;
    note.pinned = !note.pinned;
    save();
    render();
  }

  function orderedNotes() {
    const pinned = notes.filter(n => n.pinned);
    const rest = notes.filter(n => !n.pinned);
    return [...pinned, ...rest];
  }

  function reorder(fromId, toId) {
    if (fromId === toId) return;
    const fromIdx = notes.findIndex(n => n.id === fromId);
    const toIdx = notes.findIndex(n => n.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    // Only reorder within the same pinned/unpinned section so drops never snap back unexpectedly
    if (!!notes[fromIdx].pinned !== !!notes[toIdx].pinned) return;
    const [moved] = notes.splice(fromIdx, 1);
    notes.splice(toIdx, 0, moved);
    save();
    render();
  }

  function deleteByIndex(index) {
    const note = notes[index];
    if (!note) return null;
    notes.splice(index, 1);
    expandedIds.delete(note.id);
    undoStack.push({ note, index, at: Date.now() });
    if (undoStack.length > UNDO_MAX) undoStack.shift();
    save();
    render();
    return note;
  }

  function restoreLastDeleted() {
    if (!undoStack.length) return null;
    const { note, index } = undoStack.pop();
    notes.splice(Math.min(index, notes.length), 0, note);
    save();
    render();
    return note;
  }

  function bindCardInteractions(card, note, compact) {
    card.addEventListener('dragstart', e => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/note-id', note.id);
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('dragover', e => e.preventDefault());
    card.addEventListener('drop', e => {
      e.preventDefault();
      const fromId = e.dataTransfer.getData('text/note-id');
      if (fromId) reorder(fromId, note.id);
    });

    card.querySelectorAll('input[type="checkbox"][data-note-id]').forEach(cb => {
      cb.addEventListener('click', e => {
        e.stopPropagation();
        toggleChecklist(cb.dataset.noteId, Number(cb.dataset.checkIdx));
      });
    });

    card.querySelectorAll('.note-tag').forEach(tagEl => {
      tagEl.addEventListener('click', e => {
        e.stopPropagation();
        const tag = `#${tagEl.dataset.tag}`;
        searchQuery = searchQuery.trim().toLowerCase() === tag ? '' : tag;
        if (els.search) els.search.value = searchQuery;
        render();
      });
    });

    const pinBtn = card.querySelector('.note-card-pin');
    if (pinBtn) {
      pinBtn.addEventListener('click', e => {
        e.stopPropagation();
        togglePin(note.id);
      });
    }

    if (compact) {
      const header = card.querySelector('.note-card-header');
      if (header) {
        header.addEventListener('click', e => {
          if (e.target.closest('.note-card-edit, .note-card-pin, .note-tag')) return;
          if (expandedIds.has(note.id)) expandedIds.delete(note.id);
          else expandedIds.add(note.id);
          render();
        });
      }
      const editBtn = card.querySelector('.note-card-edit');
      if (editBtn) {
        editBtn.addEventListener('click', e => {
          e.stopPropagation();
          open(note.id);
        });
      }
    } else {
      card.addEventListener('click', e => {
        if (e.target.closest('input[type="checkbox"], a, .note-card-pin, .note-tag')) return;
        open(note.id);
      });
    }
  }

  function render() {
    const compact = notes.length >= COMPACT_THRESHOLD;
    if (els.search) els.search.style.display = (compact || searchQuery) ? 'block' : 'none';

    const q = searchQuery.trim().toLowerCase();
    const ordered = orderedNotes().map((note, idx) => ({ note, num: idx + 1 }));
    const view = ordered.filter(({ note }) => !q || note.text.toLowerCase().includes(q));

    els.container.innerHTML = view.map(({ note, num }) => {
      const lines = note.text.split('\n');
      const bodyText = lines.slice(1).join('\n').trim();
      const title = escapeHtml(truncate(note.text, 26));
      const pinCls = note.pinned ? ' pinned' : '';
      const tagsHtml = renderTags(note);
      if (compact) {
        const isOpen = expandedIds.has(note.id);
        return `<article class="note-card compact${isOpen ? ' expanded' : ''}${pinCls}" draggable="true" data-id="${escapeHtml(note.id)}">` +
          `<div class="note-card-header">` +
            `<span class="note-card-toggle">${isOpen ? 'v' : '&gt;'}</span>` +
            `<span class="note-card-num">${num}.</span>` +
            `<span class="note-card-title">${title}</span>` +
            `<button type="button" class="note-card-pin${pinCls}" title="Pin">${note.pinned ? '*' : '·'}</button>` +
            `<button type="button" class="note-card-edit" title="Edit">edit</button>` +
          `</div>` +
          (isOpen ? `${tagsHtml}${bodyText ? `<div class="note-card-body">${renderMarkdown(bodyText, note.id)}</div>` : ''}` : '') +
        `</article>`;
      }
      return `<article class="note-card${pinCls}" draggable="true" data-id="${escapeHtml(note.id)}">` +
        `<div class="note-card-header">` +
          `<span class="note-card-num">${num}.</span>` +
          `<span class="note-card-title">${title}</span>` +
          `<button type="button" class="note-card-pin${pinCls}" title="Pin">${note.pinned ? '*' : '·'}</button>` +
        `</div>` +
        tagsHtml +
        (bodyText ? `<div class="note-card-body">${renderMarkdown(bodyText, note.id)}</div>` : '') +
      `</article>`;
    }).join('');

    els.container.querySelectorAll('.note-card').forEach(card => {
      const note = notes.find(n => n.id === card.dataset.id);
      if (note) bindCardInteractions(card, note, compact);
    });

    if (!notes.length) {
      els.container.innerHTML = '<div class="empty-hint">empty</div>';
    } else if (!view.length) {
      els.container.innerHTML = '<div class="empty-hint">no match</div>';
    }
    setBlurred(notesShouldBlur());
    updateTitleCount();
  }

  function updateTitleCount() {
    const titleEl = document.getElementById('stickyTitle');
    if (titleEl) titleEl.textContent = `[ notes.md ]  [ ${notes.length} ]`;
  }

  function addNote(text) {
    if (!text || !text.trim()) return null;
    const note = { id: makeId(), text: text.trim().slice(0, 20000), pinned: false };
    notes.push(note);
    save();
    render();
    return note;
  }

  function resetDiscardGuard() {
    discardArmed = false;
    clearTimeout(discardTimer);
    if (els.close) {
      els.close.textContent = 'x';
      els.close.classList.remove('confirm-discard');
    }
  }

  function open(id) {
    editingId = id;
    const found = id ? notes.find(n => n.id === id) : null;
    els.editor.value = found ? found.text : (storage.getRaw(storage.keys.noteDraft) || '');
    editingOriginalText = found ? found.text : '';
    resetDiscardGuard();
    els.remove.style.display = found ? 'block' : 'none';
    els.modal.classList.add('show');
    updatePreview();
    els.editor.focus();
  }

  function close(force = false) {
    if (!force && editingId !== null && els.editor && els.editor.value !== editingOriginalText && !discardArmed) {
      discardArmed = true;
      if (els.close) {
        els.close.textContent = 'discard?';
        els.close.classList.add('confirm-discard');
      }
      clearTimeout(discardTimer);
      discardTimer = setTimeout(resetDiscardGuard, 2500);
      return;
    }
    resetDiscardGuard();
    els.modal.classList.remove('show');
    previewActive = false;
    const body = els.modal.querySelector('.modal-body');
    if (body) body.classList.remove('split');
    if (els.preview) els.preview.style.display = 'none';
    if (els.togglePreview) els.togglePreview.classList.remove('active');
  }

  function saveEditor() {
    const text = els.editor.value.trim().slice(0, 20000);
    if (!text) return;
    if (editingId === null) {
      notes.push({ id: makeId(), text, pinned: false });
      clearDraft();
    } else {
      const found = notes.find(n => n.id === editingId);
      if (found) found.text = text;
    }
    save();
    render();
    close(true);
  }

  function togglePreviewMode() {
    previewActive = !previewActive;
    const body = els.modal.querySelector('.modal-body');
    if (previewActive) {
      if (body) body.classList.add('split');
      if (els.preview) els.preview.style.display = 'block';
      if (els.togglePreview) els.togglePreview.classList.add('active');
      updatePreview();
    } else {
      if (body) body.classList.remove('split');
      if (els.preview) els.preview.style.display = 'none';
      if (els.togglePreview) els.togglePreview.classList.remove('active');
    }
  }

  function updatePreview() {
    if (!previewActive || !els.preview) return;
    els.preview.innerHTML = renderMarkdown(els.editor.value, null);
  }

  function wrapSelection(before, after) {
    const textarea = els.editor;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    textarea.value = text.substring(0, start) + before + selected + after + text.substring(end);
    textarea.selectionStart = start + before.length;
    textarea.selectionEnd = start + before.length + selected.length;
    textarea.focus();
    saveDraft();
    clearTimeout(previewDebounce);
    previewDebounce = setTimeout(updatePreview, 200);
  }

  function handleSub(words, rawText) {
    const sub = (words[1] || '').toLowerCase();
    const list = orderedNotes();
    if (sub === 'ls' || sub === 'list') {
      if (!list.length) { appendOutput('empty', 'info'); return true; }
      const lines = list.map((n, i) => `${i + 1}. ${n.pinned ? '* ' : ''}${truncate(n.text, 44)}`).join('\n');
      appendOutput(`<pre>${escapeHtml(lines)}</pre>`, 'info');
      return true;
    }
    if (sub === 'find' || sub === 'search') {
      const q = rawText.replace(/^\/?\S+\s+\S+\s*/, '').trim().toLowerCase();
      if (!q) { appendOutput('note find &lt;q&gt;', 'error'); return true; }
      const hits = list.map((n, i) => ({ n, i })).filter(({ n }) => n.text.toLowerCase().includes(q));
      if (!hits.length) { appendOutput('no match', 'info'); return true; }
      appendOutput(`<pre>${escapeHtml(hits.map(({ n, i }) => `${i + 1}. ${truncate(n.text, 44)}`).join('\n'))}</pre>`, 'info');
      return true;
    }
    if (sub === 'edit' || sub === 'open') {
      const idx = Number(words[2]) - 1;
      const target = list[idx];
      if (!target) { appendOutput('note edit &lt;n&gt;', 'error'); return true; }
      open(target.id);
      return true;
    }
    if (sub === 'del' || sub === 'rm' || sub === 'delete') {
      const idx = Number(words[2]) - 1;
      const target = list[idx];
      if (!target) { appendOutput('note del &lt;n&gt;', 'error'); return true; }
      const realIdx = notes.findIndex(n => n.id === target.id);
      const removed = deleteByIndex(realIdx);
      if (removed) appendOutput(`deleted: ${escapeHtml(truncate(removed.text, 30))}`, 'success');
      return true;
    }
    if (sub === 'pin') {
      const idx = Number(words[2]) - 1;
      const target = list[idx];
      if (!target) { appendOutput('note pin &lt;n&gt;', 'error'); return true; }
      togglePin(target.id);
      appendOutput(`${target.pinned ? 'pinned' : 'unpinned'}: #${idx + 1}`, 'success');
      return true;
    }
    if (sub === 'tags') {
      const counts = {};
      notes.forEach(n => extractTags(n.text).forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
      const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      if (!entries.length) { appendOutput('empty', 'info'); return true; }
      appendOutput(`<pre>${escapeHtml(entries.map(([t, c]) => `#${t} (${c})`).join('\n'))}</pre>`, 'info');
      return true;
    }
    if (sub === 'tag') {
      const t = String(words[2] || '').replace(/^#/, '').toLowerCase();
      if (!t) { appendOutput('note tag &lt;tag&gt;', 'error'); return true; }
      const hits = list.map((n, i) => ({ n, i })).filter(({ n }) => extractTags(n.text).includes(t));
      if (!hits.length) { appendOutput('no match', 'info'); return true; }
      appendOutput(`<pre>${escapeHtml(hits.map(({ n, i }) => `${i + 1}. ${truncate(n.text, 44)}`).join('\n'))}</pre>`, 'info');
      return true;
    }
    if (sub === 'undo') {
      const restored = restoreLastDeleted();
      if (restored) appendOutput(`restored: ${escapeHtml(truncate(restored.text, 30))}`, 'success');
      else appendOutput('nothing to undo', 'info');
      return true;
    }
    return false;
  }

  function init() {
    render();
    els.add.addEventListener('click', () => open(null));
    els.save.addEventListener('click', saveEditor);
    els.remove.addEventListener('click', () => {
      if (editingId !== null) {
        const idx = notes.findIndex(n => n.id === editingId);
        if (idx >= 0) deleteByIndex(idx);
      } else {
        clearDraft();
      }
      close(true);
    });
    els.close.addEventListener('click', () => close(false));
    els.modal.addEventListener('click', e => { if (e.target === els.modal) close(false); });
    if (els.search) {
      els.search.addEventListener('input', () => {
        searchQuery = els.search.value;
        render();
      });
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && els.modal.classList.contains('show')) close(false);
    });
    if (els.togglePreview) els.togglePreview.addEventListener('click', togglePreviewMode);
    if (els.editor) {
      els.editor.addEventListener('input', () => {
        saveDraft();
        clearTimeout(previewDebounce);
        previewDebounce = setTimeout(updatePreview, 200);
      });
      els.editor.addEventListener('keydown', e => {
        if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); saveEditor(); }
        if (e.ctrlKey && e.key === 'b') { e.preventDefault(); wrapSelection('**', '**'); }
        if (e.ctrlKey && e.key === 'i') { e.preventDefault(); wrapSelection('*', '*'); }
        if (e.ctrlKey && e.key === 'k') { e.preventDefault(); wrapSelection('[', '](url)'); }
        if (e.ctrlKey && e.key === '`') { e.preventDefault(); wrapSelection('`', '`'); }
      });
    }
  }

  root.notes = {
    init,
    all: () => notes.slice(),
    count: () => notes.length,
    setBlurred,
    add: addNote,
    open,
    openNew: () => open(null),
    handleSub,
    undoDelete: restoreLastDeleted,
    lastDeletedAt: () => (undoStack.length ? undoStack[undoStack.length - 1].at : 0),
  };
})();
