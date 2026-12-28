(function () {
  const root = window.TabOS = window.TabOS || {};
  const { escapeHtml } = root.utils;

  function sanitizeLinkHref(escapedUrl) {
    const raw = escapedUrl
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
    try {
      const url = new URL(raw);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
      return url.href.replace(/"/g, '%22').replace(/'/g, '%27');
    } catch {
      return null;
    }
  }

  function renderMarkdown(md, noteId) {
    let checkIdx = 0;
    const codeBlocks = [];
    let html = escapeHtml(md);

    // Shield fenced code blocks from subsequent markdown regexes & <br> conversion
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.push(`<pre><code>${code.trim()}</code></pre>`) - 1;
      return `\u0000CB${idx}\u0000`;
    });
    html = html.replace(/^(\|.+\|)\s*\n(\|[\s\-:|]+\|)\s*\n((?:\|.+\|\s*\n?)+)/gm, (_, header, sep, body) => {
      const thCells = header.split('|').filter(c => c.trim()).map(c => `<th>${c.trim()}</th>`).join('');
      const rows = body.trim().split('\n').map(row => {
        const cells = row.split('|').filter(c => c.trim()).map(c => `<td>${c.trim()}</td>`).join('');
        return `<tr>${cells}</tr>`;
      }).join('');
      return `<table><thead><tr>${thCells}</tr></thead><tbody>${rows}</tbody></table>`;
    });

    html = html.replace(/^---+$/gm, '<hr>');
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    html = html.replace(/^- \[([ xX])\] (.+)$/gm, (_, state, label) => {
      const checked = state.toLowerCase() === 'x' ? ' checked' : '';
      const idx = checkIdx++;
      const attrs = noteId ? ` data-note-id="${escapeHtml(noteId)}" data-check-idx="${idx}"` : ' disabled';
      return `<div class="checklist-item"><input type="checkbox"${checked}${attrs}><span>${label}</span></div>`;
    });
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/`(.+?)`/g, '<code>$1</code>');
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(?:^<li>.*<\/li>\n?)+/gm, match => `<ul>${match.replace(/\n/g, '')}</ul>`);
    html = html.replace(/\[(.+?)\]\((https?:\/\/.+?)\)/g, (_, text, url) => {
      const safeUrl = sanitizeLinkHref(url);
      if (!safeUrl) return text;
      return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    });
    html = html.replace(/\n/g, '<br>');
    html = html.replace(/<\/(h[1-3]|pre|table|blockquote|hr|ul|div)><br>/g, '</$1>');
    html = html.replace(/<br><(h[1-3]|pre|table|blockquote|hr|ul|div)/g, '<$1');
    html = html.replace(/(?:<br>)?\u0000CB(\d+)\u0000(?:<br>)?/g, (_, idx) => codeBlocks[Number(idx)] || '');
    return html;
  }

  function extractTags(text) {
    // Match #tag tokens without matching markdown headings ("# Heading")
    const found = new Set();
    const re = /(^|[\s,(])#([a-z][a-z0-9_-]*)/gi;
    let m;
    while ((m = re.exec(text))) found.add(m[2].toLowerCase());
    return [...found];
  }

  function renderTags(note) {
    const tags = extractTags(note.text);
    if (!tags.length) return '';
    return `<div class="note-tags">${tags.map(t => `<span class="note-tag" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</span>`).join('')}</div>`;
  }

  function truncate(text, len) {
    const first = text.split('\n')[0].replace(/^#+\s*/, '').replace(/\*\*/g, '');
    return first.length > len ? `${first.slice(0, len)}...` : first;
  }

  root.notesMd = {
    sanitizeLinkHref,
    renderMarkdown,
    extractTags,
    renderTags,
    truncate,
  };
})();
