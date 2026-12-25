(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;

  const TOGGLE_WIDGETS = [
    { id: 'calendar', selector: '#calendarPanel' },
    { id: 'todo', selector: '#todoPanel' },
    { id: 'notes', selector: '#stickyPanel' },
    { id: 'countdown', selector: '#countdownPanel' },
    { id: 'facts', selector: '#factBar' },
  ];

  function visibility() {
    return storage.getJson(storage.keys.widgetVisibility, {});
  }

  function saveVisibility(next) {
    storage.setJson(storage.keys.widgetVisibility, next);
  }

  const DEFAULT_HIDDEN = new Set(['facts']);

  function isVisible(id) {
    const val = visibility()[id];
    if (val === undefined) return !DEFAULT_HIDDEN.has(id);
    return val !== false;
  }

  function applyVisibility() {
    TOGGLE_WIDGETS.forEach(w => {
      const el = document.querySelector(w.selector);
      if (el) el.classList.toggle('widget-hidden', !isVisible(w.id));
    });
  }

  function setWidgetVisible(id, visible) {
    if (!TOGGLE_WIDGETS.some(w => w.id === id)) return false;
    const next = visibility();
    next[id] = !!visible;
    saveVisibility(next);
    applyVisibility();
    return true;
  }

  function toggleWidget(id) {
    return setWidgetVisible(id, !isVisible(id));
  }

  function resetVisibility() {
    saveVisibility({});
    applyVisibility();
  }

  root.layout = {
    init: applyVisibility,
    applyVisibility,
    setWidgetVisible,
    toggleWidget,
    resetVisibility,
    isVisible,
    widgets: () => TOGGLE_WIDGETS.map(w => w.id),
  };
})();
