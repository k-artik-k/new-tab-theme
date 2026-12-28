(function () {
  const root = window.TabOS = window.TabOS || {};
  const storage = root.storage;
  const { escapeHtml } = root.utils;
  const core = root.core;

  const ALIAS_MAP = {
    t: 'todo',
    task: 'todo',
    tasks: 'todo',
    n: 'cat',
    note: 'cat',
    notes: 'cat',
    r: 'rain',
    sn: 'snow',
    s: 'g',
    play: 'game',
    cfg: 'config',
    c: 'clear',
    h: 'help',
    w: 'widget',
    sc: 'shortcut',
    f: 'fact',
    b: 'blur',
    cd: 'countdown',
    br: 'brave',
  };

  const BUILTIN_SHORTCUTS = {
    yt: { url: 'https://youtube.com', desc: 'YouTube' },
    youtube: { url: 'https://youtube.com', desc: 'YouTube' },
    gpt: { url: 'https://chatgpt.com', desc: 'ChatGPT' },
    chatgpt: { url: 'https://chatgpt.com', desc: 'ChatGPT' },
    claude: { url: 'https://claude.ai', desc: 'Claude AI' },
    gemini: { url: 'https://gemini.google.com', desc: 'Google Gemini' },
    github: { url: 'https://github.com', desc: 'GitHub' },
    gh: { url: 'https://github.com', desc: 'GitHub' },
    gitam: { url: 'https://login.gitam.edu', desc: 'GITAM Login' },
    mail: { url: 'https://mail.google.com', desc: 'Gmail' },
    gmail: { url: 'https://mail.google.com', desc: 'Gmail' },
    duo: { url: 'https://www.duolingo.com', desc: 'Duolingo' },
    duolingo: { url: 'https://www.duolingo.com', desc: 'Duolingo' },
    lc: { url: 'https://leetcode.com', desc: 'LeetCode' },
    leetcode: { url: 'https://leetcode.com', desc: 'LeetCode' },
    reddit: { url: 'https://reddit.com', desc: 'Reddit' },
    twitter: { url: 'https://twitter.com', desc: 'Twitter / X' },
    x: { url: 'https://twitter.com', desc: 'Twitter / X' },
    drive: { url: 'https://drive.google.com', desc: 'Google Drive' },
    maps: { url: 'https://maps.google.com', desc: 'Google Maps' },
    notion: { url: 'https://notion.so', desc: 'Notion' },
  };

  const catalog = [
    ['help', 'commands'],
    ['clear', 'clear'],
    ['time', 'current time'],
    ['history', 'recent commands'],
    ['config', 'settings'],
    ['config accent <color>', 'accent color'],
    ['widget list', 'widgets'],
    ['widget toggle <name>', 'toggle widget'],
    ['shortcut list', 'shortcuts'],
    ['shortcut add <name> <url>', 'add shortcut'],
    ['rain on|off', 'rain'],
    ['rain mist|calm|storm', 'rain preset'],
    ['snow on|off', 'snow'],
    ['snow calm|breeze|strong|blizzard', 'snow weather'],
    ['snow melt', 'melt piled snow'],
    ['snow persist on|off', 'keep drift on new tab'],
    ['fact', 'next fact'],
    ['t', 'list tasks'],
    ['t <task> [#group @tmr]', 'quick add task'],
    ['t group add|del <name>', 'manage task groups'],
    ['+ <task>', 'shortest add task'],
    ['done <id>', 'complete task'],
    ['t pin <id>', 'pin focus task'],
    ['todo list', 'tasks'],
    ['todo add <task>', 'add task'],
    ['game chicken|snake|pacman|tetris', 'play'],
    ['note [text]', 'note'],
    ['note ls', 'list notes'],
    ['note edit <n>', 'edit note'],
    ['note find <q>', 'search notes'],
    ['note tags', 'list tags'],
    ['note tag <tag>', 'filter by tag'],
    ['note del <n>', 'delete note'],
    ['note pin <n>', 'pin note'],
    ['cd <name> <date>', 'add countdown'],
    ['cd del <n>', 'remove countdown'],
    ['brave <query>', 'Brave search'],
    ['config search google|brave', 'default search'],
    ['undo', 'undo delete'],
    ['export', 'download backup'],
    ['import', 'restore backup'],
    ['gpt <prompt>', 'ChatGPT'],
    ['claude <prompt>', 'Claude AI'],
    ['yt <query>', 'YouTube'],
    ['s <query>', 'Google search'],
    ['blur', 'privacy'],
    ['reset', 'reset all data'],
  ];

  const HELP_SECTIONS = {
    main: [
      ['t [task]', 'list / add task'],
      ['done / del <id>', 'finish / remove'],
      ['note [text]', 'open / add note'],
      ['note ls|edit|tags|pin', 'browse notes'],
      ['cd <name> <time|date>', 'countdown / timer'],
      ['snow [preset|off]', 'snowfall'],
      ['rain [preset|off]', 'rain'],
      ['s / brave <q>', 'web search'],
      ['yt / gpt / claude', 'quick launch'],
      ['game <name>', 'chicken snake pacman tetris'],
      ['accent <color>', 'accent color'],
      ['widget <name>', 'toggle panel'],
      ['blur', 'privacy blur'],
      ['undo / clear', 'restore / clear'],
      ['export / import', 'backup json'],
    ],
    todo: [
      ['t', 'active tasks'],
      ['t <task> #work', 'add w/ category'],
      ['+ <task>', 'quick add'],
      ['t ls work|study', 'filter category'],
      ['t cat <id> <name>', 'set group'],
      ['t edit <id> <text>', 'rename task'],
      ['t pin <id>', 'pin focus task'],
      ['t group add|del <n>', 'manage groups'],
      ['done <id>', 'complete'],
      ['undone <id>', 'reopen'],
      ['t del <id>', 'delete'],
      ['t clear', 'clear done'],
      ['#work @tmr weekly', 'flags'],
    ],
    rain: [
      ['rain on|off', 'toggle'],
      ['mist|calm|storm', 'preset'],
      ['intensity <0-100>', 'density'],
      ['wind <dir> <spd>', 'angle & speed'],
      ['sound on|off', 'audio'],
      ['thunder on|off', 'lightning'],
    ],
    snow: [
      ['snow on|off', 'toggle'],
      ['calm|breeze', 'light / windy'],
      ['strong|blizzard', 'heavy / whiteout'],
      ['wind <-100..100>', 'tilt left / right'],
      ['sound on|off', 'audio'],
      ['melt / clear / reset', 'melt / balls / 0px'],
      ['persist on|off', 'keep across tabs'],
      ['drag / click / wheel', 'roll · collapse · wind'],
    ],
    config: [
      ['accent <color>', 'preset or #hex'],
      ['search google|brave', 'default search'],
      ['user|host <val>', 'prompt name'],
      ['enable|disable', 'widget visibility'],
      ['startup on|off', 'boot animation'],
      ['storage / reset', 'keys / wipe all'],
    ],
  };

  let userShortcuts = storage.getJson(storage.keys.userShortcuts, {});
  let disabledShortcuts = storage.getJson(storage.keys.disabledShortcuts, []);

  function allShortcuts() {
    const builtins = {};
    Object.entries(BUILTIN_SHORTCUTS).forEach(([key, value]) => {
      if (!disabledShortcuts.includes(key)) builtins[key] = value;
    });
    return { ...builtins, ...userShortcuts };
  }

  function saveShortcuts() {
    storage.setJson(storage.keys.userShortcuts, userShortcuts);
    storage.setJson(storage.keys.disabledShortcuts, disabledShortcuts);
  }

  function listShortcuts() {
    const entries = Object.entries(allShortcuts());
    if (!entries.length) return core.appendOutput('no shortcuts.', 'info');
    const lines = entries.map(([k, v]) => `/${k}  ->  ${v.desc}`).join('\n');
    core.appendOutput(`<pre>${escapeHtml(lines)}</pre>`, 'info');
    if (disabledShortcuts.length) core.appendOutput(`${disabledShortcuts.length} built-in disabled.`, 'info');
  }

  function handleShortcut(words, original) {
    const sub = words[1] || 'list';
    const originalParts = original.split(/\s+/).filter(Boolean);
    if (sub === 'list' || sub === 'ls') {
      listShortcuts();
      core.appendOutput('usage: /shortcut add <name> <url> [desc], /shortcut delete <name>', 'info');
      return;
    }
    if (sub === 'add' || sub === 'set') {
      const name = originalParts[2] ? originalParts[2].toLowerCase().replace(/[^a-z0-9_-]/g, '') : '';
      const url = originalParts[3] || '';
      if (!name || !url) return core.appendOutput('usage: /shortcut add <name> <url> [desc]', 'error');
      const descIndex = original.indexOf(url) + url.length;
      const desc = original.slice(descIndex).trim() || name;
      const finalUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      userShortcuts[name] = { url: finalUrl, desc };
      disabledShortcuts = disabledShortcuts.filter(key => key !== name);
      saveShortcuts();
      core.appendOutput(`shortcut /${escapeHtml(name)} -> ${escapeHtml(finalUrl)}`, 'success');
      return;
    }
    if (sub === 'delete' || sub === 'remove' || sub === 'rm' || sub === 'del') {
      const name = words[2];
      if (!name) return core.appendOutput('usage: /shortcut delete <name>', 'error');
      if (userShortcuts[name]) {
        delete userShortcuts[name];
        saveShortcuts();
        core.appendOutput(`removed custom shortcut /${escapeHtml(name)}`, 'success');
        return;
      }
      if (BUILTIN_SHORTCUTS[name]) {
        if (!disabledShortcuts.includes(name)) disabledShortcuts.push(name);
        saveShortcuts();
        core.appendOutput(`disabled /${escapeHtml(name)}. restore with /shortcut restore ${escapeHtml(name)}`, 'success');
        return;
      }
      core.appendOutput(`shortcut not found: ${escapeHtml(name)}`, 'error');
      return;
    }
    if (sub === 'restore') {
      const name = words[2];
      disabledShortcuts = disabledShortcuts.filter(key => key !== name);
      saveShortcuts();
      core.appendOutput(`restored /${escapeHtml(name)}`, 'success');
      return;
    }
    core.appendOutput('usage: /shortcut list|add|delete|restore', 'error');
  }

  function showHelp(topic) {
    const key = topic && HELP_SECTIONS[topic] ? topic : 'main';
    const rows = HELP_SECTIONS[key]
      .map(([cmd, desc]) => `<div class="help-row"><span class="help-cmd">${escapeHtml(cmd)}</span><span class="help-desc">${escapeHtml(desc)}</span></div>`)
      .join('');
    const footer = key === 'main'
      ? '<div class="help-foot">help todo · rain · snow · config</div>'
      : '';
    core.appendOutput(`<div class="help-table">${rows}${footer}</div>`, '');
  }

  root.shortcuts = {
    all: allShortcuts,
    user: () => ({ ...userShortcuts }),
    disabled: () => disabledShortcuts.slice(),
    handle: handleShortcut,
  };

  root.helpData = {
    aliases: ALIAS_MAP,
    catalog,
    showHelp,
  };
})();
