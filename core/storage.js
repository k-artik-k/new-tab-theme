(function () {
  const root = window.TabOS = window.TabOS || {};

  const DEFAULT_CONFIG = {
    user: 'user',
    host: 'tabos',
    distro: 'tabos',
    accent: '#39c5bb',
    startupAnim: true,
    searchEngine: 'google',
  };

  const DEFAULT_RAIN = {
    enabled: false,
    intensity: 45,
    windDirection: 105,
    windSpeed: 20,
    sound: false,
    thunder: true,
  };

  const DEFAULT_SNOW = {
    enabled: false,
    weather: 'calm',
    windOffset: 0,
    sound: false,
    persist: false,
  };

  const keys = {
    config: 'termConfig',
    userShortcuts: 'userShortcuts',
    disabledShortcuts: 'disabledShortcuts',
    history: 'cmdHistory',
    notes: 'stickyNotes',
    noteDraft: 'noteDraft',
    todos: 'todos',
    todoGroups: 'todoGroups',
    todoFilter: 'todoFilter',
    rain: 'rainSettings',
    snow: 'snowSettings',
    factMode: 'factMode',
    leaderboard: 'chickenLeaderboard',
    blurState: 'blurState',
    widgetVisibility: 'widgetVisibility',
    countdowns: 'countdowns',
    snowSnapshot: 'snowSnapshot',
  };

  function safeJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function setJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  const storage = {
    keys,
    defaults: {
      config: DEFAULT_CONFIG,
      rain: DEFAULT_RAIN,
      snow: DEFAULT_SNOW,
    },
    getRaw(key) {
      return localStorage.getItem(key);
    },
    setRaw(key, value) {
      localStorage.setItem(key, value);
    },
    getJson: safeJson,
    setJson,
    loadConfig() {
      const stored = safeJson(keys.config, {});
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return { ...DEFAULT_CONFIG };
      const next = { ...DEFAULT_CONFIG };
      Object.keys(DEFAULT_CONFIG).forEach(key => {
        if (stored[key] !== undefined && typeof stored[key] === typeof DEFAULT_CONFIG[key]) {
          next[key] = stored[key];
        }
      });
      if (typeof next.user === 'string') next.user = next.user.slice(0, 50);
      if (typeof next.host === 'string') next.host = next.host.slice(0, 50);
      if (typeof next.distro === 'string') next.distro = next.distro.slice(0, 50);
      return next;
    },
    saveConfig(config) {
      setJson(keys.config, config);
    },
    loadRain() {
      const stored = safeJson(keys.rain, {});
      return stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...DEFAULT_RAIN, ...stored } : { ...DEFAULT_RAIN };
    },
    saveRain(rain) {
      setJson(keys.rain, rain);
    },
    loadSnow() {
      const stored = safeJson(keys.snow, {});
      return stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...DEFAULT_SNOW, ...stored } : { ...DEFAULT_SNOW };
    },
    saveSnow(snow) {
      setJson(keys.snow, snow);
    },
    describe() {
      return [
        `${keys.config}: identity and accent`,
        `${keys.userShortcuts}: custom shortcuts`,
        `${keys.disabledShortcuts}: disabled built-in shortcuts`,
        `${keys.history}: command history`,
        `${keys.notes}: notes`,
        `${keys.noteDraft}: unsaved note draft`,
        `${keys.todos}: tasks`,
        `${keys.todoGroups}: custom task groups`,
        `${keys.todoFilter}: active task group tab`,
        `${keys.rain}: rain settings`,
        `${keys.snow}: snow settings`,
        `${keys.factMode}: fact mode`,
        `${keys.leaderboard}: chicken scores`,
        `${keys.blurState}: blur state`,
        `${keys.widgetVisibility}: widget visibility`,
        `${keys.countdowns}: countdowns`,
        `${keys.snowSnapshot}: optional snowdrift snapshot`,
      ];
    },
  };

  root.storage = storage;
})();
