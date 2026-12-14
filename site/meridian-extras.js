// Meridian Trilogy + Field Notes:
// 1. Character Relationship Network & 10-Year Timeline Graph (#english/universe)
// 2. Stateless 12-Theme Vocabulary Lexicon with Real Audio Clips (#english/lexicon)

import {
  ASSET_VER,
  CAST_GRAPH,
  CAST_EDGES,
  TIMELINE_EVENTS,
  FACTION_META,
} from './modules/cast-data.js?v=f15f999a';
import {
  openWordCardDrawer,
  toggleWordPodcast,
  stopWordPodcast,
  wordAudioRelPath,
  wordKey,
} from './modules/word-card-drawer.js?v=f15f999a';

function findDocIdByCourseAndCh(catalog, courseId, chId) {
  for (const s of catalog?.subjects || []) {
    if (s.id !== 'english') continue;
    for (const c of s.courses || []) {
      if (c.id !== courseId) continue;
      for (const tr of c.tracks || []) {
        for (const d of tr.docs || []) {
          if ((d.chapterMeta?.chapterId || '') === chId) return d.id;
        }
      }
    }
  }
  return '';
}

export function renderEnglishUniverse(helpers) {
  const { $, esc, icon, joinBase, CFG, resetReaderOverlay, renderNav, setBreadcrumb, setOutline, replayMainFade, catalog } = helpers;
  resetReaderOverlay();
  renderNav('english');
  setBreadcrumb('英语 / 人物关系与十年图谱');
  setOutline('');
  document.title = '人物关系与十年时间线图谱 — lectures';

  let activeSeason = 'all';
  let selectedId = 'Lin_CN_Student';
  let zoom = 1;
  let panX = 0;
  let panY = 0;

  const nodeMap = Object.fromEntries(CAST_GRAPH.map(n => [n.id, n]));

  const mainEl = $('#main');
  mainEl.innerHTML = `
    <a class="back-link" href="#subject/english">${icon('left')} 返回英语总目录</a>
    <section class="atlas-hero">
      <h1>子午线宇宙 · 25 位角色关系与十年时间线</h1>
      <p class="library-description">点击任意人物节点高亮其关系网与高光集数；支持滚轮缩放与拖拽平移，顶部可按季数筛选阵营。</p>
      <div class="eng-hero-actions" style="margin-top:12px;">
        <a class="eng-action-btn" href="#english/lexicon">📚 前往 12 大主题全站词库</a>
      </div>
    </section>

    <div class="uni-toolbar">
      <div class="uni-filter-pills" id="uni-filter-pills" role="tablist" aria-label="按季数筛选人物">
        ${[
          ['all', '全宇宙 25 人'],
          ['s1', 'S1 学术听说'],
          ['s2', 'S2 跨海之年'],
          ['s3', 'S3 暗流深水'],
          ['fn', '番外 离岸地图'],
          ['ah', '番外 打烊之后'],
        ].map(([k, lbl]) => `<button type="button" role="tab" aria-selected="${k === 'all'}" class="shelf-filter ${k === 'all' ? 'active' : ''}" data-season="${k}">${lbl}</button>`).join('')}
      </div>
      <div class="uni-legend">
        ${Object.values(FACTION_META).map(fm => `<span class="uni-legend-item"><i style="background:${fm.color}"></i>${esc(fm.label)}</span>`).join('')}
      </div>
    </div>

    <section class="uni-grid">
      <div class="uni-canvas-wrap" id="uni-canvas-wrap">
        <div class="uni-zoom-hud" aria-label="图谱缩放控制">
          <button type="button" class="uni-zoom-btn" id="uni-zoom-out" title="缩小">−</button>
          <span class="uni-zoom-val" id="uni-zoom-val">100%</span>
          <button type="button" class="uni-zoom-btn" id="uni-zoom-in" title="放大">+</button>
          <button type="button" class="uni-zoom-btn" id="uni-zoom-reset" title="重置视图">复位</button>
        </div>
        <svg class="uni-svg" id="uni-svg" viewBox="0 0 980 660" role="img" aria-label="人物关系网状图">
          <g id="uni-viewport">
            <g class="uni-edges" id="uni-edges"></g>
            <g class="uni-nodes" id="uni-nodes"></g>
          </g>
        </svg>
      </div>
      <aside class="uni-dossier" id="uni-dossier" aria-live="polite"></aside>
    </section>

    <section class="uni-timeline">
      <h2>十年剧情时间线（The Meridian Decade）</h2>
      <div class="uni-tl-grid">
        ${TIMELINE_EVENTS.map(ev => {
          const did = findDocIdByCourseAndCh(catalog, ev.docCourse, ev.docCh);
          return `
            <article class="uni-tl-card" style="--tl-accent:${ev.color}">
              <div class="uni-tl-top">
                <span class="uni-tl-era">${esc(ev.era)}</span>
                <span class="uni-tl-cefr">${esc(ev.cefr)}</span>
              </div>
              <h3>${esc(ev.title)}</h3>
              <p>${esc(ev.desc)}</p>
              ${did ? `<a class="uni-tl-go" href="#read/${esc(did)}">跳至代表集 →</a>` : `<span class="uni-tl-go" style="opacity:.5">制作上线中</span>`}
            </article>`;
        }).join('')}
      </div>
    </section>
  `;

  const svgEl = $('#uni-svg');
  const vpEl = $('#uni-viewport');
  const edgesEl = $('#uni-edges');
  const nodesEl = $('#uni-nodes');
  const dossierEl = $('#uni-dossier');
  const zoomValEl = $('#uni-zoom-val');

  function applyViewportTransform() {
    if (vpEl) vpEl.setAttribute('transform', `translate(${panX.toFixed(1)}, ${panY.toFixed(1)}) scale(${zoom.toFixed(3)})`);
    if (zoomValEl) zoomValEl.textContent = `${Math.round(zoom * 100)}%`;
  }

  function updateGraphAndDossier({ preserveFocusNodeId = '' } = {}) {
    const visibleNodes = CAST_GRAPH.filter(n => activeSeason === 'all' || n.seasons.includes(activeSeason));
    const visibleIds = new Set(visibleNodes.map(n => n.id));
    const visibleEdges = CAST_EDGES.filter(e => visibleIds.has(e.from) && visibleIds.has(e.to));
    if (!visibleIds.has(selectedId) && visibleNodes.length) {
      selectedId = visibleNodes[0].id;
    }
    const sel = nodeMap[selectedId] || visibleNodes[0];

    const connectedToSel = new Set([selectedId]);
    visibleEdges.forEach(e => {
      if (e.from === selectedId) connectedToSel.add(e.to);
      if (e.to === selectedId) connectedToSel.add(e.from);
    });
    const relEdges = visibleEdges.filter(e => e.from === selectedId || e.to === selectedId);

    mainEl.querySelectorAll('[data-season]').forEach(btn => {
      const act = btn.dataset.season === activeSeason;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-selected', String(act));
    });

    edgesEl.innerHTML = visibleEdges.map(e => {
      const a = nodeMap[e.from];
      const b = nodeMap[e.to];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 18;
      const hot = e.from === selectedId || e.to === selectedId;
      const lblW = Math.max(46, e.label.length * 10.5 + 14);
      return `
        <path class="uni-edge ${hot ? 'is-hot' : 'is-dim'}"
              d="M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}"
              data-from="${esc(e.from)}" data-to="${esc(e.to)}" />
        ${hot ? `
          <rect class="uni-edge-pill" x="${(mx - lblW / 2).toFixed(1)}" y="${(my - 9).toFixed(1)}" width="${lblW.toFixed(1)}" height="18" rx="9" />
          <text class="uni-edge-label" x="${mx}" y="${my + 3.5}" text-anchor="middle">${esc(e.label)}</text>
        ` : ''}`;
    }).join('');

    nodesEl.innerHTML = visibleNodes.map(n => {
      const f = FACTION_META[n.faction] || FACTION_META.core;
      const isSel = n.id === selectedId;
      const isConn = connectedToSel.has(n.id);
      const avUrl = joinBase(CFG.assetBase || '', `assets/english-36/avatars/${n.avatar}?v=${ASSET_VER}`);
      const r = n.id === 'Lin_CN_Student' || n.id === 'Student_Naomi' ? 28 : 23;
      return `
        <g class="uni-node ${isSel ? 'is-selected' : (isConn ? 'is-connected' : 'is-muted')}"
           data-node="${esc(n.id)}" transform="translate(${n.x},${n.y})" role="button" tabindex="0" aria-label="${esc(n.name)}" aria-pressed="${isSel}">
          <clipPath id="clip-${esc(n.id)}"><circle cx="0" cy="0" r="${r}"/></clipPath>
          <circle cx="0" cy="0" r="${r + 4}" class="uni-node-ring" style="stroke:${f.color}"/>
          <image href="${esc(avUrl)}" x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" clip-path="url(#clip-${esc(n.id)})" preserveAspectRatio="xMidYMin slice"/>
          <rect x="-52" y="${r + 5}" width="104" height="17" rx="8" class="uni-node-pill"/>
          <text x="0" y="${r + 17}" text-anchor="middle" class="uni-node-label">${esc(n.en)}</text>
        </g>`;
    }).join('');

    const selAv = joinBase(CFG.assetBase || '', `assets/english-36/avatars/${sel.avatar}?v=${ASSET_VER}`);
    const selFaction = FACTION_META[sel.faction] || FACTION_META.core;
    dossierEl.innerHTML = `
      <div class="uni-dossier-head">
        <img src="${esc(selAv)}" alt="${esc(sel.name)}" width="76" height="76">
        <div>
          <span class="uni-faction-tag" style="border-color:${selFaction.color};color:${selFaction.color}">${esc(selFaction.label)}</span>
          <h2>${esc(sel.name)}</h2>
          <div class="uni-dossier-role">${esc(sel.role)}</div>
        </div>
      </div>
      <p class="uni-dossier-bio">${esc(sel.bio)}</p>
      <div class="uni-dossier-sub">关联人物 (${relEdges.length})</div>
      <div class="uni-rel-chips">
        ${relEdges.map(e => {
          const otherId = e.from === sel.id ? e.to : e.from;
          const other = nodeMap[otherId];
          return `<button type="button" class="uni-rel-btn" data-jump-node="${esc(otherId)}"><strong>${esc(other?.en || otherId)}</strong> · ${esc(e.label)}</button>`;
        }).join('')}
      </div>
      <div class="uni-dossier-sub" style="margin-top:14px;">高光登场集数</div>
      <div class="uni-hl-links">
        ${(sel.highlights || []).map(h => {
          const did = findDocIdByCourseAndCh(catalog, h.course, h.ch);
          return did
            ? `<a class="eng-action-btn" href="#read/${esc(did)}">🎧 ${esc(h.label)}</a>`
            : `<span class="eng-action-btn" style="opacity:.55">${esc(h.label)}（即将上线）</span>`;
        }).join('')}
      </div>
    `;

    nodesEl.querySelectorAll('[data-node]').forEach(g => {
      const pick = () => {
        const nid = g.dataset.node;
        selectedId = nid;
        updateGraphAndDossier({ preserveFocusNodeId: nid });
      };
      g.onclick = pick;
      g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
    });
    dossierEl.querySelectorAll('[data-jump-node]').forEach(btn => {
      btn.onclick = () => {
        selectedId = btn.dataset.jumpNode;
        updateGraphAndDossier();
      };
    });

    if (preserveFocusNodeId) {
      nodesEl.querySelector(`[data-node="${CSS.escape(preserveFocusNodeId)}"]`)?.focus({ preventScroll: true });
    }
  }

  mainEl.querySelectorAll('[data-season]').forEach(btn => {
    btn.onclick = () => {
      activeSeason = btn.dataset.season;
      updateGraphAndDossier();
    };
  });

  // Pan & zoom controls on #uni-svg
  const setZoom = (nextZoom, cx = 490, cy = 330) => {
    const clamped = Math.max(0.7, Math.min(2.5, Math.round(nextZoom * 100) / 100));
    if (clamped === zoom) return;
    const ratio = clamped / zoom;
    panX = cx - (cx - panX) * ratio;
    panY = cy - (cy - panY) * ratio;
    zoom = clamped;
    applyViewportTransform();
  };
  $('#uni-zoom-in')?.addEventListener('click', () => setZoom(zoom * 1.2));
  $('#uni-zoom-out')?.addEventListener('click', () => setZoom(zoom * 0.84));
  $('#uni-zoom-reset')?.addEventListener('click', () => { zoom = 1; panX = 0; panY = 0; applyViewportTransform(); });

  svgEl?.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = svgEl.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 980;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 660;
    setZoom(zoom * (e.deltaY < 0 ? 1.12 : 0.9), sx, sy);
  }, { passive: false });

  let panDragging = false;
  let panStartX = 0;
  let panStartY = 0;
  let panMoved = false;
  svgEl?.addEventListener('pointerdown', e => {
    if (e.target.closest?.('.uni-node')) return;
    panDragging = true;
    panMoved = false;
    panStartX = e.clientX;
    panStartY = e.clientY;
    try { svgEl.setPointerCapture(e.pointerId); } catch {}
  });
  svgEl?.addEventListener('pointermove', e => {
    if (!panDragging) return;
    const rect = svgEl.getBoundingClientRect();
    const dx = ((e.clientX - panStartX) / Math.max(1, rect.width)) * 980;
    const dy = ((e.clientY - panStartY) / Math.max(1, rect.height)) * 660;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) panMoved = true;
    panX += dx;
    panY += dy;
    panStartX = e.clientX;
    panStartY = e.clientY;
    applyViewportTransform();
  });
  const endPan = () => { panDragging = false; };
  svgEl?.addEventListener('pointerup', endPan);
  svgEl?.addEventListener('pointercancel', endPan);

  updateGraphAndDossier();
  applyViewportTransform();
  replayMainFade();
}

// =========================================================================
// 2. Stateless 12-Theme Interactive Vocabulary Lexicon (#english/lexicon)
// =========================================================================

let lexiconIndexPromise = null;
let lexiconCorePromise = null;
let lexiconAllThemesPromise = null;
const lexiconThemePromises = new Map();
const clipAudio = new Audio();
let clipStopAt = 0;
let activeClipBtn = null;
let pendingSeekHandler = null;

function resetActiveClipBtn() {
  clipStopAt = 0;
  if (activeClipBtn) {
    activeClipBtn.classList.remove('is-playing');
    activeClipBtn.textContent = '▶ 原剧原声';
    activeClipBtn = null;
  }
}

export function stopClipAudio() {
  if (pendingSeekHandler) {
    clipAudio.removeEventListener('loadedmetadata', pendingSeekHandler);
    pendingSeekHandler = null;
  }
  if (!clipAudio.paused) clipAudio.pause();
  resetActiveClipBtn();
}

window.addEventListener('jf:audio-play', ev => {
  if (ev.detail?.source !== 'lexicon') stopClipAudio();
});

clipAudio.addEventListener('timeupdate', () => {
  if (clipStopAt > 0 && clipAudio.currentTime >= clipStopAt) {
    clipAudio.pause();
    resetActiveClipBtn();
  }
});
clipAudio.addEventListener('ended', resetActiveClipBtn);
clipAudio.addEventListener('error', resetActiveClipBtn);

function prepEntries(list) {
  for (const r of list || []) {
    if (r._hay === undefined) {
      const et = r.etym;
      const etTxt = et ? `${et.brk || ''} ${et.root || ''} ${et.rmean || ''} ${et.note || ''} ${(et.cog || []).join(' ')}` : '';
      r._hay = `${r.w || ''} ${r.zh || ''} ${r.col || ''} ${etTxt}`.toLowerCase();
    }
  }
  return list || [];
}

function loadLexiconIndex(helpers) {
  if (lexiconIndexPromise) return lexiconIndexPromise;
  const { joinBase, CFG } = helpers;
  const url = `${joinBase(CFG.contentBase || '', 'data/lexicon/index.json')}?v=${ASSET_VER}`;
  lexiconIndexPromise = fetch(url)
    .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .catch(err => { lexiconIndexPromise = null; throw err; });
  return lexiconIndexPromise;
}

function loadLexiconCore(helpers) {
  if (lexiconCorePromise) return lexiconCorePromise;
  const { joinBase, CFG } = helpers;
  const url = `${joinBase(CFG.contentBase || '', 'data/lexicon/core.json')}?v=${ASSET_VER}`;
  lexiconCorePromise = fetch(url)
    .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then(d => ({ ...d, entries: prepEntries(d.entries) }))
    .catch(err => { lexiconCorePromise = null; throw err; });
  return lexiconCorePromise;
}

function loadLexiconTheme(themeId, helpers) {
  if (lexiconThemePromises.has(themeId)) return lexiconThemePromises.get(themeId);
  const { joinBase, CFG } = helpers;
  const url = `${joinBase(CFG.contentBase || '', `data/lexicon/${themeId}.json`)}?v=${ASSET_VER}`;
  const p = fetch(url)
    .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then(d => ({ ...d, entries: prepEntries(d.entries) }))
    .catch(err => { lexiconThemePromises.delete(themeId); throw err; });
  lexiconThemePromises.set(themeId, p);
  return p;
}

function loadAllThemeShards(themes, helpers) {
  if (lexiconAllThemesPromise) return lexiconAllThemesPromise;
  const ids = (themes || []).map(t => t.id).filter(Boolean);
  lexiconAllThemesPromise = Promise.all(ids.map(id => loadLexiconTheme(id, helpers)))
    .then(chunks => {
      const seen = new Set();
      const merged = [];
      for (const ch of chunks) {
        for (const r of (ch.entries || [])) {
          const key = `${r.w}\0${r.cefr || ''}`;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(r);
          }
        }
      }
      return { entries: merged };
    })
    .catch(err => { lexiconAllThemesPromise = null; throw err; });
  return lexiconAllThemesPromise;
}

export async function renderEnglishLexicon(helpers) {
  const { $, esc, icon, joinBase, CFG, resetReaderOverlay, renderNav, setBreadcrumb, setOutline, replayMainFade } = helpers;
  resetReaderOverlay();
  renderNav('english');
  setBreadcrumb('英语 / 12 大主题全站词库');
  setOutline('');
  document.title = '12 大主题全站词库 — lectures';

  const mainEl = $('#main');
  mainEl.innerHTML = `
    <a class="back-link" href="#subject/english">${icon('left')} 返回英语总目录</a>
    <section class="atlas-hero">
      <h1>12 大主题全站词库（Meridian Lexicon）</h1>
      <p class="library-description">正在载入核心词库与剧集原声切片索引…</p>
    </section>
  `;

  let indexData;
  let coreData;
  try {
    [indexData, coreData] = await Promise.all([loadLexiconIndex(helpers), loadLexiconCore(helpers)]);
  } catch (err) {
    if (!mainEl.isConnected || location.hash.slice(1) !== 'english/lexicon') return;
    mainEl.innerHTML = `<div class="empty"><h1>词库加载失败</h1><p>${esc(err.message)}</p><button type="button" class="text-button" id="lex-retry-boot">重试</button></div>`;
    $('#lex-retry-boot')?.addEventListener('click', () => renderEnglishLexicon(helpers));
    return;
  }
  if (!mainEl.isConnected || location.hash.slice(1) !== 'english/lexicon') return;

  const data = indexData;
  let activeEntries = coreData.entries || [];
  let layer = 'core';   // 'core' (core+inline) | 'all'
  let theme = 'all';
  let cefr = 'all';
  let season = 'all';
  let kind = 'all';     // 'all' | 'word' | 'phrase'
  let query = '';
  let pageLimit = 60;
  let loadSeq = 0;

  const themeById = Object.fromEntries((data.themes || []).map(t => [t.id, t]));
  const renderedEntryByKey = new Map();

  mainEl.innerHTML = `
    <a class="back-link" href="#subject/english">${icon('left')} 返回英语总目录</a>
    <section class="atlas-hero">
      <h1>12 大主题全站词库（Meridian Lexicon）</h1>
      <p class="library-description">覆盖全系列 ${data.totalEntries.toLocaleString()} 个去重词汇与高阶短语（核心精讲 ${data.coreEntries.toLocaleString()} 词），${(data.deepEntries || data.totalEntries).toLocaleString()} 词已全面升级六维深度词卡 + 3声线双人播客精讲，${data.clipEntries.toLocaleString()} 词绑定剧集原声切片。</p>
      <div class="eng-hero-actions" style="margin-top:12px;">
        <a class="eng-action-btn" href="#english/universe">🕸️ 查看 25 人关系与十年图谱</a>
      </div>
    </section>

    <div class="lex-controls">
      <div class="lex-layer-switch" role="tablist" aria-label="词汇分层切换">
        <button type="button" role="tab" aria-selected="true" class="shelf-filter active" data-layer="core">★ 精选核心层（${data.coreEntries}）</button>
        <button type="button" role="tab" aria-selected="false" class="shelf-filter" data-layer="all">🌐 全量进阶层（${data.totalEntries}）</button>
      </div>
      <label class="search">
        ${icon('search')}
        <input id="lex-search-input" type="search" placeholder="搜索英文词条、词根（如 rupt / fin）、搭配或中文释义…" value="" aria-label="搜索词库">
      </label>
    </div>

    <section class="lex-theme-grid" aria-label="按 12 大主题筛选">
      <button type="button" class="lex-theme-btn active" data-theme="all">
        <span class="lex-tb-icon">✦</span>
        <span class="lex-tb-name">全部 12 主题</span>
        <span class="lex-tb-count" id="lex-count-all">${data.coreEntries}</span>
      </button>
      ${(data.themes || []).map(tm => `
        <button type="button" class="lex-theme-btn" data-theme="${esc(tm.id)}">
          <span class="lex-tb-icon">${tm.icon}</span>
          <span class="lex-tb-name">${esc(tm.label_zh)}</span>
          <span class="lex-tb-count" data-theme-count="${esc(tm.id)}">${tm.coreCount}</span>
        </button>`).join('')}
    </section>

    <div class="lex-subfilters">
      <div class="lex-pill-group">
        <span class="lex-pill-lbl">难度</span>
        ${['all', 'B1', 'B2', 'C1', 'C2'].map(v => `<button type="button" class="lex-mini-pill ${v === 'all' ? 'active' : ''}" data-cefr="${v}">${v === 'all' ? '全部' : v}</button>`).join('')}
      </div>
      <div class="lex-pill-group">
        <span class="lex-pill-lbl">季数</span>
        ${[['all', '全部'], ['s1', 'S1'], ['s2', 'S2'], ['s3', 'S3'], ['fn', '番外'], ['ah', '打烊之后']].map(([k, l]) => `<button type="button" class="lex-mini-pill ${k === 'all' ? 'active' : ''}" data-lex-season="${k}">${l}</button>`).join('')}
      </div>
      <div class="lex-pill-group">
        <span class="lex-pill-lbl">类型</span>
        ${[['all', '全部'], ['word', '单词'], ['phrase', '高阶短语']].map(([k, l]) => `<button type="button" class="lex-mini-pill ${k === 'all' ? 'active' : ''}" data-kind="${k}">${l}</button>`).join('')}
      </div>
      <div class="lex-result-count">当前命中 <strong id="lex-hit-num">0</strong> 条</div>
    </div>

    <section class="lex-cards-grid" id="lex-cards-grid"></section>
    <div class="lex-more-wrap" id="lex-more-wrap"></div>
  `;

  const gridEl = $('#lex-cards-grid');
  const moreWrapEl = $('#lex-more-wrap');
  const hitNumEl = $('#lex-hit-num');
  const searchInp = $('#lex-search-input');

  function filteredEntries() {
    const q = query.trim().toLowerCase();
    const out = [];
    for (const r of activeEntries) {
      if (layer === 'core' && r.tier !== 'core' && r.tier !== 'inline') continue;
      if (theme !== 'all' && !(r.th || []).includes(theme)) continue;
      if (cefr !== 'all' && r.cefr !== cefr) continue;
      if (season !== 'all' && !(r.ss || []).includes(season)) continue;
      if (kind === 'phrase' && !r.ph) continue;
      if (kind === 'word' && r.ph) continue;
      if (q && !(r._hay || '').includes(q)) continue;
      out.push(r);
    }
    return out;
  }

  function renderCard(r) {
    const thBadges = (r.th || []).map(tid => {
      const tm = themeById[tid];
      return tm ? `<span class="lex-theme-tag">${tm.icon} ${esc(tm.label_zh)}</span>` : '';
    }).join('');
    const tierBadge = r.tier === 'core' ? '核心精讲' : (r.tier === 'inline' ? '随文精讲' : r.cefr);
    const seasonsTxt = (r.ss || []).map(s => s.toUpperCase()).join(' / ');
    const cl = r.clip;
    const zc = r.zhClip;
    const et = r.etym;
    const jumpDoc = cl?.d || zc?.d || r.d || '';
    const wk = wordKey(r.w);
    const hasDeep = Boolean(r.hasDeep || r.deepAudio);
    const deepRel = r.deepAudio || wordAudioRelPath(r.w);
    renderedEntryByKey.set(wk, r);

    return `
      <article class="lex-card tier-${esc(r.tier)}">
        <div class="lex-card-head">
          <div class="lex-word-wrap">
            <strong class="lex-word">${esc(r.w)}</strong>
            ${r.ipa ? `<span class="lex-ipa">/${esc(r.ipa.replace(/^\/|\/$/g, ''))}/</span>` : ''}
            ${r.pos ? `<span class="lex-pos">${esc(r.pos)}</span>` : ''}
          </div>
          <div class="lex-badges">
            <span class="lex-badge is-${esc(r.tier)}">${esc(tierBadge)}</span>
            <span class="lex-badge">${esc(r.cefr)}</span>
            <span class="lex-badge">${esc(seasonsTxt)}</span>
          </div>
        </div>
        <div class="lex-zh">${esc(r.zh)}</div>
        ${r.col ? `<div class="lex-col"><span>搭配</span> ${esc(r.col)}</div>` : ''}
        ${et && (et.brk || et.note) ? `
          <div class="lex-etym">
            <div class="lex-etym-head">
              <span class="lex-etym-lbl">🧬 词源</span>
              ${et.root && et.root !== 'native-en' ? `<span class="lex-root-badge">${esc(et.root)}</span>` : ''}
              ${et.brk ? `<code>${esc(et.brk)}</code>` : ''}
            </div>
            ${et.note ? `<div class="lex-etym-note">${esc(et.note)}</div>` : ''}
            ${et.cog?.length ? `<div class="lex-etym-cog">同根家族：${esc(et.cog.join(' · '))}</div>` : ''}
          </div>` : ''}
        <div class="lex-themes-row">${thBadges}</div>
        ${hasDeep ? `
          <div class="lex-deep-actions">
            <button type="button" class="lex-deep-podcast-btn" data-deep-word="${esc(r.w)}" data-deep-audio="${esc(deepRel)}">🎙 双人播客精讲</button>
            <button type="button" class="lex-deep-card-btn" data-card-key="${esc(wk)}">📖 六维深度词卡</button>
          </div>` : ''}
        ${cl ? `
          <div class="lex-clip-box">
            <div class="lex-clip-meta">
              <span>${esc(cl.lbl)} · ${esc(cl.spk)}</span>
              <div class="lex-clip-btns">
                <button type="button" class="lex-play-btn"
                        data-url="${esc(joinBase(CFG.audioBase || '', cl.u))}"
                        data-start="${cl.s}" data-end="${cl.e}">▶ 原剧原声</button>
                ${zc ? `
                  <button type="button" class="lex-play-btn is-zh-clip"
                          data-url="${esc(joinBase(CFG.audioBase || '', zc.u))}"
                          data-start="${zc.s}" data-end="${zc.e}"
                          title="${esc(zc.lbl || '')}">${zc.kind === 'root' && zc.root ? `🎙 同根精讲 · ${esc(zc.root)}` : '🎙 晓彤词源精讲'}</button>` : ''}
              </div>
            </div>
            <div class="lex-clip-en">“${esc(cl.en)}”</div>
            ${cl.zh ? `<div class="lex-clip-zh">${esc(cl.zh)}</div>` : ''}
          </div>` : (zc ? `
          <div class="lex-clip-box">
            <div class="lex-clip-meta">
              <span>${esc(zc.lbl || '晓彤词源精讲')} · Coach_ZH</span>
              <button type="button" class="lex-play-btn is-zh-clip"
                      data-url="${esc(joinBase(CFG.audioBase || '', zc.u))}"
                      data-start="${zc.s}" data-end="${zc.e}">${zc.kind === 'root' && zc.root ? `🎙 同根精讲 · ${esc(zc.root)}` : '🎙 晓彤词源精讲'}</button>
            </div>
          </div>` : '')}
        <div class="lex-card-foot">
          ${jumpDoc ? `<a class="lex-jump-link" href="#read/${esc(jumpDoc)}">打开对应讲义与精读 →</a>` : ''}
        </div>
      </article>`;
  }

  function syncFilterChrome() {
    mainEl.querySelectorAll('[data-layer]').forEach(b => {
      const act = b.dataset.layer === layer;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    });
    mainEl.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('active', b.dataset.theme === theme));
    mainEl.querySelectorAll('[data-cefr]').forEach(b => b.classList.toggle('active', b.dataset.cefr === cefr));
    mainEl.querySelectorAll('[data-lex-season]').forEach(b => b.classList.toggle('active', b.dataset.lexSeason === season));
    mainEl.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('active', b.dataset.kind === kind));
    const allCntEl = $('#lex-count-all');
    if (allCntEl) allCntEl.textContent = String(layer === 'core' ? data.coreEntries : data.totalEntries);
    (data.themes || []).forEach(tm => {
      const el = mainEl.querySelector(`[data-theme-count="${CSS.escape(tm.id)}"]`);
      if (el) el.textContent = String(layer === 'core' ? tm.coreCount : tm.totalCount);
    });
  }

  function renderCardsOnly() {
    syncFilterChrome();
    const items = filteredEntries();
    const shown = items.slice(0, pageLimit);
    if (hitNumEl) hitNumEl.textContent = String(items.length);
    if (gridEl) {
      gridEl.innerHTML = shown.map(renderCard).join('') || '<div class="empty"><p>当前筛选条件下暂无匹配词条。</p></div>';
    }
    if (moreWrapEl) {
      moreWrapEl.innerHTML = items.length > pageLimit
        ? `<button type="button" class="eng-action-btn primary" id="lex-load-more">继续展开（剩余 ${items.length - pageLimit} 词）</button>`
        : '';
      $('#lex-load-more')?.addEventListener('click', () => { pageLimit += 80; renderCardsOnly(); });
    }
  }

  async function ensureActiveEntriesAndRender() {
    const seq = ++loadSeq;
    syncFilterChrome();
    try {
      if (layer === 'core') {
        const c = await loadLexiconCore(helpers);
        if (seq !== loadSeq || !gridEl?.isConnected) return;
        activeEntries = c.entries || [];
        renderCardsOnly();
        return;
      }
      if (gridEl) {
        gridEl.innerHTML = `<div class="loading" style="grid-column:1/-1">$ loading ${theme === 'all' ? '12 theme shards' : esc(theme)}…</div>`;
      }
      if (moreWrapEl) moreWrapEl.innerHTML = '';
      const chunk = theme === 'all'
        ? await loadAllThemeShards(data.themes, helpers)
        : await loadLexiconTheme(theme, helpers);
      if (seq !== loadSeq || !gridEl?.isConnected) return;
      activeEntries = chunk.entries || [];
      renderCardsOnly();
    } catch (err) {
      if (seq !== loadSeq || !gridEl?.isConnected) return;
      gridEl.innerHTML = `<div class="empty" style="grid-column:1/-1"><h2>词库分片加载失败</h2><p>${esc(err.message)}</p><button type="button" class="text-button" id="lex-retry-chunk">重试</button></div>`;
      $('#lex-retry-chunk')?.addEventListener('click', ensureActiveEntriesAndRender);
    }
  }

  // Event bindings (bound once to shell)
  mainEl.querySelectorAll('[data-layer]').forEach(b => {
    b.onclick = () => {
      if (layer === b.dataset.layer) return;
      layer = b.dataset.layer;
      pageLimit = 60;
      ensureActiveEntriesAndRender();
    };
  });
  mainEl.querySelectorAll('[data-theme]').forEach(b => {
    b.onclick = () => {
      if (theme === b.dataset.theme) return;
      theme = b.dataset.theme;
      pageLimit = 60;
      if (layer === 'all') ensureActiveEntriesAndRender();
      else renderCardsOnly();
    };
  });
  mainEl.querySelectorAll('[data-cefr]').forEach(b => {
    b.onclick = () => { cefr = b.dataset.cefr; pageLimit = 60; renderCardsOnly(); };
  });
  mainEl.querySelectorAll('[data-lex-season]').forEach(b => {
    b.onclick = () => { season = b.dataset.lexSeason; pageLimit = 60; renderCardsOnly(); };
  });
  mainEl.querySelectorAll('[data-kind]').forEach(b => {
    b.onclick = () => { kind = b.dataset.kind; pageLimit = 60; renderCardsOnly(); };
  });

  if (searchInp) {
    let isComposing = false;
    let debTimer = 0;
    const applyQuery = () => {
      query = searchInp.value;
      pageLimit = 60;
      renderCardsOnly();
    };
    searchInp.addEventListener('compositionstart', () => { isComposing = true; });
    searchInp.addEventListener('compositionend', () => {
      isComposing = false;
      clearTimeout(debTimer);
      applyQuery();
    });
    searchInp.addEventListener('input', () => {
      if (isComposing) return;
      clearTimeout(debTimer);
      debTimer = setTimeout(applyQuery, 120);
    });
  }

  gridEl?.addEventListener('click', ev => {
    const deepPlayBtn = ev.target.closest('.lex-deep-podcast-btn');
    if (deepPlayBtn) {
      stopClipAudio();
      toggleWordPodcast(deepPlayBtn.dataset.deepWord || '', deepPlayBtn.dataset.deepAudio || '', deepPlayBtn, helpers);
      return;
    }
    const deepCardBtn = ev.target.closest('.lex-deep-card-btn');
    if (deepCardBtn) {
      const rec = renderedEntryByKey.get(deepCardBtn.dataset.cardKey || '');
      openWordCardDrawer(rec?.w || deepCardBtn.dataset.cardKey || '', rec || null, helpers);
      return;
    }
    const btn = ev.target.closest('.lex-play-btn');
    if (!btn) return;
    stopWordPodcast();
    const url = btn.dataset.url;
    const s = Math.max(0, parseFloat(btn.dataset.start) || 0);
    const e = parseFloat(btn.dataset.end) || (s + 4);
    if (activeClipBtn === btn && !clipAudio.paused) {
      stopClipAudio();
      return;
    }
    stopClipAudio();
    window.dispatchEvent(new CustomEvent('jf:audio-play', { detail: { source: 'lexicon' } }));
    activeClipBtn = btn;
    btn.classList.add('is-playing');
    btn.textContent = '❚❚ 正在试听…';
    clipStopAt = e + 0.12;
    const sameUrl = clipAudio.datasetUrl === url;
    if (!sameUrl) {
      clipAudio.src = url;
      clipAudio.datasetUrl = url;
    }
    const seekAndPlay = () => {
      pendingSeekHandler = null;
      try { clipAudio.currentTime = s; } catch {}
      clipAudio.play().catch(resetActiveClipBtn);
    };
    if (sameUrl && clipAudio.readyState >= 1) seekAndPlay();
    else {
      pendingSeekHandler = seekAndPlay;
      clipAudio.addEventListener('loadedmetadata', seekAndPlay, { once: true });
    }
  });

  renderCardsOnly();
  replayMainFade();
}
