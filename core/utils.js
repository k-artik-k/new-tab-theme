(function () {
  const root = window.TabOS = window.TabOS || {};

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value) || 0));
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));
  }

  function formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${d}-${m}-${y}`;
  }

  function parseDateValue(value) {
    const v = String(value || '').trim().toLowerCase();
    if (!v) return null;
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (v === 'today' || v === 'tod' || v === 'td') return formatDate(d);
    if (v === 'tomorrow' || v === 'tmr' || v === 'tmrw' || v === 'tom') {
      d.setDate(d.getDate() + 1);
      return formatDate(d);
    }
    if (v === 'nextweek' || v === 'week') {
      d.setDate(d.getDate() + 7);
      return formatDate(d);
    }
    const rel = v.match(/^(?:in|\+)?(\d{1,3})d$/);
    if (rel) {
      d.setDate(d.getDate() + Number(rel[1]));
      return formatDate(d);
    }
    const days = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
    if (days[v] !== undefined) {
      let diff = (days[v] - d.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      d.setDate(d.getDate() + diff);
      return formatDate(d);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const [y, m, day] = v.split('-').map(Number);
      return `${String(day).padStart(2, '0')}-${String(m).padStart(2, '0')}-${y}`;
    }
    const full = v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (full) {
      const day = Number(full[1]);
      const mon = Number(full[2]);
      const yr = Number(full[3]);
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        return `${String(day).padStart(2, '0')}-${String(mon).padStart(2, '0')}-${yr}`;
      }
      return null;
    }
    const short = v.match(/^(\d{1,2})[-/](\d{1,2})$/);
    if (short) {
      const day = Number(short[1]);
      const mon = Number(short[2]);
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        let yr = d.getFullYear();
        const candidate = new Date(yr, mon - 1, day);
        if (candidate < d) yr++;
        return `${String(day).padStart(2, '0')}-${String(mon).padStart(2, '0')}-${yr}`;
      }
    }
    return null;
  }

  function parseLocalDate(value) {
    if (!value) return null;
    const [d, m, y] = value.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  function pick(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function parseExpr(str) {
    let pos = 0;
    function peek() {
      while (pos < str.length && /\s/.test(str[pos])) pos++;
      return str[pos] || '';
    }
    function parsePrimary() {
      peek();
      if (str[pos] === '(') {
        pos++;
        const v = parseAddSub();
        peek();
        if (str[pos] === ')') pos++; else throw new Error(')');
        return v;
      }
      const match = str.slice(pos).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
      if (!match) throw new Error('num');
      pos += match[0].length;
      return Number(match[0]);
    }
    function parseUnary() {
      peek();
      if (str[pos] === '-') { pos++; return -parseUnary(); }
      if (str[pos] === '+') { pos++; return parseUnary(); }
      return parsePow();
    }
    function parsePow() {
      let b = parsePrimary();
      peek();
      if (pos + 1 < str.length && str[pos] === '*' && str[pos + 1] === '*') {
        pos += 2;
        const exp = parseUnary();
        if (Math.abs(b) > 1 && Math.abs(exp) > 300) return Infinity;
        b = b ** exp;
      }
      return b;
    }
    function parseMulDiv() {
      let l = parseUnary();
      while (true) {
        peek();
        if (str[pos] === '*' && str[pos + 1] !== '*') { pos++; l *= parseUnary(); }
        else if (str[pos] === '/') { pos++; l /= parseUnary(); }
        else if (str[pos] === '%') { pos++; l %= parseUnary(); }
        else break;
      }
      return l;
    }
    function parseAddSub() {
      let l = parseMulDiv();
      while (true) {
        peek();
        if (str[pos] === '+') { pos++; l += parseMulDiv(); }
        else if (str[pos] === '-') { pos++; l -= parseMulDiv(); }
        else break;
      }
      return l;
    }
    const r = parseAddSub();
    peek();
    if (pos < str.length) throw new Error('end');
    return r;
  }

  function tryConvert(expr) {
    const s = expr.trim().toLowerCase();
    // Percentage of: "25% of 400"
    const pct = s.match(/^(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)$/);
    if (pct) {
      const val = (Number(pct[1]) / 100) * Number(pct[2]);
      return `${+val.toFixed(6)}`;
    }
    const m = s.match(/^(-?\d+(?:\.\d+)?)\s*([a-z]+)\s+(?:to|in)\s+([a-z]+)$/);
    if (!m) return null;
    const n = Number(m[1]);
    const from = m[2];
    const to = m[3];
    const temp = {
      'c->f': v => v * 9 / 5 + 32,
      'f->c': v => (v - 32) * 5 / 9,
      'c->k': v => v + 273.15,
      'k->c': v => v - 273.15,
      'f->k': v => (v - 32) * 5 / 9 + 273.15,
      'k->f': v => (v - 273.15) * 9 / 5 + 32,
    };
    const tk = `${from}->${to}`;
    if (temp[tk]) return `${+temp[tk](n).toFixed(4)} ${to}`;
    const groups = [
      { km: 1000, m: 1, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254 },
      { kg: 1000, g: 1, lb: 453.59237, oz: 28.349523 },
      { l: 1, ml: 0.001, gal: 3.785411784 },
      { d: 86400, h: 3600, hr: 3600, min: 60, s: 1, sec: 1 },
      { tb: 1024 ** 4, gb: 1024 ** 3, mb: 1024 ** 2, kb: 1024, b: 1 },
    ];
    for (const g of groups) {
      if (g[from] !== undefined && g[to] !== undefined) {
        const val = n * g[from] / g[to];
        return `${+val.toFixed(6)} ${to}`;
      }
    }
    return null;
  }

  function tryMath(expr) {
    const s = expr.trim();
    if (!s || s.startsWith('/')) return null;
    if (!/^[\d\s+\-*/().%^]+$/.test(s)) return null;
    if (!/[+\-*/%^]/.test(s)) return null;
    try {
      const result = parseExpr(s.replace(/\^/g, '**'));
      return typeof result === 'number' && isFinite(result) ? result : null;
    } catch {
      return null;
    }
  }

  root.utils = {
    clamp,
    escapeHtml,
    formatDate,
    parseDateValue,
    parseLocalDate,
    pick,
    tryMath,
    tryConvert,
  };
})();
