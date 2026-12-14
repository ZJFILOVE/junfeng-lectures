// Level-Calibrated Vocabulary Highlighting + Synced Chinese Engine
import { openWordCardDrawer, toggleWordPodcast, wordAudioRelPath } from './word-card-drawer.js?v=e452d6ee';

export const VOCAB_STORAGE_KEY = 'eng-studio-vocab';
const VOCAB_ASSET_VER = 'e452d6ee';

function escHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function buildWordRevealHtml(text, esc = escHtml) {
  const tokens = String(text || '').split(/(\s+)/);
  let wIdx = 0;
  return tokens.map(tok => {
    if (!tok) return '';
    if (/^\s+$/.test(tok)) return tok;
    const html = `<span class="avg-word" data-widx="${wIdx}">${esc(tok)}</span>`;
    wIdx += 1;
    return html;
  }).join('');
}

const vocabIndexCache = new Map();

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compileVocabIndex(data) {
  if (!data || !Array.isArray(data.entries)) return null;
  const tierRank = { core: 3, inline: 2, level: 1 };
  const byId = new Map();
  const singleFormMap = new Map();
  const phraseMap = new Map();
  const phrases = [];

  for (const entry of data.entries) {
    if (!entry || !entry.id) continue;
    byId.set(entry.id, entry);
    const r = tierRank[entry.tier] || 0;
    for (const rawForm of (entry.forms || [entry.en])) {
      const f = String(rawForm || '').trim().toLowerCase();
      if (!f) continue;
      if (f.includes(' ') || f.includes('-')) {
        const prev = phraseMap.get(f);
        if (!prev || r > (tierRank[prev.tier] || 0)) {
          phraseMap.set(f, entry);
          if (!prev) phrases.push(f);
        }
      } else {
        const prev = singleFormMap.get(f);
        if (!prev || r > (tierRank[prev.tier] || 0)) {
          singleFormMap.set(f, entry);
        }
      }
    }
  }

  phrases.sort((a, b) => b.length - a.length);
  // Safari < 16.4 compatible boundary matching (no lookbehind)
  const phraseRegex = phrases.length
    ? new RegExp(`(^|[^A-Za-z])(${phrases.map(escapeRegex).join('|')})(?![A-Za-z])`, 'gi')
    : null;

  return { docId: data.docId || '', cefr: data.cefr || '', byId, singleFormMap, phraseMap, phraseRegex };
}

export async function loadChapterVocab(doc, helpers = null) {
  if (!doc?.id) return null;
  if (vocabIndexCache.has(doc.id)) return vocabIndexCache.get(doc.id);
  const cfg = helpers?.CFG || window.LECTURES_CONFIG || {};
  const joinFn = helpers?.joinBase || ((base, rel) => (base ? `${base.replace(/\/+$/, '')}/${rel.replace(/^\/+/, '')}` : `./${rel.replace(/^\.\//, '')}`));
  const url = `${joinFn(cfg.contentBase || '', `data/vocab/${doc.id}.json`)}?v=${VOCAB_ASSET_VER}`;
  const promise = fetch(url)
    .then(res => {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then(json => (json ? compileVocabIndex(json) : null))
    .catch(() => {
      vocabIndexCache.delete(doc.id);
      return null;
    });
  vocabIndexCache.set(doc.id, promise);
  return promise;
}

export function renderEnWithVocab(text, vocabIndex, { wordReveal = true, esc = escHtml } = {}) {
  const src = String(text || '');
  if (!src) return { html: '', matchedIds: [] };
  if (!vocabIndex) {
    return { html: wordReveal ? buildWordRevealHtml(src, esc) : esc(src), matchedIds: [] };
  }

  const matchedIds = [];
  const matchedSet = new Set();
  const markMatched = entry => {
    if (entry && !matchedSet.has(entry.id)) {
      matchedSet.add(entry.id);
      matchedIds.push(entry.id);
    }
  };

  let wIdx = 0;
  const renderWordChunk = chunk => {
    const tokens = chunk.split(/(\s+)/);
    return tokens.map(tok => {
      if (!tok) return '';
      if (/^\s+$/.test(tok)) return tok;
      const m = tok.match(/^([^A-Za-z0-9]*)([A-Za-z][A-Za-z'’-]*[A-Za-z]|[A-Za-z]+)([^A-Za-z0-9]*)$/);
      if (m) {
        const [, lead, core, trail] = m;
        const low = core.replace(/’/g, "'").toLowerCase();
        let entry = vocabIndex.singleFormMap.get(low);
        let suffix = '';
        let displayCore = core;
        if (!entry && (low.endsWith("'s") || low.endsWith("s'"))) {
          const base = low.endsWith("'s") ? low.slice(0, -2) : low.slice(0, -1);
          entry = vocabIndex.singleFormMap.get(base);
          if (entry) {
            const cut = low.endsWith("'s") ? -2 : -1;
            suffix = core.slice(cut);
            displayCore = core.slice(0, cut);
          }
        }
        if (entry) {
          markMatched(entry);
          if (wordReveal) {
            const html = `${esc(lead)}<span class="avg-word vocab-hl vocab-tier-${entry.tier}" data-widx="${wIdx}" data-vocab-id="${entry.id}">${esc(displayCore)}</span>${esc(suffix)}${esc(trail)}`;
            wIdx += 1;
            return html;
          }
          return `${esc(lead)}<span class="vocab-hl vocab-tier-${entry.tier}" data-vocab-id="${entry.id}">${esc(displayCore)}</span>${esc(suffix)}${esc(trail)}`;
        }
      }
      if (wordReveal) {
        const html = `<span class="avg-word" data-widx="${wIdx}">${esc(tok)}</span>`;
        wIdx += 1;
        return html;
      }
      return esc(tok);
    }).join('');
  };

  if (!vocabIndex.phraseRegex) {
    return { html: renderWordChunk(src), matchedIds };
  }

  let out = '';
  let lastIdx = 0;
  vocabIndex.phraseRegex.lastIndex = 0;
  let match;
  while ((match = vocabIndex.phraseRegex.exec(src)) !== null) {
    const preSep = match[1] || '';
    const phraseText = match[2] || '';
    const phraseStart = match.index + preSep.length;
    if (phraseStart > lastIdx) {
      out += renderWordChunk(src.slice(lastIdx, phraseStart));
    }
    const entry = vocabIndex.phraseMap.get(phraseText.toLowerCase());
    if (entry) {
      markMatched(entry);
      if (wordReveal) {
        const pToks = phraseText.split(/(\s+)/);
        out += pToks.map(pt => {
          if (!pt) return '';
          if (/^\s+$/.test(pt)) return pt;
          const html = `<span class="avg-word vocab-hl vocab-tier-${entry.tier}" data-widx="${wIdx}" data-vocab-id="${entry.id}">${esc(pt)}</span>`;
          wIdx += 1;
          return html;
        }).join('');
      } else {
        out += `<span class="vocab-hl vocab-tier-${entry.tier}" data-vocab-id="${entry.id}">${esc(phraseText)}</span>`;
      }
    } else {
      out += renderWordChunk(phraseText);
    }
    lastIdx = phraseStart + phraseText.length;
  }
  if (lastIdx < src.length) {
    out += renderWordChunk(src.slice(lastIdx));
  }
  return { html: out, matchedIds };
}

export function renderZhWithVocab(zhText, matchedIds, vocabIndex, esc = escHtml) {
  const src = String(zhText || '');
  if (!src) return '';
  if (!vocabIndex || !matchedIds || !matchedIds.length) return esc(src);

  const tierRank = { core: 3, inline: 2, level: 1 };
  const candidates = [];
  for (const vid of matchedIds) {
    const entry = vocabIndex.byId.get(vid);
    if (!entry || !entry.zhMatches || !entry.zhMatches.length) continue;
    for (const stem of entry.zhMatches) {
      if (stem && stem.length >= 2) {
        candidates.push({ stem, entry });
      }
    }
  }
  if (!candidates.length) return esc(src);

  candidates.sort((a, b) => (b.stem.length - a.stem.length) || ((tierRank[b.entry.tier] || 0) - (tierRank[a.entry.tier] || 0)));

  const used = new Uint8Array(src.length);
  const spans = [];
  for (const { stem, entry } of candidates) {
    let from = 0;
    while (from < src.length) {
      const idx = src.indexOf(stem, from);
      if (idx < 0) break;
      let free = true;
      for (let k = idx; k < idx + stem.length; k++) {
        if (used[k]) { free = false; break; }
      }
      if (free) {
        for (let k = idx; k < idx + stem.length; k++) used[k] = 1;
        spans.push({ start: idx, end: idx + stem.length, entry });
      }
      from = idx + stem.length;
    }
  }
  if (!spans.length) return esc(src);

  spans.sort((a, b) => a.start - b.start);
  let out = '';
  let cur = 0;
  for (const sp of spans) {
    if (sp.start > cur) out += esc(src.slice(cur, sp.start));
    out += `<span class="vocab-hl-zh vocab-tier-${sp.entry.tier}" data-vocab-id="${sp.entry.id}">${esc(src.slice(sp.start, sp.end))}</span>`;
    cur = sp.end;
  }
  if (cur < src.length) out += esc(src.slice(cur));
  return out;
}

let vocabTipEl = null;
let docTapDismissBound = false;

function getVocabTipEl() {
  if (vocabTipEl && document.body.contains(vocabTipEl)) return vocabTipEl;
  vocabTipEl = document.createElement('div');
  vocabTipEl.id = 'vocab-float-tip';
  vocabTipEl.className = 'vocab-float-tip';
  vocabTipEl.hidden = true;
  document.body.appendChild(vocabTipEl);
  return vocabTipEl;
}

export function hideVocabTip() {
  if (vocabTipEl) vocabTipEl.hidden = true;
  document.querySelectorAll('.is-vocab-linked').forEach(el => el.classList.remove('is-vocab-linked'));
}

export function bindVocabInteractions(containerEl, vocabIndex) {
  if (!containerEl || !vocabIndex) return;
  if (containerEl._vocabIndex === vocabIndex && containerEl._vocabBound) return;
  containerEl._vocabIndex = vocabIndex;
  if (containerEl._vocabBound) return;
  containerEl._vocabBound = true;

  let activeTarget = null;
  let hideTimer = 0;
  const cancelHideTimer = () => {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = 0; }
  };
  const scheduleHideTip = () => {
    cancelHideTimer();
    hideTimer = setTimeout(() => {
      activeTarget = null;
      hideVocabTip();
    }, 180);
  };
  const showForTarget = target => {
    cancelHideTimer();
    const idx = containerEl._vocabIndex;
    if (!idx) return;
    if (target.closest('.is-vocab-off')) return;
    const vid = target.dataset.vocabId;
    const entry = idx.byId.get(vid);
    if (!entry) return;

    hideVocabTip();
    activeTarget = target;
    const scope = target.closest('.lyric-line, .avg-dialog-box, .qa-box-wrap, .reading-zh-details') || containerEl;
    const safeVid = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(vid) : String(vid).replace(/"/g, '\\"');
    scope.querySelectorAll(`[data-vocab-id="${safeVid}"]`).forEach(el => el.classList.add('is-vocab-linked'));
    if (scope !== containerEl) {
      target.classList.add('is-vocab-linked');
    }

    const tip = getVocabTipEl();
    if (!tip.dataset.boundTipHover) {
      tip.dataset.boundTipHover = '1';
      tip.addEventListener('pointerenter', cancelHideTimer);
      tip.addEventListener('pointerleave', scheduleHideTip);
      tip.addEventListener('click', e => {
        const deepPlayBtn = e.target.closest('.vocab-tip-deep-play');
        if (deepPlayBtn) {
          e.preventDefault();
          e.stopPropagation();
          toggleWordPodcast(
            deepPlayBtn.dataset.word || '',
            deepPlayBtn.dataset.audio || '',
            deepPlayBtn,
            { CFG: window.LECTURES_CONFIG || {} }
          );
          return;
        }
        const deepCardBtn = e.target.closest('.vocab-tip-deep-card');
        if (deepCardBtn) {
          e.preventDefault();
          e.stopPropagation();
          const curIdx = containerEl._vocabIndex;
          const entryObj = curIdx?.byId.get(deepCardBtn.dataset.vid || '') || null;
          openWordCardDrawer(deepCardBtn.dataset.word || '', entryObj, { CFG: window.LECTURES_CONFIG || {} });
          activeTarget = null;
          hideVocabTip();
          return;
        }
        const playBtn = e.target.closest('.vocab-tip-play');
        if (!playBtn) return;
        e.preventDefault();
        e.stopPropagation();
        const start_s = parseFloat(playBtn.dataset.start);
        const end_s = parseFloat(playBtn.dataset.end);
        const word = playBtn.dataset.word || '';
        const tab = playBtn.dataset.tab || 'vocab_breakdown';
        const url = playBtn.dataset.url || '';
        if (Number.isFinite(start_s)) {
          window.dispatchEvent(new CustomEvent('jf:jump-zh-breakdown', {
            detail: { start_s, end_s: Number.isFinite(end_s) ? end_s : null, tab, url, word },
          }));
          activeTarget = null;
          hideVocabTip();
        }
      });
    }
    const badge = entry.tier === 'core' ? '核心词' : (entry.tier === 'inline' ? '随文词' : entry.level);
    const ipaTxt = entry.ipa ? `/${entry.ipa.replace(/^\/|\/$/g, '')}/` : '';
    const et = entry.etym;
    const etymHtml = et && (et.brk || et.note)
      ? `<div class="vocab-tip-etym">
           <span class="v-etym-tag">🧬 词源</span>
           ${et.root && et.root !== 'native-en' ? `<span class="v-etym-root">${escHtml(et.root)}</span>` : ''}
           ${et.brk ? `<code>${escHtml(et.brk)}</code>` : ''}
           ${et.note ? `<span>${escHtml(et.note)}</span>` : ''}
           ${et.cog?.length ? `<div class="v-etym-cog">同根：${escHtml(et.cog.join(' · '))}</div>` : ''}
         </div>`
      : '';
    const hasZhClip = Boolean(entry.zhClip && Number.isFinite(entry.zhClip.s));
    const hasDeep = Boolean(entry.hasDeep || entry.deepAudio);
    const hasAction = hasZhClip || hasDeep;
    const zc = entry.zhClip || {};
    const actionLabel = (zc.kind === 'root' && zc.root)
      ? `🎙 听同根词精讲 (${zc.root})`
      : '🎙 跳听词源精讲';
    const deepAudioPath = entry.deepAudio || wordAudioRelPath(entry.en);
    const actionHtml = hasAction
      ? `<div class="vocab-tip-actions">
           ${hasDeep ? `<button type="button" class="vocab-tip-deep-play" data-word="${escHtml(entry.en)}" data-audio="${escHtml(deepAudioPath)}">🎙 双人精讲</button>` : ''}
           ${hasDeep ? `<button type="button" class="vocab-tip-deep-card" data-word="${escHtml(entry.en)}" data-vid="${escHtml(entry.id)}">📖 六维深解</button>` : ''}
           ${hasZhClip ? `<button type="button" class="vocab-tip-play" data-start="${zc.s}" data-end="${zc.e ?? ''}" data-tab="${escHtml(zc.tab || 'vocab_breakdown')}" data-url="${escHtml(zc.u || '')}" data-word="${escHtml(entry.en)}">${escHtml(actionLabel)}</button>` : ''}
         </div>`
      : '';
    tip.classList.toggle('has-action', hasAction);
    tip.innerHTML = `
      <div class="vocab-tip-head">
        <strong>${escHtml(entry.en)}</strong>
        ${ipaTxt ? `<span class="vocab-tip-ipa">${escHtml(ipaTxt)}</span>` : ''}
        <span class="vocab-tip-badge">${escHtml(badge)}</span>
      </div>
      <div class="vocab-tip-body">
        ${entry.pos ? `<span class="vocab-tip-pos">${escHtml(entry.pos)}</span>` : ''}${escHtml(entry.zh || '')}
      </div>
      ${etymHtml}
      ${actionHtml}
    `;
    tip.hidden = false;

    const r = target.getBoundingClientRect();
    const tw = tip.offsetWidth || 260;
    const th = tip.offsetHeight || 84;
    let left = r.left + r.width / 2 - tw / 2;
    left = Math.max(12, Math.min(window.innerWidth - tw - 12, left));
    let top = r.top - th - 8;
    if (top < 12) top = Math.min(window.innerHeight - th - 12, r.bottom + 8);
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  };

  containerEl.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const hit = e.target.closest('.vocab-hl, .vocab-hl-zh');
    if (!hit || !containerEl.contains(hit)) return;
    cancelHideTimer();
    if (hit === activeTarget && vocabTipEl && !vocabTipEl.hidden) return;
    showForTarget(hit);
  });

  containerEl.addEventListener('pointerout', e => {
    if (e.pointerType === 'touch') return;
    const hit = e.target.closest('.vocab-hl, .vocab-hl-zh');
    if (!hit) return;
    const rel = e.relatedTarget?.closest?.('.vocab-hl, .vocab-hl-zh');
    if (rel && rel.dataset.vocabId === hit.dataset.vocabId && containerEl.contains(rel)) return;
    if (e.relatedTarget?.closest?.('#vocab-float-tip')) {
      cancelHideTimer();
      return;
    }
    scheduleHideTip();
  });

  containerEl.addEventListener('click', e => {
    const hit = e.target.closest('.vocab-hl, .vocab-hl-zh');
    if (!hit || !containerEl.contains(hit) || hit.closest('.is-vocab-off')) return;
    // On touch or inside lyric-line button, show/toggle tooltip without triggering parent line jump
    const isTouchLike = window.matchMedia?.('(hover: none)').matches || hit.closest('.lyric-line');
    if (isTouchLike) {
      e.preventDefault();
      e.stopPropagation();
      if (activeTarget === hit && vocabTipEl && !vocabTipEl.hidden) {
        activeTarget = null;
        hideVocabTip();
      } else {
        showForTarget(hit);
      }
    }
  });

  if (!docTapDismissBound) {
    docTapDismissBound = true;
    document.addEventListener('pointerdown', e => {
      if (!vocabTipEl || vocabTipEl.hidden) return;
      if (!e.target.closest?.('.vocab-hl, .vocab-hl-zh, #vocab-float-tip')) {
        activeTarget = null;
        hideVocabTip();
      }
    }, { passive: true });
  }

  containerEl.addEventListener('scroll', hideVocabTip, { passive: true, capture: true });
}

let _sharedVocabTpl = null;
function replaceTextNodeWithHtml(textNode, htmlStr) {
  if (!_sharedVocabTpl) _sharedVocabTpl = document.createElement('template');
  _sharedVocabTpl.innerHTML = htmlStr;
  textNode.parentNode?.replaceChild(_sharedVocabTpl.content, textNode);
}

export function applyProseVocabHighlights(proseEl, vocabIndex) {
  if (!proseEl || !vocabIndex) return;
  const vocabOff = (() => { try { return localStorage.getItem(VOCAB_STORAGE_KEY) === '0'; } catch { return false; } })();
  proseEl.classList.toggle('is-vocab-off', vocabOff);
  if (proseEl.dataset.vocabApplied === vocabIndex.docId) {
    bindVocabInteractions(proseEl, vocabIndex);
    return;
  }
  proseEl.dataset.vocabApplied = vocabIndex.docId;

  let skipH2 = false;
  let skipSub = false;
  let sectionMatchedIds = new Set();

  const processBlock = (blockEl, activeSectionSet) => {
    const blockMatched = new Set();
    const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || p.closest('h1,h2,h3,h4,h5,h6,code,pre,a,button,summary,.katex,.vocab-hl,.vocab-hl-zh')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    const enNodes = [];
    const zhNodes = [];
    for (const tn of textNodes) {
      const val = tn.nodeValue;
      const inZhDetails = Boolean(tn.parentElement?.closest('.reading-zh-details'));
      if (!inZhDetails && /[A-Za-z]{3,}/.test(val)) {
        enNodes.push(tn);
      }
      if (/[\u4e00-\u9fff]{2,}/.test(val)) {
        zhNodes.push(tn);
      }
    }

    for (const tn of enNodes) {
      const res = renderEnWithVocab(tn.nodeValue, vocabIndex, { wordReveal: false, esc: escHtml });
      if (res.matchedIds.length) {
        res.matchedIds.forEach(id => {
          blockMatched.add(id);
          activeSectionSet.add(id);
        });
        replaceTextNodeWithHtml(tn, res.html);
      }
    }

    const activeIds = blockMatched.size ? Array.from(blockMatched) : Array.from(activeSectionSet);
    if (activeIds.length) {
      for (const tn of zhNodes) {
        if (!tn.isConnected) continue;
        const zhHtml = renderZhWithVocab(tn.nodeValue, activeIds, vocabIndex, escHtml);
        if (zhHtml.includes('vocab-hl-zh')) {
          replaceTextNodeWithHtml(tn, zhHtml);
        }
      }
      if (enNodes.length && zhNodes.some(n => !n.isConnected)) {
        const w2 = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            if (!node.nodeValue || !/[\u4e00-\u9fff]{2,}/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
            const p = node.parentElement;
            if (!p || p.closest('h1,h2,h3,h4,h5,h6,code,pre,a,button,summary,.katex,.vocab-hl,.vocab-hl-zh')) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          },
        });
        const mixedZh = [];
        while (w2.nextNode()) mixedZh.push(w2.currentNode);
        for (const tn of mixedZh) {
          const zhHtml = renderZhWithVocab(tn.nodeValue, activeIds, vocabIndex, escHtml);
          if (zhHtml.includes('vocab-hl-zh')) {
            replaceTextNodeWithHtml(tn, zhHtml);
          }
        }
      }
    }
  };

  const visibleJobs = [];
  const deferredJobs = [];
  for (const child of Array.from(proseEl.children)) {
    const tag = child.tagName;
    if (tag === 'H2') {
      const txt = child.textContent || '';
      skipH2 = /Part\s*2|Core Vocabulary|核心.*词汇/i.test(txt);
      skipSub = false;
      sectionMatchedIds = new Set();
      continue;
    }
    if (tag === 'H3') {
      const txt = child.textContent || '';
      skipSub = /Listening Cloze|盲听填空/i.test(txt);
      sectionMatchedIds = new Set();
      continue;
    }
    if (tag === 'H4') {
      const txt = child.textContent || '';
      if (/Listening Cloze|盲听填空/i.test(txt)) skipSub = true;
      continue;
    }
    if (skipH2 || skipSub) continue;
    const job = { el: child, sectionSet: sectionMatchedIds };
    if (child.hidden) deferredJobs.push(job);
    else visibleJobs.push(job);
  }

  for (const job of visibleJobs) {
    processBlock(job.el, job.sectionSet);
  }

  if (deferredJobs.length) {
    let cursor = 0;
    const sched = typeof requestIdleCallback === 'function'
      ? fn => requestIdleCallback(fn, { timeout: 250 })
      : fn => setTimeout(fn, 16);
    const runBatch = () => {
      if (!proseEl.isConnected || proseEl.dataset.vocabApplied !== vocabIndex.docId) return;
      const end = Math.min(cursor + 6, deferredJobs.length);
      for (; cursor < end; cursor++) {
        processBlock(deferredJobs[cursor].el, deferredJobs[cursor].sectionSet);
      }
      if (cursor < deferredJobs.length) sched(runBatch);
    };
    sched(runBatch);
  }

  bindVocabInteractions(proseEl, vocabIndex);
}
