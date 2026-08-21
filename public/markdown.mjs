// Minimal markdown -> HTML for the sheet answer format:
// headings (#####), bold/italic/inline code, fenced code blocks, bullet/numbered lists, paragraphs.
export function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(s) {
  s = escapeHtml(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return s;
}

export function mdToHtml(md) {
  if (!md) return '';
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let inCode = false, codeBuf = [];
  let listType = null;
  let paraBuf = [];

  const flushPara = () => {
    if (paraBuf.length) {
      html += `<p>${inline(paraBuf.join(' '))}</p>\n`;
      paraBuf = [];
    }
  };
  const closeList = () => {
    if (listType) { html += `</${listType}>\n`; listType = null; }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (!inCode) { flushPara(); closeList(); inCode = true; codeBuf = []; }
      else { html += `<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>\n`; inCode = false; }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }

    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) { flushPara(); closeList(); html += `<h4>${inline(h[1])}</h4>\n`; continue; }

    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      flushPara();
      if (listType !== 'ul') { closeList(); html += '<ul>\n'; listType = 'ul'; }
      html += `<li>${inline(bullet[1])}</li>\n`;
      continue;
    }

    const numbered = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (numbered) {
      flushPara();
      if (listType !== 'ol') { closeList(); html += '<ol>\n'; listType = 'ol'; }
      html += `<li value="${numbered[1]}">${inline(numbered[2])}</li>\n`;
      continue;
    }

    if (line.trim() === '') { flushPara(); closeList(); continue; }
    if (/^\d+$/.test(line.trim())) continue; // stray code-line-number artifacts from source
    paraBuf.push(line.trim());
  }
  flushPara();
  closeList();
  return html;
}
