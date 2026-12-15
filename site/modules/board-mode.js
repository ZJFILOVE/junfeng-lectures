// Unified Wang Hong Notability Academic Handwritten Board Engine (board.v1)
// Serves both Main Lecture Boards and Exercise/Recitation Boards on junfeng-lectures.

const KATEX_MACROS = {
  '\\mathdollar': '\\$',
  '\\textsc': '\\mathrm{#1}',
  '\\textperthousand': '\\text{‰}',
  '\\slash': '/',
};

const ICON_PATHS = {
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  board: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 9h6M7 12.5h10"/>',
  exercise: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  core: '<circle cx="12" cy="12" r="8"/><path d="m9 12 2 2 4-4"/>',
  split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
};

export function boardIcon(name, cls = 'board-ico') {
  const d = ICON_PATHS[name] || ICON_PATHS.board;
  return `<span class="reicon-wrap" aria-hidden="true"><svg class="reicon ${cls}" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`;
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeTex(raw, displayMode = false) {
  let s = String(raw ?? '')
    .replace(/^[ \t]*(?:>[ \t]*)+/gm, '')
    .replace(/\\dagger@/g, '\\dagger @')
    .replace(/\\sideset\{([^}]*)\}\{([^}]*)\}\\sum/g, '\\mathop{{\\sum}^{$2}}')
    .replace(/\\cline\{[^}]*\}/g, '\\hline')
    .trim();
  if (!/\\begin\{/.test(s)) {
    s = s.replace(/\\\\(?=[A-Za-z#|&%_{}])/g, '\\');
    s = s.replace(/(?<!\\)&/g, '\\&');
  }
  return s;
}

function renderTexHtml(tex, displayMode = false) {
  const clean = normalizeTex(tex, displayMode);
  if (!clean) return '';
  try {
    if (window.katex) {
      return window.katex.renderToString(clean, {
        displayMode,
        throwOnError: false,
        strict: false,
        output: 'html',
        macros: { ...KATEX_MACROS },
      });
    }
  } catch {}
  return displayMode ? `<pre>${esc(clean)}</pre>` : `<code>${esc(clean)}</code>`;
}

function renderInlineRich(rawText) {
  const src = String(rawText ?? '');
  const tokens = [];
  const text = src.replace(
    /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^\n$]+?)(?<!\\)\$|(?<!`)`([^`\n]+)`(?!`)/g,
    (_, dispTex, inlineTex, code) => {
      const idx = tokens.length;
      if (dispTex !== undefined) tokens.push({ kind: 'math', tex: dispTex, display: true });
      else if (inlineTex !== undefined) tokens.push({ kind: 'math', tex: inlineTex, display: false });
      else tokens.push({ kind: 'code', code: code ?? '' });
      return `\u0000T${idx}\u0000`;
    },
  );

  let html = esc(text)
    .replace(/==(.+?)==/g, '<span class="b-hl-yellow">$1</span>')
    .replace(/\+\+(.+?)\+\+/g, '<span class="b-hl-green">$1</span>')
    .replace(/!!(.+?)!!/g, '<span class="b-hl-coral">$1</span>')
    .replace(/@@(.+?)@@/g, '<span class="b-em-magenta">$1</span>')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="b-em-blue">$1</strong>')
    .replace(/\n/g, '<br>');

  html = html.replace(/\u0000T(\d+)\u0000/g, (_, i) => {
    const tok = tokens[Number(i)];
    if (!tok) return '';
    return tok.kind === 'code'
      ? `<code>${esc(tok.code)}</code>`
      : renderTexHtml(tok.tex, tok.display);
  });
  return html;
}

/* ===== Deterministic Markdown Extractor (mirrors extract_blocks.py) ===== */
const GOAL_RE = /^(?:[\d.]+\s*)?(?:本章)?学习目标(?:\s|$|[（(：:])/;
const SUMMARY_RE = /^(?:[\d.]+\s*)?(?:本章小结|全章小结|小结|总结)(?:\s|$|[（(：:])/;
const EXERCISE_H2_RE = /^(?:[\d.]+\s*)?(?:本章精练|课后习题|独立习题|本章独立习题|专题刷题库|递进问题链|课后练习|习题与思考|思考与练习|自测题|综合练习|Exercises?|Homework|Problems?)(?:\s|$|[（(：:·])/i;
const ANSWER_H2_RE = /^(?:[\d.]+\s*)?(?:参考答案|答案与解析|习题解答|参考解答|课后习题答案)(?:\s|$|[（(：:])/i;
const THM_RE = /^\*\*(?:定义|定理|命题|引理|推论|公理|定律|法则|性质)/;
const PIT_RE = /(?:💡|⚠️|常见坑|易错|符号约定提醒|注意|警惕)/;
const IMG_RE = /!\[(.*?)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/;
const DIMS_RE = /#dims=(\d+)x(\d+)/;
const EQ_CAP_RE = /^\*(式\s*[^*]+)\*$/;
const EX_HEAD_RE = /^(?:【[^】]+】\s*)?(?:示范)?(问题链|例|习题|思考题|练习|自测题|题目|问题|Problem|Exercise|Question)\s*([0-9A-Za-z]+(?:[-.\u2013\u2014][0-9A-Za-z]+)*(?:\s*\\?\*)?|[一二三四五六七八九十]+)/i;

function classifyH2(title) {
  const t = title.trim();
  if (GOAL_RE.test(t)) return 'goal';
  if (SUMMARY_RE.test(t)) return 'summary';
  if (EXERCISE_H2_RE.test(t)) return 'exercise';
  if (ANSWER_H2_RE.test(t)) return 'answer';
  return 'teaching';
}

function normalizeExLabel(heading) {
  const m = EX_HEAD_RE.exec(heading.trim());
  if (!m) return null;
  let kind = m[1];
  if (/^problem$/i.test(kind)) kind = 'Problem';
  else if (/^exercise$/i.test(kind)) kind = 'Exercise';
  else if (/^question$/i.test(kind)) kind = 'Question';
  const num = m[2].replace(/\\\*/g, '*').replace(/[\u2013\u2014]/g, '-').trim();
  return `${kind} ${num}`;
}

function parseImageRef(caption, rawUrl) {
  const dims = DIMS_RE.exec(rawUrl);
  const src = rawUrl.replace(/#dims=\d+x\d+/, '').trim();
  const width = dims ? Number(dims[1]) : null;
  const height = dims ? Number(dims[2]) : null;
  return {
    src,
    rawSrc: rawUrl,
    caption: caption.trim(),
    width,
    height,
    aspect: width && height ? Math.round((width / height) * 1000) / 1000 : null,
  };
}

function scanBodyBlocks(lines, prefix, secId, blocksById, h3List = null) {
  const blockIds = [];
  const counters = { eq: 0, fig: 0, thm: 0, pit: 0, code: 0, p: 0, h3: 0 };
  let curH3Id = null;
  const nextId = kind => `${prefix}-${kind}${++counters[kind]}`;

  let i = 0;
  const n = lines.length;
  while (i < n) {
    const line = lines[i];
    const stripped = line.trim();
    if (!stripped || stripped === '---') { i += 1; continue; }

    if (stripped.startsWith('### ') && h3List) {
      counters.h3 += 1;
      const h3Id = `${secId}-h3-${counters.h3}`;
      curH3Id = h3Id;
      h3List.push({ id: h3Id, sectionId: secId, title: stripped.slice(4).trim() });
      i += 1;
      continue;
    }

    if (stripped.startsWith('#### ')) { i += 1; continue; }

    if (stripped.startsWith('```')) {
      const lang = stripped.slice(3).trim();
      const codeLines = [];
      i += 1;
      while (i < n && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < n) i += 1;
      const bid = nextId('code');
      blocksById[bid] = { id: bid, type: 'code', sectionId: secId, h3Id: curH3Id, lang, code: codeLines.join('\n') };
      blockIds.push(bid);
      continue;
    }

    if (stripped.startsWith('$$')) {
      let tex = '';
      if (stripped.length > 4 && stripped.endsWith('$$')) {
        tex = stripped.slice(2, -2).trim();
        i += 1;
      } else {
        const ml = [];
        const rest = stripped.slice(2).trim();
        if (rest) ml.push(rest);
        i += 1;
        while (i < n && !lines[i].trim().endsWith('$$')) {
          ml.push(lines[i]);
          i += 1;
        }
        if (i < n) {
          const ep = lines[i].trim().slice(0, -2).trim();
          if (ep) ml.push(ep);
          i += 1;
        }
        tex = ml.join('\n').trim();
      }
      let caption = '';
      let k = i;
      while (k < n && !lines[k].trim()) k += 1;
      if (k < n) {
        const cm = EQ_CAP_RE.exec(lines[k].trim());
        if (cm) { caption = cm[1].trim(); i = k + 1; }
      }
      const bid = nextId('eq');
      blocksById[bid] = { id: bid, type: 'equation', sectionId: secId, h3Id: curH3Id, tex, caption };
      blockIds.push(bid);
      continue;
    }

    const imgM = IMG_RE.exec(stripped);
    if (imgM && stripped.startsWith('![')) {
      const info = parseImageRef(imgM[1], imgM[2]);
      let k = i + 1;
      while (k < n && !lines[k].trim()) k += 1;
      if (k < n && lines[k].trim().startsWith('*图') && lines[k].trim().endsWith('*')) {
        if (!info.caption) info.caption = lines[k].trim().replace(/^\*|\*$/g, '');
        i = k + 1;
      } else {
        i += 1;
      }
      const bid = nextId('fig');
      blocksById[bid] = { id: bid, type: 'figure', sectionId: secId, h3Id: curH3Id, ...info };
      blockIds.push(bid);
      continue;
    }

    if (stripped.startsWith('>')) {
      const qLines = [];
      while (i < n && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].replace(/\s+$/, '').replace(/^>\s?/, ''));
        i += 1;
      }
      const rawQuote = qLines.join('\n').trim();
      const firstNonEmpty = qLines.find(l => l.trim())?.trim() || '';
      const isThm = THM_RE.test(firstNonEmpty);
      const isPit = PIT_RE.test(firstNonEmpty);
      const kind = isThm ? 'thm' : (isPit ? 'pit' : 'p');
      const bid = nextId(kind);

      const innerEqIds = [];
      let qi = 0;
      while (qi < qLines.length) {
        const qs = qLines[qi].trim();
        if (qs.startsWith('$$')) {
          let itex = '';
          if (qs.length > 4 && qs.endsWith('$$')) {
            itex = qs.slice(2, -2).trim();
            qi += 1;
          } else {
            const ml = qs.slice(2).trim() ? [qs.slice(2).trim()] : [];
            qi += 1;
            while (qi < qLines.length && !qLines[qi].trim().endsWith('$$')) {
              ml.push(qLines[qi]);
              qi += 1;
            }
            if (qi < qLines.length) {
              const ep = qLines[qi].trim().slice(0, -2).trim();
              if (ep) ml.push(ep);
              qi += 1;
            }
            itex = ml.join('\n').trim();
          }
          const ebid = nextId('eq');
          blocksById[ebid] = { id: ebid, type: 'equation', sectionId: secId, h3Id: curH3Id, tex: itex, caption: '', parentBoxId: bid };
          innerEqIds.push(ebid);
        } else {
          qi += 1;
        }
      }

      blocksById[bid] = {
        id: bid,
        type: isThm ? 'theorem' : (isPit ? 'pitfall' : 'quote'),
        sectionId: secId,
        h3Id: curH3Id,
        text: rawQuote,
        innerEqIds,
      };
      blockIds.push(bid);
      continue;
    }

    if (stripped.startsWith('<details')) {
      const detLines = [lines[i]];
      i += 1;
      while (i < n && !lines[i].includes('</details>')) {
        detLines.push(lines[i]);
        i += 1;
      }
      if (i < n) { detLines.push(lines[i]); i += 1; }
      const bid = nextId('p');
      blocksById[bid] = { id: bid, type: 'details', sectionId: secId, h3Id: curH3Id, text: detLines.join('\n').trim() };
      blockIds.push(bid);
      continue;
    }

    const pLines = [lines[i]];
    i += 1;
    while (i < n) {
      const nxt = lines[i].trim();
      if (
        !nxt ||
        nxt === '---' ||
        nxt.startsWith('#') ||
        nxt.startsWith('```') ||
        nxt.startsWith('$$') ||
        nxt.startsWith('>') ||
        nxt.startsWith('<details') ||
        (nxt.startsWith('![') && IMG_RE.test(nxt))
      ) break;
      pLines.push(lines[i]);
      i += 1;
    }
    const paraText = pLines.join('\n').trim();
    if (paraText && !EQ_CAP_RE.test(paraText)) {
      const bid = nextId('p');
      blocksById[bid] = { id: bid, type: 'paragraph', sectionId: secId, h3Id: curH3Id, text: paraText };
      blockIds.push(bid);
    }
  }
  return blockIds;
}

export function extractMarkdownBlocks(mdText) {
  let text = String(mdText ?? '').replace(/\r\n/g, '\n');
  if (text.startsWith('---\n')) {
    const end = text.indexOf('\n---\n', 4);
    if (end !== -1) text = text.slice(end + 5);
  }
  const lines = text.split('\n');
  let docTitle = '';
  const rawSections = [];
  let curSec = null;
  const preambleLines = [];

  for (const ln of lines) {
    if (ln.startsWith('# ') && !docTitle) { docTitle = ln.slice(2).trim(); continue; }
    if (ln.startsWith('## ')) {
      const h2 = ln.slice(3).trim();
      curSec = { title: h2, role: classifyH2(h2), lines: [] };
      rawSections.push(curSec);
      continue;
    }
    if (!curSec) preambleLines.push(ln);
    else curSec.lines.push(ln);
  }

  const blocksById = {};
  const sections = [];
  const h3s = [];
  let teachIdx = 0;

  const preambleText = preambleLines.join('\n').trim();
  if (preambleText) {
    blocksById['intro-p1'] = { id: 'intro-p1', type: 'paragraph', sectionId: 'cover', h3Id: null, text: preambleText };
  }

  for (const sec of rawSections) {
    if (sec.role === 'exercise' || sec.role === 'answer') continue;
    let secId, prefix;
    if (sec.role === 'goal') { secId = 'sec-goal'; prefix = 'sg'; }
    else if (sec.role === 'summary') { secId = 'sec-summary'; prefix = 'ss'; }
    else { teachIdx += 1; secId = `sec-${teachIdx}`; prefix = `s${teachIdx}`; }

    const secH3s = [];
    const blockIds = scanBodyBlocks(sec.lines, prefix, secId, blocksById, secH3s);
    h3s.push(...secH3s);
    sections.push({ id: secId, role: sec.role, title: sec.title, prefix, h3Ids: secH3s.map(h => h.id), blockIds });
  }

  // Extract exercises (worked examples + chapter exercises) matching ex{idx}-* IDs
  const byLabel = new Map();
  const order = [];
  for (const sec of rawSections) {
    let curItem = null;
    for (const ln of sec.lines) {
      const st = ln.trim();
      if (st.startsWith('#### ') || ((sec.role === 'exercise' || sec.role === 'answer') && st.startsWith('### '))) {
        const heading = st.replace(/^#{3,4}\s+/, '').trim();
        const lbl = normalizeExLabel(heading);
        if (lbl) {
          if (!byLabel.has(lbl)) {
            const exId = `ex${order.length + 1}`;
            order.push(lbl);
            byLabel.set(lbl, { exId, label: lbl, heading, questionLines: [], answerLines: [] });
          }
          curItem = byLabel.get(lbl);
          continue;
        } else if (curItem && st.startsWith('### ')) {
          curItem = null;
        }
      }
      if (curItem) {
        if (sec.role === 'answer') curItem.answerLines.push(ln);
        else curItem.questionLines.push(ln);
      }
    }
  }
  for (const lbl of order) {
    const item = byLabel.get(lbl);
    const qText = item.questionLines.join('\n').trim();
    let aText = item.answerLines.join('\n').trim();
    if (!aText) {
      const m = /<details>\s*<summary>[^<]*(?:完整解答|参考答案|标准答案|解答过程)[^<]*<\/summary>([\s\S]*?)<\/details>/i.exec(qText);
      if (m) aText = m[1].trim();
    }
    scanBodyBlocks((qText + '\n\n' + aText).split('\n'), item.exId, item.exId, blocksById, null);
  }

  return { title: docTitle, sections, h3s, blocksById };
}

function wrapColorFragment(fragment, color) {
  return fragment.split(/((?<!\\)&|\\\\)/).map((part) => {
    if (part === '&' || part === '\\\\' || !part.trim()) return part;
    return `{\\color{${color}}{${part}}}`;
  }).join('');
}

function applyColorPatches(tex, patches) {
  if (!Array.isArray(patches) || !patches.length) return tex;
  let out = tex;
  for (const p of patches) {
    if (!p?.find) continue;
    const color = p.color || '#ec3f79';
    if (out.includes(p.find)) {
      out = out.replace(p.find, wrapColorFragment(p.find, color));
    }
  }
  return out;
}

export function resolveBoardData(boardJson, mdText, assetBase = '') {
  const extracted = extractMarkdownBlocks(mdText);
  const byId = extracted.blocksById;
  const resolveUrl = src => {
    if (!src) return '';
    if (/^(?:https?:|data:|\/)/i.test(src)) return src;
    if (!assetBase) return src;
    return `${assetBase.replace(/\/$/, '')}/${src.replace(/^\.\//, '')}`;
  };

  const resolveFig = item => {
    const out = { ...item };
    if (item.figRef && byId[item.figRef]?.type === 'figure') {
      const b = byId[item.figRef];
      out.src = resolveUrl(out.src || b.src);
      out.caption = out.caption ?? b.caption;
      out.width = out.width ?? b.width;
      out.height = out.height ?? b.height;
    } else if (out.src) {
      out.src = resolveUrl(out.src);
    }
    return out;
  };

  const resolveEq = item => {
    const out = { ...item };
    let raw = out.tex || '';
    if (item.eqRef && byId[item.eqRef]?.type === 'equation') {
      raw = byId[item.eqRef].tex;
      if (!out.label && byId[item.eqRef].caption) out.label = byId[item.eqRef].caption;
    }
    out.tex = applyColorPatches(raw, out.colorPatches);
    return out;
  };

  const resolveBlock = blk => {
    if (!blk || typeof blk !== 'object') return blk;
    if (blk.type === 'eqRef') {
      return resolveEq({ ...blk, type: 'equation', eqRef: blk.eqRef || blk.ref });
    }
    if (blk.type === 'text') {
      return { ...blk, type: 'note', text: blk.text ?? blk.content ?? '' };
    }
    if (blk.type === 'equation') return resolveEq(blk);
    if (blk.type === 'figure') return resolveFig(blk);
    if (blk.type === 'dual-figure') return { ...blk, figures: (blk.figures || []).map(resolveFig) };
    if (blk.type === 'code') {
      const out = { ...blk };
      if (blk.codeRef && byId[blk.codeRef]?.type === 'code') {
        out.lang = out.lang || byId[blk.codeRef].lang;
        out.code = (out.code !== undefined && out.code !== '') ? out.code : byId[blk.codeRef].code;
      }
      return out;
    }
    if (blk.type === 'box') {
      const out = { ...blk };
      const ref = blk.thmRef || blk.pitRef;
      if (ref && byId[ref] && !out.text) out.text = byId[ref].text;
      if (blk.eqRef) out.tex = resolveEq({ eqRef: blk.eqRef, colorPatches: blk.colorPatches }).tex;
      return out;
    }
    return { ...blk };
  };

  const slides = (boardJson.slides || []).map((s, idx) => {
    let rawBlocks = Array.isArray(s.blocks)
      ? s.blocks.filter(b => b && typeof b === 'object').map(b => ({ ...b }))
      : [];

    if (rawBlocks.length === 0 && typeof s.body === 'string' && s.body.trim()) {
      rawBlocks.push({ type: 'note', text: s.body.trim() });
    }

    let mergedRight = false;
    for (const extraArr of [s.rightBlocks, s.blocksRight, s.blocks2]) {
      if (Array.isArray(extraArr) && extraArr.length > 0) {
        mergedRight = true;
        for (const item of extraArr) {
          if (item && typeof item === 'object') {
            rawBlocks.push({ col: 'right', ...item });
          }
        }
      }
    }

    if (s.figure && typeof s.figure === 'object') {
      mergedRight = true;
      rawBlocks.push({ type: 'figure', col: 'right', ...s.figure });
    }

    if (s.box && typeof s.box === 'object') {
      rawBlocks.push({ type: 'box', ...s.box });
    }

    if (Array.isArray(s.eqRefs) && s.eqRefs.length) {
      const seenEqRefs = new Set(rawBlocks.map(b => b.eqRef || (b.type === 'eqRef' ? b.ref : null)).filter(Boolean));
      for (const ref of s.eqRefs) {
        if (typeof ref === 'string' && ref && !seenEqRefs.has(ref)) {
          seenEqRefs.add(ref);
          rawBlocks.push({ type: 'equation', eqRef: ref });
        }
      }
    }

    let slideDrawer = s.drawer || null;
    rawBlocks = rawBlocks.filter(b => {
      if (b.type === 'drawer') {
        if (!slideDrawer) {
          slideDrawer = {
            title: b.title || '完整推导与细节',
            blocks: Array.isArray(b.blocks) ? b.blocks : [],
          };
        }
        return false;
      }
      return true;
    });

    const layout = s.layout !== 'cover' && mergedRight && s.layout !== 'split'
      ? 'split'
      : s.layout;

    return {
      ...s,
      layout,
      id: s.id || `slide-${String(idx + 1).padStart(2, '0')}`,
      kind: s.kind || 'lecture',
      blocks: rawBlocks.map(resolveBlock),
      drawer: slideDrawer
        ? { ...slideDrawer, blocks: (slideDrawer.blocks || []).map(resolveBlock) }
        : null,
    };
  });

  return {
    ...boardJson,
    slides,
    sourceBlocksById: byId,
    sourceSections: extracted.sections,
    sourceH3s: extracted.h3s,
  };
}

function calloutHtml(text) {
  if (!text) return '';
  return `<div class="b-callout"><svg viewBox="0 0 28 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M26 9 C18 7, 11 10, 3 9"/><path d="M9 4 L2 9 L9 14"/></svg><span>${renderInlineRich(text)}</span></div>`;
}

function figureHtml(fig) {
  const blendCls = fig.blend === 'normal' ? '' : 'is-multiply';
  const styleAttr = fig.maxHeight ? ` style="--fig-max-h:${Number(fig.maxHeight)}px"` : '';
  return `<figure class="board-fig"${styleAttr}><img class="${blendCls}" src="${esc(fig.src || '')}" alt="${esc(fig.caption || '')}" decoding="async">${fig.caption ? `<figcaption>${renderInlineRich(fig.caption)}</figcaption>` : ''}</figure>`;
}

const TONE_ALIASES = {
  blue: 'blue', cobalt: 'blue', accent: 'blue', primary: 'blue', info: 'blue', cyan: 'blue',
  green: 'green', forest: 'green', good: 'green', ok: 'green', positive: 'green', success: 'green', emerald: 'green',
  coral: 'coral', red: 'coral', warn: 'coral', warning: 'coral', danger: 'coral', error: 'coral', bad: 'coral', orange: 'coral',
  magenta: 'magenta', key: 'magenta', pink: 'magenta', purple: 'magenta', violet: 'magenta', highlight: 'magenta',
  ink: 'ink', navy: 'ink', normal: 'ink', default: 'ink', neutral: 'ink', dark: 'ink',
  muted: 'muted', gray: 'muted', grey: 'muted', dim: 'muted',
  yellow: 'yellow', gold: 'yellow', amber: 'yellow',
};

function normTone(raw) {
  if (!raw) return '';
  const k = String(raw).trim().toLowerCase();
  return TONE_ALIASES[k] || '';
}

export function renderBlocksHtml(blocks, { interactive = false } = {}) {
  return (blocks || []).map((blk, idx) => {
    const stepCls = interactive ? ' b-step' : '';
    const t = blk.type;

    if (t === 'cover-meta') {
      return `<div class="board-cover-meta">
        ${blk.course ? `<div>${renderInlineRich(blk.course)}</div>` : ''}
        ${blk.question ? `<div class="board-cover-question">${renderInlineRich(blk.question)}</div>` : ''}
        ${blk.meta ? `<div class="board-cover-sub">${renderInlineRich(blk.meta)}</div>` : ''}
      </div>`;
    }

    if (t === 'note') {
      const sz = blk.size ? ` is-${blk.size}` : '';
      const ind = blk.indent ? ' is-indent' : '';
      const nt = normTone(blk.tone);
      const tone = nt && nt !== 'ink' ? ` b-tone-${nt}` : '';
      return `<div class="b-note${sz}${ind}${tone}${stepCls}" data-step="${idx}">
        <div class="b-note-body">${renderInlineRich(blk.text)}</div>
        ${calloutHtml(blk.callout)}
      </div>`;
    }

    if (t === 'bullets') {
      const rows = (blk.items || []).map(it => {
        const item = typeof it === 'string' ? { text: it } : it;
        const nt = normTone(item.tone);
        const toneCls = nt ? ` tone-${nt}` : '';
        return `<li class="b-bullet-row${toneCls}${stepCls}" data-step="${idx}">
          <span class="b-bullet-dot" aria-hidden="true"></span>
          <div class="b-bullet-main">${renderInlineRich(item.text)}</div>
          ${calloutHtml(item.callout)}
        </li>`;
      }).join('');
      return `<ul class="b-bullets">${rows}</ul>`;
    }

    if (t === 'equation') {
      const accCls = blk.accent === 'magenta' ? ' accent-magenta' : (blk.accent === 'none' ? ' accent-none' : '');
      return `<div class="b-eq-wrap${accCls}${stepCls}" data-step="${idx}">
        <div class="b-eq-math">${renderTexHtml(blk.tex, true)}</div>
        ${blk.label ? `<div class="b-eq-label">${esc(blk.label)}</div>` : ''}
        ${calloutHtml(blk.callout)}
      </div>`;
    }

    if (t === 'box') {
      const vCls = blk.variant ? ` variant-${blk.variant}` : '';
      return `<div class="b-box${vCls}${stepCls}" data-step="${idx}">
        ${(blk.title || blk.callout) ? `<div class="b-box-head"><span>${renderInlineRich(blk.title || '')}</span>${calloutHtml(blk.callout)}</div>` : ''}
        ${blk.text ? `<div>${renderInlineRich(blk.text)}</div>` : ''}
        ${blk.tex ? `<div class="b-box-eq">${renderTexHtml(blk.tex, true)}</div>` : ''}
      </div>`;
    }

    if (t === 'figure') {
      return `<div class="${stepCls.trim()}" data-step="${idx}">${figureHtml(blk)}</div>`;
    }

    if (t === 'dual-figure') {
      return `<div class="b-dual-fig${stepCls}" data-step="${idx}">${(blk.figures || []).map(figureHtml).join('')}</div>`;
    }

    if (t === 'compare') {
      const renderSide = side => {
        if (!side) return '';
        const nt = normTone(side.tone);
        const tCls = nt ? ` tone-${nt}` : '';
        const items = (side.items || []).map(x => `<li>${renderInlineRich(typeof x === 'string' ? x : (x?.text ?? ''))}</li>`).join('');
        return `<div class="b-compare-col${tCls}">
          ${side.title ? `<h3 class="b-compare-title">${renderInlineRich(side.title)}</h3>` : ''}
          <ul class="b-compare-list">${items}</ul>
        </div>`;
      };
      return `<div class="b-compare${stepCls}" data-step="${idx}">${renderSide(blk.left)}${renderSide(blk.right)}</div>`;
    }

    if (t === 'result') {
      return `<div class="board-result is-inline${stepCls}" data-step="${idx}">${renderInlineRich(blk.text || '')}</div>`;
    }

    if (t === 'flow') {
      const parts = [];
      (blk.steps || []).forEach((st, si) => {
        const obj = typeof st === 'string' ? { text: st } : st;
        const nt = normTone(obj.tone);
        const tone = nt ? ` tone-${nt}` : '';
        if (si > 0) parts.push('<div class="b-flow-arrow" aria-hidden="true">→</div>');
        parts.push(`<div class="b-flow-step${tone}">${renderInlineRich(obj.text)}</div>`);
      });
      return `<div class="b-flow${stepCls}" data-step="${idx}">${parts.join('')}</div>`;
    }

    if (t === 'table') {
      const ths = (blk.headers || []).map(h => `<th>${renderInlineRich(h)}</th>`).join('');
      const trs = (blk.rows || []).map(r => `<tr>${r.map(c => `<td>${renderInlineRich(c)}</td>`).join('')}</tr>`).join('');
      return `<div class="b-table-wrap${stepCls}" data-step="${idx}"><table class="b-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
    }

    if (t === 'code') {
      const langCls = blk.lang ? ` class="language-${esc(blk.lang)}"` : '';
      let highlighted = esc(blk.code || '');
      if (window.hljs && blk.code) {
        try {
          highlighted = blk.lang && window.hljs.getLanguage(blk.lang)
            ? window.hljs.highlight(blk.code, { language: blk.lang }).value
            : window.hljs.highlightAuto(blk.code).value;
        } catch {}
      }
      return `<div class="b-code-wrap${stepCls}" data-step="${idx}">
        <pre class="b-code-pre"><code${langCls}>${highlighted}</code></pre>
        ${calloutHtml(blk.callout)}
      </div>`;
    }

    if (t === 'summary-chain') {
      const chain = (blk.nodes || []).map((n, ni) =>
        `${ni > 0 ? '<span class="b-chain-sep" aria-hidden="true">→</span>' : ''}<span class="b-chain-node">${renderInlineRich(n)}</span>`
      ).join('');
      const takeaways = (blk.takeaways || []).map(tk =>
        `<li class="b-bullet-row tone-blue"><span class="b-bullet-dot"></span><div class="b-bullet-main">${renderInlineRich(tk)}</div></li>`
      ).join('');
      return `<div class="b-summary-chain${stepCls}" data-step="${idx}">
        ${chain ? `<div class="b-chain-nodes">${chain}</div>` : ''}
        ${takeaways ? `<ul class="b-bullets">${takeaways}</ul>` : ''}
      </div>`;
    }

    return '';
  }).join('');
}

function clampRatioShare(p) {
  return Math.max(0.32, Math.min(0.68, p));
}

function formatRatioTracks(p) {
  const clamped = clampRatioShare(p);
  return `${(clamped * 2).toFixed(3)}fr ${((1 - clamped) * 2).toFixed(3)}fr`;
}

export function normalizeSplitRatio(raw) {
  if (raw == null || raw === '') return '0.96fr 1.04fr';

  if (Array.isArray(raw) && raw.length >= 2) {
    const a = Number(raw[0]);
    const b = Number(raw[1]);
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
      return formatRatioTracks(a / (a + b));
    }
  }

  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    if (raw < 1) return formatRatioTracks(raw);
    if (raw < 100) return formatRatioTracks(raw / 100);
    return '0.96fr 1.04fr';
  }

  if (typeof raw === 'string') {
    const s = raw.trim();
    const cssTracksM = /^(\d+(?:\.\d+)?)\s*(fr|%)\s+(\d+(?:\.\d+)?)\s*(fr|%)$/i.exec(s);
    if (cssTracksM) {
      const a = Number(cssTracksM[1]);
      const b = Number(cssTracksM[3]);
      if (a > 0 && b > 0) return formatRatioTracks(a / (a + b));
    }

    const pairM = /^(\d+(?:\.\d+)?)\s*[:/\-,\s]\s*(\d+(?:\.\d+)?)$/.exec(s);
    if (pairM) {
      const a = Number(pairM[1]);
      const b = Number(pairM[2]);
      if (a > 0 && b > 0) return formatRatioTracks(a / (a + b));
    }

    if (/^\d+(?:\.\d+)?$/.test(s)) {
      const n = Number(s);
      if (Number.isFinite(n) && n > 0) {
        if (n < 1) return formatRatioTracks(n);
        if (n < 100) return formatRatioTracks(n / 100);
      }
    }
  }

  return '0.96fr 1.04fr';
}

function estimateBlockWeight(blk) {
  if (!blk || typeof blk !== 'object') return 2.5;
  const t = blk.type;
  if (t === 'figure') return 10;
  if (t === 'dual-figure') return 11;
  if (t === 'code') {
    const lines = Math.min(30, String(blk.code || '').split('\n').length);
    return 4 + lines * 0.85 + (blk.callout ? 1.5 : 0);
  }
  if (t === 'table') {
    return 3.5 + (blk.rows?.length || 0) * 1.45;
  }
  if (t === 'bullets') {
    return 1.5 + (blk.items || []).reduce((s, it) => {
      const txt = typeof it === 'string' ? it : (it?.text || '');
      return s + 1.4 + String(txt).length / 40;
    }, 0);
  }
  if (t === 'compare') {
    return 4 + Math.max(blk.left?.items?.length || 0, blk.right?.items?.length || 0) * 1.6;
  }
  if (t === 'box') {
    return 3 + String(blk.text || '').length / 45 + (blk.tex ? 2.5 : 0);
  }
  if (t === 'equation') {
    const lines = Math.max(0, String(blk.tex || '').split('\n').length - 1);
    return 2.8 + lines * 0.9;
  }
  if (t === 'note') {
    return 1.8 + String(blk.text || '').length / 42;
  }
  if (t === 'flow') return 3.5;
  if (t === 'summary-chain') return 5;
  return 2.5;
}

function sumBlockWeights(list) {
  let total = 0;
  for (const b of list) total += estimateBlockWeight(b);
  return total;
}

export function partitionSplitBlocks(blocks) {
  const valid = (blocks || []).filter(b => b && typeof b === 'object');
  if (valid.length <= 1) {
    return { left: valid, right: [], shouldSplit: false };
  }

  const isFig = b => b.type === 'figure' || b.type === 'dual-figure';
  const hasExplicitCol = valid.some(b => b.col === 'left' || b.col === 'right');

  // Rule A: respect explicit col annotations when present and non-degenerate
  if (hasExplicitCol) {
    const left = [];
    const right = [];
    for (const b of valid) {
      if (b.col === 'left') left.push(b);
      else if (b.col === 'right') right.push(b);
      else if (isFig(b)) right.push(b);
      else if (right.length === 0 && left.length > 0) right.push(b);
      else left.push(b);
    }
    if (left.length > 0 && right.length > 0) {
      return { left, right, shouldSplit: true };
    }
  }

  // Rule B: figure(s) + non-figure(s) -> figures go right, non-figures go left (rebalance trailing if severely skewed)
  const hasFig = valid.some(isFig);
  const hasNonFig = valid.some(b => !isFig(b));
  if (hasFig && hasNonFig) {
    let left = valid.filter(b => !isFig(b));
    let right = valid.filter(isFig);
    const leftW = sumBlockWeights(left);
    const rightW = sumBlockWeights(right);
    const initialMax = Math.max(leftW, rightW);
    if (leftW > rightW * 1.75 && left.length >= 3) {
      let bestLeft = left;
      let bestRight = right;
      let bestMax = initialMax;
      for (let m = 1; m <= left.length - 2; m += 1) {
        const candLeft = left.slice(0, left.length - m);
        const candRight = [...right, ...left.slice(left.length - m)];
        const candMax = Math.max(sumBlockWeights(candLeft), sumBlockWeights(candRight));
        if (candMax < bestMax) {
          bestMax = candMax;
          bestLeft = candLeft;
          bestRight = candRight;
        }
      }
      if (bestMax <= initialMax * 0.8) {
        left = bestLeft;
        right = bestRight;
      }
    }
    return { left, right, shouldSplit: left.length > 0 && right.length > 0 };
  }

  // Rule C: order-preserving contiguous split balancing weight between left and right
  const weights = valid.map(estimateBlockWeight);
  const totalW = weights.reduce((a, b) => a + b, 0);
  let bestK = 1;
  let bestScore = Infinity;
  let bestDiff = Infinity;
  let bestLeftBias = false;
  let prefixW = 0;

  for (let k = 1; k < valid.length; k += 1) {
    prefixW += weights[k - 1];
    const suffixW = totalW - prefixW;
    const maxW = Math.max(prefixW, suffixW);
    const diff = Math.abs(prefixW - suffixW);
    const leftBias = prefixW >= suffixW;
    if (
      maxW < bestScore - 1e-6 ||
      (Math.abs(maxW - bestScore) <= 1e-6 && (diff < bestDiff - 1e-6 || (Math.abs(diff - bestDiff) <= 1e-6 && leftBias && !bestLeftBias)))
    ) {
      bestScore = maxW;
      bestDiff = diff;
      bestLeftBias = leftBias;
      bestK = k;
    }
  }

  const left = valid.slice(0, bestK);
  const right = valid.slice(bestK);
  return { left, right, shouldSplit: left.length > 0 && right.length > 0 };
}

export function renderSlideElement(slide, { index = 0, total = 1, interactive = false } = {}) {
  const secEl = document.createElement('section');
  const isCover = slide.layout === 'cover';
  secEl.className = `board-slide${isCover ? ' is-cover' : ''}${slide.kind === 'exercise' ? ' is-exercise' : ''}`;
  secEl.dataset.slideId = slide.id;

  if (isCover) {
    secEl.innerHTML = `
      <div class="board-cover-head">
        <h1 class="board-cover-title">${renderInlineRich(slide.title)}</h1>
        <svg class="board-cover-underline" viewBox="0 0 800 14" preserveAspectRatio="none" aria-hidden="true">
          <path d="M4 7 Q 220 3, 410 8 T 796 6" fill="none" stroke="var(--board-magenta)" stroke-width="3.5" stroke-linecap="round"/>
        </svg>
      </div>
      ${renderBlocksHtml(slide.blocks, { interactive: false })}
      <div class="board-corner"><span>${index + 1} / ${total}</span></div>
    `;
    return secEl;
  }

  let bodyHtml = '';
  if (slide.layout === 'split') {
    const { left: leftBlocks, right: rightBlocks, shouldSplit } = partitionSplitBlocks(slide.blocks || []);
    if (shouldSplit) {
      const ratioCss = normalizeSplitRatio(slide.splitRatio);
      const isFigRight = rightBlocks.length === 1 && (rightBlocks[0].type === 'figure' || rightBlocks[0].type === 'dual-figure');
      bodyHtml = `<div class="board-body is-split${isFigRight ? ' is-fig-right' : ''}">
        <div class="board-body-fit" style="--split-ratio:${esc(ratioCss)}">
          <div class="board-col board-col-left">${renderBlocksHtml(leftBlocks, { interactive })}</div>
          <div class="board-col board-col-right">${renderBlocksHtml(rightBlocks, { interactive })}</div>
        </div>
      </div>`;
    } else {
      bodyHtml = `<div class="board-body"><div class="board-body-fit">${renderBlocksHtml(slide.blocks, { interactive })}</div></div>`;
    }
  } else {
    bodyHtml = `<div class="board-body"><div class="board-body-fit">${renderBlocksHtml(slide.blocks, { interactive })}</div></div>`;
  }

  const cornerBits = [];
  const exLabels = Array.isArray(slide.exerciseLabels) && slide.exerciseLabels.length
    ? slide.exerciseLabels
    : (slide.exerciseLabel ? [slide.exerciseLabel] : []);
  if (slide.kind === 'exercise' && exLabels.length) {
    cornerBits.push(`<span class="board-ex-pill">习题板书 · ${esc(exLabels.join(' · '))}</span>`);
  }
  cornerBits.push(`<span>${index + 1} / ${total}</span>`);

  secEl.innerHTML = `
    <header class="board-head">
      ${slide.kicker ? `<div class="board-kicker">${renderInlineRich(slide.kicker)}</div>` : ''}
      <h2 class="board-title">${renderInlineRich(slide.title)}</h2>
      <svg class="board-title-underline" viewBox="0 0 1200 10" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 6 Q 360 3, 720 6 T 1198 4" fill="none" stroke="${slide.kind === 'exercise' ? 'var(--board-magenta)' : 'var(--board-blue)'}" stroke-width="2.6" stroke-linecap="round"/>
      </svg>
    </header>
    ${bodyHtml}
    ${slide.result ? `<div class="board-result${interactive ? ' b-step' : ''}">${renderInlineRich(slide.result)}</div>` : ''}
    <div class="board-corner">${cornerBits.join('')}</div>
  `;
  return secEl;
}

function fitSlideContent(slideEl) {
  if (!slideEl || slideEl.classList.contains('is-cover')) return;
  const bodyEl = slideEl.querySelector('.board-body');
  const fitEl = bodyEl?.querySelector('.board-body-fit');
  if (!bodyEl || !fitEl) return;

  slideEl.classList.remove('is-dense');
  bodyEl.classList.remove('is-scrollable');
  fitEl.style.transform = '';
  fitEl.style.transformOrigin = '';
  fitEl.style.width = '';

  const availH = bodyEl.clientHeight;
  const availW = bodyEl.clientWidth;
  if (availH <= 0 || availW <= 0) return;
  if (fitEl.scrollHeight <= availH + 2 && fitEl.scrollWidth <= availW + 2) return;

  // Pass 1: compact typographic density
  slideEl.classList.add('is-dense');
  const availH2 = bodyEl.clientHeight;
  const availW2 = bodyEl.clientWidth;
  if (fitEl.scrollHeight <= availH2 + 2 && fitEl.scrollWidth <= availW2 + 2) return;

  // Pass 2: proportional scale-to-fit (vertical & horizontal)
  const ratioH = (availH2 - 4) / Math.max(1, fitEl.scrollHeight);
  const ratioW = (availW2 - 4) / Math.max(1, fitEl.scrollWidth);
  const ratio = Math.min(1, ratioH, ratioW);
  if (ratio >= 0.64) {
    fitEl.style.transform = `scale(${ratio.toFixed(4)})`;
    fitEl.style.transformOrigin = 'top left';
    if (ratioH <= ratioW) {
      fitEl.style.width = `${(100 / ratio).toFixed(3)}%`;
    }
  } else {
    // Pass 3: extreme content stays cleanly scrollable inside .board-body without touching .board-result
    bodyEl.classList.add('is-scrollable');
  }
}

/* ===== Headless Audit & Export Mode ===== */
export async function renderBoardExportMode(rootEl, resolvedData, params) {
  const modeAudit = params.get('audit') === '1';
  const slideParam = Number(params.get('slide'));
  const showAll = params.get('all') === '1' || modeAudit;
  const slides = resolvedData.slides || [];

  rootEl.innerHTML = '';
  if (showAll) {
    rootEl.className = 'board-export-all';
    slides.forEach((s, idx) => {
      rootEl.appendChild(renderSlideElement(s, { index: idx, total: slides.length, interactive: false }));
    });
  } else {
    const idx = Number.isFinite(slideParam) && slideParam >= 1 && slideParam <= slides.length ? slideParam - 1 : 0;
    const s = slides[idx];
    if (s) rootEl.appendChild(renderSlideElement(s, { index: idx, total: slides.length, interactive: false }));
  }

  // Wait for lecture site fonts (Geist + KaTeX_Main) + all images
  try {
    await Promise.all([
      document.fonts.load('400 24px "Geist"', 'Solow'),
      document.fonts.load('600 24px "Geist"', 'Solow'),
      document.fonts.load('400 24px "KaTeX_Main"', 'k'),
    ]);
    await document.fonts.ready;
  } catch {}
  const imgs = [...rootEl.querySelectorAll('img')];
  await Promise.all(imgs.map(img => (
    img.complete ? Promise.resolve() : new Promise(res => { img.onload = res; img.onerror = res; })
  )));
  rootEl.querySelectorAll('.board-slide').forEach(el => fitSlideContent(el));

  if (modeAudit) {
    const geistReady = document.fonts.check('400 24px "Geist"', 'Solow');
    const katexReady = document.fonts.check('400 24px "KaTeX_Main"', 'k');
    const fontReady = geistReady && katexReady;
    const slideReports = [...rootEl.querySelectorAll('.board-slide')].map((el, idx) => {
      const katexErrors = el.querySelectorAll('.katex-error').length;
      const brokenImages = [...el.querySelectorAll('img')].filter(im => !im.complete || im.naturalWidth === 0).length;
      return {
        index: idx + 1,
        id: el.dataset.slideId || `slide-${idx + 1}`,
        title: slides[idx]?.title || '',
        scrollWidth: el.scrollWidth,
        scrollHeight: el.scrollHeight,
        overflowX: Math.max(0, el.scrollWidth - 1920),
        overflowY: Math.max(0, el.scrollHeight - 1080),
        katexErrors,
        brokenImages,
      };
    });
    const auditTag = document.createElement('script');
    auditTag.id = 'board-audit-result';
    auditTag.type = 'application/json';
    auditTag.textContent = JSON.stringify({
      fontReady,
      fontCheckDetail: [...document.fonts].filter(f => f.family.includes('Geist') || f.family.includes('KaTeX_Main')).map(f => `${f.family}:${f.weight}:${f.style}:${f.status}`).join(','),
      slides: slideReports,
    });
    document.body.appendChild(auditTag);
  }
}

export function findLectureHeadingForSlide(proseEl, resolvedBoard, slide) {
  if (!proseEl || !slide) return null;
  const headings = [...proseEl.querySelectorAll('h2, h3, h4')];
  if (!headings.length) return null;

  const secMeta = (resolvedBoard?.sourceSections || []).find(sc => sc.id === slide.section);
  const h3Meta = slide.h3Refs?.length
    ? (resolvedBoard?.sourceH3s || []).find(h => h.id === slide.h3Refs[0])
    : null;
  const exLabel = Array.isArray(slide.exerciseLabels) && slide.exerciseLabels.length
    ? slide.exerciseLabels[0]
    : slide.exerciseLabel;

  const cleanTitle = String(slide.title || '')
    .replace(/\*\*|==|\+\+|!!|@@/g, '')
    .replace(/\s+/g, '')
    .replace(/[（(][^）)]*[）)]$/g, '');

  const candidates = [
    exLabel,
    h3Meta?.title,
    secMeta?.title,
    cleanTitle,
  ].filter(Boolean).map(s => String(s).replace(/\s+/g, ''));

  for (const needle of candidates) {
    if (!needle) continue;
    const hit = headings.find(h => h.textContent.replace(/\s+/g, '').includes(needle));
    if (hit) return hit;
  }
  return null;
}

/* ===== Interactive Fullscreen Board Overlay for junfeng-lectures ===== */
const BOARD_FLOW_KEY = 'junfeng-board-flow-mode';
const BOARD_MOBILE_REFLOW_KEY = 'junfeng-board-mobile-reflow';
const BOARD_SPLIT_RATIO_KEY = 'junfeng-board-split-ratio';

function readStoredString(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}

function writeStoredString(key, val) {
  try { localStorage.setItem(key, String(val)); } catch {}
}

export function mountBoardOverlay({
  resolvedBoard,
  initialScope = 'all',
  initialSlideIdx = 0,
  initialSplit = false,
  sourceProseEl = null,
  onOpenImage = null,
  onClose,
  onLocateSource,
  onStateChange,
}) {
  const allSlides = resolvedBoard.slides || [];
  let scope = initialScope; // 'all' | 'lecture' | 'exercise' | 'core'
  let curIdx = initialSlideIdx;
  let stepMode = false; // Default step-reveal OFF
  let revealCount = Infinity;
  let flowMode = readStoredString(BOARD_FLOW_KEY, 'scroll') === 'page' ? 'page' : 'scroll';
  let mobileReflow = readStoredString(BOARD_MOBILE_REFLOW_KEY, '1') !== '0';
  let splitLecture = Boolean(initialSplit && sourceProseEl);
  let autoSyncLecture = true;
  let splitRatio = (() => {
    const n = parseFloat(readStoredString(BOARD_SPLIT_RATIO_KEY, '56'));
    return !Number.isNaN(n) && n >= 30 && n <= 75 ? n : 56;
  })();
  let mobileSplitTab = 'stack'; // 'slides' | 'lecture' | 'stack'
  let showNotes = false;
  let showDrawer = false;
  let showGrid = false;
  let mobileSheetOpen = false;
  let mobileMoreOpen = false;

  const hasLecture = allSlides.some(s => s.kind !== 'exercise');
  const hasExercise = allSlides.some(s => s.kind === 'exercise');
  const hasCoreSubset = allSlides.some(s => s.tier === 'detail');

  function filteredSlides() {
    if (scope === 'lecture') return allSlides.filter(s => s.kind !== 'exercise');
    if (scope === 'exercise') return allSlides.filter(s => s.kind === 'exercise');
    if (scope === 'core') return allSlides.filter(s => s.tier === 'core');
    return allSlides;
  }

  function isMobileViewport() {
    return window.innerWidth <= 860;
  }

  function isMobileReflowActive() {
    return window.innerWidth <= 768 && mobileReflow;
  }

  const overlay = document.createElement('div');
  overlay.className = 'board-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', resolvedBoard.title || '学术手写板书');

  const topChrome = document.createElement('div');
  topChrome.className = 'board-chrome-top';

  const mobileSplitTabsEl = document.createElement('div');
  mobileSplitTabsEl.className = 'board-split-mobile-tabs';
  mobileSplitTabsEl.hidden = true;

  const mainArea = document.createElement('div');
  mainArea.className = 'board-main-area';

  const viewport = document.createElement('div');
  viewport.className = 'board-viewport';
  const stageList = document.createElement('div');
  stageList.className = 'board-stage-list';
  viewport.appendChild(stageList);

  const splitDivider = document.createElement('div');
  splitDivider.className = 'board-split-divider';
  splitDivider.setAttribute('role', 'separator');
  splitDivider.setAttribute('aria-orientation', 'vertical');
  splitDivider.tabIndex = 0;
  splitDivider.title = '拖动调整板书与讲义宽度（双击恢复默认）';
  splitDivider.hidden = true;

  const lecturePane = document.createElement('section');
  lecturePane.className = 'board-lecture-pane';
  lecturePane.setAttribute('aria-label', '讲义原文对照');
  lecturePane.hidden = true;

  mainArea.append(viewport, splitDivider, lecturePane);

  const bottomChrome = document.createElement('div');
  bottomChrome.className = 'board-chrome-bottom';
  const notesToast = document.createElement('div');
  notesToast.className = 'board-notes-toast';
  notesToast.hidden = true;
  const drawerEl = document.createElement('aside');
  drawerEl.className = 'board-drawer';
  drawerEl.hidden = true;
  const gridEl = document.createElement('div');
  gridEl.className = 'board-grid-modal';
  gridEl.hidden = true;
  const mobileSheetEl = document.createElement('div');
  mobileSheetEl.className = 'board-mobile-sheet';
  mobileSheetEl.hidden = true;
  const mobileMoreEl = document.createElement('div');
  mobileMoreEl.className = 'board-mobile-more';
  mobileMoreEl.hidden = true;

  overlay.append(topChrome, mobileSplitTabsEl, mainArea, bottomChrome, notesToast, drawerEl, gridEl, mobileSheetEl, mobileMoreEl);
  document.body.appendChild(overlay);
  const prevDocOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';

  let currentScale = 1;
  let slideObserver = null;
  let vpObserver = null;
  let syncFrameRaf = 0;
  let scrollTrackRaf = 0;
  let lectureSyncTimer = 0;
  let lectureMounted = false;
  let lectureScrollEl = null;
  let lastLectureUserScrollAt = 0;
  let destroyed = false;

  function applySplitRatio(nextPct, persist = false) {
    const clamped = Math.max(30, Math.min(75, Number(nextPct) || 56));
    splitRatio = clamped;
    mainArea.style.setProperty('--board-split-left', `${clamped.toFixed(2)}%`);
    if (persist) writeStoredString(BOARD_SPLIT_RATIO_KEY, clamped.toFixed(2));
  }
  applySplitRatio(splitRatio, false);

  function ensureLecturePaneMounted() {
    if (lectureMounted || !sourceProseEl) return;
    lectureMounted = true;
    lecturePane.innerHTML = `
      <header class="board-lecture-head">
        <span class="board-lecture-title">${boardIcon('book')}<span>讲义原文</span></span>
        <div class="board-lecture-actions">
          <button type="button" class="board-ctrl-btn ${autoSyncLecture ? 'active' : ''}" data-lec-act="sync" title="切换章节时自动同步滚动">同步</button>
          <button type="button" class="board-ctrl-btn" data-lec-act="locate" title="定位到当前页对应讲义">定位本页</button>
          <button type="button" class="board-ctrl-btn" data-lec-act="close" title="关闭讲义分屏 (S)">×</button>
        </div>
      </header>
      <div class="board-lecture-scroll">
        <article class="reader board-lecture-reader"></article>
      </div>
    `;
    lectureScrollEl = lecturePane.querySelector('.board-lecture-scroll');
    const readerBox = lecturePane.querySelector('.board-lecture-reader');
    const clonedProse = sourceProseEl.cloneNode(true);
    const idMap = new Map();
    clonedProse.querySelectorAll('[id]').forEach(el => {
      const oldId = el.id;
      const newId = `board-lec-${oldId}`;
      idMap.set(oldId, newId);
      el.id = newId;
    });
    clonedProse.querySelectorAll('a[href^="#"]').forEach(a => {
      const targetId = a.getAttribute('href').slice(1);
      if (idMap.has(targetId)) {
        a.setAttribute('href', `#${idMap.get(targetId)}`);
        a.dataset.lecAnchor = idMap.get(targetId);
      }
    });
    readerBox.appendChild(clonedProse);

    const markUserScroll = () => { lastLectureUserScrollAt = performance.now(); };
    lectureScrollEl.addEventListener('wheel', markUserScroll, { passive: true });
    lectureScrollEl.addEventListener('touchstart', markUserScroll, { passive: true });
    lectureScrollEl.addEventListener('pointerdown', markUserScroll, { passive: true });

    lectureScrollEl.addEventListener('click', e => {
      const anchor = e.target.closest('a[data-lec-anchor]');
      if (anchor) {
        e.preventDefault();
        const target = document.getElementById(anchor.dataset.lecAnchor);
        if (target && lectureScrollEl) {
          const sr = lectureScrollEl.getBoundingClientRect();
          const tr = target.getBoundingClientRect();
          lectureScrollEl.scrollTo({ top: Math.max(0, lectureScrollEl.scrollTop + (tr.top - sr.top) - 18), behavior: 'smooth' });
        }
        return;
      }
      const copyBtn = e.target.closest('.code-copy-btn');
      if (copyBtn) {
        const pre = copyBtn.closest('pre') || copyBtn.parentElement;
        const codeEl = pre?.querySelector('code');
        if (codeEl) {
          navigator.clipboard?.writeText(codeEl.textContent || '').then(() => {
            const orig = copyBtn.textContent;
            copyBtn.textContent = '已复制';
            setTimeout(() => { copyBtn.textContent = orig; }, 1200);
          }).catch(() => {});
        }
        return;
      }
      const img = e.target.closest('img');
      if (img && onOpenImage) {
        e.preventDefault();
        onOpenImage(img, lectureScrollEl);
      }
    });

    lecturePane.querySelector('[data-lec-act="sync"]')?.addEventListener('click', () => {
      autoSyncLecture = !autoSyncLecture;
      lecturePane.querySelector('[data-lec-act="sync"]')?.classList.toggle('active', autoSyncLecture);
      if (autoSyncLecture) {
        syncLectureToSlide(filteredSlides()[curIdx], true);
      }
    });
    lecturePane.querySelector('[data-lec-act="locate"]')?.addEventListener('click', () => {
      syncLectureToSlide(filteredSlides()[curIdx], true);
    });
    lecturePane.querySelector('[data-lec-act="close"]')?.addEventListener('click', () => {
      toggleSplitLecture(false);
    });
  }

  function syncLectureToSlide(slide, force = false) {
    if (!splitLecture || !lectureMounted || !lectureScrollEl || !slide) return;
    if (!force && !autoSyncLecture) return;
    if (!force && performance.now() - lastLectureUserScrollAt < 1500) return;

    const hit = findLectureHeadingForSlide(lectureScrollEl, resolvedBoard, slide);
    if (!hit) return;

    const sr = lectureScrollEl.getBoundingClientRect();
    const hr = hit.getBoundingClientRect();
    const targetTop = Math.max(0, lectureScrollEl.scrollTop + (hr.top - sr.top) - 18);
    lectureScrollEl.scrollTo({ top: targetTop, behavior: 'smooth' });
    if (force) {
      hit.classList.remove('board-heading-flash');
      void hit.offsetWidth;
      hit.classList.add('board-heading-flash');
    }
  }

  function scheduleLectureSync(slide, delay = 140) {
    clearTimeout(lectureSyncTimer);
    if (!splitLecture || !autoSyncLecture || !slide) return;
    lectureSyncTimer = setTimeout(() => {
      if (!destroyed) syncLectureToSlide(slide, false);
    }, delay);
  }

  function toggleSplitLecture(forceState = null) {
    if (!sourceProseEl) return;
    const next = forceState === null ? !splitLecture : Boolean(forceState);
    if (next === splitLecture) return;
    splitLecture = next;
    if (splitLecture) {
      ensureLecturePaneMounted();
      syncLectureToSlide(filteredSlides()[curIdx], true);
    }
    syncModeClasses();
    renderChromeControls();
    updateLayoutMetrics();
    onStateChange?.({ scope, slideIdx: curIdx, slideId: filteredSlides()[curIdx]?.id, splitLecture });
  }

  function syncModeClasses() {
    const reflowActive = isMobileReflowActive();
    overlay.classList.toggle('is-scroll-mode', flowMode === 'scroll');
    overlay.classList.toggle('is-page-mode', flowMode === 'page');
    overlay.classList.toggle('is-split-lecture', splitLecture);
    overlay.classList.toggle('is-mobile-reflow', reflowActive);
    overlay.dataset.mobileSplit = splitLecture ? mobileSplitTab : '';

    splitDivider.hidden = !splitLecture;
    lecturePane.hidden = !splitLecture;
    mobileSplitTabsEl.hidden = !(splitLecture && isMobileViewport());
    if (!mobileSplitTabsEl.hidden) {
      mobileSplitTabsEl.innerHTML = [
        ['slides', '板书'],
        ['lecture', '讲义'],
        ['stack', '上下对照'],
      ].map(([val, label]) => (
        `<button type="button" class="board-split-mtab ${mobileSplitTab === val ? 'active' : ''}" data-msplit="${val}">${label}</button>`
      )).join('');
      mobileSplitTabsEl.querySelectorAll('[data-msplit]').forEach(btn => {
        btn.onclick = () => {
          mobileSplitTab = btn.dataset.msplit;
          syncModeClasses();
          updateLayoutMetrics();
        };
      });
    }
  }

  function updateScrollHint() {
    const hintEl = bottomChrome.querySelector('[data-scroll-hint]');
    if (!hintEl) return;
    if (flowMode === 'scroll' || isMobileReflowActive()) {
      hintEl.hidden = true;
      return;
    }
    const slideEl = stageList.querySelector('.board-slide');
    if (!slideEl) { hintEl.hidden = true; return; }
    const isExpanded = slideEl.classList.contains('is-expanded');
    const hasMoreBelow = viewport.scrollTop < viewport.scrollHeight - viewport.clientHeight - 24;
    hintEl.hidden = !(isExpanded && hasMoreBelow);
  }

  function flushSyncStageFrames() {
    syncFrameRaf = 0;
    if (destroyed) return;
    const frames = [...stageList.querySelectorAll('.board-stage-frame')];
    if (!frames.length) return;

    if (isMobileReflowActive()) {
      for (const frame of frames) {
        frame.style.width = '';
        frame.style.height = '';
        const slideEl = frame.querySelector('.board-slide');
        slideEl?.classList.remove('is-expanded');
      }
      updateScrollHint();
      return;
    }

    // Read phase (batch reads before writes to avoid layout thrashing)
    const measurements = frames.map(frame => {
      const slideEl = frame.querySelector('.board-slide');
      if (!slideEl) return null;
      const isCover = slideEl.classList.contains('is-cover');
      const offsetH = isCover ? 1080 : Math.max(1080, Math.ceil(slideEl.offsetHeight));
      return { frame, slideEl, isCover, offsetH };
    });

    // Write phase 1: toggle expanded padding
    for (const m of measurements) {
      if (!m) continue;
      m.slideEl.classList.toggle('is-expanded', !m.isCover && m.offsetH > 1084);
    }

    // Read phase 2 (only if any slide changed expanded class) & Write phase 2
    const finalHeights = measurements.map(m => {
      if (!m) return 1080;
      return m.isCover ? 1080 : Math.max(1080, Math.ceil(m.slideEl.offsetHeight));
    });

    const wPx = `${(1920 * currentScale).toFixed(2)}px`;
    measurements.forEach((m, i) => {
      if (!m) return;
      m.frame.style.width = wPx;
      m.frame.style.height = `${(finalHeights[i] * currentScale).toFixed(2)}px`;
    });
    updateScrollHint();
  }

  function scheduleSyncStageFrames() {
    if (syncFrameRaf) return;
    syncFrameRaf = requestAnimationFrame(flushSyncStageFrames);
  }

  function updateLayoutMetrics() {
    if (destroyed) return;
    syncModeClasses();
    const mobile = isMobileViewport();
    const reflow = isMobileReflowActive();

    const topH = mobile
      ? Math.max(52, Math.ceil(topChrome.getBoundingClientRect().height) + (splitLecture ? Math.ceil(mobileSplitTabsEl.getBoundingClientRect().height) + 6 : 6))
      : Math.max(58, Math.ceil(topChrome.getBoundingClientRect().height) + 18);
    const botH = Math.max(54, Math.ceil(bottomChrome.getBoundingClientRect().height) + 18);

    mainArea.style.setProperty('--board-pad-top', `${topH}px`);
    mainArea.style.setProperty('--board-pad-bottom', `${botH}px`);

    if (reflow) {
      currentScale = 1;
      stageList.style.removeProperty('--board-scale');
      flushSyncStageFrames();
      return;
    }

    const vpW = viewport.clientWidth || window.innerWidth;
    const vpH = viewport.clientHeight || window.innerHeight;
    const padX = mobile ? 16 : 28;
    const availW = Math.max(220, vpW - padX);
    const availH = Math.max(180, vpH - topH - botH);
    currentScale = Math.max(0.15, Math.min(availW / 1920, availH / 1080));
    stageList.style.setProperty('--board-scale', currentScale.toFixed(4));
    flushSyncStageFrames();
  }

  const onResize = () => updateLayoutMetrics();
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') {
    vpObserver = new ResizeObserver(() => updateLayoutMetrics());
    vpObserver.observe(viewport);
  }

  function getSteps() {
    return [...stageList.querySelectorAll('.b-step')];
  }

  function applyReveal() {
    const steps = getSteps();
    if (!stepMode || flowMode === 'scroll') {
      steps.forEach(el => el.classList.remove('is-hidden'));
      return;
    }
    steps.forEach((el, idx) => {
      el.classList.toggle('is-hidden', idx >= revealCount);
    });
  }

  function getSectionEntries(list) {
    const secSeen = [];
    list.forEach((s, idx) => {
      const key = s.section || 'other';
      if (key !== 'cover' && !secSeen.some(x => x.id === key)) {
        const meta = (resolvedBoard.sections || []).find(sc => sc.id === key);
        const label = (meta?.title || key).replace(/^(第\s*\d+\s*章|[\d.]+\s*)/, m => m.trim() + ' ').slice(0, 16);
        secSeen.push({ id: key, idx, label });
      }
    });
    return secSeen;
  }

  function renderGrid() {
    const list = filteredSlides();
    const groups = new Map();
    list.forEach((s, idx) => {
      const secKey = s.section || 'other';
      if (!groups.has(secKey)) groups.set(secKey, []);
      groups.get(secKey).push({ slide: s, idx });
    });
    const secTitleMap = new Map((resolvedBoard.sections || []).map(s => [s.id, s.title]));
    secTitleMap.set('cover', '封面');

    const html = [...groups.entries()].map(([secId, entries]) => `
      <h3 class="board-grid-sec-title">${esc(secTitleMap.get(secId) || secId)}</h3>
      <div class="board-grid-cards">
        ${entries.map(({ slide, idx }) => `
          <button type="button" class="board-grid-card ${idx === curIdx ? 'active' : ''}" data-grid-idx="${idx}">
            <small>${idx + 1} · ${slide.kind === 'exercise' ? `习题 ${esc((Array.isArray(slide.exerciseLabels) && slide.exerciseLabels.length ? slide.exerciseLabels.join(' · ') : slide.exerciseLabel) || '')}` : esc(slide.tier || '')}</small>
            <strong>${renderInlineRich(slide.title)}</strong>
          </button>
        `).join('')}
      </div>
    `).join('');
    gridEl.innerHTML = html;
    gridEl.querySelectorAll('[data-grid-idx]').forEach(btn => {
      btn.onclick = () => {
        showGrid = false;
        gridEl.hidden = true;
        goToSlide(Number(btn.dataset.gridIdx), false);
      };
    });
  }

  function updateStepFooter() {
    const list = filteredSlides();
    const steps = getSteps();
    const counterSpan = bottomChrome.querySelector('[data-step-counter]');
    if (counterSpan) {
      const stepSuffix = (flowMode === 'page' && stepMode && revealCount < steps.length)
        ? ` · 步进 ${revealCount}/${steps.length}`
        : '';
      counterSpan.textContent = `${curIdx + 1} / ${list.length}${stepSuffix}`;
    }
  }

  function syncActiveSlideChrome() {
    const list = filteredSlides();
    const slide = list[curIdx];
    if (!slide) return;

    const secSel = topChrome.querySelector('[data-sec-select]');
    if (secSel && slide.section) {
      const secEntries = getSectionEntries(list);
      const match = secEntries.find(sc => sc.id === slide.section);
      if (match) secSel.value = String(match.idx);
    }

    const drawerBtn = topChrome.querySelector('[data-act="drawer"]');
    if (drawerBtn) {
      drawerBtn.hidden = !slide.drawer;
      drawerBtn.classList.toggle('active', showDrawer && !!slide.drawer);
    }
    const notesBtn = topChrome.querySelector('[data-act="notes"]');
    if (notesBtn) {
      notesBtn.hidden = !slide.notes;
      notesBtn.classList.toggle('active', showNotes && !!slide.notes);
    }
    const gridBtn = topChrome.querySelector('[data-act="grid"]');
    if (gridBtn) gridBtn.classList.toggle('active', showGrid);
    const themeBtn = topChrome.querySelector('[data-act="theme"]');
    if (themeBtn) {
      themeBtn.textContent = document.documentElement.dataset.theme === 'light' ? '深色板 (T)' : '浅色纸 (T)';
    }

    if (showNotes && slide.notes) {
      notesToast.textContent = slide.notes;
      notesToast.hidden = false;
    } else {
      notesToast.hidden = true;
    }

    if (showDrawer && slide.drawer) {
      drawerEl.hidden = false;
      drawerEl.innerHTML = `
        <div class="board-drawer-head">
          <span>${esc(slide.drawer.title || '完整推导与细节')}</span>
          <button type="button" class="board-ctrl-btn" style="color:var(--board-ink)" data-close-drawer>关闭</button>
        </div>
        ${renderBlocksHtml(slide.drawer.blocks || [], { interactive: false })}
      `;
      drawerEl.querySelector('[data-close-drawer]')?.addEventListener('click', () => {
        showDrawer = false;
        syncActiveSlideChrome();
      });
    } else {
      if (showDrawer && !slide.drawer) showDrawer = false;
      drawerEl.hidden = true;
    }

    gridEl.hidden = !showGrid;
    mobileSheetEl.hidden = !mobileSheetOpen;
    mobileMoreEl.hidden = !mobileMoreOpen;

    updateStepFooter();
    onStateChange?.({ scope, slideIdx: curIdx, slideId: slide.id, splitLecture });
  }

  function renderMobilePopovers() {
    const list = filteredSlides();
    const slide = list[curIdx];
    const secSeen = getSectionEntries(list);
    const scopeBtns = [];
    scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'all' ? 'active' : ''}" data-scope="all">全部 (${allSlides.length})</button>`);
    if (hasLecture && hasExercise) {
      const lc = allSlides.filter(s => s.kind !== 'exercise').length;
      const ec = allSlides.filter(s => s.kind === 'exercise').length;
      scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'lecture' ? 'active' : ''}" data-scope="lecture">正文 (${lc})</button>`);
      scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'exercise' ? 'active' : ''}" data-scope="exercise">习题 (${ec})</button>`);
    }
    if (hasCoreSubset) {
      const cc = allSlides.filter(s => s.tier === 'core').length;
      scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'core' ? 'active' : ''}" data-scope="core">骨架速览 (${cc})</button>`);
    }

    mobileSheetEl.innerHTML = `
      <div class="board-mobile-sheet-head">
        <span>板书目录</span>
        <button type="button" class="board-ctrl-btn" data-close-sheet>×</button>
      </div>
      <div class="board-mobile-sheet-scopes">${scopeBtns.join('')}</div>
      <div class="board-mobile-sheet-secs">
        ${secSeen.map(sc => `<button type="button" class="board-mobile-sec-item ${slide?.section === sc.id ? 'active' : ''}" data-jump-idx="${sc.idx}">${esc(sc.label)}</button>`).join('')}
      </div>
    `;
    mobileSheetEl.querySelector('[data-close-sheet]')?.addEventListener('click', () => {
      mobileSheetOpen = false;
      syncActiveSlideChrome();
    });
    mobileSheetEl.querySelectorAll('[data-scope]').forEach(btn => {
      btn.onclick = () => {
        scope = btn.dataset.scope;
        curIdx = 0;
        revealCount = stepMode ? 1 : Infinity;
        showDrawer = false;
        mobileSheetOpen = false;
        renderSlidesView();
      };
    });
    mobileSheetEl.querySelectorAll('[data-jump-idx]').forEach(btn => {
      btn.onclick = () => {
        mobileSheetOpen = false;
        goToSlide(Number(btn.dataset.jumpIdx), false);
      };
    });

    const isLight = document.documentElement.dataset.theme === 'light';
    mobileMoreEl.innerHTML = `
      <button type="button" class="board-more-item" data-mact="grid">总览视图</button>
      <button type="button" class="board-more-item" data-mact="theme">${isLight ? '切换深色板' : '切换浅色纸'}</button>
      <button type="button" class="board-more-item" data-mact="reflow">${mobileReflow ? '排版：手机自适应 ✓' : '排版：原版 16:9'}</button>
      <button type="button" class="board-more-item" data-mact="step">${stepMode ? '步进揭示：开 ✓' : '步进揭示：关'}</button>
      ${slide?.drawer ? `<button type="button" class="board-more-item" data-mact="drawer">${showDrawer ? '收起完整推导' : '查看完整推导'}</button>` : ''}
      ${slide?.notes ? `<button type="button" class="board-more-item" data-mact="notes">${showNotes ? '隐藏讲稿' : '显示讲稿'}</button>` : ''}
      <button type="button" class="board-more-item" data-mact="locate">回到讲义原文</button>
    `;
    mobileMoreEl.querySelector('[data-mact="grid"]')?.addEventListener('click', () => {
      mobileMoreOpen = false;
      showGrid = !showGrid;
      if (showGrid) renderGrid();
      syncActiveSlideChrome();
    });
    mobileMoreEl.querySelector('[data-mact="theme"]')?.addEventListener('click', () => {
      mobileMoreOpen = false;
      toggleBoardTheme();
    });
    mobileMoreEl.querySelector('[data-mact="reflow"]')?.addEventListener('click', () => {
      mobileMoreOpen = false;
      mobileReflow = !mobileReflow;
      writeStoredString(BOARD_MOBILE_REFLOW_KEY, mobileReflow ? '1' : '0');
      renderMobilePopovers();
      updateLayoutMetrics();
    });
    mobileMoreEl.querySelector('[data-mact="step"]')?.addEventListener('click', () => {
      mobileMoreOpen = false;
      toggleStepMode();
    });
    mobileMoreEl.querySelector('[data-mact="drawer"]')?.addEventListener('click', () => {
      mobileMoreOpen = false;
      showDrawer = !showDrawer;
      syncActiveSlideChrome();
    });
    mobileMoreEl.querySelector('[data-mact="notes"]')?.addEventListener('click', () => {
      mobileMoreOpen = false;
      showNotes = !showNotes;
      syncActiveSlideChrome();
    });
    mobileMoreEl.querySelector('[data-mact="locate"]')?.addEventListener('click', () => {
      const s = filteredSlides()[curIdx];
      destroy();
      onLocateSource?.(s);
    });
  }

  function renderChromeControls() {
    const list = filteredSlides();
    const slide = list[curIdx];
    const scopeBtns = [];
    scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'all' ? 'active' : ''}" data-scope="all">全部 (${allSlides.length})</button>`);
    if (hasLecture && hasExercise) {
      const lc = allSlides.filter(s => s.kind !== 'exercise').length;
      const ec = allSlides.filter(s => s.kind === 'exercise').length;
      scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'lecture' ? 'active' : ''}" data-scope="lecture">正文 (${lc})</button>`);
      scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'exercise' ? 'active' : ''}" data-scope="exercise">习题 (${ec})</button>`);
    }
    if (hasCoreSubset) {
      const cc = allSlides.filter(s => s.tier === 'core').length;
      scopeBtns.push(`<button type="button" class="board-ctrl-btn ${scope === 'core' ? 'active' : ''}" data-scope="core">骨架速览 (${cc})</button>`);
    }

    const secSeen = getSectionEntries(list);
    const secOptions = secSeen.map(sc =>
      `<option value="${sc.idx}" ${slide?.section === sc.id ? 'selected' : ''}>${esc(sc.label)}</option>`
    ).join('');

    topChrome.innerHTML = `
      <div class="board-chrome-group board-chrome-left">
        ${scopeBtns.join('')}
        ${secSeen.length ? `<select class="board-sec-select" data-sec-select aria-label="跳转章节">${secOptions}</select>` : ''}
      </div>
      <div class="board-chrome-group board-chrome-right">
        <button type="button" class="board-ctrl-btn ${flowMode === 'scroll' ? 'active' : ''}" data-act="flow" title="切换滚动浏览或单页翻页 (V)">${flowMode === 'scroll' ? '滚动浏览 (V)' : '单页翻页 (V)'}</button>
        ${sourceProseEl ? `<button type="button" class="board-ctrl-btn ${splitLecture ? 'active' : ''}" data-act="split" title="板书与讲义左右分屏对照 (S)">分屏讲义 (S)</button>` : ''}
        <button type="button" class="board-ctrl-btn ${stepMode ? 'active' : ''}" data-act="step">${stepMode ? '步进:开' : '步进:关'}</button>
        <button type="button" class="board-ctrl-btn ${showDrawer ? 'active' : ''}" data-act="drawer" ${slide?.drawer ? '' : 'hidden'}>完整推导 (D)</button>
        <button type="button" class="board-ctrl-btn" data-act="locate">看原文 (O)</button>
        <button type="button" class="board-ctrl-btn ${showNotes ? 'active' : ''}" data-act="notes" ${slide?.notes ? '' : 'hidden'}>讲稿 (N)</button>
        <button type="button" class="board-ctrl-btn ${showGrid ? 'active' : ''}" data-act="grid">总览 (G)</button>
        <button type="button" class="board-ctrl-btn" data-act="theme">${document.documentElement.dataset.theme === 'light' ? '深色板 (T)' : '浅色纸 (T)'}</button>
        <button type="button" class="board-ctrl-btn" data-act="fs">全屏 (F)</button>
        <button type="button" class="board-ctrl-btn" data-act="close">退出 (Esc)</button>
      </div>
      <div class="board-mobile-bar">
        <div class="board-mobile-left">
          <button type="button" class="board-ctrl-btn board-mobile-icon-btn" data-act="close" aria-label="退出板书">←</button>
          <button type="button" class="board-ctrl-btn ${mobileSheetOpen ? 'active' : ''}" data-act="mobile-sheet">目录 ▾</button>
        </div>
        <div class="board-mobile-right">
          <button type="button" class="board-ctrl-btn ${flowMode === 'scroll' ? 'active' : ''}" data-act="flow">${flowMode === 'scroll' ? '滚动' : '翻页'}</button>
          ${sourceProseEl ? `<button type="button" class="board-ctrl-btn ${splitLecture ? 'active' : ''}" data-act="split">讲义</button>` : ''}
          <button type="button" class="board-ctrl-btn ${mobileMoreOpen ? 'active' : ''}" data-act="mobile-more" aria-label="更多操作">⋯</button>
        </div>
      </div>
    `;

    bottomChrome.innerHTML = flowMode === 'scroll'
      ? `
        <button type="button" class="board-ctrl-btn" data-act="prev" title="上一页">↑</button>
        <button type="button" class="board-counter-btn" data-act="grid" data-step-counter title="点击打开总览">${curIdx + 1} / ${list.length}</button>
        <button type="button" class="board-ctrl-btn" data-act="next" title="下一页">↓</button>
      `
      : `
        <button type="button" class="board-ctrl-btn" data-act="prev">← 上页</button>
        <button type="button" class="board-counter-btn" data-act="grid" data-step-counter title="点击打开总览">${curIdx + 1} / ${list.length}</button>
        <span class="board-scroll-hint" data-scroll-hint hidden>↕ 长页可下滑</span>
        <button type="button" class="board-ctrl-btn" data-act="next">下页 →</button>
      `;

    topChrome.querySelectorAll('[data-scope]').forEach(btn => {
      btn.onclick = () => {
        scope = btn.dataset.scope;
        curIdx = 0;
        revealCount = stepMode ? 1 : Infinity;
        showDrawer = false;
        renderSlidesView();
      };
    });
    topChrome.querySelector('[data-sec-select]')?.addEventListener('change', e => {
      goToSlide(Number(e.target.value), false);
    });
    topChrome.querySelectorAll('[data-act="flow"]').forEach(btn => {
      btn.onclick = () => toggleFlowMode();
    });
    topChrome.querySelectorAll('[data-act="split"]').forEach(btn => {
      btn.onclick = () => toggleSplitLecture();
    });
    topChrome.querySelector('[data-act="drawer"]')?.addEventListener('click', () => {
      showDrawer = !showDrawer;
      syncActiveSlideChrome();
    });
    topChrome.querySelector('[data-act="locate"]')?.addEventListener('click', () => {
      const s = filteredSlides()[curIdx];
      destroy();
      onLocateSource?.(s);
    });
    topChrome.querySelector('[data-act="step"]')?.addEventListener('click', () => toggleStepMode());
    topChrome.querySelector('[data-act="notes"]')?.addEventListener('click', () => {
      showNotes = !showNotes;
      syncActiveSlideChrome();
    });
    topChrome.querySelectorAll('[data-act="grid"]').forEach(btn => {
      btn.onclick = () => {
        showGrid = !showGrid;
        if (showGrid) renderGrid();
        syncActiveSlideChrome();
      };
    });
    topChrome.querySelector('[data-act="theme"]')?.addEventListener('click', () => toggleBoardTheme());
    topChrome.querySelector('[data-act="fs"]')?.addEventListener('click', () => {
      if (!document.fullscreenElement) overlay.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    topChrome.querySelectorAll('[data-act="close"]').forEach(btn => {
      btn.onclick = () => destroy();
    });
    topChrome.querySelector('[data-act="mobile-sheet"]')?.addEventListener('click', () => {
      mobileMoreOpen = false;
      mobileSheetOpen = !mobileSheetOpen;
      if (mobileSheetOpen) renderMobilePopovers();
      syncActiveSlideChrome();
    });
    topChrome.querySelector('[data-act="mobile-more"]')?.addEventListener('click', () => {
      mobileSheetOpen = false;
      mobileMoreOpen = !mobileMoreOpen;
      if (mobileMoreOpen) renderMobilePopovers();
      syncActiveSlideChrome();
    });

    bottomChrome.querySelector('[data-act="prev"]')?.addEventListener('click', stepPrev);
    bottomChrome.querySelector('[data-act="next"]')?.addEventListener('click', stepNext);
    bottomChrome.querySelector('[data-act="grid"]')?.addEventListener('click', () => {
      showGrid = !showGrid;
      if (showGrid) renderGrid();
      syncActiveSlideChrome();
    });

    renderMobilePopovers();
    syncActiveSlideChrome();
  }

  function toggleBoardTheme() {
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.click();
    } else {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('terminal-theme', next); } catch {}
    }
    syncActiveSlideChrome();
    renderMobilePopovers();
  }

  function toggleStepMode() {
    stepMode = !stepMode;
    if (stepMode && flowMode === 'scroll') {
      flowMode = 'page';
      writeStoredString(BOARD_FLOW_KEY, flowMode);
    }
    revealCount = stepMode ? 1 : Infinity;
    renderSlidesView();
  }

  function toggleFlowMode() {
    flowMode = flowMode === 'scroll' ? 'page' : 'scroll';
    writeStoredString(BOARD_FLOW_KEY, flowMode);
    if (flowMode === 'scroll') {
      stepMode = false;
      revealCount = Infinity;
    }
    renderSlidesView();
  }

  function scrollToSlideInStream(idx, smooth = false) {
    const frame = stageList.querySelector(`.board-stage-frame[data-slide-idx="${idx}"]`);
    if (!frame) return;
    const padTop = parseFloat(getComputedStyle(viewport).paddingTop) || 56;
    const vpRect = viewport.getBoundingClientRect();
    const fRect = frame.getBoundingClientRect();
    const targetTop = Math.max(0, viewport.scrollTop + (fRect.top - vpRect.top) - padTop);
    viewport.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'auto' });
  }

  function goToSlide(idx, smooth = false) {
    const list = filteredSlides();
    if (!list.length) return;
    curIdx = Math.max(0, Math.min(idx, list.length - 1));
    revealCount = stepMode ? 1 : Infinity;
    showDrawer = false;
    if (flowMode === 'scroll') {
      syncActiveSlideChrome();
      scrollToSlideInStream(curIdx, smooth);
      scheduleLectureSync(list[curIdx], 60);
    } else {
      renderSlidesView();
    }
  }

  function renderSlidesView() {
    const list = filteredSlides();
    if (!list.length) return;
    curIdx = Math.max(0, Math.min(curIdx, list.length - 1));
    const slide = list[curIdx];

    if (slideObserver) {
      slideObserver.disconnect();
      slideObserver = null;
    }
    stageList.innerHTML = '';
    viewport.scrollTop = 0;

    const interactive = flowMode === 'page' && stepMode;
    const toRender = flowMode === 'scroll'
      ? list.map((s, idx) => ({ slide: s, idx }))
      : [{ slide, idx: curIdx }];

    if (typeof ResizeObserver !== 'undefined') {
      slideObserver = new ResizeObserver(() => scheduleSyncStageFrames());
    }

    const frag = document.createDocumentFragment();
    for (const item of toRender) {
      const frame = document.createElement('div');
      frame.className = 'board-stage-frame';
      frame.dataset.slideIdx = String(item.idx);
      const stage = document.createElement('div');
      stage.className = 'board-stage';
      const slideEl = renderSlideElement(item.slide, {
        index: item.idx,
        total: list.length,
        interactive,
      });
      stage.appendChild(slideEl);
      frame.appendChild(stage);
      frag.appendChild(frame);
      if (slideObserver) slideObserver.observe(slideEl);
      slideEl.querySelectorAll('img').forEach(img => {
        if (!img.complete) img.addEventListener('load', () => scheduleSyncStageFrames(), { once: true });
      });
    }
    stageList.appendChild(frag);

    document.fonts?.ready?.then(() => {
      if (!destroyed) scheduleSyncStageFrames();
    }).catch(() => {});

    if (flowMode === 'page') {
      const steps = getSteps();
      if (revealCount === Infinity || !stepMode || slide.layout === 'cover') {
        revealCount = steps.length;
      } else {
        revealCount = Math.max(1, Math.min(revealCount, steps.length));
      }
      applyReveal();
    } else {
      revealCount = Infinity;
    }

    if (splitLecture) ensureLecturePaneMounted();
    renderChromeControls();
    updateLayoutMetrics();

    if (flowMode === 'scroll' && curIdx > 0) {
      requestAnimationFrame(() => {
        if (!destroyed) scrollToSlideInStream(curIdx, false);
      });
    }
    if (splitLecture) {
      scheduleLectureSync(slide, 80);
    }
  }

  function stepNext() {
    const list = filteredSlides();
    if (flowMode === 'page') {
      const steps = getSteps();
      if (stepMode && revealCount < steps.length) {
        revealCount += 1;
        applyReveal();
        updateStepFooter();
        const slideEl = stageList.querySelector('.board-slide');
        const target = steps[revealCount - 1];
        if (target && slideEl?.classList.contains('is-expanded')) {
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }
    }
    if (curIdx < list.length - 1) {
      if (flowMode === 'scroll') {
        goToSlide(curIdx + 1, true);
      } else {
        curIdx += 1;
        revealCount = stepMode ? 1 : Infinity;
        showDrawer = false;
        renderSlidesView();
      }
    }
  }

  function stepPrev() {
    if (curIdx > 0) {
      if (flowMode === 'scroll') {
        goToSlide(curIdx - 1, true);
      } else {
        curIdx -= 1;
        revealCount = Infinity;
        showDrawer = false;
        renderSlidesView();
      }
    }
  }

  // Track active slide during continuous scroll mode
  const onViewportScroll = () => {
    updateScrollHint();
    if (flowMode !== 'scroll' || scrollTrackRaf) return;
    scrollTrackRaf = requestAnimationFrame(() => {
      scrollTrackRaf = 0;
      if (destroyed || flowMode !== 'scroll') return;
      const frames = [...stageList.querySelectorAll('.board-stage-frame')];
      if (!frames.length) return;
      const vpRect = viewport.getBoundingClientRect();
      const anchorY = vpRect.top + vpRect.height * 0.35;
      let bestIdx = curIdx;
      let bestDist = Infinity;
      for (const f of frames) {
        const r = f.getBoundingClientRect();
        let d = 0;
        if (anchorY < r.top) d = r.top - anchorY;
        else if (anchorY > r.bottom) d = anchorY - r.bottom;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = Number(f.dataset.slideIdx);
        }
      }
      if (bestIdx !== curIdx) {
        curIdx = bestIdx;
        syncActiveSlideChrome();
        scheduleLectureSync(filteredSlides()[curIdx], 160);
      }
    });
  };
  viewport.addEventListener('scroll', onViewportScroll, { passive: true });

  // Wheel-to-flip in single-page mode (respects internal scroll boundaries first)
  let wheelAccum = 0;
  let lastWheelAt = 0;
  let lastWheelFlipAt = 0;
  function findInnerScrollable(target, dy) {
    let el = target instanceof Element ? target : null;
    while (el && el !== viewport) {
      const style = getComputedStyle(el);
      const oy = style.overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2) {
        if (dy > 0 && el.scrollTop < el.scrollHeight - el.clientHeight - 2) return el;
        if (dy < 0 && el.scrollTop > 2) return el;
      }
      el = el.parentElement;
    }
    return null;
  }

  const onViewportWheel = e => {
    if (flowMode !== 'page' || showGrid || e.ctrlKey || e.metaKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.deltaY === 0) return;

    const dy = e.deltaMode === 1 ? e.deltaY * 32 : (e.deltaMode === 2 ? e.deltaY * 320 : e.deltaY);
    if (findInnerScrollable(e.target, dy)) {
      wheelAccum = 0;
      return;
    }
    const maxVpScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    if (dy > 0 && viewport.scrollTop < maxVpScroll - 4) {
      wheelAccum = 0;
      return;
    }
    if (dy < 0 && viewport.scrollTop > 4) {
      wheelAccum = 0;
      return;
    }

    e.preventDefault();
    const now = performance.now();
    if (now - lastWheelAt > 250 || (wheelAccum !== 0 && Math.sign(dy) !== Math.sign(wheelAccum))) {
      wheelAccum = 0;
    }
    lastWheelAt = now;
    wheelAccum += dy;

    if (Math.abs(wheelAccum) >= 50 && now - lastWheelFlipAt >= 360) {
      const dir = wheelAccum > 0 ? 1 : -1;
      wheelAccum = 0;
      lastWheelFlipAt = now;
      if (dir > 0) stepNext();
      else stepPrev();
    }
  };
  viewport.addEventListener('wheel', onViewportWheel, { passive: false });

  // Horizontal touch swipe in page mode
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTrackable = false;
  const onTouchStart = e => {
    if (flowMode !== 'page' || e.touches.length !== 1) { touchTrackable = false; return; }
    const t = e.target instanceof Element ? e.target : null;
    if (t && t.closest('.b-eq-math, .b-code-pre, .b-table-wrap')) {
      touchTrackable = false;
      return;
    }
    touchTrackable = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  };
  const onTouchEnd = e => {
    if (!touchTrackable || flowMode !== 'page' || !e.changedTouches.length) return;
    touchTrackable = false;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) >= 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) stepNext();
      else stepPrev();
    }
  };
  viewport.addEventListener('touchstart', onTouchStart, { passive: true });
  viewport.addEventListener('touchend', onTouchEnd, { passive: true });

  // Draggable split divider between board slides and lecture prose
  let draggingDivider = false;
  const onDivMove = e => {
    if (!draggingDivider) return;
    const rect = mainArea.getBoundingClientRect();
    if (rect.width <= 0) return;
    applySplitRatio(((e.clientX - rect.left) / rect.width) * 100, false);
  };
  const onDivUp = () => {
    if (!draggingDivider) return;
    draggingDivider = false;
    splitDivider.classList.remove('is-dragging');
    document.body.style.userSelect = '';
    applySplitRatio(splitRatio, true);
    updateLayoutMetrics();
  };
  splitDivider.addEventListener('pointerdown', e => {
    if (isMobileViewport()) return;
    e.preventDefault();
    draggingDivider = true;
    splitDivider.classList.add('is-dragging');
    document.body.style.userSelect = 'none';
    splitDivider.setPointerCapture?.(e.pointerId);
  });
  splitDivider.addEventListener('pointermove', onDivMove);
  splitDivider.addEventListener('pointerup', onDivUp);
  splitDivider.addEventListener('pointercancel', onDivUp);
  splitDivider.addEventListener('dblclick', () => {
    applySplitRatio(56, true);
    updateLayoutMetrics();
  });
  splitDivider.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); applySplitRatio(splitRatio - 3, true); updateLayoutMetrics(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); applySplitRatio(splitRatio + 3, true); updateLayoutMetrics(); }
  });

  // Dismiss mobile popovers when tapping outside
  const onOverlayClick = e => {
    if (mobileSheetOpen && !e.target.closest('.board-mobile-sheet') && !e.target.closest('[data-act="mobile-sheet"]')) {
      mobileSheetOpen = false;
      syncActiveSlideChrome();
    }
    if (mobileMoreOpen && !e.target.closest('.board-mobile-more') && !e.target.closest('[data-act="mobile-more"]')) {
      mobileMoreOpen = false;
      syncActiveSlideChrome();
    }
  };
  overlay.addEventListener('click', onOverlayClick);

  function onKeyDown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const ae = document.activeElement;
    if (ae && (ae.matches('input, textarea, select') || ae.isContentEditable)) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (mobileSheetOpen || mobileMoreOpen) {
        mobileSheetOpen = false;
        mobileMoreOpen = false;
        syncActiveSlideChrome();
        return;
      }
      if (showGrid) { showGrid = false; syncActiveSlideChrome(); return; }
      if (showDrawer) { showDrawer = false; syncActiveSlideChrome(); return; }
      destroy();
      return;
    }
    if (showGrid) {
      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        showGrid = false;
        syncActiveSlideChrome();
      }
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === 'l' || e.key === 'j') {
      e.preventDefault();
      stepNext();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'h' || e.key === 'k') {
      e.preventDefault();
      stepPrev();
    } else if (e.key === ' ') {
      if (ae && ae.matches('button, a')) return;
      e.preventDefault();
      stepNext();
    } else if (e.key === 'v' || e.key === 'V') {
      e.preventDefault();
      toggleFlowMode();
    } else if (e.key === 's' || e.key === 'S') {
      if (sourceProseEl) {
        e.preventDefault();
        toggleSplitLecture();
      }
    } else if (e.key === 'd' || e.key === 'D') {
      if (filteredSlides()[curIdx]?.drawer) {
        e.preventDefault();
        showDrawer = !showDrawer;
        syncActiveSlideChrome();
      }
    } else if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      showNotes = !showNotes;
      syncActiveSlideChrome();
    } else if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      showGrid = !showGrid;
      if (showGrid) renderGrid();
      syncActiveSlideChrome();
    } else if (e.key === 'o' || e.key === 'O') {
      e.preventDefault();
      const s = filteredSlides()[curIdx];
      destroy();
      onLocateSource?.(s);
    } else if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      toggleBoardTheme();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      if (!document.fullscreenElement) overlay.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    }
  }

  window.addEventListener('keydown', onKeyDown, true);
  renderSlidesView();

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(syncFrameRaf);
    cancelAnimationFrame(scrollTrackRaf);
    clearTimeout(lectureSyncTimer);
    if (slideObserver) {
      slideObserver.disconnect();
      slideObserver = null;
    }
    if (vpObserver) {
      vpObserver.disconnect();
      vpObserver = null;
    }
    window.removeEventListener('resize', onResize);
    viewport.removeEventListener('scroll', onViewportScroll);
    viewport.removeEventListener('wheel', onViewportWheel);
    viewport.removeEventListener('touchstart', onTouchStart);
    viewport.removeEventListener('touchend', onTouchEnd);
    overlay.removeEventListener('click', onOverlayClick);
    window.removeEventListener('keydown', onKeyDown, true);
    document.body.style.userSelect = '';
    if (document.fullscreenElement === overlay) {
      document.exitFullscreen?.().catch(() => {});
    }
    document.documentElement.style.overflow = prevDocOverflow;
    overlay.remove();
    onClose?.();
  }

  return { destroy };
}

/* ===== Compact Embedded Board Viewer for Dual-Pane #split Workspace ===== */
export function mountEmbeddedBoard(containerEl, {
  resolvedBoard,
  initialScope = 'all',
  onOpenFullscreen,
  onOpenImage,
}) {
  const allSlides = resolvedBoard.slides || [];
  let scope = initialScope;
  let curIdx = 0;
  let flowMode = 'scroll';
  let stepMode = false;
  let revealCount = Infinity;
  let currentScale = 1;
  let syncRaf = 0;
  let scrollRaf = 0;
  let destroyed = false;

  const hasLecture = allSlides.some(s => s.kind !== 'exercise');
  const hasExercise = allSlides.some(s => s.kind === 'exercise');
  const hasCoreSubset = allSlides.some(s => s.tier === 'detail');

  function filteredSlides() {
    if (scope === 'lecture') return allSlides.filter(s => s.kind !== 'exercise');
    if (scope === 'exercise') return allSlides.filter(s => s.kind === 'exercise');
    if (scope === 'core') return allSlides.filter(s => s.tier === 'core');
    return allSlides;
  }

  const root = document.createElement('div');
  root.className = 'board-embedded';

  const toolbar = document.createElement('div');
  toolbar.className = 'board-embedded-bar';

  const body = document.createElement('div');
  body.className = 'board-embedded-body';

  const stageList = document.createElement('div');
  stageList.className = 'board-stage-list';
  body.appendChild(stageList);
  root.append(toolbar, body);
  containerEl.innerHTML = '';
  containerEl.appendChild(root);

  let ro = null;
  let slideRo = null;

  function isReflow() {
    return (containerEl.clientWidth || 0) <= 520;
  }

  function flushFrames() {
    syncRaf = 0;
    if (destroyed) return;
    const frames = [...stageList.querySelectorAll('.board-stage-frame')];
    if (!frames.length) return;
    if (isReflow()) {
      for (const f of frames) {
        f.style.width = '';
        f.style.height = '';
        f.querySelector('.board-slide')?.classList.remove('is-expanded');
      }
      return;
    }
    const availW = Math.max(220, (body.clientWidth || containerEl.clientWidth || 640) - 24);
    currentScale = Math.max(0.15, Math.min(availW / 1920, 1));
    stageList.style.setProperty('--board-scale', currentScale.toFixed(4));

    const heights = frames.map(f => {
      const s = f.querySelector('.board-slide');
      if (!s) return 1080;
      const isCover = s.classList.contains('is-cover');
      return isCover ? 1080 : Math.max(1080, Math.ceil(s.offsetHeight));
    });
    const wPx = `${(1920 * currentScale).toFixed(2)}px`;
    frames.forEach((f, i) => {
      const s = f.querySelector('.board-slide');
      const isCover = s?.classList.contains('is-cover');
      if (s) s.classList.toggle('is-expanded', !isCover && heights[i] > 1084);
      const fh = isCover ? 1080 : Math.max(1080, Math.ceil(s?.offsetHeight || heights[i]));
      f.style.width = wPx;
      f.style.height = `${(fh * currentScale).toFixed(2)}px`;
    });
  }

  function scheduleFrames() {
    if (syncRaf) return;
    syncRaf = requestAnimationFrame(flushFrames);
  }

  function updateMetrics() {
    root.classList.toggle('is-scroll-mode', flowMode === 'scroll');
    root.classList.toggle('is-page-mode', flowMode === 'page');
    root.classList.toggle('is-mobile-reflow', isReflow());
    flushFrames();
  }

  function updateCounter() {
    const list = filteredSlides();
    const el = toolbar.querySelector('[data-emb-counter]');
    if (el) el.textContent = `${curIdx + 1} / ${list.length}`;
    const secSel = toolbar.querySelector('[data-emb-sec]');
    const slide = list[curIdx];
    if (secSel && slide?.section) {
      const opt = [...secSel.options].find(o => o.dataset.secId === slide.section);
      if (opt) secSel.value = opt.value;
    }
  }

  function renderToolbar() {
    const list = filteredSlides();
    const slide = list[curIdx];
    const scopeOptions = [
      `<option value="all" ${scope === 'all' ? 'selected' : ''}>全部 (${allSlides.length})</option>`,
    ];
    if (hasLecture && hasExercise) {
      scopeOptions.push(`<option value="lecture" ${scope === 'lecture' ? 'selected' : ''}>正文 (${allSlides.filter(s => s.kind !== 'exercise').length})</option>`);
      scopeOptions.push(`<option value="exercise" ${scope === 'exercise' ? 'selected' : ''}>习题 (${allSlides.filter(s => s.kind === 'exercise').length})</option>`);
    }
    if (hasCoreSubset) {
      scopeOptions.push(`<option value="core" ${scope === 'core' ? 'selected' : ''}>骨架 (${allSlides.filter(s => s.tier === 'core').length})</option>`);
    }
    const secSeen = [];
    list.forEach((s, idx) => {
      const key = s.section || 'other';
      if (key !== 'cover' && !secSeen.some(x => x.id === key)) {
        const meta = (resolvedBoard.sections || []).find(sc => sc.id === key);
        const label = (meta?.title || key).replace(/^(第\s*\d+\s*章|[\d.]+\s*)/, m => m.trim() + ' ').slice(0, 14);
        secSeen.push({ id: key, idx, label });
      }
    });

    toolbar.innerHTML = `
      <select class="board-emb-select" data-emb-scope aria-label="筛选板书">${scopeOptions.join('')}</select>
      ${secSeen.length ? `<select class="board-emb-select" data-emb-sec aria-label="跳转章节">${secSeen.map(sc => `<option value="${sc.idx}" data-sec-id="${esc(sc.id)}" ${slide?.section === sc.id ? 'selected' : ''}>${esc(sc.label)}</option>`).join('')}</select>` : ''}
      <button type="button" class="board-ctrl-btn ${flowMode === 'scroll' ? 'active' : ''}" data-emb-act="flow">${flowMode === 'scroll' ? '滚动' : '翻页'}</button>
      <button type="button" class="board-ctrl-btn ${stepMode ? 'active' : ''}" data-emb-act="step">${stepMode ? '步进:开' : '步进:关'}</button>
      <div class="board-emb-spacer"></div>
      <button type="button" class="board-ctrl-btn" data-emb-act="prev" title="上一页">←</button>
      <span class="board-emb-counter" data-emb-counter>${curIdx + 1} / ${list.length}</span>
      <button type="button" class="board-ctrl-btn" data-emb-act="next" title="下一页">→</button>
      ${onOpenFullscreen ? `<button type="button" class="board-ctrl-btn" data-emb-act="full" title="全屏打开">全屏</button>` : ''}
    `;

    toolbar.querySelector('[data-emb-scope]')?.addEventListener('change', e => {
      scope = e.target.value;
      curIdx = 0;
      revealCount = stepMode ? 1 : Infinity;
      renderSlides();
    });
    toolbar.querySelector('[data-emb-sec]')?.addEventListener('change', e => {
      goTo(Number(e.target.value));
    });
    toolbar.querySelector('[data-emb-act="flow"]')?.addEventListener('click', () => {
      flowMode = flowMode === 'scroll' ? 'page' : 'scroll';
      if (flowMode === 'scroll') { stepMode = false; revealCount = Infinity; }
      renderSlides();
    });
    toolbar.querySelector('[data-emb-act="step"]')?.addEventListener('click', () => {
      stepMode = !stepMode;
      if (stepMode && flowMode === 'scroll') flowMode = 'page';
      revealCount = stepMode ? 1 : Infinity;
      renderSlides();
    });
    toolbar.querySelector('[data-emb-act="prev"]')?.addEventListener('click', prevSlide);
    toolbar.querySelector('[data-emb-act="next"]')?.addEventListener('click', nextSlide);
    toolbar.querySelector('[data-emb-act="full"]')?.addEventListener('click', () => {
      onOpenFullscreen?.(scope, curIdx);
    });
  }

  function applyReveal() {
    const steps = [...stageList.querySelectorAll('.b-step')];
    if (!stepMode || flowMode === 'scroll') {
      steps.forEach(el => el.classList.remove('is-hidden'));
      return;
    }
    steps.forEach((el, idx) => el.classList.toggle('is-hidden', idx >= revealCount));
  }

  function renderSlides() {
    const list = filteredSlides();
    if (!list.length) return;
    curIdx = Math.max(0, Math.min(curIdx, list.length - 1));
    if (slideRo) { slideRo.disconnect(); slideRo = null; }
    if (typeof ResizeObserver !== 'undefined') slideRo = new ResizeObserver(() => scheduleFrames());

    stageList.innerHTML = '';
    const interactive = flowMode === 'page' && stepMode;
    const items = flowMode === 'scroll'
      ? list.map((s, idx) => ({ slide: s, idx }))
      : [{ slide: list[curIdx], idx: curIdx }];

    const frag = document.createDocumentFragment();
    for (const it of items) {
      const frame = document.createElement('div');
      frame.className = 'board-stage-frame';
      frame.dataset.slideIdx = String(it.idx);
      const stage = document.createElement('div');
      stage.className = 'board-stage';
      const slideEl = renderSlideElement(it.slide, { index: it.idx, total: list.length, interactive });
      stage.appendChild(slideEl);
      frame.appendChild(stage);
      frag.appendChild(frame);
      if (slideRo) slideRo.observe(slideEl);
      slideEl.querySelectorAll('img').forEach(img => {
        if (!img.complete) img.addEventListener('load', () => scheduleFrames(), { once: true });
      });
    }
    stageList.appendChild(frag);
    if (flowMode === 'page') {
      const steps = [...stageList.querySelectorAll('.b-step')];
      revealCount = stepMode ? Math.max(1, Math.min(revealCount, steps.length)) : steps.length;
      applyReveal();
    }
    renderToolbar();
    updateMetrics();
  }

  function goTo(idx) {
    const list = filteredSlides();
    curIdx = Math.max(0, Math.min(idx, list.length - 1));
    revealCount = stepMode ? 1 : Infinity;
    if (flowMode === 'scroll') {
      updateCounter();
      const frame = stageList.querySelector(`.board-stage-frame[data-slide-idx="${curIdx}"]`);
      if (frame) {
        const bRect = body.getBoundingClientRect();
        const fRect = frame.getBoundingClientRect();
        body.scrollTo({ top: Math.max(0, body.scrollTop + (fRect.top - bRect.top) - 10), behavior: 'smooth' });
      }
    } else {
      renderSlides();
    }
  }

  function nextSlide() {
    const list = filteredSlides();
    if (flowMode === 'page' && stepMode) {
      const steps = [...stageList.querySelectorAll('.b-step')];
      if (revealCount < steps.length) {
        revealCount += 1;
        applyReveal();
        return;
      }
    }
    if (curIdx < list.length - 1) goTo(curIdx + 1);
  }

  function prevSlide() {
    if (curIdx > 0) goTo(curIdx - 1);
  }

  const onScroll = () => {
    if (flowMode !== 'scroll' || scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      if (destroyed) return;
      const frames = [...stageList.querySelectorAll('.board-stage-frame')];
      const br = body.getBoundingClientRect();
      const anchor = br.top + br.height * 0.35;
      let best = curIdx;
      let bestD = Infinity;
      for (const f of frames) {
        const r = f.getBoundingClientRect();
        const d = anchor < r.top ? r.top - anchor : (anchor > r.bottom ? anchor - r.bottom : 0);
        if (d < bestD) { bestD = d; best = Number(f.dataset.slideIdx); }
      }
      if (best !== curIdx) {
        curIdx = best;
        updateCounter();
      }
    });
  };
  body.addEventListener('scroll', onScroll, { passive: true });

  let wheelAcc = 0;
  let lastW = 0;
  let lastFlip = 0;
  const onWheel = e => {
    if (flowMode !== 'page' || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.deltaY === 0) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    const maxS = Math.max(0, body.scrollHeight - body.clientHeight);
    if ((dy > 0 && body.scrollTop < maxS - 4) || (dy < 0 && body.scrollTop > 4)) { wheelAcc = 0; return; }
    e.preventDefault();
    const now = performance.now();
    if (now - lastW > 250 || (wheelAcc !== 0 && Math.sign(dy) !== Math.sign(wheelAcc))) wheelAcc = 0;
    lastW = now;
    wheelAcc += dy;
    if (Math.abs(wheelAcc) >= 50 && now - lastFlip >= 360) {
      const dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      lastFlip = now;
      if (dir > 0) nextSlide();
      else prevSlide();
    }
  };
  body.addEventListener('wheel', onWheel, { passive: false });

  const onClick = e => {
    const img = e.target.closest('img');
    if (img && onOpenImage) onOpenImage(img, stageList);
  };
  stageList.addEventListener('click', onClick);

  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => updateMetrics());
    ro.observe(containerEl);
  }
  renderSlides();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(syncRaf);
      cancelAnimationFrame(scrollRaf);
      ro?.disconnect();
      slideRo?.disconnect();
      body.removeEventListener('scroll', onScroll);
      body.removeEventListener('wheel', onWheel);
      stageList.removeEventListener('click', onClick);
      root.remove();
    },
  };
}
