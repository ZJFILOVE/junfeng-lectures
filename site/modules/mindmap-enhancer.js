// ASCII Mind-Map Beautifier & Interactive Fullscreen Zoom Support
function escHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function isAsciiMindMap(rawText) {
  if (!rawText) return false;
  const hasTreeChars = /(\+[-+]+\+|[├└┌┐┘┤┬┴┼─│]{2,}|^\s*\|\s*$)/m.test(rawText);
  const bracketNodes = (rawText.match(/\[[^\]\n]{3,}\]/g) || []).length;
  return hasTreeChars && bracketNodes >= 2;
}

function formatMindMapHtml(rawText) {
  const escaped = escHtml(rawText);
  return escaped
    .replace(/\[([^\]\n]+)\]/g, (_, inner) => {
      const low = inner.toLowerCase();
      let cls = 'mm-node';
      if (/^(avoid|trap|pitfall|don't|禁忌|误区)/i.test(low)) cls += ' is-warn';
      else if (/^(apply|step|action|result|策略|步骤|结果)/i.test(low)) cls += ' is-accent';
      return `<span class="${cls}">[${inner}]</span>`;
    })
    .replace(/\b(Step\s+\d+\s*:|Phase\s+\d+\s*:|Stage\s+\d+\s*:)/gi, '<span class="mm-step">$1</span>')
    .replace(/([├└┌┐┘┤┬┴┼│─]+|\+[-+]+\+)/g, '<span class="mm-branch">$1</span>');
}

export function enhanceAsciiMindMaps(proseEl, lightboxCtrl) {
  if (!proseEl) return;
  proseEl.querySelectorAll('.code-wrap').forEach(wrap => {
    const code = wrap.querySelector('pre > code');
    if (!code) return;
    const langMatch = code.className.match(/language-([a-z0-9_+-]+)/i);
    const lang = (langMatch ? langMatch[1] : 'text').toLowerCase();
    if (lang !== 'text' && lang !== 'plaintext' && lang !== 'ascii') return;

    const rawText = code.textContent || '';
    if (!isAsciiMindMap(rawText)) return;

    const richHtml = formatMindMapHtml(rawText);
    code.innerHTML = richHtml;
    wrap.classList.add('mindmap-card');

    const bar = wrap.querySelector('.code-bar');
    if (bar) {
      const labelEl = bar.querySelector('span');
      if (labelEl) labelEl.innerHTML = '<span class="mm-badge">🧭 思维导图</span>';

      const copyBtn = bar.querySelector('.code-copy');
      const actions = document.createElement('div');
      actions.className = 'mm-bar-actions';

      const fitBtn = document.createElement('button');
      fitBtn.type = 'button';
      fitBtn.className = 'mm-tool-btn';
      fitBtn.textContent = '自适应';
      fitBtn.title = '切换紧凑适应屏宽 / 原宽滚动';
      fitBtn.onclick = () => {
        const isFit = wrap.classList.toggle('is-fit');
        fitBtn.classList.toggle('active', isFit);
      };
      actions.appendChild(fitBtn);

      if (lightboxCtrl?.openTextMindmap) {
        const zoomBtn = document.createElement('button');
        zoomBtn.type = 'button';
        zoomBtn.className = 'mm-tool-btn';
        zoomBtn.textContent = '⤢ 全屏缩放';
        zoomBtn.title = '全屏平移与缩放查看思维导图';
        zoomBtn.onclick = () => {
          const h = wrap.previousElementSibling?.textContent?.trim() || '思维导图';
          lightboxCtrl.openTextMindmap(`<pre class="lightbox-mm-pre">${richHtml}</pre>`, h);
        };
        actions.appendChild(zoomBtn);
      }

      if (copyBtn) actions.appendChild(copyBtn);
      bar.appendChild(actions);
    }
  });
}
