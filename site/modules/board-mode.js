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

/* ===== Interactive Fullscreen Board Overlay for junfeng-lectures ===== */
export function mountBoardOverlay({
  resolvedBoard,
  initialScope = 'all',
  initialSlideIdx = 0,
  onClose,
  onLocateSource,
  onStateChange,
}) {
  const allSlides = resolvedBoard.slides || [];
  let scope = initialScope; // 'all' | 'lecture' | 'exercise' | 'core'
  let curIdx = initialSlideIdx;
  let revealCount = Infinity;
  let stepMode = true;
  let showNotes = false;
  let showDrawer = false;
  let showGrid = false;

  const hasLecture = allSlides.some(s => s.kind !== 'exercise');
  const hasExercise = allSlides.some(s => s.kind === 'exercise');
  const hasCoreSubset = allSlides.some(s => s.tier === 'detail');

  function filteredSlides() {
    if (scope === 'lecture') return allSlides.filter(s => s.kind !== 'exercise');
    if (scope === 'exercise') return allSlides.filter(s => s.kind === 'exercise');
    if (scope === 'core') return allSlides.filter(s => s.tier === 'core');
    return allSlides;
  }

  const overlay = document.createElement('div');
  overlay.className = 'board-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', resolvedBoard.title || '学术手写板书');

  const viewport = document.createElement('div');
  viewport.className = 'board-viewport';
  const stageFrame = document.createElement('div');
  stageFrame.className = 'board-stage-frame';
  const stage = document.createElement('div');
  stage.className = 'board-stage';
  stageFrame.appendChild(stage);
  viewport.appendChild(stageFrame);

  const topChrome = document.createElement('div');
  topChrome.className = 'board-chrome-top';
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

  overlay.append(viewport, topChrome, bottomChrome, notesToast, drawerEl, gridEl);
  document.body.appendChild(overlay);
  document.documentElement.style.overflow = 'hidden';

  let currentScale = 1;
  let slideObserver = null;

  function updateScrollHint() {
    const hintEl = bottomChrome.querySelector('[data-scroll-hint]');
    const slideEl = stage.firstElementChild;
    if (!hintEl || !slideEl) return;
    const isExpanded = slideEl.classList.contains('is-expanded');
    const hasMoreBelow = viewport.scrollTop < viewport.scrollHeight - viewport.clientHeight - 24;
    hintEl.hidden = !(isExpanded && hasMoreBelow);
  }

  function syncStageFrame() {
    const slideEl = stage.firstElementChild;
    if (!slideEl) return;
    const isCover = slideEl.classList.contains('is-cover');
    const naturalH = isCover ? 1080 : Math.max(1080, Math.ceil(slideEl.offsetHeight));
    slideEl.classList.toggle('is-expanded', !isCover && naturalH > 1084);
    const finalH = isCover ? 1080 : Math.max(1080, Math.ceil(slideEl.offsetHeight));
    stageFrame.style.width = `${(1920 * currentScale).toFixed(2)}px`;
    stageFrame.style.height = `${(finalH * currentScale).toFixed(2)}px`;
    updateScrollHint();
  }

  function updateLayoutMetrics() {
    const topRect = topChrome.getBoundingClientRect();
    const botRect = bottomChrome.getBoundingClientRect();
    const topH = Math.max(58, Math.ceil(topRect.height) + 18);
    const botH = Math.max(60, Math.ceil(botRect.height) + 20);
    viewport.style.setProperty('--board-pad-top', `${topH}px`);
    viewport.style.setProperty('--board-pad-bottom', `${botH}px`);

    const w = Math.max(320, window.innerWidth - 28);
    const h = Math.max(240, window.innerHeight - topH - botH);
    currentScale = Math.min(w / 1920, h / 1080);
    stage.style.setProperty('--board-scale', currentScale.toFixed(4));
    syncStageFrame();
  }

  const onResize = () => updateLayoutMetrics();
  window.addEventListener('resize', onResize);
  const onViewportScroll = () => updateScrollHint();
  viewport.addEventListener('scroll', onViewportScroll, { passive: true });

  function getSteps() {
    return [...stage.querySelectorAll('.b-step')];
  }

  function applyReveal() {
    const steps = getSteps();
    if (!stepMode) {
      steps.forEach(el => el.classList.remove('is-hidden'));
      return;
    }
    steps.forEach((el, idx) => {
      el.classList.toggle('is-hidden', idx >= revealCount);
    });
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
        curIdx = Number(btn.dataset.gridIdx);
        revealCount = stepMode ? 1 : Infinity;
        showGrid = false;
        gridEl.hidden = true;
        renderCurrent();
      };
    });
  }

  function updateStepFooter() {
    const list = filteredSlides();
    const steps = getSteps();
    const counterSpan = bottomChrome.querySelector('[data-step-counter]');
    if (counterSpan) {
      counterSpan.textContent = `${curIdx + 1} / ${list.length}${stepMode && revealCount < steps.length ? ` · 步进 ${revealCount}/${steps.length} (空格)` : ''}`;
    }
  }

  function syncChromeAndOverlays() {
    const list = filteredSlides();
    const slide = list[curIdx];
    if (!slide) return;

    const drawerBtn = topChrome.querySelector('[data-act="drawer"]');
    if (drawerBtn) drawerBtn.classList.toggle('active', showDrawer && !!slide.drawer);
    const notesBtn = topChrome.querySelector('[data-act="notes"]');
    if (notesBtn) notesBtn.classList.toggle('active', showNotes && !!slide.notes);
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
        syncChromeAndOverlays();
      });
    } else {
      showDrawer = false;
      drawerEl.hidden = true;
    }

    gridEl.hidden = !showGrid;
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
    syncChromeAndOverlays();
  }

  function renderCurrent() {
    const list = filteredSlides();
    if (!list.length) return;
    curIdx = Math.max(0, Math.min(curIdx, list.length - 1));
    const slide = list[curIdx];

    if (slideObserver) {
      slideObserver.disconnect();
      slideObserver = null;
    }
    stage.innerHTML = '';
    viewport.scrollTop = 0;
    const slideEl = renderSlideElement(slide, { index: curIdx, total: list.length, interactive: stepMode });
    stage.appendChild(slideEl);
    if (typeof ResizeObserver !== 'undefined') {
      slideObserver = new ResizeObserver(() => syncStageFrame());
      slideObserver.observe(slideEl);
    }
    slideEl.querySelectorAll('img').forEach(img => {
      if (!img.complete) img.addEventListener('load', () => syncStageFrame(), { once: true });
    });
    document.fonts?.ready?.then(() => {
      if (!destroyed && stage.firstElementChild === slideEl) syncStageFrame();
    }).catch(() => {});

    const steps = getSteps();
    if (revealCount === Infinity || !stepMode || slide.layout === 'cover') {
      revealCount = steps.length;
    } else {
      revealCount = Math.max(1, Math.min(revealCount, steps.length));
    }
    applyReveal();

    // Top controls: scope pills + section pills + tools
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

    const secSeen = [];
    list.forEach((s, idx) => {
      const key = s.section || 'other';
      if (key !== 'cover' && !secSeen.some(x => x.id === key)) {
        const meta = (resolvedBoard.sections || []).find(sc => sc.id === key);
        const label = (meta?.title || key).replace(/^(第\s*\d+\s*章|[\d.]+\s*)/, m => m.trim() + ' ').slice(0, 12);
        secSeen.push({ id: key, idx, label });
      }
    });

    topChrome.innerHTML = `
      <div class="board-chrome-group">
        ${scopeBtns.join('')}
        ${secSeen.map(sc => `<button type="button" class="board-ctrl-btn ${slide.section === sc.id ? 'active' : ''}" data-jump-idx="${sc.idx}" title="跳至此节">${esc(sc.label)}</button>`).join('')}
      </div>
      <div class="board-chrome-group">
        ${slide.drawer ? `<button type="button" class="board-ctrl-btn ${showDrawer ? 'active' : ''}" data-act="drawer">完整推导 (D)</button>` : ''}
        <button type="button" class="board-ctrl-btn" data-act="locate">看原文 (O)</button>
        <button type="button" class="board-ctrl-btn ${stepMode ? 'active' : ''}" data-act="step">${stepMode ? '步进:开' : '步进:关'}</button>
        ${slide.notes ? `<button type="button" class="board-ctrl-btn ${showNotes ? 'active' : ''}" data-act="notes">讲稿 (N)</button>` : ''}
        <button type="button" class="board-ctrl-btn ${showGrid ? 'active' : ''}" data-act="grid">总览 (G)</button>
        <button type="button" class="board-ctrl-btn" data-act="theme">${document.documentElement.dataset.theme === 'light' ? '深色板 (T)' : '浅色纸 (T)'}</button>
        <button type="button" class="board-ctrl-btn" data-act="fs">全屏 (F)</button>
        <button type="button" class="board-ctrl-btn" data-act="close">退出 (Esc)</button>
      </div>
    `;

    bottomChrome.innerHTML = `
      <button type="button" class="board-ctrl-btn" data-act="prev">← 上页</button>
      <span data-step-counter>${curIdx + 1} / ${list.length}${stepMode && revealCount < steps.length ? ` · 步进 ${revealCount}/${steps.length} (空格)` : ''}</span>
      <span class="board-scroll-hint" data-scroll-hint hidden>↕ 长页可下滑</span>
      <button type="button" class="board-ctrl-btn" data-act="next">下页 →</button>
    `;

    syncChromeAndOverlays();

    // Bind top & bottom controls
    topChrome.querySelectorAll('[data-scope]').forEach(btn => {
      btn.onclick = () => {
        scope = btn.dataset.scope;
        curIdx = 0;
        revealCount = stepMode ? 1 : Infinity;
        showDrawer = false;
        renderCurrent();
      };
    });
    topChrome.querySelectorAll('[data-jump-idx]').forEach(btn => {
      btn.onclick = () => {
        curIdx = Number(btn.dataset.jumpIdx);
        revealCount = stepMode ? 1 : Infinity;
        showDrawer = false;
        renderCurrent();
      };
    });
    topChrome.querySelector('[data-act="drawer"]')?.addEventListener('click', () => {
      showDrawer = !showDrawer;
      syncChromeAndOverlays();
    });
    topChrome.querySelector('[data-act="locate"]')?.addEventListener('click', () => {
      destroy();
      onLocateSource?.(slide);
    });
    topChrome.querySelector('[data-act="step"]')?.addEventListener('click', () => {
      stepMode = !stepMode;
      revealCount = stepMode ? 1 : Infinity;
      renderCurrent();
    });
    topChrome.querySelector('[data-act="notes"]')?.addEventListener('click', () => {
      showNotes = !showNotes;
      syncChromeAndOverlays();
    });
    topChrome.querySelector('[data-act="grid"]')?.addEventListener('click', () => {
      showGrid = !showGrid;
      if (showGrid) renderGrid();
      syncChromeAndOverlays();
    });
    topChrome.querySelector('[data-act="theme"]')?.addEventListener('click', () => toggleBoardTheme());
    topChrome.querySelector('[data-act="fs"]')?.addEventListener('click', () => {
      if (!document.fullscreenElement) overlay.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    topChrome.querySelector('[data-act="close"]')?.addEventListener('click', () => destroy());
    bottomChrome.querySelector('[data-act="prev"]')?.addEventListener('click', stepPrev);
    bottomChrome.querySelector('[data-act="next"]')?.addEventListener('click', stepNext);

    updateLayoutMetrics();
    onStateChange?.({ scope, slideIdx: curIdx, slideId: slide.id });
  }

  function stepNext() {
    const list = filteredSlides();
    const steps = getSteps();
    if (stepMode && revealCount < steps.length) {
      revealCount += 1;
      applyReveal();
      updateStepFooter();
      const slideEl = stage.firstElementChild;
      const target = steps[revealCount - 1];
      if (target && slideEl?.classList.contains('is-expanded')) {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }
    if (curIdx < list.length - 1) {
      curIdx += 1;
      revealCount = stepMode ? 1 : Infinity;
      showDrawer = false;
      renderCurrent();
    }
  }

  function stepPrev() {
    if (curIdx > 0) {
      curIdx -= 1;
      revealCount = Infinity;
      showDrawer = false;
      renderCurrent();
    }
  }

  function onKeyDown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const ae = document.activeElement;
    if (ae && (ae.matches('input, textarea, select') || ae.isContentEditable)) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (showGrid) { showGrid = false; syncChromeAndOverlays(); return; }
      if (showDrawer) { showDrawer = false; syncChromeAndOverlays(); return; }
      destroy();
      return;
    }
    if (showGrid) {
      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        showGrid = false;
        syncChromeAndOverlays();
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
    } else if (e.key === 'd' || e.key === 'D') {
      if (filteredSlides()[curIdx]?.drawer) {
        e.preventDefault();
        showDrawer = !showDrawer;
        syncChromeAndOverlays();
      }
    } else if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      showNotes = !showNotes;
      syncChromeAndOverlays();
    } else if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      showGrid = !showGrid;
      if (showGrid) renderGrid();
      syncChromeAndOverlays();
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
  renderCurrent();

  let destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (slideObserver) {
      slideObserver.disconnect();
      slideObserver = null;
    }
    window.removeEventListener('resize', onResize);
    viewport.removeEventListener('scroll', onViewportScroll);
    window.removeEventListener('keydown', onKeyDown, true);
    if (document.fullscreenElement === overlay) {
      document.exitFullscreen?.().catch(() => {});
    }
    document.documentElement.style.overflow = '';
    overlay.remove();
    onClose?.();
  }

  return { destroy };
}
