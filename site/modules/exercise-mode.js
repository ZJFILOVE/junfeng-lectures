// Interactive Exercise Mode: worked examples + guided exercises + homework
// Supports one-problem-per-slide (+ next-slide solution) & side-by-side split view (Solution or Main Lecture)

const EX_DECK_LAYOUT_KEY = 'junfeng-ex-deck-layout';
const EX_MASTERY_KEY = 'junfeng-ex-mastery-v1';

const EX_ICON_PATHS = {
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  slides: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/>',
  qaSplit: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
  splitLecture: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><path d="M6.5 9h3M6.5 13h3M15 9h2.5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  circle: '<circle cx="12" cy="12" r="8.5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
};

export function exIcon(name, cls = 'ex-ico') {
  const d = EX_ICON_PATHS[name] || EX_ICON_PATHS.slides;
  return `<span class="reicon-wrap" aria-hidden="true"><svg class="reicon ${cls}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></span>`;
}

const KIND_RE = /^(?:【\s*)?(习题|思考题|问题链|练习|自测题|题目|问题|作业|实验|任务|Problem|Exercise|Question)\s*([0-9A-Za-z]+(?:[-.\u2013\u2014][0-9A-Za-z]+)*(?:\s*\\?\*)?)/i;
const EXAMPLE_KIND_RE = /^(?:【\s*)?(?:(示范)?例(?:题)?|引导练习|Example|Task\s*\d+\s*[（(]\s*例)\s*([0-9A-Za-z]+(?:[-.\u2013\u2014][0-9A-Za-z]+)*(?:\s*\\?\*)?)/i;
const NUM_ONLY_RE = /^([0-9]+(?:[-.\u2013\u2014][0-9]+)+(?:\s*\\?\*)?)(?=[\s:：—–\-（(【|｜]|$)/;
const BLOOM_RE = /[【\[]\s*Bloom\s*[：:]\s*([^\]】|｜]+)|[|｜]\s*Bloom\s*[：:]\s*([^\]】\n]+)/i;

const ANSWER_H2_RE = /^(?:[\d.]+\s*)?(?:参考答案|答案与解析|习题解答|参考解答|课后习题答案)(?:\s|$|[（(：:])/i;
const EX_SECTION_ON_RE = /^(?:[\d.]+\s*)?(?:本章精练|课后习题|独立习题|课后练习|专题刷题库|递进问题链|课后作业|Post-lab\s*独立思考题|思考题|习题与思考|思考与练习|自测题|综合练习|Exercises?|Homework|Problems?)(?:\s|$|[（(：:·])/i;
const EX_SECTION_OFF_RE = /^(?:[\d.]+\s*)?(?:本章小结|小结|总结|参考答案|答案与解析|延伸阅读|参考文献|下一章预告|学习目标|引导练习)(?:\s|$|[（(：:·])/i;

const WORKED_EX_HEAD_RE = /^(?:【[^】]+】\s*)?(?:示范)?例(?:题)?\s*([0-9A-Za-z]+(?:[-.\u2013\u2014][0-9A-Za-z]+)*\*?)(?=[\s:：—–\-（(【|｜]|$)/i;
const GUIDED_EXPLICIT_HEAD_RE = /^(?:【[^】]+】\s*)?(?:(?:示范)?例(?:题)?|引导练习|Task\s*\d+\s*[（(]\s*例)\s*([0-9A-Za-z]+(?:[-.\u2013\u2014][0-9A-Za-z]+)*\*?)/i;
const GUIDED_TAG_RE = /引导练习|引导实现|引导任务/;

const SOLUTION_SUMMARY_RE = /(?:完整解答|参考答案|标准答案|参考解答|详细解答|解答过程|参考实现思路与伪代码骨架|完整实现与验证要点|完整参考解答|参考思路)/i;
const HINT_SUMMARY_RE = /提示|方向提示/i;

const INLINE_SOL_BOLD_RE = /^(?:(?:完整|参考|详细|思路与|分析与|正确|错误写法与正确|逐步)?(?:解答|解|解析|证明|求解|解法|推导(?:过程)?|分析与解答|分析与求解|解题(?:过程|步骤|思路)|参考实现|完整可运行示范代码|实测执行输出与剖析)|(?:错误写法)?追踪(?:过程|步骤|路径|分析|与排查(?:步骤|过程)?|与分析(?:路径)?)?|排查(?:与定位路径|步骤)?|正确追踪步骤|逐步追踪)(?:[（(：:]|$)/;

function normalizeNum(raw) {
  return String(raw || '')
    .replace(/\\?\*/g, '*')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, '')
    .trim();
}

function normalizeKind(raw) {
  const k = String(raw || '').trim();
  if (/^problem$/i.test(k)) return 'Problem';
  if (/^exercise$/i.test(k)) return 'Exercise';
  if (/^question$/i.test(k)) return 'Question';
  if (/^example$/i.test(k)) return '例';
  return k || '习题';
}

function parseExerciseMeta(rawText, { allowNumOnly = false, allowExample = false } = {}) {
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  const bloomMatch = clean.match(BLOOM_RE);
  const bloom = (bloomMatch?.[1] || bloomMatch?.[2] || '').replace(/[】\]*]/g, '').trim();
  const isOpenEnded = /开放题/.test(clean);

  const stripped = clean.replace(/^[【\[]/, '').trim();
  let kind = '';
  let num = '';
  const km = stripped.match(KIND_RE);
  if (km) {
    kind = normalizeKind(km[1]);
    num = normalizeNum(km[2]);
  } else if (allowExample) {
    const em = stripped.match(EXAMPLE_KIND_RE);
    if (em) {
      kind = /^引导练习/.test(stripped) ? '引导练习' : '例';
      num = normalizeNum(em[2]);
    }
  }
  if (!num && allowNumOnly) {
    const nm = stripped.match(NUM_ONLY_RE);
    if (nm) {
      kind = 'num';
      num = normalizeNum(nm[1]);
    }
  }
  if (!num) return null;

  const numNoStar = num.replace(/\*+$/, '');
  const label = kind === 'num' ? `第 ${num} 题` : `${kind} ${num}`;
  const key = `${kind}:${num}`;
  return { kind, num, numNoStar, bloom, isOpenEnded, label, key };
}

function getHeadingLevel(el) {
  if (!el || !el.tagName) return 99;
  const m = el.tagName.match(/^H([1-6])$/);
  return m ? Number(m[1]) : 99;
}

function trimTrailingHrs(nodes) {
  const out = [...nodes];
  while (out.length && out[out.length - 1]?.tagName === 'HR') out.pop();
  while (out.length && out[0]?.tagName === 'HR') out.shift();
  return out;
}

function nodesToHtml(nodes) {
  const clean = trimTrailingHrs(nodes);
  if (!clean.length) return '';
  const wrap = document.createElement('div');
  for (const n of clean) {
    wrap.appendChild(n.cloneNode(true));
  }
  wrap.querySelectorAll('.ex-start-pill').forEach(el => el.remove());
  return wrap.innerHTML.trim();
}

function unwrapSolutionDetails(nodes) {
  const qNodes = [];
  const aNodes = [];
  let seenSolution = false;

  for (const node of nodes) {
    if (node.tagName === 'DETAILS') {
      const sum = node.querySelector(':scope > summary');
      const sumText = sum ? sum.textContent.trim() : '';
      if (SOLUTION_SUMMARY_RE.test(sumText) && !HINT_SUMMARY_RE.test(sumText)) {
        seenSolution = true;
        for (const ch of node.childNodes) {
          if (ch === sum) continue;
          aNodes.push(ch);
        }
        continue;
      }
    }
    if (seenSolution) {
      aNodes.push(node);
    } else {
      qNodes.push(node);
    }
  }

  let answerHtml = '';
  if (aNodes.length) {
    const aWrap = document.createElement('div');
    for (const ch of trimTrailingHrs(aNodes)) {
      aWrap.appendChild(ch.cloneNode(true));
    }
    aWrap.querySelectorAll('.ex-start-pill').forEach(el => el.remove());
    answerHtml = aWrap.innerHTML.trim();
  }

  return {
    questionHtml: nodesToHtml(qNodes),
    inlineAnswerHtml: answerHtml,
  };
}

function getLeadingBoldToken(pEl) {
  if (!pEl || pEl.tagName !== 'P') return '';
  let fc = pEl.firstChild;
  while (fc && fc.nodeType === 3 && !fc.textContent.trim()) fc = fc.nextSibling;
  if (!fc || fc.tagName !== 'STRONG') return '';
  return fc.textContent.replace(/\s+/g, ' ').trim().replace(/[：:]$/, '');
}

function splitInlineSolutionNodes(nodes, parentLevel = 4) {
  const unwrapped = unwrapSolutionDetails(nodes);
  if (unwrapped.inlineAnswerHtml) return unwrapped;

  const trimmed = trimTrailingHrs(nodes);
  if (trimmed.length < 2) return unwrapped;

  let splitIdx = -1;
  for (let idx = 1; idx < trimmed.length; idx++) {
    const n = trimmed[idx];
    if (n.tagName === 'P') {
      const token = getLeadingBoldToken(n);
      if (token && INLINE_SOL_BOLD_RE.test(token)) {
        splitIdx = idx;
        break;
      }
    } else {
      const nl = getHeadingLevel(n);
      if (nl <= 6 && nl > parentLevel) {
        const ht = n.textContent.replace(/\s+/g, ' ').trim().replace(/[：:]$/, '');
        if (INLINE_SOL_BOLD_RE.test(ht)) {
          splitIdx = idx;
          break;
        }
      }
    }
  }

  if (splitIdx > 0) {
    return {
      questionHtml: nodesToHtml(trimmed.slice(0, splitIdx)),
      inlineAnswerHtml: nodesToHtml(trimmed.slice(splitIdx)),
    };
  }
  return unwrapped;
}

function cleanHeadingTitle(headingEl, meta) {
  const clone = headingEl.cloneNode(true);
  clone.querySelectorAll('.ex-start-pill').forEach(el => el.remove());
  let html = clone.innerHTML.trim();
  const textOnly = clone.textContent.replace(/\s+/g, ' ').trim();
  const plain = textOnly
    .replace(/[【\[]\s*Bloom\s*[：:][^】\]]*[】\]]/gi, '')
    .replace(/\s*[|｜]\s*Bloom\s*[：:][^】\]\n]*/gi, '')
    .replace(/（\s*引导练习\s*）/g, '')
    .replace(/\s*参考答案\s*/g, '')
    .trim();
  html = html
    .replace(/[【\[]\s*Bloom\s*[：:][^】\]]*[】\]]/gi, '')
    .replace(/\s*[|｜]\s*Bloom\s*[：:][^<】\]]*/gi, '')
    .replace(/（\s*引导练习\s*）/g, '')
    .trim();
  return {
    titleHtml: html || meta?.label || textOnly,
    titlePlain: plain || meta?.label || textOnly,
  };
}

function extractListItemContentHtml(li) {
  const clone = li.cloneNode(true);
  clone.querySelectorAll('.ex-start-pill').forEach(el => el.remove());
  return clone.innerHTML.trim();
}

function parseLeadingListMeta(li, { allowFallbackIndex = 0, allowExample = false } = {}) {
  const firstEl = li.firstElementChild;
  const candidateText = firstEl && firstEl.tagName === 'P'
    ? firstEl.textContent
    : li.textContent;
  const headSlice = String(candidateText || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const meta = parseExerciseMeta(headSlice, { allowNumOnly: false, allowExample });
  if (meta) return meta;
  if (allowFallbackIndex > 0) {
    return {
      kind: 'num',
      num: String(allowFallbackIndex),
      numNoStar: String(allowFallbackIndex),
      bloom: '',
      isOpenEnded: /开放题/.test(headSlice),
      label: `第 ${allowFallbackIndex} 题`,
      key: `num:${allowFallbackIndex}`,
    };
  }
  return null;
}

function isExampleKind(kind) {
  return kind === '例' || kind === '引导练习';
}

function parseAnswerSection(answerNodes) {
  const byExact = new Map();
  const byNoStar = new Map();
  const byHwNumOnly = new Map();
  const byExNumOnly = new Map();
  const orderedHw = [];

  const registerAnswer = (meta, html, rawTitle = '') => {
    if (!html) return;
    const entry = { meta, html, rawTitle };
    if (!meta || !isExampleKind(meta.kind)) {
      orderedHw.push(entry);
    }
    if (!meta) return;
    if (!byExact.has(meta.key)) byExact.set(meta.key, entry);
    const noStarKey = `${meta.kind}:${meta.numNoStar}`;
    if (!byNoStar.has(noStarKey)) byNoStar.set(noStarKey, entry);
    const numMap = isExampleKind(meta.kind) ? byExNumOnly : byHwNumOnly;
    if (!numMap.has(meta.num)) numMap.set(meta.num, entry);
    if (!numMap.has(meta.numNoStar)) numMap.set(meta.numNoStar, entry);
  };

  let i = 0;
  while (i < answerNodes.length) {
    const node = answerNodes[i];
    const lvl = getHeadingLevel(node);

    // Heading-based answer (H3/H4/H5)
    if (lvl >= 3 && lvl <= 5) {
      const hText = node.textContent.replace(/\s+/g, ' ').trim();
      const meta = parseExerciseMeta(hText, { allowNumOnly: true, allowExample: true });

      // Container H3 headings (e.g., "独立习题参考答案", "引导练习参考答案", "1. 递进问题链解答")
      if (!meta && lvl === 3) {
        let j = i + 1;
        let hasStructuredChildren = false;
        while (j < answerNodes.length) {
          const nl = getHeadingLevel(answerNodes[j]);
          if (nl <= 3) break;
          if (nl >= 4 || answerNodes[j].tagName === 'OL' || answerNodes[j].tagName === 'UL') {
            hasStructuredChildren = true;
            break;
          }
          j++;
        }
        if (hasStructuredChildren) {
          i++;
          continue;
        }
      }

      if (meta) {
        const body = [];
        let j = i + 1;
        while (j < answerNodes.length) {
          const nextEl = answerNodes[j];
          const nl = getHeadingLevel(nextEl);
          if (nl <= lvl) break;
          if (nl <= 5 && parseExerciseMeta(nextEl.textContent, { allowNumOnly: true, allowExample: true })) break;
          body.push(nextEl);
          j++;
        }
        registerAnswer(meta, nodesToHtml(body), hText);
        i = j;
        continue;
      }

      if (/思考题|参考答案|参考解答|要点/.test(hText)) {
        const body = [];
        let j = i + 1;
        while (j < answerNodes.length) {
          if (getHeadingLevel(answerNodes[j]) <= lvl) break;
          body.push(answerNodes[j]);
          j++;
        }
        const html = nodesToHtml(body);
        if (html) registerAnswer(null, html, hText);
        i = j;
        continue;
      }
      i++;
      continue;
    }

    // List-based answers (<ol> / <ul>)
    if (node.tagName === 'OL' || node.tagName === 'UL') {
      const lis = [...node.querySelectorAll(':scope > li')];
      lis.forEach((li, idx) => {
        const meta = parseLeadingListMeta(li, {
          allowFallbackIndex: node.tagName === 'OL' ? idx + 1 : 0,
          allowExample: true,
        });
        registerAnswer(meta, extractListItemContentHtml(li), meta?.label || '');
      });
      i++;
      continue;
    }

    // Bold-paragraph answers (<p><strong>习题 8-1</strong>...</p> or <p><strong>例 8-5</strong>...</p>)
    if (node.tagName === 'P') {
      const strong = node.querySelector(':scope > strong:first-child');
      const leadMeta = strong ? parseExerciseMeta(strong.textContent, { allowNumOnly: false, allowExample: true }) : null;
      if (leadMeta) {
        const body = [node];
        let j = i + 1;
        while (j < answerNodes.length) {
          const nx = answerNodes[j];
          if (getHeadingLevel(nx) <= 5 || nx.tagName === 'OL' || nx.tagName === 'UL') break;
          if (nx.tagName === 'P') {
            const st = nx.querySelector(':scope > strong:first-child');
            if (st && parseExerciseMeta(st.textContent, { allowNumOnly: false, allowExample: true })) break;
          }
          body.push(nx);
          j++;
        }
        registerAnswer(leadMeta, nodesToHtml(body), leadMeta.label);
        i = j;
        continue;
      }
    }

    i++;
  }

  return { byExact, byNoStar, byHwNumOnly, byExNumOnly, orderedHw };
}

function findMatchingAnswer(meta, inlineAnswerHtml, answers, category) {
  if (category === 'example' || category === 'guided') {
    if (inlineAnswerHtml) return inlineAnswerHtml;
    if (meta) {
      const exact = answers.byExact.get(meta.key);
      if (exact) return exact.html;
      const altKind = meta.kind === '例' ? '引导练习' : '例';
      const altExact = answers.byExact.get(`${altKind}:${meta.num}`);
      if (altExact) return altExact.html;
      const noStar = answers.byNoStar.get(`${meta.kind}:${meta.numNoStar}`) || answers.byNoStar.get(`${altKind}:${meta.numNoStar}`);
      if (noStar) return noStar.html;
      const byExNum = answers.byExNumOnly.get(meta.num) || answers.byExNumOnly.get(meta.numNoStar);
      if (byExNum) return byExNum.html;
    }
    return '';
  }

  if (meta) {
    const exact = answers.byExact.get(meta.key);
    if (exact) return exact.html;
    const noStar = answers.byNoStar.get(`${meta.kind}:${meta.numNoStar}`);
    if (noStar) return noStar.html;
    const byNum = answers.byHwNumOnly.get(meta.num) || answers.byHwNumOnly.get(meta.numNoStar);
    if (byNum) return byNum.html;
  }
  return inlineAnswerHtml || '';
}

function classifyKindLabel(meta, sectionHeadingText = '') {
  if (meta?.kind && meta.kind !== 'num') return meta.kind;
  if (/思考题/.test(sectionHeadingText)) return '思考题';
  if (/问题链/.test(sectionHeadingText)) return '问题链';
  return '独立习题';
}

export function extractExercisesFromProse(proseEl) {
  if (!proseEl) {
    return { items: [], anchorEl: null, counts: { all: 0, homework: 0, example: 0, guided: 0 } };
  }

  // Skip meta/design/glossary documents where headings summarize exercise counts rather than real exercises
  const articleH1 = proseEl.closest('article')?.querySelector('h1')?.textContent || '';
  if (/(?:教材设计|术语表)/.test(articleH1)) {
    return { items: [], anchorEl: null, counts: { all: 0, homework: 0, example: 0, guided: 0 } };
  }

  const children = [...proseEl.children];
  const ansH2Idx = children.findIndex(
    el => el.tagName === 'H2' && ANSWER_H2_RE.test(el.textContent.replace(/\s+/g, ' ').trim()),
  );

  let beforeNodes = children;
  let answerNodes = [];
  if (ansH2Idx >= 0) {
    beforeNodes = children.slice(0, ansH2Idx);
    let endAns = children.length;
    for (let k = ansH2Idx + 1; k < children.length; k++) {
      if (children[k].tagName === 'H2') {
        endAns = k;
        break;
      }
    }
    answerNodes = children.slice(ansH2Idx + 1, endAns);
  }

  const answers = parseAnswerSection(answerNodes);
  const rawItems = [];
  const claimedNodes = new Set();
  let hwAnchorEl = null;

  let inExerciseSection = false;
  let inGuidedSection = false;
  let currentSectionTitle = '';

  let i = 0;
  while (i < beforeNodes.length) {
    const node = beforeNodes[i];
    const lvl = getHeadingLevel(node);
    const text = node.textContent.replace(/\s+/g, ' ').trim();

    if (lvl === 2) {
      if (EX_SECTION_ON_RE.test(text)) {
        inExerciseSection = true;
        inGuidedSection = false;
        currentSectionTitle = text;
        if (!hwAnchorEl) hwAnchorEl = node;
      } else if (EX_SECTION_OFF_RE.test(text)) {
        inExerciseSection = false;
        inGuidedSection = /引导练习/.test(text);
        currentSectionTitle = text;
      } else {
        inExerciseSection = false;
        inGuidedSection = false;
      }
      i++;
      continue;
    }

    if (lvl === 3) {
      if (/^(?:[\d.]+\s*)?引导练习(?:\s|$|[（(：:])/i.test(text)) {
        inExerciseSection = false;
        inGuidedSection = true;
        currentSectionTitle = text;
        i++;
        continue;
      }
      if (EX_SECTION_ON_RE.test(text)) {
        inExerciseSection = true;
        inGuidedSection = false;
        currentSectionTitle = text;
        if (!hwAnchorEl) hwAnchorEl = node;
        i++;
        continue;
      }
      if (EX_SECTION_OFF_RE.test(text)) {
        inExerciseSection = false;
        inGuidedSection = false;
        i++;
        continue;
      }
    }

    // 1. Heading-delimited guided, worked example, or homework (H3/H4/H5)
    if (lvl >= 3 && lvl <= 5) {
      const isGuidedHeading =
        (GUIDED_TAG_RE.test(text) && GUIDED_EXPLICIT_HEAD_RE.test(text)) ||
        (inGuidedSection && WORKED_EX_HEAD_RE.test(text));
      const isWorkedHeading = !isGuidedHeading && WORKED_EX_HEAD_RE.test(text);
      const hwMeta = (!isGuidedHeading && !isWorkedHeading)
        ? parseExerciseMeta(text, { allowNumOnly: inExerciseSection, allowExample: false })
        : null;

      if (isGuidedHeading || isWorkedHeading || hwMeta) {
        const body = [];
        let j = i + 1;
        while (j < beforeNodes.length) {
          if (getHeadingLevel(beforeNodes[j]) <= lvl) break;
          body.push(beforeNodes[j]);
          j++;
        }

        const { questionHtml, inlineAnswerHtml } = splitInlineSolutionNodes(body, lvl);

        if (isGuidedHeading) {
          const gMeta = parseExerciseMeta(text, { allowNumOnly: false, allowExample: true }) || {
            kind: '引导练习',
            num: String(rawItems.filter(x => x.category === 'guided').length + 1),
            numNoStar: String(rawItems.filter(x => x.category === 'guided').length + 1),
            bloom: (text.match(BLOOM_RE)?.[1] || text.match(BLOOM_RE)?.[2] || '').trim(),
            isOpenEnded: /开放题/.test(text),
            label: `引导练习 ${rawItems.filter(x => x.category === 'guided').length + 1}`,
            key: `引导练习:${rawItems.filter(x => x.category === 'guided').length + 1}`,
          };
          const answerHtml = findMatchingAnswer(gMeta, inlineAnswerHtml, answers, 'guided');
          const { titleHtml, titlePlain } = cleanHeadingTitle(node, gMeta);
          if (questionHtml || answerHtml) {
            rawItems.push({
              key: gMeta.key,
              label: gMeta.label,
              titleHtml,
              titlePlain,
              bloom: gMeta.bloom,
              isOpenEnded: gMeta.isOpenEnded,
              category: 'guided',
              kindLabel: '引导练习',
              questionHtml: questionHtml || `<p>${titleHtml}</p>`,
              answerHtml,
              hasAnswer: Boolean(answerHtml),
              sourceEl: node,
              sourceHeadingId: node.id || '',
            });
          }
          body.forEach(n => claimedNodes.add(n));
          i = j;
          continue;
        }

        if (isWorkedHeading) {
          const exMeta = parseExerciseMeta(text, { allowNumOnly: false, allowExample: true }) || {
            kind: '例',
            num: String(rawItems.filter(x => x.category === 'example').length + 1),
            numNoStar: String(rawItems.filter(x => x.category === 'example').length + 1),
            bloom: (text.match(BLOOM_RE)?.[1] || text.match(BLOOM_RE)?.[2] || '').trim(),
            isOpenEnded: /开放题/.test(text),
            label: `例 ${rawItems.filter(x => x.category === 'example').length + 1}`,
            key: `例:${rawItems.filter(x => x.category === 'example').length + 1}`,
          };
          const answerHtml = findMatchingAnswer(exMeta, inlineAnswerHtml, answers, 'example');
          const { titleHtml, titlePlain } = cleanHeadingTitle(node, exMeta);
          if (questionHtml || answerHtml) {
            rawItems.push({
              key: exMeta.key,
              label: exMeta.label,
              titleHtml,
              titlePlain,
              bloom: exMeta.bloom,
              isOpenEnded: exMeta.isOpenEnded,
              category: 'example',
              kindLabel: '例题',
              questionHtml: questionHtml || `<p>${titleHtml}</p>`,
              answerHtml,
              hasAnswer: Boolean(answerHtml),
              sourceEl: node,
              sourceHeadingId: node.id || '',
            });
          }
          body.forEach(n => claimedNodes.add(n));
          i = j;
          continue;
        }

        if (hwMeta) {
          const answerHtml = findMatchingAnswer(hwMeta, inlineAnswerHtml, answers, 'homework');
          const { titleHtml, titlePlain } = cleanHeadingTitle(node, hwMeta);
          if (!hwAnchorEl) hwAnchorEl = node;
          rawItems.push({
            key: hwMeta.key,
            label: hwMeta.label,
            titleHtml,
            titlePlain,
            bloom: hwMeta.bloom,
            isOpenEnded: hwMeta.isOpenEnded,
            category: 'homework',
            kindLabel: classifyKindLabel(hwMeta, currentSectionTitle),
            questionHtml,
            answerHtml,
            hasAnswer: Boolean(answerHtml),
            sourceEl: node,
            sourceHeadingId: node.id || '',
          });
          body.forEach(n => claimedNodes.add(n));
          i = j;
          continue;
        }
      }
      i++;
      continue;
    }

    // 2. List-delimited homework (<ol> / <ul> inside exercise section)
    if (inExerciseSection && (node.tagName === 'OL' || node.tagName === 'UL') && !claimedNodes.has(node)) {
      const lis = [...node.querySelectorAll(':scope > li')];
      const hasExplicitId = lis.some(li => Boolean(parseLeadingListMeta(li, { allowFallbackIndex: 0 })));
      const inPureExList = /独立习题|课后习题|课后练习|专题刷题库/.test(currentSectionTitle);
      if (hasExplicitId || (node.tagName === 'OL' && inPureExList && (answers.orderedHw.length > 0 || lis.length >= 2))) {
        lis.forEach((li, idx) => {
          const meta = parseLeadingListMeta(li, { allowFallbackIndex: node.tagName === 'OL' ? idx + 1 : 0 });
          if (!meta) return;
          const questionHtml = extractListItemContentHtml(li);
          const answerHtml = findMatchingAnswer(meta, '', answers, 'homework');
          if (!hwAnchorEl) hwAnchorEl = node;
          rawItems.push({
            key: meta.key,
            label: meta.label,
            titleHtml: meta.label,
            titlePlain: meta.label,
            bloom: meta.bloom,
            isOpenEnded: meta.isOpenEnded,
            category: 'homework',
            kindLabel: classifyKindLabel(meta, currentSectionTitle),
            questionHtml,
            answerHtml,
            hasAnswer: Boolean(answerHtml),
            sourceEl: li,
            sourceHeadingId: '',
          });
        });
        claimedNodes.add(node);
      }
      i++;
      continue;
    }

    // 3. Bold-paragraph homework (<p><strong>习题 X-Y</strong>...</p> inside exercise section)
    if (inExerciseSection && node.tagName === 'P' && !claimedNodes.has(node)) {
      const strong = node.querySelector(':scope > strong:first-child');
      const leadMeta = strong ? parseExerciseMeta(strong.textContent, { allowNumOnly: false }) : null;
      if (leadMeta) {
        const body = [node];
        let j = i + 1;
        while (j < beforeNodes.length) {
          const nx = beforeNodes[j];
          if (getHeadingLevel(nx) <= 5 || nx.tagName === 'OL' || nx.tagName === 'UL') break;
          if (nx.tagName === 'P') {
            const st = nx.querySelector(':scope > strong:first-child');
            if (st && parseExerciseMeta(st.textContent, { allowNumOnly: false })) break;
          }
          body.push(nx);
          j++;
        }
        const { questionHtml, inlineAnswerHtml } = unwrapSolutionDetails(body);
        const answerHtml = findMatchingAnswer(leadMeta, inlineAnswerHtml, answers, 'homework');
        if (!hwAnchorEl) hwAnchorEl = node;
        rawItems.push({
          key: leadMeta.key,
          label: leadMeta.label,
          titleHtml: leadMeta.label,
          titlePlain: leadMeta.label,
          bloom: leadMeta.bloom,
          isOpenEnded: leadMeta.isOpenEnded,
          category: 'homework',
          kindLabel: classifyKindLabel(leadMeta, currentSectionTitle),
          questionHtml,
          answerHtml,
          hasAnswer: Boolean(answerHtml),
          sourceEl: node,
          sourceHeadingId: '',
        });
        body.forEach(n => claimedNodes.add(n));
        i = j;
        continue;
      }
    }

    i++;
  }

  // Positional fallback for homework items if answers exist in equal count
  const hwOnly = rawItems.filter(it => it.category === 'homework');
  if (hwOnly.length > 0 && answers.orderedHw.length === hwOnly.length) {
    hwOnly.forEach((item, idx) => {
      if (!item.hasAnswer && answers.orderedHw[idx]?.html) {
        item.answerHtml = answers.orderedHw[idx].html;
        item.hasAnswer = true;
      }
    });
  }

  // 4. Humanities Lab fallback (only when B & C yielded nothing)
  if (!rawItems.length) {
    for (let k = 0; k < children.length; k++) {
      const node = children[k];
      if (getHeadingLevel(node) !== 3) continue;
      const t = node.textContent.replace(/\s+/g, ' ').trim();
      if (!/^Lab\s*\d+/i.test(t)) continue;
      const body = [];
      let j = k + 1;
      while (j < children.length && getHeadingLevel(children[j]) > 3) {
        body.push(children[j]);
        j++;
      }
      const solIdx = body.findIndex(
        el => getHeadingLevel(el) === 4 && /完整参考解答|参考解答|Worked Solution/i.test(el.textContent),
      );
      if (solIdx > 0) {
        const qHtml = nodesToHtml(body.slice(0, solIdx));
        const aHtml = nodesToHtml(body.slice(solIdx));
        const labMatch = t.match(/Lab\s*\d+/i);
        const label = labMatch ? labMatch[0] : `Lab ${rawItems.length + 1}`;
        const { titleHtml, titlePlain } = cleanHeadingTitle(node, { label });
        if (!hwAnchorEl) hwAnchorEl = node;
        rawItems.push({
          key: `lab:${rawItems.length + 1}`,
          label,
          titleHtml,
          titlePlain,
          bloom: '',
          isOpenEnded: false,
          category: 'homework',
          kindLabel: 'Lab',
          questionHtml: qHtml,
          answerHtml: aHtml,
          hasAnswer: Boolean(aHtml),
          sourceEl: node,
          sourceHeadingId: node.id || '',
        });
      }
    }
  }

  // Deduplicate canonical keys in case a chapter has two items with identical key
  const keyCounts = new Map();
  const items = rawItems.map((it, idx) => {
    const seen = keyCounts.get(it.key) || 0;
    keyCounts.set(it.key, seen + 1);
    const uniqueKey = seen > 0 ? `${it.key}#${seen + 1}` : it.key;
    return { ...it, key: uniqueKey, index: idx };
  });

  const counts = {
    all: items.length,
    homework: items.filter(it => it.category === 'homework').length,
    example: items.filter(it => it.category === 'example').length,
    guided: items.filter(it => it.category === 'guided').length,
  };

  return {
    items,
    anchorEl: hwAnchorEl || items[0]?.sourceEl || null,
    isHomeworkAnchor: Boolean(hwAnchorEl),
    counts,
  };
}

export function injectProseExerciseEntry(proseEl, extracted, handlers) {
  if (!proseEl || !extracted?.items?.length) return;
  const cfg = typeof handlers === 'function'
    ? { onOpenSlides: handlers, onOpenQaSplit: handlers, onOpenSplitWithLecture: null, inSplitPane: false }
    : (handlers || {});

  const { items, anchorEl, isHomeworkAnchor, counts } = extracted;
  const summaryParts = [];
  if (counts.example > 0) summaryParts.push(`${counts.example} 道例题`);
  if (counts.guided > 0) summaryParts.push(`${counts.guided} 道引导练习`);
  if (counts.homework > 0) summaryParts.push(`${counts.homework} 道课后题`);

  const bannerFilter = (isHomeworkAnchor && counts.homework > 0) ? 'homework' : 'all';

  if (anchorEl && anchorEl.parentNode === proseEl && !proseEl.querySelector('.ex-inline-banner')) {
    const banner = document.createElement('div');
    banner.className = 'ex-inline-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', '习题模式入口');
    banner.innerHTML = `
      <div class="ex-inline-info">
        <span class="ex-inline-badge">${exIcon('slides')}<span>习题模式</span></span>
        <span class="ex-inline-desc">本讲含 ${summaryParts.join(' · ')}，支持一页一题 Slides 与讲义分屏对照</span>
      </div>
      <div class="ex-inline-actions">
        <button type="button" class="ex-inline-btn is-primary" data-ex-launch="slides">${exIcon('slides')}<span>Slides 刷题</span></button>
        <button type="button" class="ex-inline-btn" data-ex-launch="qa-split">${exIcon('qaSplit')}<span>题解对照</span></button>
        ${!cfg.inSplitPane && cfg.onOpenSplitWithLecture ? `<button type="button" class="ex-inline-btn" data-ex-launch="split-lecture">${exIcon('splitLecture')}<span>讲义 + Slides 分屏</span></button>` : ''}
      </div>
    `;
    banner.querySelector('[data-ex-launch="slides"]')?.addEventListener('click', () => {
      cfg.onOpenSlides?.({ filter: bannerFilter, qIndex: 0, side: 'question', deckLayout: 'slides' });
    });
    banner.querySelector('[data-ex-launch="qa-split"]')?.addEventListener('click', () => {
      cfg.onOpenQaSplit?.({ filter: bannerFilter, qIndex: 0, side: 'question', deckLayout: 'qa-split' });
    });
    banner.querySelector('[data-ex-launch="split-lecture"]')?.addEventListener('click', () => {
      cfg.onOpenSplitWithLecture?.({ filter: bannerFilter, qIndex: 0, side: 'question' });
    });
    if (/^H[2-5]$/.test(anchorEl.tagName)) {
      anchorEl.insertAdjacentElement('afterend', banner);
    } else {
      anchorEl.insertAdjacentElement('beforebegin', banner);
    }
  }

  // Per-problem quick-launch pill on every heading-delimited item (例题, 引导练习, 课后题)
  const filterOffsets = { homework: 0, example: 0, guided: 0 };
  const activeCatCount = [counts.homework, counts.example, counts.guided].filter(c => c > 0).length;

  items.forEach(item => {
    const cat = item.category;
    const localIdx = filterOffsets[cat]++;
    const src = item.sourceEl;
    if (!src || !/^H[3-5]$/.test(src.tagName)) return;
    if (src.querySelector('.ex-start-pill')) return;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'ex-start-pill';
    pill.innerHTML = `${exIcon('play')}<span>刷此题</span>`;
    pill.title = '在习题 Slides 中打开此题';
    pill.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const targetFilter = activeCatCount <= 1 ? 'all' : cat;
      const targetIdx = targetFilter === 'all' ? item.index : localIdx;
      cfg.onOpenSlides?.({ filter: targetFilter, qIndex: targetIdx, side: 'question', item });
    });
    src.appendChild(pill);
  });
}

function readStoredString(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStoredString(key, val) {
  try {
    localStorage.setItem(key, String(val));
  } catch {}
}

function readMasteryMap() {
  try {
    const raw = localStorage.getItem(EX_MASTERY_KEY);
    return raw ? (JSON.parse(raw) || {}) : {};
  } catch {
    return {};
  }
}

function writeMasteryMap(map) {
  try {
    localStorage.setItem(EX_MASTERY_KEY, JSON.stringify(map));
  } catch {}
}


export function createInlineExerciseDeck(mountEl, opts = {}) {
  if (!mountEl || !opts.extracted?.items?.length) return null;

  const {
    docId = '',
    extracted,
    initialFilter = 'all',
    initialDeckLayout,
    initialQIndex = 0,
    initialSide = 'question',
    compact = false,
    esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    lightboxCtrl = null,
    onTocSync = null,
    onProgress = null,
    onStateChange = null,
    onLocateInProse = null,
    onOpenSplitLecture = null,
  } = opts;

  let masteryMap = readMasteryMap();
  const savedDeckLayout = readStoredString(EX_DECK_LAYOUT_KEY, 'slides');
  const counts = extracted.counts || { all: extracted.items.length, homework: 0, example: 0, guided: 0 };

  const validFilters = ['all', 'homework', 'example', 'guided'];
  const startFilter = validFilters.includes(initialFilter) && (initialFilter === 'all' || (counts[initialFilter] || 0) > 0)
    ? initialFilter
    : 'all';

  const startLayout = (initialDeckLayout === 'slides' || initialDeckLayout === 'qa-split')
    ? initialDeckLayout
    : (savedDeckLayout === 'qa-split' ? 'qa-split' : 'slides');

  const state = {
    destroyed: false,
    filter: startFilter,
    deckLayout: startLayout, // 'slides' | 'qa-split'
    qIndex: 0,
    side: 'question', // 'question' | 'answer'
    answerBlurred: false,
  };

  function getFilteredItems() {
    const items = extracted.items || [];
    if (state.filter === 'homework') return items.filter(it => it.category === 'homework');
    if (state.filter === 'example') return items.filter(it => it.category === 'example');
    if (state.filter === 'guided') return items.filter(it => it.category === 'guided');
    return items;
  }

  function buildSlides(filtered) {
    const slides = [];
    filtered.forEach((item, qi) => {
      slides.push({ qIndex: qi, side: 'question', item });
      if (item.hasAnswer) slides.push({ qIndex: qi, side: 'answer', item });
    });
    return slides;
  }

  function getSlideIndex(slides) {
    const exact = slides.findIndex(s => s.qIndex === state.qIndex && s.side === state.side);
    if (exact >= 0) return exact;
    const fb = slides.findIndex(s => s.qIndex === state.qIndex);
    return fb >= 0 ? fb : 0;
  }

  function masteryKey(item) {
    return `${docId}::${item.key}`;
  }

  function isMastered(item) {
    return Boolean(masteryMap[masteryKey(item)]);
  }

  function toggleMastered(item) {
    if (!item) return;
    const k = masteryKey(item);
    if (masteryMap[k]) delete masteryMap[k];
    else masteryMap[k] = Date.now();
    writeMasteryMap(masteryMap);
  }

  {
    const initItems = getFilteredItems();
    state.qIndex = Math.max(0, Math.min(initItems.length - 1, Number.isFinite(initialQIndex) ? initialQIndex : 0));
    state.side = (initialSide === 'answer' && initItems[state.qIndex]?.hasAnswer) ? 'answer' : 'question';
  }

  function wireContentInteractions(root) {
    if (!root) return;

    const imgs = [...root.querySelectorAll('img')];
    const openImgAt = idx => {
      if (!lightboxCtrl?.openGallery) return;
      const gallery = imgs.map(im => ({
        src: im.src,
        alt: im.closest('figure')?.dataset.caption || im.alt || im.closest('figure')?.querySelector('figcaption')?.textContent || '',
      }));
      lightboxCtrl.openGallery(gallery, idx);
    };
    imgs.forEach((img, idx) => {
      img.onclick = () => openImgAt(idx);
      img.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openImgAt(idx);
        }
      };
    });

    root.querySelectorAll('.code-copy').forEach(btn => {
      let timer = null;
      btn.onclick = async () => {
        const wrap = btn.closest('.code-wrap');
        const pre = wrap?.querySelector('pre');
        const code = pre?.querySelector('code');
        const text = code ? code.textContent : (pre?.textContent || '');
        try {
          await navigator.clipboard.writeText(text);
          clearTimeout(timer);
          btn.classList.add('copied');
          const span = btn.querySelector('span');
          if (span) span.textContent = 'copied';
          timer = setTimeout(() => {
            btn.classList.remove('copied');
            if (span) span.textContent = 'copy';
          }, 1600);
        } catch {}
      };
    });

    root.querySelectorAll('.mindmap-card').forEach(wrap => {
      const btns = [...wrap.querySelectorAll('.mm-tool-btn')];
      const fitBtn = btns.find(b => b.textContent.includes('自适应'));
      const zoomBtn = btns.find(b => b.textContent.includes('全屏'));
      if (fitBtn) {
        fitBtn.onclick = () => {
          const isFit = wrap.classList.toggle('is-fit');
          fitBtn.classList.toggle('active', isFit);
        };
      }
      if (zoomBtn && lightboxCtrl?.openTextMindmap) {
        zoomBtn.onclick = () => {
          const code = wrap.querySelector('pre > code');
          if (!code) return;
          const title = wrap.previousElementSibling?.textContent?.trim() || '思维导图';
          lightboxCtrl.openTextMindmap(`<pre class="lightbox-mm-pre">${code.innerHTML}</pre>`, title);
        };
      }
    });
  }

  function bindTouchSwipe(stageEl) {
    if (!stageEl || state.deckLayout !== 'slides') return;
    let startX = 0;
    let startY = 0;
    let tracking = false;

    stageEl.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      if (e.target?.closest?.('table, pre, .katex-display, .katex-inline-scroll, .ex-dots')) {
        tracking = false;
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });

    stageEl.addEventListener('touchend', e => {
      if (!tracking || !e.changedTouches.length) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) stepNext();
        else stepPrev();
      }
    }, { passive: true });
  }

  function getState() {
    const filtered = getFilteredItems();
    const curItem = filtered[state.qIndex] || null;
    return {
      filter: state.filter,
      deckLayout: state.deckLayout,
      qIndex: state.qIndex,
      side: state.side,
      total: filtered.length,
      curItem,
    };
  }

  function syncToc(filtered) {
    if (!onTocSync) return;
    const tocHtml = filtered.map((it, qi) => {
      const active = qi === state.qIndex ? 'active' : '';
      const done = isMastered(it) ? 'is-done' : '';
      return `<a href="#ex-q-${qi}" class="ex-toc-item ${active} ${done}" data-ex-toc-q="${qi}">
        <span class="ex-toc-num">${String(qi + 1).padStart(2, '0')}</span>
        <span class="ex-toc-label">${esc(it.label)}</span>
        ${isMastered(it) ? `<span class="ex-toc-done">${exIcon('check')}</span>` : ''}
      </a>`;
    }).join('');
    onTocSync(tocHtml, container => {
      if (!container) return;
      container.querySelectorAll('[data-ex-toc-q]').forEach(a => {
        a.onclick = e => {
          e.preventDefault();
          jumpToQuestion(Number(a.dataset.exTocQ), 'question');
        };
      });
    });
  }

  function stepNext() {
    if (state.destroyed) return;
    const filtered = getFilteredItems();
    if (!filtered.length) return;
    if (state.deckLayout === 'slides') {
      const slides = buildSlides(filtered);
      const curIdx = getSlideIndex(slides);
      if (curIdx < slides.length - 1) {
        const nextSlide = slides[curIdx + 1];
        state.qIndex = nextSlide.qIndex;
        state.side = nextSlide.side;
        render();
      }
    } else if (state.qIndex < filtered.length - 1) {
      state.qIndex++;
      state.side = 'question';
      render();
    }
  }

  function stepPrev() {
    if (state.destroyed) return;
    const filtered = getFilteredItems();
    if (!filtered.length) return;
    if (state.deckLayout === 'slides') {
      const slides = buildSlides(filtered);
      const curIdx = getSlideIndex(slides);
      if (curIdx > 0) {
        const prevSlide = slides[curIdx - 1];
        state.qIndex = prevSlide.qIndex;
        state.side = prevSlide.side;
        render();
      }
    } else if (state.qIndex > 0) {
      state.qIndex--;
      state.side = 'question';
      render();
    }
  }

  function jumpToQuestion(qi, side = 'question') {
    if (state.destroyed) return;
    const filtered = getFilteredItems();
    if (!filtered.length) return;
    state.qIndex = Math.max(0, Math.min(filtered.length - 1, qi));
    state.side = (side === 'answer' && filtered[state.qIndex]?.hasAnswer) ? 'answer' : 'question';
    render();
  }

  function jumpToKey(key) {
    if (state.destroyed || !key) return false;
    let filtered = getFilteredItems();
    let idx = filtered.findIndex(it => it.key === key);
    if (idx < 0 && state.filter !== 'all') {
      state.filter = 'all';
      filtered = getFilteredItems();
      idx = filtered.findIndex(it => it.key === key);
    }
    if (idx >= 0) {
      state.qIndex = idx;
      state.side = 'question';
      render();
      return true;
    }
    return false;
  }

  function setDeckLayout(nextLayout) {
    if (nextLayout !== 'slides' && nextLayout !== 'qa-split') return;
    state.deckLayout = nextLayout;
    writeStoredString(EX_DECK_LAYOUT_KEY, nextLayout);
    render();
  }

  function toggleDeckLayout() {
    setDeckLayout(state.deckLayout === 'slides' ? 'qa-split' : 'slides');
  }

  function setFilter(nextFilter) {
    if (!validFilters.includes(nextFilter)) return;
    state.filter = nextFilter;
    state.qIndex = 0;
    state.side = 'question';
    render();
  }

  function toggleMastery() {
    const filtered = getFilteredItems();
    const cur = filtered[state.qIndex];
    if (!cur) return;
    toggleMastered(cur);
    render();
  }

  function render() {
    if (state.destroyed || !mountEl) return;
    const filtered = getFilteredItems();
    if (!filtered.length) {
      mountEl.innerHTML = `<div class="ex-empty-box">本讲暂无可展示的习题或例题。</div>`;
      return;
    }

    if (state.qIndex >= filtered.length) state.qIndex = filtered.length - 1;
    if (state.qIndex < 0) state.qIndex = 0;
    const curItem = filtered[state.qIndex];
    if (state.side === 'answer' && !curItem.hasAnswer) state.side = 'question';

    const slides = buildSlides(filtered);
    const slideIdx = getSlideIndex(slides);
    const totalSlides = slides.length;
    const masteredCount = filtered.filter(isMastered).length;
    const curMastered = isMastered(curItem);

    const progressPct = state.deckLayout === 'slides'
      ? ((slideIdx + 1) / Math.max(1, totalSlides)) * 100
      : ((state.qIndex + 1) / Math.max(1, filtered.length)) * 100;

    const isAtStart = state.deckLayout === 'slides' ? slideIdx <= 0 : state.qIndex <= 0;
    const isAtEnd = state.deckLayout === 'slides' ? slideIdx >= totalSlides - 1 : state.qIndex >= filtered.length - 1;
    const activeCatCount = [counts.homework, counts.example, counts.guided].filter(c => c > 0).length;
    const showFilterTabs = activeCatCount >= 2;

    const numStr = String(state.qIndex + 1).padStart(2, '0');
    const totalStr = String(filtered.length).padStart(2, '0');

    const catTag = curItem.category === 'example'
      ? `<span class="ex-chip is-example">例题</span>`
      : curItem.category === 'guided'
        ? `<span class="ex-chip is-guided">引导练习</span>`
        : `<span class="ex-chip">${esc(curItem.kindLabel)}</span>`;
    const bloomTag = curItem.bloom ? `<span class="ex-chip">Bloom · ${esc(curItem.bloom)}</span>` : '';
    const openTag = curItem.isOpenEnded ? `<span class="ex-chip">开放题</span>` : '';

    const qBodyHtml = curItem.questionHtml || `<p>${curItem.titleHtml}</p>`;
    const aBodyHtml = curItem.answerHtml || `<p class="ex-empty-note">本讲暂未收录该题参考解答。</p>`;

    let stageHtml = '';
    if (state.deckLayout === 'slides') {
      const isAns = state.side === 'answer';
      const roleWord = isAns ? 'SOLUTION' : 'QUESTION';
      const qPeekHtml = isAns
        ? `<details class="ex-q-peek">
            <summary>${exIcon('eye')}<span>展开原题速览（${esc(curItem.label)}）</span></summary>
            <div class="ex-q-peek-body prose">${qBodyHtml}</div>
          </details>`
        : '';

      const hintHtml = !isAns && curItem.hasAnswer
        ? `<div class="ex-slide-hint">
            <span>独立思考后，点击右侧或按 <kbd>→</kbd> / <kbd>Space</kbd> 翻至解答页</span>
            <button type="button" class="ex-ghost-btn is-accent" data-action="flip-answer"><span>查看解答</span>${exIcon('chevronRight')}</button>
          </div>`
        : (!isAns && !curItem.hasAnswer
          ? `<div class="ex-slide-hint"><span>本题暂无配套参考解答，按 <kbd>→</kbd> 进入下一题</span></div>`
          : `<div class="ex-slide-hint">
              <span></span>
              <button type="button" class="ex-ghost-btn" data-action="flip-question">${exIcon('chevronLeft')}<span>回到题目</span></button>
            </div>`);

      stageHtml = `
        <div class="ex-deck-stage is-slides ${isAns ? 'is-answer' : 'is-question'}">
          <div class="ex-stage-head">
            <div class="ex-eyebrow">
              <span class="ex-dot-ind ${isAns ? 'is-answer' : 'is-question'}" aria-hidden="true"></span>
              <span class="ex-eyebrow-num">${numStr} / ${totalStr}</span>
              <span class="ex-eyebrow-role ${isAns ? 'is-answer' : 'is-question'}">${roleWord}</span>
              ${catTag}${bloomTag}${openTag}
            </div>
            <div class="ex-stage-actions">
              ${onLocateInProse ? `<button type="button" class="ex-ghost-btn" data-action="locate-prose" title="在讲义正文中定位此题">${exIcon('locate')}<span>定位讲义</span></button>` : ''}
              <button type="button" class="ex-ghost-btn ${curMastered ? 'is-mastered' : ''}" data-action="mastery" title="标记已掌握 (M)">${exIcon(curMastered ? 'check' : 'circle')}<span>${curMastered ? '已掌握' : '标记掌握'}</span></button>
            </div>
          </div>
          <h2 class="ex-slide-title">${curItem.titleHtml}</h2>
          ${qPeekHtml}
          <div class="ex-slide-body prose">${isAns ? aBodyHtml : qBodyHtml}</div>
          ${hintHtml}
        </div>
      `;
    } else {
      const blurClass = state.answerBlurred && curItem.hasAnswer ? 'is-blurred' : '';
      stageHtml = `
        <div class="ex-deck-stage is-qa-split">
          <div class="ex-stage-head">
            <div class="ex-eyebrow">
              <span class="ex-dot-ind is-question" aria-hidden="true"></span>
              <span class="ex-eyebrow-num">${numStr} / ${totalStr}</span>
              ${catTag}${bloomTag}${openTag}
            </div>
            <div class="ex-stage-actions">
              ${onLocateInProse ? `<button type="button" class="ex-ghost-btn" data-action="locate-prose" title="在讲义正文中定位此题">${exIcon('locate')}<span>定位讲义</span></button>` : ''}
              ${curItem.hasAnswer ? `<button type="button" class="ex-ghost-btn ${state.answerBlurred ? 'active' : ''}" data-action="toggle-blur" title="自测时遮住解答">${exIcon(state.answerBlurred ? 'eye' : 'eyeOff')}<span>${state.answerBlurred ? '显示解答' : '遮住解答'}</span></button>` : ''}
              <button type="button" class="ex-ghost-btn ${curMastered ? 'is-mastered' : ''}" data-action="mastery" title="标记已掌握 (M)">${exIcon(curMastered ? 'check' : 'circle')}<span>${curMastered ? '已掌握' : '标记掌握'}</span></button>
            </div>
          </div>
          <h2 class="ex-slide-title">${curItem.titleHtml}</h2>
          <div class="ex-qa-grid">
            <section class="ex-qa-col is-question" aria-label="题目">
              <div class="ex-qa-col-label is-question">QUESTION</div>
              <div class="prose">${qBodyHtml}</div>
            </section>
            <section class="ex-qa-col is-answer ${blurClass}" aria-label="参考解答">
              <div class="ex-qa-col-label is-answer">SOLUTION</div>
              ${blurClass ? `<button type="button" class="ex-blur-veil" data-action="reveal-blur">${exIcon('eye')}<span>解答已隐藏（点击显示）</span></button>` : ''}
              <div class="prose ex-qa-ans-prose">${aBodyHtml}</div>
            </section>
          </div>
        </div>
      `;
    }

    const nextLabel = state.deckLayout === 'slides'
      ? (isAtEnd ? '最后一页' : (state.side === 'question' && curItem.hasAnswer ? '查看解答' : '下一题'))
      : (isAtEnd ? '最后一题' : '下一题');
    const prevLabel = state.deckLayout === 'slides' ? '上一页' : '上一题';

    const counterText = state.deckLayout === 'slides'
      ? `Slide ${slideIdx + 1} / ${totalSlides} · ${curItem.label}（${state.side === 'answer' ? '解答' : '题目'}）`
      : `第 ${state.qIndex + 1} / ${filtered.length} 题 · ${curItem.label}`;

    const dotsHtml = filtered.map((it, qi) => {
      const isCur = qi === state.qIndex;
      const done = isMastered(it);
      const cls = [
        'ex-dot',
        isCur ? 'active' : '',
        isCur && state.deckLayout === 'slides' && state.side === 'answer' ? 'is-ans' : '',
        done ? 'is-done' : '',
      ].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-jump-q="${qi}" title="${esc(it.titlePlain)}${done ? '（已掌握）' : ''}" aria-label="跳转到第 ${qi + 1} 题">${qi + 1}</button>`;
    }).join('');

    mountEl.innerHTML = `
      <div class="ex-deck ${compact ? 'is-compact' : ''}">
        <div class="ex-deck-head">
          <div class="ex-deck-head-left">
            ${showFilterTabs ? `
              <div class="ex-filter-tabs" role="tablist" aria-label="题型筛选">
                <button type="button" role="tab" class="ex-filter-tab ${state.filter === 'all' ? 'active' : ''}" data-filter="all" aria-selected="${state.filter === 'all'}">全部 <span>${counts.all}</span></button>
                ${counts.example > 0 ? `<button type="button" role="tab" class="ex-filter-tab ${state.filter === 'example' ? 'active' : ''}" data-filter="example" aria-selected="${state.filter === 'example'}">例题 <span>${counts.example}</span></button>` : ''}
                ${counts.guided > 0 ? `<button type="button" role="tab" class="ex-filter-tab ${state.filter === 'guided' ? 'active' : ''}" data-filter="guided" aria-selected="${state.filter === 'guided'}">引导 <span>${counts.guided}</span></button>` : ''}
                ${counts.homework > 0 ? `<button type="button" role="tab" class="ex-filter-tab ${state.filter === 'homework' ? 'active' : ''}" data-filter="homework" aria-selected="${state.filter === 'homework'}">课后题 <span>${counts.homework}</span></button>` : ''}
              </div>` : `<span class="ex-deck-summary">共 ${filtered.length} 题</span>`}
          </div>
          <div class="ex-deck-head-right">
            <span class="ex-mastery-pill" title="已掌握题目数">已掌握 ${masteredCount}/${filtered.length}</span>
            <div class="ex-seg" role="tablist" aria-label="排布方式">
              <button type="button" role="tab" class="ex-seg-btn ${state.deckLayout === 'slides' ? 'active' : ''}" data-deck-layout="slides" aria-selected="${state.deckLayout === 'slides'}">${exIcon('slides')}<span>一页一题</span></button>
              <button type="button" role="tab" class="ex-seg-btn ${state.deckLayout === 'qa-split' ? 'active' : ''}" data-deck-layout="qa-split" aria-selected="${state.deckLayout === 'qa-split'}">${exIcon('qaSplit')}<span>题解分栏</span></button>
            </div>
          </div>
        </div>
        ${stageHtml}
        <div class="ex-deck-foot">
          <button type="button" class="ex-nav-btn" data-action="prev" ${isAtStart ? 'disabled' : ''}>${exIcon('chevronLeft')}<span>${prevLabel}</span></button>
          <div class="ex-foot-center">
            <div class="ex-counter">${esc(counterText)}</div>
            <div class="ex-dots" role="navigation" aria-label="题目序号">${dotsHtml}</div>
          </div>
          <button type="button" class="ex-nav-btn is-primary" data-action="next" ${isAtEnd ? 'disabled' : ''}><span>${nextLabel}</span>${exIcon('chevronRight')}</button>
        </div>
      </div>
    `;

    mountEl.querySelector('[data-action="prev"]')?.addEventListener('click', stepPrev);
    mountEl.querySelector('[data-action="next"]')?.addEventListener('click', stepNext);
    mountEl.querySelector('[data-action="flip-answer"]')?.addEventListener('click', stepNext);
    mountEl.querySelector('[data-action="flip-question"]')?.addEventListener('click', stepPrev);
    mountEl.querySelector('[data-action="mastery"]')?.addEventListener('click', toggleMastery);
    mountEl.querySelector('[data-action="locate-prose"]')?.addEventListener('click', () => {
      onLocateInProse?.(curItem);
    });
    mountEl.querySelector('[data-action="split-lecture"]')?.addEventListener('click', () => {
      onOpenSplitLecture?.(getState());
    });
    mountEl.querySelector('[data-action="toggle-blur"]')?.addEventListener('click', () => {
      state.answerBlurred = !state.answerBlurred;
      render();
    });
    mountEl.querySelector('[data-action="reveal-blur"]')?.addEventListener('click', () => {
      state.answerBlurred = false;
      render();
    });
    mountEl.querySelectorAll('[data-deck-layout]').forEach(btn => {
      btn.addEventListener('click', () => setDeckLayout(btn.dataset.deckLayout));
    });
    mountEl.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => setFilter(btn.dataset.filter));
    });
    mountEl.querySelectorAll('[data-jump-q]').forEach(btn => {
      btn.addEventListener('click', () => jumpToQuestion(Number(btn.dataset.jumpQ), 'question'));
    });

    mountEl.querySelector('.ex-dot.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });

    const stageEl = mountEl.querySelector('.ex-deck-stage');
    wireContentInteractions(stageEl);
    bindTouchSwipe(stageEl);

    syncToc(filtered);
    onProgress?.(progressPct);
    onStateChange?.(getState());
  }

  render();

  return {
    stepNext,
    stepPrev,
    toggleDeckLayout,
    toggleMastery,
    jumpToQuestion,
    jumpToKey,
    getState,
    destroy() {
      state.destroyed = true;
      if (mountEl) mountEl.innerHTML = '';
    },
  };
}
