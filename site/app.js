import {
  saveScrollProgress,
  getSavedScrollProgress,
  isDocDone,
  toggleDocDone,
  markDocDone,
  getCourseCompletion,
} from './modules/reading-progress.js?v=7d5f63e3';
import { createLightboxController } from './modules/lightbox-panzoom.js?v=7d5f63e3';
import { enhanceAsciiMindMaps } from './modules/mindmap-enhancer.js?v=7d5f63e3';
import {
  extractExercisesFromProse,
  createInlineExerciseDeck,
  injectProseExerciseEntry,
  exIcon,
} from './modules/exercise-mode.js?v=7d5f63e3';

const ASSET_VER = '7d5f63e3';
let audioStudioPromise = null;
let audioStudioMod = null;
let meridianExtrasMod = null;
let idAliasesCache = null;

function loadCssOnce(href) {
  if (vendorCssLoaded.has(href)) return;
  vendorCssLoaded.add(href);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

function loadAudioStudio() {
  loadCssOnce(`./audio-studio.css?v=${ASSET_VER}`);
  if (!audioStudioPromise) {
    audioStudioPromise = import(`./audio-studio.js?v=${ASSET_VER}`).then(mod => {
      audioStudioMod = mod;
      return mod;
    }).catch(err => {
      audioStudioPromise = null;
      throw err;
    });
  }
  return audioStudioPromise;
}

async function loadMeridianExtras() {
  loadCssOnce(`./audio-studio.css?v=${ASSET_VER}`);
  const mod = await import(`./meridian-extras.js?v=${ASSET_VER}`);
  meridianExtrasMod = mod;
  return mod;
}

async function loadIdAliases() {
  if (idAliasesCache) return idAliasesCache;
  try {
    const res = await fetch(`./data/id-aliases.json?v=${ASSET_VER}`);
    if (res.ok) idAliasesCache = await res.json();
    else idAliasesCache = { docs: {}, courses: {} };
  } catch {
    idAliasesCache = { docs: {}, courses: {} };
  }
  return idAliasesCache;
}

const $ = sel => document.querySelector(sel);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CFG = window.LECTURES_CONFIG || { assetBase: '', contentBase: '', audioBase: '', pdfBase: '' };

const KATEX_MACROS = {
  '\\mathdollar': '\\$',
  '\\textsc': '\\mathrm{#1}',
  '\\textperthousand': '\\text{‰}',
  '\\slash': '/',
};

function normalizeTex(raw) {
  return raw
    .replace(/^[ \t]*(?:>[ \t]*)+/gm, '')
    .replace(/\\dagger@/g, '\\dagger @')
    .replace(/\\sideset\{([^}]*)\}\{([^}]*)\}\\sum/g, '\\mathop{{\\sum}^{$2}}')
    .replace(/\\cline\{[^}]*\}/g, '\\hline')
    .trim();
}

function plainTitle(raw) {
  return String(raw ?? '')
    .replace(/\$([^$]+)\$/g, (_, m) => m.replace(/\\(?:mathrm|mathbf|mathcal|mathbb|text)\{([^}]*)\}/g, '$1').replace(/\\/g, ''))
    .replace(/[*`]/g, '');
}

const BLOCK_BREAK_RE = /^[ \t]*(?:$|#{1,6}[ \t]|[-*+][ \t]|\d+[.)][ \t]|>[ \t]?|\||(?:---|\*\*\*|___)[ \t]*$|<)/;
const THEMATIC_STAR_RE = /^[ \t]*(?:\*[ \t]*){3,}$/;

// Linear-time O(N) CJK **...** bold matcher (zero backtracking)
function fixBoldInChunk(chunk) {
  if (!chunk.includes('**') || THEMATIC_STAR_RE.test(chunk)) return chunk;
  const tokens = [];
  for (let i = 0; i < chunk.length; ) {
    if (chunk.charCodeAt(i) !== 42) { i++; continue; }
    let e = i + 1;
    while (e < chunk.length && chunk.charCodeAt(e) === 42) e++;
    const len = e - i;
    if (len === 2 || len === 3) {
      const prevCh = i > 0 ? chunk[i - 1] : '';
      const nextCh = e < chunk.length ? chunk[e] : '';
      const prevWs = !prevCh || /\s/.test(prevCh);
      const nextWs = !nextCh || /\s/.test(nextCh);
      tokens.push({ s: i, e, len, prevWs, nextWs });
    }
    i = e;
  }
  if (tokens.length < 2) return chunk;

  const stack = [];
  const pairs = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    if (!stack.length) {
      if (!tok.nextWs) stack.push(idx);
    } else {
      if (!tok.prevWs) {
        pairs.push([stack.pop(), idx]);
      } else if (!tok.nextWs) {
        if (idx === tokens.length - 1) pairs.push([stack.pop(), idx]);
        else stack.push(idx);
      }
    }
  }
  if (!pairs.length) return chunk;

  const edits = [];
  for (const [a, b] of pairs) {
    const isNested = pairs.some(([c, d]) => c < a && b < d);
    const oa = tokens[a], cb = tokens[b];
    if (isNested) {
      edits.push([oa.s, oa.e, oa.len === 3 ? '*' : '']);
      edits.push([cb.s, cb.e, cb.len === 3 ? '*' : '']);
    } else {
      edits.push([oa.s, oa.e, oa.len === 3 ? '<strong>*' : '<strong>']);
      edits.push([cb.s, cb.e, cb.len === 3 ? '*</strong>' : '</strong>']);
    }
  }
  edits.sort((x, y) => y[0] - x[0]);
  let out = chunk;
  for (const [s, e, repl] of edits) out = out.slice(0, s) + repl + out.slice(e);
  return out;
}

function fixCjkEmphasis(text) {
  if (!text.includes('**')) return text;
  const saved = [];
  const stash = s => `ZXEMPHSAVE${saved.push(s) - 1}XZ`;
  const s = text
    .replace(/\\./g, stash)
    .replace(/(\]\()([^)\n]+)(\))/g, (_, a, url, b) => a + stash(url) + b)
    .replace(/<\/?[a-zA-Z][^>\n]*>|https?:\/\/[^\s<>\])]+/g, stash);

  const lines = s.split('\n');
  const outLines = [];
  let para = [];
  const flush = () => {
    if (!para.length) return;
    outLines.push(fixBoldInChunk(para.join('\n')));
    para = [];
  };
  for (const line of lines) {
    if (BLOCK_BREAK_RE.test(line)) {
      flush();
      outLines.push(line.trimStart().startsWith('|') ? line.split('|').map(fixBoldInChunk).join('|') : fixBoldInChunk(line));
    } else {
      para.push(line);
    }
  }
  flush();
  return outLines.join('\n').replace(/ZXEMPHSAVE(\d+)XZ/g, (_, i) => saved[Number(i)] ?? '');
}

function renderInlineTitle(raw) {
  const str = String(raw ?? '');
  if (!str) return '';
  if (!/[$`*]/.test(str)) return esc(str);
  const codes = [];
  const maths = [];
  let t = str.replace(/`([^`\n]+)`/g, (_, c) => `ZXTCODE${codes.push(c) - 1}XZ`);
  t = t.replace(/\\\((.+?)\\\)/g, (_, tex) => `ZXTMATH${maths.push(tex) - 1}XZ`);
  t = t.replace(/(?<!\\)\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$/g, (_, tex) => `ZXTMATH${maths.push(tex) - 1}XZ`);
  t = fixBoldInChunk(esc(t));
  t = t.replace(/ZXTMATH(\d+)XZ/g, (_, i) => {
    const tex = normalizeTex(maths[Number(i)] ?? '');
    if (window.katex) {
      try {
        return window.katex.renderToString(tex, {
          displayMode: false,
          throwOnError: false,
          strict: false,
          output: 'html',
          macros: { ...KATEX_MACROS },
        });
      } catch {}
    }
    return `<code>${esc(tex)}</code>`;
  });
  t = t.replace(/ZXTCODE(\d+)XZ/g, (_, i) => `<code>${esc(codes[Number(i)] ?? '')}</code>`);
  return t;
}

function headingTocHtml(h) {
  const clone = h.cloneNode(true);
  clone.querySelectorAll('a').forEach(a => a.replaceWith(...a.childNodes));
  clone.querySelectorAll('.ex-start-pill').forEach(el => el.remove());
  return clone.innerHTML;
}

const joinBase = (base, rel) => {
  if (!rel) return '';
  if (/^(https?:|data:|#|\/)/.test(rel)) return rel;
  if (!base) return './' + rel.replace(/^\.\//, '');
  return base.replace(/\/$/, '') + '/' + rel.replace(/^\.\//, '');
};

const iconBodies = {
  search: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M11.5 2.75C6.66751 2.75 2.75 6.66751 2.75 11.5C2.75 16.3325 6.66751 20.25 11.5 20.25C16.3325 20.25 20.25 16.3325 20.25 11.5C20.25 6.66751 16.3325 2.75 11.5 2.75ZM1.25 11.5C1.25 5.83908 5.83908 1.25 11.5 1.25C17.1609 1.25 21.75 5.83908 21.75 11.5C21.75 14.0605 20.8111 16.4017 19.2589 18.1982L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L18.1982 19.2589C16.4017 20.8111 14.0605 21.75 11.5 21.75C5.83908 21.75 1.25 17.1609 1.25 11.5Z\"/> </g>",
  arrow: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M13.4697 5.46967C13.7626 5.17678 14.2374 5.17678 14.5303 5.46967L20.5303 11.4697C20.8232 11.7626 20.8232 12.2374 20.5303 12.5303L14.5303 18.5303C14.2374 18.8232 13.7626 18.8232 13.4697 18.5303C13.1768 18.2374 13.1768 17.7626 13.4697 17.4697L18.1893 12.75H4C3.58579 12.75 3.25 12.4142 3.25 12C3.25 11.5858 3.58579 11.25 4 11.25H18.1893L13.4697 6.53033C13.1768 6.23744 13.1768 5.76256 13.4697 5.46967Z\"/> </g>",
  left: "<g stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"> <polyline points=\"15.3333 20.3333 7 12 15.3333 3.6667\"/> </g>",
  right: "<g stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"> <polyline points=\"8.6666 3.6667 17 12 8.6666 20.3333\"/> </g>",
  moon: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M11.0174 2.80157C6.37072 3.29221 2.75 7.22328 2.75 12C2.75 17.1086 6.89137 21.25 12 21.25C16.7767 21.25 20.7078 17.6293 21.1984 12.9826C19.8717 14.6669 17.8126 15.75 15.5 15.75C11.4959 15.75 8.25 12.5041 8.25 8.5C8.25 6.18738 9.33315 4.1283 11.0174 2.80157ZM1.25 12C1.25 6.06294 6.06294 1.25 12 1.25C12.7166 1.25 13.0754 1.82126 13.1368 2.27627C13.196 2.71398 13.0342 3.27065 12.531 3.57467C10.8627 4.5828 9.75 6.41182 9.75 8.5C9.75 11.6756 12.3244 14.25 15.5 14.25C17.5882 14.25 19.4172 13.1373 20.4253 11.469C20.7293 10.9658 21.286 10.804 21.7237 10.8632C22.1787 10.9246 22.75 11.2834 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C6.06294 22.75 1.25 17.9371 1.25 12Z\"/> </g>",
  sun: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M12 1.25C12.4142 1.25 12.75 1.58579 12.75 2V3C12.75 3.41421 12.4142 3.75 12 3.75C11.5858 3.75 11.25 3.41421 11.25 3V2C11.25 1.58579 11.5858 1.25 12 1.25ZM4.39861 4.39861C4.6915 4.10572 5.16638 4.10572 5.45927 4.39861L5.85211 4.79145C6.145 5.08434 6.145 5.55921 5.85211 5.85211C5.55921 6.145 5.08434 6.145 4.79145 5.85211L4.39861 5.45927C4.10572 5.16638 4.10572 4.6915 4.39861 4.39861ZM19.6011 4.39887C19.894 4.69176 19.894 5.16664 19.6011 5.45953L19.2083 5.85237C18.9154 6.14526 18.4405 6.14526 18.1476 5.85237C17.8547 5.55947 17.8547 5.0846 18.1476 4.79171L18.5405 4.39887C18.8334 4.10598 19.3082 4.10598 19.6011 4.39887ZM12 6.75C9.1005 6.75 6.75 9.1005 6.75 12C6.75 14.8995 9.1005 17.25 12 17.25C14.8995 17.25 17.25 14.8995 17.25 12C17.25 9.1005 14.8995 6.75 12 6.75ZM5.25 12C5.25 8.27208 8.27208 5.25 12 5.25C15.7279 5.25 18.75 8.27208 18.75 12C18.75 15.7279 15.7279 18.75 12 18.75C8.27208 18.75 5.25 15.7279 5.25 12ZM1.25 12C1.25 11.5858 1.58579 11.25 2 11.25H3C3.41421 11.25 3.75 11.5858 3.75 12C3.75 12.4142 3.41421 12.75 3 12.75H2C1.58579 12.75 1.25 12.4142 1.25 12ZM20.25 12C20.25 11.5858 20.5858 11.25 21 11.25H22C22.4142 11.25 22.75 11.5858 22.75 12C22.75 12.4142 22.4142 12.75 22 12.75H21C20.5858 12.75 20.25 12.4142 20.25 12ZM18.1476 18.1476C18.4405 17.8547 18.9154 17.8547 19.2083 18.1476L19.6011 18.5405C19.894 18.8334 19.894 19.3082 19.6011 19.6011C19.3082 19.894 18.8334 19.894 18.5405 19.6011L18.1476 19.2083C17.8547 18.9154 17.8547 18.4405 18.1476 18.1476ZM5.85211 18.1479C6.145 18.4408 6.145 18.9157 5.85211 19.2086L5.45927 19.6014C5.16638 19.8943 4.6915 19.8943 4.39861 19.6014C4.10572 19.3085 4.10572 18.8336 4.39861 18.5407L4.79145 18.1479C5.08434 17.855 5.55921 17.855 5.85211 18.1479ZM12 20.25C12.4142 20.25 12.75 20.5858 12.75 21V22C12.75 22.4142 12.4142 22.75 12 22.75C11.5858 22.75 11.25 22.4142 11.25 22V21C11.25 20.5858 11.5858 20.25 12 20.25Z\"/> </g>",
  copy: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M15 1.25H10.9436C9.10583 1.24998 7.65019 1.24997 6.51098 1.40314C5.33856 1.56076 4.38961 1.89288 3.64124 2.64124C2.89288 3.38961 2.56076 4.33856 2.40314 5.51098C2.24997 6.65019 2.24998 8.10582 2.25 9.94357V16C2.25 17.8722 3.62205 19.424 5.41551 19.7047C5.55348 20.4687 5.81753 21.1208 6.34835 21.6517C6.95027 22.2536 7.70814 22.5125 8.60825 22.6335C9.47522 22.75 10.5775 22.75 11.9451 22.75H15.0549C16.4225 22.75 17.5248 22.75 18.3918 22.6335C19.2919 22.5125 20.0497 22.2536 20.6517 21.6517C21.2536 21.0497 21.5125 20.2919 21.6335 19.3918C21.75 18.5248 21.75 17.4225 21.75 16.0549V10.9451C21.75 9.57754 21.75 8.47522 21.6335 7.60825C21.5125 6.70814 21.2536 5.95027 20.6517 5.34835C20.1208 4.81753 19.4687 4.55348 18.7047 4.41551C18.424 2.62205 16.8722 1.25 15 1.25ZM17.1293 4.27117C16.8265 3.38623 15.9876 2.75 15 2.75H11C9.09318 2.75 7.73851 2.75159 6.71085 2.88976C5.70476 3.02502 5.12511 3.27869 4.7019 3.7019C4.27869 4.12511 4.02502 4.70476 3.88976 5.71085C3.75159 6.73851 3.75 8.09318 3.75 10V16C3.75 16.9876 4.38624 17.8265 5.27117 18.1293C5.24998 17.5194 5.24999 16.8297 5.25 16.0549V10.9451C5.24998 9.57754 5.24996 8.47522 5.36652 7.60825C5.48754 6.70814 5.74643 5.95027 6.34835 5.34835C6.95027 4.74643 7.70814 4.48754 8.60825 4.36652C9.47522 4.24996 10.5775 4.24998 11.9451 4.25H15.0549C15.8297 4.24999 16.5194 4.24998 17.1293 4.27117ZM7.40901 6.40901C7.68577 6.13225 8.07435 5.9518 8.80812 5.85315C9.56347 5.75159 10.5646 5.75 12 5.75H15C16.4354 5.75 17.4365 5.75159 18.1919 5.85315C18.9257 5.9518 19.3142 6.13225 19.591 6.40901C19.8678 6.68577 20.0482 7.07435 20.1469 7.80812C20.2484 8.56347 20.25 9.56458 20.25 11V16C20.25 17.4354 20.2484 18.4365 20.1469 19.1919C20.0482 19.9257 19.8678 20.3142 19.591 20.591C19.3142 20.8678 18.9257 21.0482 18.1919 21.1469C17.4365 21.2484 16.4354 21.25 15 21.25H12C10.5646 21.25 9.56347 21.2484 8.80812 21.1469C8.07435 21.0482 7.68577 20.8678 7.40901 20.591C7.13225 20.3142 6.9518 19.9257 6.85315 19.1919C6.75159 18.4365 6.75 17.4354 6.75 16V11C6.75 9.56458 6.75159 8.56347 6.85315 7.80812C6.9518 7.07435 7.13225 6.68577 7.40901 6.40901Z\"/> </g>",
  check: "<g fill=\"currentColor\"> <path d=\"M21.5303 5.46967C21.8232 5.76256 21.8232 6.23744 21.5303 6.53033L9.53033 18.5303C9.23744 18.8232 8.76256 18.8232 8.46967 18.5303L2.46967 12.5303C2.17678 12.2374 2.17678 11.7626 2.46967 11.4697C2.76256 11.1768 3.23744 11.1768 3.53033 11.4697L9 16.9393L20.4697 5.46967C20.7626 5.17678 21.2374 5.17678 21.5303 5.46967Z\"/> </g>",
  play: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M7.23832 3.04445C5.65196 2.1818 3.75 3.31957 3.75 5.03299L3.75 18.9672C3.75 20.6806 5.65196 21.8184 7.23832 20.9557L20.0503 13.9886C21.6499 13.1188 21.6499 10.8814 20.0503 10.0116L7.23832 3.04445ZM2.25 5.03299C2.25 2.12798 5.41674 0.346438 7.95491 1.72669L20.7669 8.6938C23.411 10.1317 23.411 13.8685 20.7669 15.3064L7.95491 22.2735C5.41674 23.6537 2.25 21.8722 2.25 18.9672L2.25 5.03299Z\"/> </g>",
  pause: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M5.948 1.25H6.052C6.95048 1.24997 7.6997 1.24995 8.29448 1.32991C8.92228 1.41432 9.48908 1.59999 9.94455 2.05546C10.4 2.51093 10.5857 3.07773 10.6701 3.70552C10.7501 4.30031 10.75 5.04953 10.75 5.94801V18.052C10.75 18.9505 10.7501 19.6997 10.6701 20.2945C10.5857 20.9223 10.4 21.4891 9.94455 21.9445C9.48908 22.4 8.92228 22.5857 8.29448 22.6701C7.6997 22.7501 6.95048 22.75 6.052 22.75H5.94801C5.04953 22.75 4.30031 22.7501 3.70552 22.6701C3.07773 22.5857 2.51093 22.4 2.05546 21.9445C1.59999 21.4891 1.41432 20.9223 1.32991 20.2945C1.24995 19.6997 1.24997 18.9505 1.25 18.052V5.948C1.24997 5.04952 1.24995 4.3003 1.32991 3.70552C1.41432 3.07773 1.59999 2.51093 2.05546 2.05546C2.51093 1.59999 3.07773 1.41432 3.70552 1.32991C4.3003 1.24995 5.04952 1.24997 5.948 1.25ZM3.90539 2.81654C3.44393 2.87858 3.24644 2.9858 3.11612 3.11612C2.9858 3.24644 2.87858 3.44393 2.81654 3.90539C2.7516 4.38843 2.75 5.03599 2.75 6V18C2.75 18.964 2.7516 19.6116 2.81654 20.0946C2.87858 20.5561 2.9858 20.7536 3.11612 20.8839C3.24644 21.0142 3.44393 21.1214 3.90539 21.1835C4.38843 21.2484 5.03599 21.25 6 21.25C6.96401 21.25 7.61157 21.2484 8.09461 21.1835C8.55607 21.1214 8.75357 21.0142 8.88389 20.8839C9.0142 20.7536 9.12143 20.5561 9.18347 20.0946C9.24841 19.6116 9.25 18.964 9.25 18V6C9.25 5.03599 9.24841 4.38843 9.18347 3.90539C9.12143 3.44393 9.0142 3.24644 8.88389 3.11612C8.75357 2.9858 8.55607 2.87858 8.09461 2.81654C7.61157 2.7516 6.96401 2.75 6 2.75C5.03599 2.75 4.38843 2.7516 3.90539 2.81654ZM17.948 1.25H18.052C18.9505 1.24997 19.6997 1.24995 20.2945 1.32991C20.9223 1.41432 21.4891 1.59999 21.9445 2.05546C22.4 2.51093 22.5857 3.07773 22.6701 3.70552C22.7501 4.30031 22.75 5.04953 22.75 5.94801V18.052C22.75 18.9505 22.7501 19.6997 22.6701 20.2945C22.5857 20.9223 22.4 21.4891 21.9445 21.9445C21.4891 22.4 20.9223 22.5857 20.2945 22.6701C19.6997 22.7501 18.9505 22.75 18.052 22.75H17.948C17.0495 22.75 16.3003 22.7501 15.7055 22.6701C15.0777 22.5857 14.5109 22.4 14.0555 21.9445C13.6 21.4891 13.4143 20.9223 13.3299 20.2945C13.2499 19.6997 13.25 18.9505 13.25 18.052V5.94801C13.25 5.04953 13.2499 4.3003 13.3299 3.70552C13.4143 3.07773 13.6 2.51093 14.0555 2.05546C14.5109 1.59999 15.0777 1.41432 15.7055 1.32991C16.3003 1.24995 17.0495 1.24997 17.948 1.25ZM15.9054 2.81654C15.4439 2.87858 15.2464 2.9858 15.1161 3.11612C14.9858 3.24644 14.8786 3.44393 14.8165 3.90539C14.7516 4.38843 14.75 5.03599 14.75 6V18C14.75 18.964 14.7516 19.6116 14.8165 20.0946C14.8786 20.5561 14.9858 20.7536 15.1161 20.8839C15.2464 21.0142 15.4439 21.1214 15.9054 21.1835C16.3884 21.2484 17.036 21.25 18 21.25C18.964 21.25 19.6116 21.2484 20.0946 21.1835C20.5561 21.1214 20.7536 21.0142 20.8839 20.8839C21.0142 20.7536 21.1214 20.5561 21.1835 20.0946C21.2484 19.6116 21.25 18.964 21.25 18V6C21.25 5.03599 21.2484 4.38843 21.1835 3.90539C21.1214 3.44393 21.0142 3.24644 20.8839 3.11612C20.7536 2.9858 20.5561 2.87858 20.0946 2.81654C19.6116 2.7516 18.964 2.75 18 2.75C17.036 2.75 16.3884 2.7516 15.9054 2.81654Z\"/> </g>",
  layout: "<g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M6.2679 3.25C5.45506 3.24999 4.79944 3.24999 4.26853 3.29336C3.7219 3.33803 3.24175 3.43239 2.79754 3.65873C2.09193 4.01825 1.51825 4.59193 1.15873 5.29754C0.932386 5.74175 0.838026 6.2219 0.793364 6.76853C0.749987 7.29944 0.749993 7.95505 0.75 8.76788V15.2321C0.749993 16.0449 0.749987 16.7006 0.793364 17.2315C0.838026 17.7781 0.932386 18.2582 1.15873 18.7025C1.51825 19.4081 2.09193 19.9818 2.79754 20.3413C3.24175 20.5676 3.7219 20.662 4.26853 20.7066C4.79944 20.75 5.45505 20.75 6.26788 20.75H17.7321C18.545 20.75 19.2006 20.75 19.7315 20.7066C20.2781 20.662 20.7582 20.5676 21.2025 20.3413C21.9081 19.9818 22.4817 19.4081 22.8413 18.7025C23.0676 18.2582 23.162 17.7781 23.2066 17.2315C23.25 16.7005 23.25 16.0449 23.25 15.232V8.76798C23.25 7.9551 23.25 7.29946 23.2066 6.76853C23.162 6.2219 23.0676 5.74175 22.8413 5.29754C22.4817 4.59193 21.9081 4.01825 21.2025 3.65873C20.7582 3.43239 20.2781 3.33803 19.7315 3.29336C19.2006 3.24999 18.5449 3.24999 17.7321 3.25H6.2679ZM7.25 4.75H6.3C5.44755 4.75 4.85331 4.75058 4.39068 4.78838C3.93681 4.82547 3.67604 4.8946 3.47852 4.99524C3.05516 5.21095 2.71095 5.55516 2.49524 5.97852C2.3946 6.17604 2.32547 6.43681 2.28838 6.89068C2.25058 7.35331 2.25 7.94755 2.25 8.8V15.2C2.25 16.0525 2.25058 16.6467 2.28838 17.1093C2.32547 17.5632 2.3946 17.824 2.49524 18.0215C2.71095 18.4448 3.05516 18.7891 3.47852 19.0048C3.67604 19.1054 3.93681 19.1745 4.39068 19.2116C4.85331 19.2494 5.44755 19.25 6.3 19.25H7.25L7.25 4.75ZM8.75 19.25L8.75 4.75H17.7C18.5525 4.75 19.1467 4.75058 19.6093 4.78838C20.0632 4.82547 20.324 4.8946 20.5215 4.99524C20.9448 5.21095 21.289 5.55516 21.5048 5.97852C21.6054 6.17604 21.6745 6.43681 21.7116 6.89068C21.7494 7.35331 21.75 7.94755 21.75 8.8V15.2C21.75 16.0525 21.7494 16.6467 21.7116 17.1093C21.6745 17.5632 21.6054 17.824 21.5048 18.0215C21.289 18.4448 20.9448 18.7891 20.5215 19.0048C20.324 19.1054 20.0632 19.1745 19.6093 19.2116C19.1467 19.2494 18.5525 19.25 17.7 19.25H8.75Z\"/> </g>",
  book: "<g fill=\"currentColor\"> <path d=\"M7.25 7C7.25 6.58579 7.58579 6.25 8 6.25H16C16.4142 6.25 16.75 6.58579 16.75 7C16.75 7.41422 16.4142 7.75 16 7.75H8C7.58579 7.75 7.25 7.41422 7.25 7Z\"/> <path d=\"M8 9.75C7.58579 9.75 7.25 10.0858 7.25 10.5C7.25 10.9142 7.58579 11.25 8 11.25H13C13.4142 11.25 13.75 10.9142 13.75 10.5C13.75 10.0858 13.4142 9.75 13 9.75H8Z\"/> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M9.94513 1.25C8.57754 1.24998 7.47521 1.24996 6.60825 1.36652C5.70814 1.48754 4.95027 1.74643 4.34835 2.34835C3.74643 2.95027 3.48754 3.70814 3.36652 4.60825C3.24996 5.47521 3.24998 6.57753 3.25 7.94512V16.0549C3.24998 17.4225 3.24996 18.5248 3.36652 19.3918C3.48754 20.2919 3.74643 21.0497 4.34835 21.6517C4.95027 22.2536 5.70814 22.5125 6.60825 22.6335C7.47522 22.75 8.57754 22.75 9.94513 22.75H14.0549C15.4225 22.75 16.5248 22.75 17.3918 22.6335C18.2919 22.5125 19.0497 22.2536 19.6517 21.6517C20.2536 21.0497 20.5125 20.2919 20.6335 19.3918C20.75 18.5248 20.75 17.4225 20.75 16.0549V7.94513C20.75 6.57754 20.75 5.47522 20.6335 4.60825C20.5125 3.70814 20.2536 2.95027 19.6517 2.34835C19.0497 1.74643 18.2919 1.48754 17.3918 1.36652C16.5248 1.24996 15.4225 1.24998 14.0549 1.25H9.94513ZM5.40901 3.40901C5.68577 3.13225 6.07435 2.9518 6.80812 2.85315C7.56347 2.75159 8.56459 2.75 10 2.75H14C15.4354 2.75 16.4365 2.75159 17.1919 2.85315C17.9257 2.9518 18.3142 3.13225 18.591 3.40901C18.8678 3.68577 19.0482 4.07435 19.1469 4.80812C19.2484 5.56347 19.25 6.56459 19.25 8V15.25L7.78198 15.25C6.96402 15.2497 6.40587 15.2495 5.92721 15.3778C5.49923 15.4925 5.10224 15.6798 4.75 15.9259V8C4.75 6.56459 4.75159 5.56347 4.85315 4.80812C4.9518 4.07435 5.13225 3.68577 5.40901 3.40901ZM4.77676 18.2491C4.79196 18.6029 4.81579 18.914 4.85315 19.1919C4.9518 19.9257 5.13225 20.3142 5.40901 20.591C5.68577 20.8678 6.07435 21.0482 6.80812 21.1469C7.56347 21.2484 8.56459 21.25 10 21.25H14C15.4354 21.25 16.4365 21.2484 17.1919 21.1469C17.9257 21.0482 18.3142 20.8678 18.591 20.591C18.8678 20.3142 19.0482 19.9257 19.1469 19.1919C19.2297 18.5756 19.246 17.7958 19.2492 16.75H7.89778C6.91952 16.75 6.57752 16.7564 6.31544 16.8267C5.59612 17.0194 5.02268 17.5541 4.77676 18.2491Z\"/> </g>",
  x: "<g fill=\"currentColor\"> <path d=\"M18.4697 19.5303C18.7626 19.8232 19.2374 19.8232 19.5303 19.5303C19.8232 19.2374 19.8232 18.7626 19.5303 18.4697L13.0607 12L19.5303 5.53033C19.8232 5.23744 19.8232 4.76256 19.5303 4.46967C19.2374 4.17678 18.7626 4.17678 18.4697 4.46967L12 10.9393L5.53033 4.46967C5.23744 4.17678 4.76256 4.17678 4.46967 4.46967C4.17678 4.76256 4.17678 5.23744 4.46967 5.53033L10.9393 12L4.46967 18.4697C4.17678 18.7626 4.17678 19.2374 4.46967 19.5303C4.76256 19.8232 5.23744 19.8232 5.53033 19.5303L12 13.0607L18.4697 19.5303Z\"/> </g>",
  upRight: "<g fill=\"currentColor\"> <path d=\"M19 4.25C19.4142 4.25 19.75 4.58579 19.75 5V13C19.75 13.4142 19.4142 13.75 19 13.75C18.5858 13.75 18.25 13.4142 18.25 13V6.81066L5.53033 19.5303C5.23744 19.8232 4.76256 19.8232 4.46967 19.5303C4.17678 19.2374 4.17678 18.7626 4.46967 18.4697L17.1893 5.75H11C10.5858 5.75 10.25 5.41421 10.25 5C10.25 4.58579 10.5858 4.25 11 4.25H19Z\"/> </g>",
};
const icon = name => `<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">${iconBodies[name] || iconBodies.arrow}</svg></span>`;

let catalog = null;
let courseMap = new Map();
let docMap = new Map();
let subjectMap = new Map();
let renderVersion = 0;
let searchQuery = '';
let scrollCleanup = null;
let heroTyped = false;
let heroTimers = [];

const EDITION_KEY = 'junfeng-lectures-edition';
const EDITION_CATALOGS = { orig: './data/catalog.json', tikz: './data/catalog-tikz.json' };
const EDITION_INDEXES = { orig: './data/catalog-index.json', tikz: './data/catalog-tikz-index.json' };
const catalogCache = new Map();
const loadedSubjects = new Map(); // ed -> Set<subjectId>
const subjectLoadPromises = new Map(); // `${ed}:${subjId}` -> Promise
const fullCatalogLoaded = new Set(); // Set<ed>
const fullCatalogPromises = new Map(); // ed -> Promise
let currentEdition = 'orig';
let tikzAvailable = false;

function getLoadedSubjectSet(ed) {
  let set = loadedSubjects.get(ed);
  if (!set) {
    set = new Set();
    loadedSubjects.set(ed, set);
  }
  return set;
}

function inferSubjectId(entityId) {
  if (!entityId || !catalog?.subjects?.length) return '';
  const sorted = [...catalog.subjects].sort((a, b) => b.id.length - a.id.length);
  for (const s of sorted) {
    if (entityId === s.id || entityId.startsWith(s.id + '-')) return s.id;
  }
  return '';
}

function mergeSubjectData(ed, subjObj) {
  if (!subjObj || !subjObj.id) return;
  const targetCat = catalogCache.get(ed) || (ed === currentEdition ? catalog : null);
  if (targetCat?.subjects) {
    const idx = targetCat.subjects.findIndex(s => s.id === subjObj.id);
    if (idx >= 0) targetCat.subjects[idx] = subjObj;
    else targetCat.subjects.push(subjObj);
  }
  getLoadedSubjectSet(ed).add(subjObj.id);
  if (ed === currentEdition && catalog) {
    const curIdx = catalog.subjects.findIndex(s => s.id === subjObj.id);
    if (curIdx >= 0) catalog.subjects[curIdx] = subjObj;
    subjectMap.set(subjObj.id, subjObj);
    for (const c of subjObj.courses || []) {
      courseMap.set(c.id, c);
      for (const t of c.tracks || []) {
        (t.docs || []).forEach((d, i) => {
          docMap.set(d.id, { doc: d, track: t, course: c, subj: subjObj, index: i });
        });
      }
    }
  }
}

function getPreferredEdition() {
  const qp = new URLSearchParams(location.search).get('edition');
  if (qp === 'tikz' || qp === 'orig') return qp;
  try {
    const saved = localStorage.getItem(EDITION_KEY);
    if (saved === 'tikz' || saved === 'orig') return saved;
  } catch {}
  return 'orig';
}

function updateEditionUI() {
  const sw = $('#edition-switch');
  if (!sw) return;
  sw.hidden = !tikzAvailable;
  sw.querySelectorAll('.edition-btn').forEach(btn => {
    const active = btn.dataset.edition === currentEdition;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function indexCatalog(cat) {
  catalog = cat;
  subjectMap = new Map();
  courseMap = new Map();
  docMap = new Map();
  for (const s of catalog.subjects) {
    subjectMap.set(s.id, s);
    for (const c of s.courses) {
      courseMap.set(c.id, c);
      for (const t of c.tracks) {
        t.docs.forEach((d, idx) => {
          docMap.set(d.id, { doc: d, track: t, course: c, subj: s, index: idx });
        });
      }
    }
  }
}

const isPracticeTrackName = name => name === '习题课' || name === 'Lab' || name.endsWith('-习题课') || name.endsWith('-Lab');
const getPracticeKind = name => (name.includes('习题课') ? '习题课' : name.includes('Lab') ? 'Lab' : '');

function getCompanionTrack(course, track) {
  if (!course || !track || !course.tracks || course.tracks.length < 2) return null;
  const name = track.name || '';
  let targetNames;
  if (name === '习题课' || name === 'Lab') {
    targetNames = ['正文'];
  } else if (name.endsWith('-习题课') || name.endsWith('-Lab')) {
    targetNames = [name.slice(0, name.lastIndexOf('-'))];
  } else if (name === '正文') {
    targetNames = ['习题课', 'Lab'];
  } else {
    targetNames = [`${name}-习题课`, `${name}-Lab`];
  }
  return course.tracks.find(t => t.id !== track.id && targetNames.includes(t.name)) || null;
}

function getCompanionDoc(docId) {
  const entry = docMap.get(docId);
  if (!entry) return null;
  const partnerTrack = getCompanionTrack(entry.course, entry.track);
  if (!partnerTrack || !partnerTrack.docs.length) return null;
  const exactDoc = partnerTrack.docs.find(d => d.num === entry.doc.num) || null;
  const targetDoc = exactDoc || partnerTrack.docs[0];
  const currentIsPractice = isPracticeTrackName(entry.track.name);
  const currentRole = currentIsPractice ? getPracticeKind(entry.track.name) : '正课';
  const partnerRole = currentIsPractice ? '正课' : getPracticeKind(partnerTrack.name);
  return {
    doc: targetDoc,
    track: partnerTrack,
    course: entry.course,
    subj: entry.subj,
    exact: Boolean(exactDoc),
    currentIsPractice,
    currentRole,
    partnerRole,
  };
}

function areCompanionEntries(leftEntry, rightEntry) {
  if (!leftEntry || !rightEntry || leftEntry.course.id !== rightEntry.course.id) return false;
  return getCompanionTrack(leftEntry.course, leftEntry.track)?.id === rightEntry.track.id;
}

function getFirstNumberedDoc(track) {
  return track?.docs?.find(d => !d.isAux) || track?.docs?.[0] || null;
}

function buildSplitHash(leftId, rightId, views = null) {
  let base;
  if (leftId && rightId) base = `#split/${leftId}/${rightId}`;
  else if (leftId) base = `#split/${leftId}`;
  else if (rightId) base = `#split/_/${rightId}`;
  else base = '#split/';
  const qp = new URLSearchParams();
  if (views?.left === 'slides') qp.set('left', 'slides');
  if (views?.right === 'slides') qp.set('right', 'slides');
  const qs = qp.toString();
  return qs ? `${base}?${qs}` : base;
}

const mdCache = new Map();
const vendorScriptCache = new Map();
const vendorCssLoaded = new Set();

function loadScriptOnce(src) {
  if (vendorScriptCache.has(src)) return vendorScriptCache.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      vendorScriptCache.delete(src);
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.appendChild(s);
  });
  vendorScriptCache.set(src, p);
  return p;
}

const ensureMarked = () => (window.marked ? Promise.resolve() : loadScriptOnce('./vendor/marked.min.js'));
const ensureKatex = () => {
  loadCssOnce('./vendor/katex.min.css');
  return window.katex ? Promise.resolve() : loadScriptOnce('./vendor/katex.min.js');
};
const ensureHljs = () => (window.hljs ? Promise.resolve() : loadScriptOnce('./vendor/highlight.min.js'));

async function fetchMarkdown(doc) {
  const key = `${currentEdition}:${doc.file}`;
  if (mdCache.has(key)) {
    const cached = mdCache.get(key);
    mdCache.delete(key);
    mdCache.set(key, cached);
    return cached;
  }
  const mdUrl = joinBase(CFG.contentBase, doc.file);
  const resp = await fetch(mdUrl);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const mdText = await resp.text();
  if (mdCache.size >= 30) {
    const oldestKey = mdCache.keys().next().value;
    if (oldestKey !== undefined) mdCache.delete(oldestKey);
  }
  mdCache.set(key, mdText);
  return mdText;
}

const CATALOG_CACHE_NAME = 'junfeng-lectures-data-v2';

async function fetchJsonSWR(url, onBackgroundUpdate) {
  const fetchFresh = async (cache, prevEtag, prevBodyText = null) => {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`Unable to load ${url}`);
    const newEtag = res.headers.get('etag');
    const rawText = await res.text();
    const data = JSON.parse(rawText);
    const changed = prevEtag && newEtag
      ? newEtag !== prevEtag
      : (prevBodyText !== null ? rawText !== prevBodyText : true);
    if (cache && changed) {
      const headers = new Headers(res.headers);
      if (!headers.has('content-type')) headers.set('content-type', 'application/json');
      cache.put(url, new Response(rawText, { status: 200, headers })).catch(() => {});
    }
    return { data, changed };
  };

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(CATALOG_CACHE_NAME);
      const cachedRes = await cache.match(url);
      if (cachedRes) {
        const cachedEtag = cachedRes.headers.get('etag');
        const cachedText = await cachedRes.text();
        const data = JSON.parse(cachedText);
        fetchFresh(cache, cachedEtag, cachedEtag ? null : cachedText)
          .then(({ data: fresh, changed }) => {
            if (changed) onBackgroundUpdate?.(fresh);
          })
          .catch(() => {});
        return data;
      }
      const { data } = await fetchFresh(cache, null, null);
      return data;
    } catch {}
  }
  const { data } = await fetchFresh(null, null, null);
  return data;
}

async function loadCatalog(ed) {
  if (catalogCache.has(ed)) return catalogCache.get(ed);
  const idxUrl = EDITION_INDEXES[ed] || EDITION_INDEXES.orig;
  const fullUrl = EDITION_CATALOGS[ed] || EDITION_CATALOGS.orig;
  try {
    const data = await fetchJsonSWR(idxUrl, fresh => {
      if (!fullCatalogLoaded.has(ed)) {
        const cur = catalogCache.get(ed);
        if (cur && Array.isArray(fresh.subjects)) {
          const loaded = getLoadedSubjectSet(ed);
          fresh.subjects = fresh.subjects.map(s => (loaded.has(s.id) ? (cur.subjects.find(x => x.id === s.id) || s) : s));
        }
        catalogCache.set(ed, fresh);
        if (ed === currentEdition) indexCatalog(fresh);
      }
    });
    catalogCache.set(ed, data);
    return data;
  } catch {
    const full = await fetchJsonSWR(fullUrl, fresh => {
      catalogCache.set(ed, fresh);
      fullCatalogLoaded.add(ed);
      (fresh.subjects || []).forEach(s => getLoadedSubjectSet(ed).add(s.id));
      if (ed === currentEdition) indexCatalog(fresh);
    });
    catalogCache.set(ed, full);
    fullCatalogLoaded.add(ed);
    (full.subjects || []).forEach(s => getLoadedSubjectSet(ed).add(s.id));
    return full;
  }
}

async function ensureSubjectLoaded(subjId, ed = currentEdition) {
  if (!subjId || fullCatalogLoaded.has(ed) || getLoadedSubjectSet(ed).has(subjId)) return;
  const key = `${ed}:${subjId}`;
  if (subjectLoadPromises.has(key)) return subjectLoadPromises.get(key);
  const subjMeta = (catalogCache.get(ed) || catalog)?.subjects?.find(s => s.id === subjId);
  const chunkUrl = subjMeta?.chunk ? `./${subjMeta.chunk.replace(/^\.\//, '')}` : `./data/catalog/${ed}/${subjId}.json`;
  const p = fetchJsonSWR(chunkUrl, fresh => mergeSubjectData(ed, fresh))
    .then(subjObj => {
      mergeSubjectData(ed, subjObj);
    })
    .catch(() => ensureAllSubjectsLoaded(ed))
    .finally(() => {
      subjectLoadPromises.delete(key);
    });
  subjectLoadPromises.set(key, p);
  return p;
}

async function ensureAllSubjectsLoaded(ed = currentEdition) {
  if (fullCatalogLoaded.has(ed)) return;
  if (fullCatalogPromises.has(ed)) return fullCatalogPromises.get(ed);
  const fullUrl = EDITION_CATALOGS[ed] || EDITION_CATALOGS.orig;
  const p = fetchJsonSWR(fullUrl, fresh => {
    catalogCache.set(ed, fresh);
    fullCatalogLoaded.add(ed);
    (fresh.subjects || []).forEach(s => getLoadedSubjectSet(ed).add(s.id));
    if (ed === currentEdition) indexCatalog(fresh);
  })
    .then(full => {
      catalogCache.set(ed, full);
      fullCatalogLoaded.add(ed);
      (full.subjects || []).forEach(s => getLoadedSubjectSet(ed).add(s.id));
      if (ed === currentEdition) indexCatalog(full);
    })
    .finally(() => {
      fullCatalogPromises.delete(ed);
    });
  fullCatalogPromises.set(ed, p);
  return p;
}

async function switchEdition(ed) {
  if (ed !== 'orig' && ed !== 'tikz') return;
  if (ed === 'tikz' && !tikzAvailable) return;
  if (ed === currentEdition && catalog) return;
  const cat = await loadCatalog(ed);
  currentEdition = ed;
  try { localStorage.setItem(EDITION_KEY, ed); } catch {}
  const url = new URL(location.href);
  if (ed === 'tikz') url.searchParams.set('edition', 'tikz');
  else url.searchParams.delete('edition');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  indexCatalog(cat);
  updateEditionUI();
  await route();
}

function clearHeroTimers() {
  heroTimers.forEach(id => clearTimeout(id));
  heroTimers = [];
}

function replayMainFade() {
  const m = $('#main');
  if (!m) return;
  m.classList.remove('page-enter');
  void m.offsetWidth;
  m.classList.add('page-enter');
}

function setOutline(html) {
  const rail = $('#outline-rail');
  const toc = $('#toc');
  if (!rail || !toc) return;
  if (!html) {
    toc.innerHTML = '';
    rail.classList.add('is-empty');
  } else {
    toc.innerHTML = html;
    rail.classList.remove('is-empty');
  }
}

// Theme toggle
function themeButton() {
  const dark = document.documentElement.dataset.theme !== 'light';
  $('#theme-toggle').innerHTML = icon(dark ? 'sun' : 'moon');
  $('#theme-toggle').setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
}
$('#theme-toggle').onclick = () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('terminal-theme', next); } catch {}
  themeButton();
};
themeButton();

// Mobile Drawer (<1024px)
const sidebar = $('#sidebar');
const drawerBackdrop = $('#drawer-backdrop');
const drawerToggle = $('#drawer-toggle');
const drawerClose = $('#drawer-close');

let drawerReturnFocus = null;
let drawerCtrl = null;
function openDrawer() {
  drawerReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : drawerToggle;
  sidebar.classList.add('is-open');
  drawerBackdrop.hidden = false;
  requestAnimationFrame(() => drawerBackdrop.classList.add('is-open'));
  drawerToggle?.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
  drawerCtrl?.onAfterOpen?.(drawerToggle);
  (drawerClose || sidebar.querySelector('a, button'))?.focus?.({ preventScroll: true });
}
function closeDrawer() {
  sidebar.classList.remove('is-open');
  drawerBackdrop.classList.remove('is-open');
  drawerToggle?.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
  setTimeout(() => {
    if (!sidebar.classList.contains('is-open')) drawerBackdrop.hidden = true;
  }, 260);
  const ret = drawerReturnFocus;
  drawerReturnFocus = null;
  if (ret?.isConnected) ret.focus({ preventScroll: true });
}
if (drawerToggle) drawerToggle.onclick = () => (sidebar.classList.contains('is-open') ? closeDrawer() : openDrawer());
if (drawerClose) drawerClose.onclick = closeDrawer;
if (drawerBackdrop) drawerBackdrop.onclick = closeDrawer;
if (sidebar) {
  const bindLectDrawer = () => {
    drawerCtrl = window.ZjfMotion?.bindGestureDrawer?.({
      drawerEl: sidebar,
      backdropEl: drawerBackdrop,
      edge: 'left',
      isOpenFn: () => sidebar.classList.contains('is-open'),
      closeFn: closeDrawer,
      staggerSelector: '.nav-item',
    }) || null;
  };
  if (window.ZjfMotion) bindLectDrawer();
  else window.addEventListener('zjf:motion-ready', bindLectDrawer, { once: true });
}

// Mode a/b: Capture card/row navigation source for shared-element FLIP
document.addEventListener('click', e => {
  const src = e.target?.closest?.('.course-card, .chapter-row-main, .chapter-row, .search-row, .back-link');
  if (!src) return;
  const href = src.getAttribute('href') || src.closest('a')?.getAttribute('href') || '';
  const targetId = href.replace(/^#(?:course|read|subject)\//, '');
  const titleEl = src.querySelector('h3, h2, .search-row-title') || src;
  window.ZjfMotion?.captureNavSource?.(src, titleEl, targetId);
}, { capture: true, passive: true });

// Mobile TOC Sheet controls
const mobileReaderBar = $('#mobile-reader-bar');
const mobileTocSheet = $('#mobile-toc-sheet');
const mobileTocList = $('#mobile-toc-list');
let mobileTocReturnFocus = null;
function closeMobileToc() {
  if (!mobileTocSheet || mobileTocSheet.hidden) return;
  mobileTocSheet.hidden = true;
  document.body.style.overflow = '';
  if (mobileTocReturnFocus?.isConnected) mobileTocReturnFocus.focus({ preventScroll: true });
  mobileTocReturnFocus = null;
}
function openMobileToc() {
  if (!mobileTocSheet) return;
  mobileTocReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  mobileTocSheet.hidden = false;
  document.body.style.overflow = 'hidden';
  $('#mobile-toc-close')?.focus({ preventScroll: true });
}
if ($('#mobile-toc-btn')) $('#mobile-toc-btn').onclick = openMobileToc;
if ($('#mobile-toc-close')) $('#mobile-toc-close').onclick = closeMobileToc;
if ($('#mobile-top-btn')) {
  $('#mobile-top-btn').onclick = () => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };
}
if (mobileTocSheet) mobileTocSheet.onclick = e => { if (e.target === mobileTocSheet) closeMobileToc(); };

// Reading history (backed by TailMemory + localStorage)
const HISTORY_KEY = 'junfeng-lectures-history';
const HISTORY_META_KEY = 'jf-lectures-history-meta-v1';
function getHistory() {
  const tmIds = window.TailMemory?.getRecentIds?.(12) || [];
  let local = [];
  try { local = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { local = []; }
  return [...new Set([...tmIds, ...(Array.isArray(local) ? local : [])])].slice(0, 12);
}
function getHistoryMeta() {
  let meta = {};
  try { meta = JSON.parse(localStorage.getItem(HISTORY_META_KEY) || '{}') || {}; } catch { meta = {}; }
  const tmItems = window.TailMemory?.getRecentItems?.(16) || [];
  for (const it of tmItems) {
    if (it?.id && !meta[it.id] && it.title) {
      meta[it.id] = {
        id: it.id,
        title: it.title,
        courseName: it.sub || '',
        subjShort: '',
      };
    }
  }
  return meta;
}
function recordHistory(docId, entry = null) {
  let local = [];
  try { local = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { local = []; }
  const list = (Array.isArray(local) ? local : []).filter(id => id !== docId);
  list.unshift(docId);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 6))); } catch {}
  const resolved = entry || docMap.get(docId);
  if (resolved) {
    const meta = getHistoryMeta();
    meta[docId] = {
      id: docId,
      title: resolved.doc?.title || docId,
      courseName: resolved.course?.name || '',
      subjShort: resolved.subj?.short || '',
    };
    const pruned = {};
    for (const id of list.slice(0, 8)) {
      if (meta[id]) pruned[id] = meta[id];
    }
    try { localStorage.setItem(HISTORY_META_KEY, JSON.stringify(pruned)); } catch {}
    window.TailMemory?.touch?.(docId, {
      title: plainTitle(resolved.doc?.title || docId),
      sub: resolved.course?.name || '',
      href: `/lectures/#read/${docId}`,
    });
  }
}

// Pan & Zoom Lightbox controller
const lightboxCtrl = createLightboxController($);

// Active inline Exercise Deck reference (single-doc reader)
let activeReaderDeck = null;
let exitReaderSlidesFn = null;

// Search Palette (Cmd/Ctrl + K) with 120ms open / 100ms close
const cmdModal = $('#cmd-modal');
const cmdInput = $('#cmd-input');
const cmdList = $('#cmd-list');
const cmdStatus = $('#cmd-status');
const cmdModePill = $('#cmd-mode-pill');
const cmdPaneSwitch = $('#cmd-pane-switch');
let cmdItems = [];
let cmdSel = 0;
let cmdTargetPane = null; // null | 'left' | 'right'
let cmdCourseId = null;
let cmdReturnFocus = null;

const SPLIT_SYNC_KEY = 'junfeng-lectures-split-sync';
const SPLIT_RATIO_KEY = 'junfeng-lectures-split-ratio';
const readSavedBool = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    if (v === '1' || v === 'true') return true;
    if (v === '0' || v === 'false') return false;
  } catch {}
  return fallback;
};
const readSavedRatio = () => {
  try {
    const n = parseFloat(localStorage.getItem(SPLIT_RATIO_KEY) || '');
    if (!Number.isNaN(n) && n >= 25 && n <= 75) return n;
  } catch {}
  return 50;
};

const splitState = {
  active: false,
  leftId: '',
  rightId: '',
  activePane: 'left',
  syncChapters: readSavedBool(SPLIT_SYNC_KEY, true),
  ratio: readSavedRatio(),
  mobileView: 'left',
  renderedIds: { left: undefined, right: undefined },
  renderedEdition: null,
  paneVersions: { left: 0, right: 0 },
  paneViews: { left: 'prose', right: 'prose' },
  paneDecks: { left: null, right: null },
  paneExtracted: { left: null, right: null },
  paneHeadings: { left: [], right: [] },
  paneApplyView: { left: null, right: null },
  paneInitialOpts: { left: null, right: null },
  cleanups: [],
};

function getActiveSingleDocId() {
  const raw = location.hash.slice(1).split('?')[0];
  if (!raw.startsWith('read/')) return '';
  const id = raw.slice(5);
  return docMap.has(id) ? id : '';
}

function syncCmdChrome() {
  if (cmdModePill) {
    if (cmdTargetPane === 'left' || cmdTargetPane === 'right') {
      cmdModePill.hidden = false;
      cmdModePill.textContent = cmdTargetPane === 'left' ? '选入左栏' : '选入右栏';
    } else {
      cmdModePill.hidden = true;
      cmdModePill.textContent = '';
    }
  }
  cmdInput.placeholder = cmdTargetPane
    ? `搜索讲义放入${cmdTargetPane === 'left' ? '左栏' : '右栏'}…`
    : 'Search courses, disciplines, or chapters…';

  if (cmdPaneSwitch) {
    if (splitState.active) {
      cmdPaneSwitch.hidden = false;
      cmdPaneSwitch.innerHTML = [
        { key: 'left', label: '左栏' },
        { key: 'right', label: '右栏' },
        { key: 'single', label: '单屏' },
      ].map(opt => {
        const active = (opt.key === 'single' && cmdTargetPane === null) || opt.key === cmdTargetPane;
        return `<button type="button" class="cmd-pane-btn ${active ? 'active' : ''}" data-pane-opt="${opt.key}">${opt.label}</button>`;
      }).join('');
      cmdPaneSwitch.querySelectorAll('.cmd-pane-btn').forEach(btn => {
        btn.onclick = () => {
          const opt = btn.dataset.paneOpt;
          cmdTargetPane = opt === 'single' ? null : opt;
          cmdCourseId = null;
          syncCmdChrome();
          updateCmdResults(cmdInput.value);
          cmdInput.focus();
        };
      });
    } else {
      cmdPaneSwitch.hidden = true;
      cmdPaneSwitch.innerHTML = '';
    }
  }
}

function openCmd(opts = {}) {
  if (!catalog) return;
  cmdReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  cmdTargetPane = opts.targetPane !== undefined
    ? opts.targetPane
    : (splitState.active ? splitState.activePane : null);
  cmdCourseId = null;
  cmdInput.value = '';
  syncCmdChrome();
  updateCmdResults('');
  const cmdDialog = cmdModal.querySelector('.cmd-dialog');
  const trigEl = cmdReturnFocus?.offsetWidth ? cmdReturnFocus : $('#cmd-top-btn');
  if (window.ZjfMotion && cmdDialog) {
    window.ZjfMotion.openCmdPalette(cmdModal, cmdDialog, trigEl);
  } else {
    cmdModal.hidden = false;
    cmdModal.classList.remove('is-closing');
    requestAnimationFrame(() => cmdModal.classList.add('is-open'));
  }
  cmdInput.focus({ preventScroll: true });
  if (!fullCatalogLoaded.has(currentEdition)) {
    ensureAllSubjectsLoaded(currentEdition)
      .then(() => {
        if (!cmdModal.hidden) updateCmdResults(cmdInput.value);
      })
      .catch(() => {});
  }
}
function closeCmd() {
  if (cmdModal.hidden) return;
  const ret = cmdReturnFocus || $('#cmd-top-btn');
  cmdReturnFocus = null;
  const cmdDialog = cmdModal.querySelector('.cmd-dialog');
  if (window.ZjfMotion && cmdDialog) {
    window.ZjfMotion.closeCmdPalette(cmdModal, cmdDialog, ret);
  } else {
    cmdModal.classList.remove('is-open');
    cmdModal.classList.add('is-closing');
    setTimeout(() => {
      cmdModal.hidden = true;
      cmdModal.classList.remove('is-closing');
      if (ret?.isConnected) ret.focus({ preventScroll: true });
    }, 100);
  }
}
function updateCmdResults(raw) {
  const q = raw.trim().toLocaleLowerCase();
  const hits = [];
  const curReadId = !cmdTargetPane ? getActiveSingleDocId() : '';

  if (cmdTargetPane && cmdCourseId && courseMap.has(cmdCourseId)) {
    const c = courseMap.get(cmdCourseId);
    const s = subjectMap.get(c.subjectId);
    hits.push({ action: 'back', type: '返回', title: '← 返回全部搜索', sub: `${s?.short || ''} · ${c.name}` });
    for (const t of c.tracks) {
      for (const d of t.docs) {
        if (!q || (plainTitle(d.title) + ' ' + d.title + ' ' + t.name).toLocaleLowerCase().includes(q)) {
          hits.push({ action: 'pick', docId: d.id, type: t.name, title: d.title, sub: `${c.name} · ${d.isAux ? d.num : `#${d.num}`}` });
        }
      }
    }
  } else if (cmdTargetPane) {
    const oppSide = cmdTargetPane === 'left' ? 'right' : 'left';
    const oppId = splitState[oppSide + 'Id'];
    const oppEntry = oppId ? docMap.get(oppId) : null;
    if (!q) {
      if (oppId) {
        const oppComp = getCompanionDoc(oppId);
        if (oppComp) {
          hits.push({
            action: 'pick',
            docId: oppComp.doc.id,
            type: '推荐对照',
            title: oppComp.doc.title,
            sub: `${oppComp.course.name} · ${oppComp.track.name}`,
          });
        }
      }
      let histCount = 0;
      for (const id of getHistory()) {
        if (id === oppId) continue;
        const e = docMap.get(id);
        if (e) {
          hits.push({ action: 'pick', docId: e.doc.id, type: 'recent', title: e.doc.title, sub: `${e.subj.short} · ${e.course.name} · ${e.track.name}` });
          if (++histCount >= 4) break;
        }
      }
      const seenCourse = new Set();
      if (oppEntry) {
        seenCourse.add(oppEntry.course.id);
        hits.push({
          action: 'course',
          courseId: oppEntry.course.id,
          type: '当前课程',
          title: oppEntry.course.name,
          sub: `${oppEntry.subj.short} · ${oppEntry.course.docCount} 讲 · 点击展开章节`,
        });
      }
      for (const c of courseMap.values()) {
        if (seenCourse.has(c.id) || isOverviewCourse(c)) continue;
        const s = subjectMap.get(c.subjectId);
        hits.push({
          action: 'course',
          courseId: c.id,
          type: s.short,
          title: c.name,
          sub: `${c.stage} · ${c.docCount} 讲 · 点击展开章节`,
        });
        if (hits.length >= 28) break;
      }
    } else {
      let cCount = 0;
      for (const c of courseMap.values()) {
        const s = subjectMap.get(c.subjectId);
        if (`${c.name} ${c.stage} ${s.label} ${c.code}`.toLocaleLowerCase().includes(q)) {
          hits.push({ action: 'course', courseId: c.id, type: `${s.short} · 课程`, title: c.name, sub: `${c.stage} · 点击展开章节` });
          if (++cCount >= 10) break;
        }
      }
      for (const e of docMap.values()) {
        const cm = e.doc.chapterMeta;
        const extra = cm ? ` ${cm.themeEn || ''} ${cm.scenarioZh || ''} ${cm.scenarioEn || ''} ${cm.speakingSkillZh || ''} ${cm.cefr || ''}` : '';
        if ((plainTitle(e.doc.title) + ' ' + e.doc.title + extra).toLocaleLowerCase().includes(q)) {
          hits.push({ action: 'pick', docId: e.doc.id, type: e.track.name, title: e.doc.title, sub: `${e.subj.short} · ${e.course.name}` });
          if (hits.length >= 42) break;
        }
      }
    }
  } else if (!q) {
    const hMeta = getHistoryMeta();
    for (const id of getHistory().slice(0, 3)) {
      const e = docMap.get(id);
      if (e) {
        hits.push({ type: 'recent', docId: e.doc.id, title: e.doc.title, sub: `${e.subj.short} · ${e.course.name}`, href: `#read/${e.doc.id}` });
      } else if (hMeta[id]) {
        const m = hMeta[id];
        hits.push({ type: 'recent', docId: id, title: m.title, sub: `${m.subjShort} · ${m.courseName}`, href: `#read/${id}` });
      }
    }
    for (const s of catalog.subjects) {
      hits.push({ type: 'discipline', title: s.label, sub: `${s.courseCount} 门课程 · ${s.docCount} 讲`, href: `#subject/${s.id}` });
    }
  } else {
    for (const c of courseMap.values()) {
      const s = subjectMap.get(c.subjectId);
      if (`${c.name} ${c.stage} ${s.label} ${c.code}`.toLocaleLowerCase().includes(q)) {
        hits.push({ type: s.short, title: c.name, sub: isOverviewCourse(c) ? c.stage : `${c.stage} · ${c.docCount} 讲`, href: `#course/${c.id}` });
      }
      if (hits.length >= 18) break;
    }
    for (const e of docMap.values()) {
      const cm = e.doc.chapterMeta;
      const extra = cm ? ` ${cm.themeEn || ''} ${cm.scenarioZh || ''} ${cm.scenarioEn || ''} ${cm.speakingSkillZh || ''} ${cm.cefr || ''}` : '';
      if ((plainTitle(e.doc.title) + ' ' + e.doc.title + extra).toLocaleLowerCase().includes(q)) {
        hits.push({ type: e.track.name, docId: e.doc.id, title: e.doc.title, sub: `${e.subj.short} · ${e.course.name}`, href: `#read/${e.doc.id}` });
        if (hits.length >= 40) break;
      }
    }
  }

  cmdItems = hits;
  cmdSel = 0;
  cmdStatus.textContent = q ? `${hits.length} matches` : `${catalog.stats.courses} courses · ${catalog.stats.docs} lectures`;
  const renderCmdHtml = () => {
    cmdList.innerHTML = hits.length
      ? hits.map((it, i) => {
          const key = it.docId || it.courseId || it.href || it.title;
          const splitBtn = (curReadId && it.docId && it.docId !== curReadId)
            ? `<button type="button" class="cmd-split-pill" data-split-doc="${esc(it.docId)}" title="与当前讲义左右分屏">${icon('layout')}分屏</button>`
            : '';
          if (splitBtn && it.href) {
            return `<div class="cmd-item ${i === 0 ? 'selected' : ''}" role="option" data-idx="${i}" data-cmd-key="${esc(key)}">
              <a class="cmd-item-main" href="${it.href}"><div class="cmd-item-title">${renderInlineTitle(it.title)}</div><div class="cmd-item-sub">${esc(it.sub)}</div></a>
              <span class="cmd-item-right">${splitBtn}<span class="cmd-item-badge">${esc(it.type)}</span></span>
            </div>`;
          }
          const tag = it.href ? 'a' : 'button';
          const attrs = it.href ? `href="${it.href}"` : 'type="button"';
          return `<${tag} class="cmd-item ${i === 0 ? 'selected' : ''}" ${attrs} data-idx="${i}" data-cmd-key="${esc(key)}">
            <div style="min-width:0"><div class="cmd-item-title">${renderInlineTitle(it.title)}</div><div class="cmd-item-sub">${esc(it.sub)}</div></div>
            <span class="cmd-item-right"><span class="cmd-item-badge">${esc(it.type)}</span></span>
          </${tag}>`;
        }).join('')
      : `<div class="empty" style="padding:28px 16px;border:0;background:transparent"><p>No matches for "${esc(raw)}".</p></div>`;
  };
  if (window.ZjfMotion && !cmdModal.hidden) {
    window.ZjfMotion.flipFilterList(cmdList, renderCmdHtml);
  } else {
    renderCmdHtml();
  }

  cmdList.querySelectorAll('.cmd-split-pill').forEach(btn => {
    btn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      const targetId = btn.dataset.splitDoc;
      if (curReadId && targetId) {
        closeCmd();
        location.hash = buildSplitHash(curReadId, targetId);
      }
    };
  });

  cmdList.querySelectorAll('.cmd-item').forEach(el => {
    el.onclick = e => {
      if (e.target.closest('.cmd-split-pill')) return;
      const it = cmdItems[Number(el.dataset.idx)];
      if (!it) return;
      if (it.action === 'back') {
        e.preventDefault();
        cmdCourseId = null;
        cmdInput.value = '';
        updateCmdResults('');
        cmdInput.focus();
      } else if (it.action === 'course') {
        e.preventDefault();
        cmdCourseId = it.courseId;
        cmdInput.value = '';
        updateCmdResults('');
        cmdInput.focus();
      } else if (it.action === 'pick') {
        e.preventDefault();
        const nextLeft = cmdTargetPane === 'left' ? it.docId : splitState.leftId;
        const nextRight = cmdTargetPane === 'right' ? it.docId : splitState.rightId;
        closeCmd();
        location.hash = buildSplitHash(nextLeft, nextRight);
      } else {
        closeCmd();
      }
    };
  });
}
function moveCmd(delta) {
  if (!cmdItems.length) return;
  cmdSel = (cmdSel + delta + cmdItems.length) % cmdItems.length;
  cmdList.querySelectorAll('.cmd-item').forEach((el, i) => {
    el.classList.toggle('selected', i === cmdSel);
    if (i === cmdSel) el.scrollIntoView({ block: 'nearest' });
  });
}
$('#cmd-top-btn').onclick = () => openCmd();
cmdModal.onclick = e => { if (e.target === cmdModal) closeCmd(); };
cmdInput.oninput = e => updateCmdResults(e.target.value);
cmdInput.onkeydown = e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); moveCmd(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveCmd(-1); }
  else if (e.key === 'Enter' && cmdItems[cmdSel]) {
    e.preventDefault();
    const it = cmdItems[cmdSel];
    if (it.action === 'back') {
      cmdCourseId = null;
      cmdInput.value = '';
      updateCmdResults('');
    } else if (it.action === 'course') {
      cmdCourseId = it.courseId;
      cmdInput.value = '';
      updateCmdResults('');
    } else if (it.action === 'pick') {
      const nextLeft = cmdTargetPane === 'left' ? it.docId : splitState.leftId;
      const nextRight = cmdTargetPane === 'right' ? it.docId : splitState.rightId;
      closeCmd();
      location.hash = buildSplitHash(nextLeft, nextRight);
    } else if (it.href) {
      location.hash = it.href;
      closeCmd();
    }
  }
};

function closeAllSplitTocs() {
  document.querySelectorAll('.split-pane-toc-pop').forEach(pop => { pop.hidden = true; });
  document.querySelectorAll('.split-toc-btn').forEach(btn => { btn.setAttribute('aria-expanded', 'false'); });
}

function getActiveExerciseDeck() {
  if (activeReaderDeck) return activeReaderDeck;
  if (splitState.active) {
    return splitState.paneDecks[splitState.activePane]
      || splitState.paneDecks.right
      || splitState.paneDecks.left
      || null;
  }
  return null;
}

document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (cmdModal.hidden) openCmd(); else closeCmd();
    return;
  }
  if (e.key === 'Escape') {
    if (!cmdModal.hidden) { e.stopImmediatePropagation(); closeCmd(); return; }
    if (mobileTocSheet && !mobileTocSheet.hidden) { e.stopImmediatePropagation(); closeMobileToc(); return; }
    if (document.querySelector('.split-pane-toc-pop:not([hidden])')) { e.stopImmediatePropagation(); closeAllSplitTocs(); return; }
    if (sidebar.classList.contains('is-open')) { e.stopImmediatePropagation(); closeDrawer(); return; }
    if (activeReaderDeck && !lightboxCtrl?.isOpen?.()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      exitReaderSlidesFn?.();
      return;
    }
  }

  const deck = getActiveExerciseDeck();
  if (!deck) return;
  if (lightboxCtrl?.isOpen?.()) return;
  if (!cmdModal.hidden) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const activeEl = document.activeElement;
  if (activeEl && (activeEl.matches('input, textarea, select') || activeEl.isContentEditable)) return;

  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === 'l' || e.key === 'j') {
    if (e.target?.closest?.('.split-divider')) return;
    e.preventDefault();
    deck.stepNext();
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'h' || e.key === 'k') {
    if (e.target?.closest?.('.split-divider')) return;
    e.preventDefault();
    deck.stepPrev();
  } else if (e.key === ' ' && deck.getState()?.deckLayout === 'slides') {
    if (activeEl && activeEl.matches('button, a, summary, [role="button"]')) return;
    e.preventDefault();
    deck.stepNext();
  } else if (e.key === 's' || e.key === 'S') {
    e.preventDefault();
    deck.toggleDeckLayout();
  } else if (e.key === 'm' || e.key === 'M') {
    e.preventDefault();
    deck.toggleMastery();
  } else if (e.key === 'Home') {
    e.preventDefault();
    deck.jumpToQuestion(0, 'question');
  } else if (e.key === 'End') {
    e.preventDefault();
    const st = deck.getState();
    if (st?.total > 0) {
      const last = st.total - 1;
      deck.jumpToQuestion(last, st.deckLayout === 'slides' ? 'answer' : 'question');
    }
  }
});

// Hero Terminal Typing (runs once per visit; respects prefers-reduced-motion)
function mountHeroTerminal(container, cmdText, outputLines) {
  clearHeroTimers();
  if (!container) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const immediate = reduced || heroTyped;
  heroTyped = true;

  if (immediate) {
    container.innerHTML =
      `<div class="term-line"><span class="term-prompt">$</span>${esc(cmdText)}</div>` +
      outputLines.map(l => `<div class="term-line term-out">${l}</div>`).join('') +
      `<div class="term-line"><span class="term-prompt">$</span><span class="caret" aria-hidden="true"></span></div>`;
    return;
  }

  container.innerHTML =
    `<div class="term-line"><span class="term-prompt">$</span><span id="term-typed"></span><span class="caret" id="term-active-caret" aria-hidden="true"></span></div>` +
    outputLines.map((l, i) => `<div class="term-line term-out hidden-line" id="term-out-${i}">${l}</div>`).join('') +
    `<div class="term-line hidden-line" id="term-done-prompt"><span class="term-prompt">$</span><span class="caret" aria-hidden="true"></span></div>`;

  const typedEl = container.querySelector('#term-typed');
  const activeCaret = container.querySelector('#term-active-caret');
  const donePrompt = container.querySelector('#term-done-prompt');

  let delay = 300;
  for (let i = 1; i <= cmdText.length; i++) {
    heroTimers.push(setTimeout(() => {
      if (typedEl) typedEl.textContent = cmdText.slice(0, i);
    }, delay));
    delay += 45;
  }
  delay += 250;
  heroTimers.push(setTimeout(() => {
    if (activeCaret) activeCaret.style.display = 'none';
  }, delay));

  outputLines.forEach((_, idx) => {
    heroTimers.push(setTimeout(() => {
      const el = container.querySelector(`#term-out-${idx}`);
      if (el) el.classList.remove('hidden-line');
    }, delay + idx * 120));
  });

  heroTimers.push(setTimeout(() => {
    if (donePrompt) donePrompt.classList.remove('hidden-line');
  }, delay + outputLines.length * 120 + 80));
}

function setBreadcrumb(text) {
  $('#bc-sep').hidden = false;
  $('#breadcrumb').innerHTML = renderInlineTitle(text);
}

function renderNav(activeSubjectId = 'all') {
  const navEl = $('#navigation');
  const total = catalog.subjects.length;
  navEl.innerHTML =
    `<a class="nav-item ${activeSubjectId === 'all' ? 'active' : ''}" href="#" ${activeSubjectId === 'all' ? 'aria-current="page"' : ''}>
      <span class="nav-marker" aria-hidden="true">${activeSubjectId === 'all' ? '&gt;' : '·'}</span>
      <span>全部学科</span>
      <span class="nav-count">${catalog.stats.courses}</span>
    </a><div class="nav-divider"></div>` +
    catalog.subjects.map((s, idx) => {
      const isAct = activeSubjectId === s.id;
      const glyph = isAct ? '&gt;' : (idx === total - 1 ? '└' : '├');
      return `<a class="nav-item ${isAct ? 'active' : ''}" href="#subject/${s.id}" ${isAct ? 'aria-current="page"' : ''}>
        <span class="nav-marker" aria-hidden="true">${glyph}</span>
        <span>${esc(s.label)}</span>
        <span class="nav-count">${s.courseCount}</span>
      </a>`;
    }).join('');

  navEl.querySelectorAll('a').forEach(a => {
    a.onclick = () => { if (sidebar.classList.contains('is-open')) closeDrawer(); };
  });
}

const trackDocCount = t => (typeof t.docCount === 'number' ? t.docCount : t.docs.length);
const isOverviewTrack = t => trackDocCount(t) === 0 && (t.stageMeta?.isOverview || t.name === '总纲' || t.name === '总览');
const isOverviewCourse = c => c.docCount === 0 && (c.stage === '总纲' || c.tracks.every(isOverviewTrack));

function courseCardHtml(course, showSubject = false) {
  const subj = subjectMap.get(course.subjectId);
  const englishMeta = course.courseType === 'english-36' ? course.courseMeta : null;
  if (englishMeta) {
    return `<a class="course-card" href="#course/${course.id}">
      <div class="course-card-top">
        <span class="course-subject-tag">CEFR ${esc(englishMeta.cefrRange)}</span>
        <span>${esc(englishMeta.titleEn)}</span>
      </div>
      <h3>${renderInlineTitle(course.name)}</h3>
      <p class="course-card-description">${esc(englishMeta.subtitleZh)}</p>
      <div class="course-card-footer">
        <span>${englishMeta.totalStages} 阶段 · ${englishMeta.totalLessons} 课时</span>
        <span class="course-card-cta">进入课程 <span class="card-arrow" aria-hidden="true">${icon('arrow')}</span></span>
      </div>
    </a>`;
  }
  const trackBadges = course.tracks.map(t => {
    const label = t.stageMeta?.stage ? `S${t.stageMeta.stage} ${t.stageMeta.cefr || ''}`.trim() : t.name;
    return isOverviewTrack(t)
      ? `<span class="track-badge">${esc(label)}</span>`
      : `<span class="track-badge">${esc(label)} · ${trackDocCount(t)}</span>`;
  }).join('');
  const comp = getCourseCompletion(course);
  const compHtml = comp.done > 0 ? `<span class="course-done-pill" title="已学完 ${comp.done}/${comp.total} 讲">✓ ${comp.done}/${comp.total}</span>` : '';
  return `<a class="course-card" href="#course/${course.id}">
    <div class="course-card-top">
      <span class="course-subject-tag">${showSubject ? esc(subj.short) : esc(course.code || subj.short)}</span>
      <span>${isOverviewCourse(course) ? '总纲' : `${course.docCount} 讲`}</span>
    </div>
    <h3>${renderInlineTitle(course.name)}</h3>
    <div class="course-tracks">${trackBadges}</div>
    <div class="course-card-footer">
      <span>${esc(course.stage)}${compHtml}</span>
      <span class="course-card-cta">open <span class="card-arrow" aria-hidden="true">${icon('arrow')}</span></span>
    </div>
  </a>`;
}

function teardownSplitMode() {
  splitState.paneDecks.left?.destroy?.();
  splitState.paneDecks.right?.destroy?.();
  splitState.paneDecks = { left: null, right: null };
  splitState.paneExtracted = { left: null, right: null };
  splitState.paneHeadings = { left: [], right: [] };
  splitState.paneApplyView = { left: null, right: null };
  splitState.paneInitialOpts = { left: null, right: null };
  splitState.paneViews = { left: 'prose', right: 'prose' };
  splitState.cleanups.forEach(fn => { try { fn(); } catch {} });
  splitState.cleanups = [];
  document.body.classList.remove('is-split-mode');
  const topBtn = $('#split-top-btn');
  if (topBtn) {
    topBtn.classList.remove('active');
    topBtn.setAttribute('aria-pressed', 'false');
  }
  splitState.active = false;
  splitState.leftId = '';
  splitState.rightId = '';
  splitState.renderedIds = { left: undefined, right: undefined };
  splitState.renderedEdition = null;
}

function resetReaderOverlay() {
  activeReaderDeck?.destroy?.();
  activeReaderDeck = null;
  exitReaderSlidesFn = null;
  teardownSplitMode();
  audioStudioMod?.detachAudioStage();
  meridianExtrasMod?.stopClipAudio?.();
  if (scrollCleanup) { scrollCleanup(); scrollCleanup = null; }
  clearHeroTimers();
  const prog = $('#read-progress');
  if (prog) prog.style.transform = 'scaleX(0)';
  if (mobileReaderBar) {
    mobileReaderBar.classList.remove('is-scroll-hidden');
    mobileReaderBar.hidden = true;
  }
  closeMobileToc();
}

function renderOverview(subjectId = 'all') {
  resetReaderOverlay();

  const subj = subjectId === 'all' ? null : subjectMap.get(subjectId);
  renderNav(subj ? subj.id : 'all');
  setBreadcrumb(subj ? subj.short : 'overview');
  document.title = `${subj ? subj.label : 'lectures'} — zhujunfeng.top`;

  const getTargetCourses = () => (subj ? (subjectMap.get(subj.id)?.courses || subj.courses) : catalog.subjects.flatMap(s => s.courses));
  const targetCourses = getTargetCourses();
  const isEnglish = subj?.id === 'english';
  const englishMetas = isEnglish ? targetCourses.map(c => c.courseMeta).filter(Boolean) : [];
  const totalDocs = subj ? subj.docCount : catalog.stats.docs;
  const totalImages = subj ? (subj.imageCount ?? 0) : catalog.stats.images;

  const historyMeta = getHistoryMeta();
  const recentDocs = getHistory().map(id => {
    const e = docMap.get(id);
    if (e) return { id: e.doc.id, title: e.doc.title, courseName: e.course.name, subjShort: e.subj.short };
    return historyMeta[id] || null;
  }).filter(Boolean).slice(0, 3);
  const recentHtml = (!subj && recentDocs.length)
    ? `<section class="recent-strip" aria-label="继续阅读">
                <div class="recent-items">${recentDocs.map(e => `
          <a class="recent-item" href="#read/${e.id}">
            <small>${esc(e.subjShort)} · ${esc(e.courseName)}</small>
            <span>${renderInlineTitle(e.title)}</span>
          </a>`).join('')}</div>
      </section>`
    : '';

  $('#main').innerHTML = `
    <section class="atlas-hero">
      <h1>${subj ? esc(subj.label) : '课程讲义'}</h1>
      ${isEnglish ? `<div class="status-strip" aria-label="English catalog status">
        <span class="term-prompt" aria-hidden="true">$</span>
        <span>${englishMetas.length} 季</span>
        <span class="status-sep">·</span>
        <span>${englishMetas.reduce((sum, m) => sum + m.totalChapters, 0)} 讲</span>
        <span class="status-sep">·</span>
        <span>${englishMetas.reduce((sum, m) => sum + m.totalLessons, 0)} 课时</span>
        <span class="status-sep">·</span>
        <span>CEFR B1 → C2</span>
      </div>
      <div class="eng-hero-actions" style="margin-top:12px;">
        <a class="eng-action-btn primary" href="#english/universe">25 人关系与十年图谱</a>
        <a class="eng-action-btn" href="#english/lexicon">${icon('book')}12 大主题全站词库</a>
      </div>` : ''}
    </section>
    ${recentHtml}
    <div class="library-toolbar">
      <div class="library-filters" aria-label="按学科筛选">
        <a class="shelf-filter ${!subj ? 'active' : ''}" href="#">全部 (${catalog.stats.courses})</a>
        ${catalog.subjects.map(s => `<a class="shelf-filter ${subj?.id === s.id ? 'active' : ''}" href="#subject/${s.id}">${esc(s.short)} (${s.courseCount})</a>`).join('')}
      </div>
      <label class="search">
        ${icon('search')}
        <input id="lecture-search" type="search" placeholder="筛选课程或章节…" value="${esc(searchQuery)}" aria-label="筛选课程或章节">
      </label>
    </div>
    <div id="catalog-body"></div>
  `;

  const cmdText = subj ? `lectures list --discipline ${subj.id}` : 'lectures status --all';
  const outLines = subj
    ? [
        `<span class="term-flag">discipline</span>  <span class="term-str">"${esc(subj.label)}"</span>`,
        `<span class="term-flag">courses</span>     ${subj.courseCount} indexed`,
        `<span class="term-flag">chapters</span>    ${subj.docCount} markdown files`,
        `<span class="term-flag">figures</span>     ${totalImages} webp diagrams`,
        `<span class="term-flag">renderer</span>    marked + katex + highlight.js`,
        `<span class="term-dim">ready · press Cmd+K to search</span>`,
      ]
    : [
        `<span class="term-flag">disciplines</span> ${catalog.stats.subjects} domains loaded`,
        `<span class="term-flag">courses</span>     ${catalog.stats.courses} structured courses`,
        `<span class="term-flag">chapters</span>    ${catalog.stats.docs} native markdown lectures`,
        `<span class="term-flag">figures</span>     ${catalog.stats.images} webp diagrams`,
        `<span class="term-dim">ready · press Cmd+K to jump anywhere</span>`,
      ];
  if (!isEnglish) mountHeroTerminal($('#hero-terminal'), cmdText, outLines);

  function updateBody() {
    const q = searchQuery.trim().toLocaleLowerCase();
    const container = $('#catalog-body');
    const curCourses = getTargetCourses();
    if (q) {
      const courseHits = [];
      const docHits = [];
      for (const c of curCourses) {
        const s = subjectMap.get(c.subjectId);
        if (`${c.name} ${c.stage} ${s.label} ${c.code} ${c.courseMeta?.titleEn || ''} ${c.courseMeta?.subtitleZh || ''}`.toLocaleLowerCase().includes(q)) {
          courseHits.push(c);
        }
        for (const t of c.tracks) {
          for (const d of t.docs) {
            if (plainTitle(d.title).toLocaleLowerCase().includes(q) || d.title.toLocaleLowerCase().includes(q)) {
              docHits.push({ doc: d, course: c, track: t, subj: s });
              if (docHits.length >= 80) break;
            }
          }
          if (docHits.length >= 80) break;
        }
      }
      if (!courseHits.length && !docHits.length) {
        container.innerHTML = isEnglish
          ? `<div class="empty"><h2>未找到匹配的课程或章节</h2><button class="text-button" id="clear-q">清除筛选</button></div>`
          : `<div class="empty"><h2>No matches</h2><p>Try another keyword or open the search palette with Cmd+K.</p><button class="text-button" id="clear-q">clear filter</button></div>`;
        $('#clear-q').onclick = () => { searchQuery = ''; $('#lecture-search').value = ''; updateBody(); };
        setOutline('');
        return;
      }
      let html = '';
      if (courseHits.length) {
        html += `<section class="stage-block"><div class="stage-header"><h2>匹配课程</h2><span class="count">${courseHits.length} 门</span></div><div class="course-grid">${courseHits.map(c => courseCardHtml(c, !subj)).join('')}</div></section>`;
      }
      if (docHits.length) {
        html += `<section class="stage-block"><div class="stage-header"><h2>匹配章节${docHits.length >= 80 ? '（前 80 条）' : ''}</h2><span class="count">${docHits.length} 讲</span></div><div class="search-results">${docHits.map(h => `
          <a class="search-row" href="#read/${h.doc.id}">
            <span class="search-row-meta">${esc(h.subj.short)} · ${esc(h.track.name)}</span>
            <span><span class="search-row-title">${renderInlineTitle(h.doc.title)}</span><span class="search-row-sub">${esc(h.course.name)}</span></span>
            <span class="search-row-min">${h.doc.minutes} min</span>
          </a>`).join('')}</div></section>`;
      }
      if (window.ZjfMotion && container.querySelector('.course-grid')) {
        window.ZjfMotion.flipGridReorder(container.querySelector('.course-grid'), () => {
          container.innerHTML = html;
        });
      } else {
        container.innerHTML = html;
      }
      setOutline('');
      return;
    }

    if (!subj) {
      container.innerHTML = catalog.subjects.map(s => `
        <section class="stage-block" id="sec-subj-${s.id}">
          <div class="stage-header">
            <h2><a href="#subject/${s.id}">${esc(s.label)}</a></h2>
            <span class="count">${s.courseCount} 门 · ${s.docCount} 讲</span>
          </div>
          <div class="course-grid">${s.courses.map(c => courseCardHtml(c, false)).join('')}</div>
        </section>`).join('');
      setOutline(catalog.subjects.map(s => `<a href="#sec-subj-${s.id}" data-jump="sec-subj-${s.id}">${esc(s.label)}</a>`).join(''));
    } else if (isEnglish) {
      container.innerHTML = `<section class="stage-block" aria-labelledby="english-trilogy-heading">
        <div class="stage-header"><h2 id="english-trilogy-heading">子午线三部曲</h2></div>
        <div class="course-grid">${targetCourses.map(c => courseCardHtml(c)).join('')}</div>
      </section>`;
      setOutline('');
    } else {
      const stages = [];
      const byStage = new Map();
      for (const c of subj.courses) {
        if (!byStage.has(c.stage)) { byStage.set(c.stage, []); stages.push(c.stage); }
        byStage.get(c.stage).push(c);
      }
      container.innerHTML = stages.map((st, idx) => {
        const list = byStage.get(st);
        return `<section class="stage-block" id="sec-stage-${idx}">
          <div class="stage-header"><h2>${esc(st)}</h2><span class="count">${list.length} 门课程</span></div>
          <div class="course-grid">${list.map(c => courseCardHtml(c, false)).join('')}</div>
        </section>`;
      }).join('');
      setOutline(stages.map((st, idx) => `<a href="#sec-stage-${idx}" data-jump="sec-stage-${idx}">${esc(st)}</a>`).join(''));
    }

    $('#toc')?.querySelectorAll('[data-jump]').forEach(a => {
      a.onclick = e => {
        e.preventDefault();
        const target = document.getElementById(a.dataset.jump);
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      };
    });
  }

  const ensureOverviewSearchData = () => {
    if (subj) {
      if (!getLoadedSubjectSet(currentEdition).has(subj.id) && !fullCatalogLoaded.has(currentEdition)) {
        ensureSubjectLoaded(subj.id).then(() => { if (searchQuery.trim()) updateBody(); }).catch(() => {});
      }
    } else if (!fullCatalogLoaded.has(currentEdition)) {
      ensureAllSubjectsLoaded(currentEdition).then(() => { if (searchQuery.trim()) updateBody(); }).catch(() => {});
    }
  };
  const searchInp = $('#lecture-search');
  searchInp.onfocus = ensureOverviewSearchData;
  searchInp.oninput = e => {
    searchQuery = e.target.value;
    if (searchQuery.trim()) ensureOverviewSearchData();
    updateBody();
  };
  updateBody();
  replayMainFade();
}

async function renderCourse(courseId, activeTrackId) {
  resetReaderOverlay();

  const course = courseMap.get(courseId);
  if (!course) {
    $('#main').innerHTML = `<div class="empty"><h1>课程不存在</h1><a class="text-button" href="#">返回全部学科</a></div>`;
    setOutline('');
    return;
  }
  const subj = subjectMap.get(course.subjectId);
  renderNav(subj.id);
  setBreadcrumb(`${subj.short} / ${course.name}`);
  document.title = `${plainTitle(course.name)} — lectures`;

  if (course.courseType === 'english-36') {
    const studio = await loadAudioStudio();
    studio.renderEnglishCourse(course, subj, activeTrackId, { $, esc, icon, joinBase, CFG, setOutline, replayMainFade });
    return;
  }

  const track = course.tracks.find(t => t.id === activeTrackId) || course.tracks[0];
  const partnerTrack = getCompanionTrack(course, track);
  const isPracticeTrack = isPracticeTrackName(track.name);
  const partnerRole = partnerTrack ? (isPracticeTrack ? '正课' : getPracticeKind(partnerTrack.name)) : '';
  const currentPracticeKind = isPracticeTrack ? getPracticeKind(track.name) : partnerRole;
  const partnerByNum = partnerTrack ? new Map(partnerTrack.docs.map(d => [d.num, d])) : null;
  const comp = getCourseCompletion(course);

  let trackBarHtml = '';
  if (course.tracks.length > 1 || partnerTrack) {
    const tabsInner = course.tracks.length > 1
      ? `<div class="track-tabs" role="tablist">${course.tracks.map(t => `<a class="track-tab ${t.id === track.id ? 'active' : ''}" href="#course/${course.id}?track=${t.id}">${esc(t.name)}${isOverviewTrack(t) ? '' : `<span>${trackDocCount(t)}</span>`}</a>`).join('')}</div>`
      : '<div></div>';
    let splitCtaHtml = '';
    if (partnerTrack) {
      const mainTrack = isPracticeTrack ? partnerTrack : track;
      const practiceTrack = isPracticeTrack ? track : partnerTrack;
      const firstMain = getFirstNumberedDoc(mainTrack);
      const firstPractice = (firstMain && practiceTrack.docs.find(d => d.num === firstMain.num)) || getFirstNumberedDoc(practiceTrack);
      if (firstMain && firstPractice) {
        splitCtaHtml = `<a class="track-split-cta" href="${buildSplitHash(firstMain.id, firstPractice.id)}" title="左右同屏对照阅读正课与${esc(currentPracticeKind)}">${icon('layout')}正课+${esc(currentPracticeKind)}同屏</a>`;
      }
    }
    trackBarHtml = `<div class="track-bar-row">${tabsInner}${splitCtaHtml}</div>`;
  }

  $('#main').innerHTML = `
    <a class="back-link" href="#subject/${subj.id}">${icon('left')} cd ../${esc(subj.id)}</a>
    <section class="course-hero">
      <h1>${renderInlineTitle(course.name)}</h1>
      <div class="course-hero-meta">
        <span>${esc(subj.label)} · ${esc(course.stage)}${course.code ? ' · ' + esc(course.code) : ''}</span>
        <span>${isOverviewCourse(course) ? '总纲' : `${course.docCount} lectures`}</span>
        <span>${course.tracks.map(t => t.name).join(' / ')}</span>
        ${comp.total > 0 ? `<span class="course-progress-badge">已学 ${comp.done}/${comp.total} (${comp.pct}%)</span>` : ''}
      </div>
    </section>
    ${trackBarHtml}
    <section class="chapter-list" aria-label="章节列表">
      ${track.docs.map(d => {
        const doneMark = !d.isAux && isDocDone(d.id) ? '<span class="chapter-done-dot" title="已学完">✓</span>' : '';
        const pDoc = partnerByNum?.get(d.num) || null;
        if (pDoc) {
          const mainDoc = isPracticeTrack ? pDoc : d;
          const practiceDoc = isPracticeTrack ? d : pDoc;
          return `<div class="chapter-row chapter-row-paired ${doneMark ? 'is-done' : ''}">
            <a class="chapter-row-main" href="#read/${d.id}">
              <span class="chapter-number">${esc(d.num)}</span>
              <h3>${renderInlineTitle(d.title)}${doneMark}</h3>
              <span class="chapter-time">${d.minutes} min</span>
            </a>
            <div class="chapter-row-actions">
              <a class="chapter-action-pill" href="#read/${pDoc.id}" title="跳转到对应${esc(partnerRole)}：${esc(plainTitle(pDoc.title))}">${esc(partnerRole)}</a>
              <a class="chapter-action-pill is-split" href="${buildSplitHash(mainDoc.id, practiceDoc.id)}" title="正课与${esc(currentPracticeKind)}同屏对照">${icon('layout')}同屏</a>
            </div>
          </div>`;
        }
        return `<a class="chapter-row ${doneMark ? 'is-done' : ''}" href="#read/${d.id}">
          <span class="chapter-number">${esc(d.num)}</span>
          <h3>${renderInlineTitle(d.title)}${doneMark}</h3>
          <span class="chapter-time">${d.minutes} min</span>
        </a>`;
      }).join('')}
    </section>
  `;
  setOutline('');
  const courseHero = $('.course-hero');
  const courseBody = $('.chapter-list');
  const usedNavFlip = window.ZjfMotion?.animateNavTarget?.({
    containerEl: $('#main'),
    headerEl: courseHero,
    titleEl: courseHero?.querySelector('h1'),
    bodyEl: courseBody,
    targetId: course.id,
  });
  if (!usedNavFlip) replayMainFade();
}

function renderMarkdownWithMath(mdText) {
  const codeBlocks = [];
  const inlineCodes = [];
  const mathBlocks = [];

  const lines = mdText.replace(/\r\n?/g, '\n').split('\n');
  const outLines = [];
  let inFence = false, fenceChar = '', fenceLen = 0, fencePrefix = '', fenceLang = '', buf = [];
  for (const line of lines) {
    if (!inFence) {
      const m = line.match(/^([ \t]*(?:>[ \t]*)*)(`{3,}|~{3,})(.*)$/);
      if (m) {
        inFence = true;
        fencePrefix = m[1];
        fenceChar = m[2][0];
        fenceLen = m[2].length;
        fenceLang = (m[3] || '').trim().split(/\s+/)[0].replace(/[^a-zA-Z0-9_+-]/g, '');
        buf = [];
        continue;
      }
      outLines.push(line);
    } else {
      const stripped = fencePrefix && line.startsWith(fencePrefix)
        ? line.slice(fencePrefix.length)
        : line.replace(/^[ \t]*(?:>[ \t]*)+/, '');
      const closeRe = new RegExp(`^[ \\t]*${fenceChar}{${fenceLen},}[ \\t]*$`);
      if (closeRe.test(stripped)) {
        const idx = codeBlocks.push({ lang: fenceLang, code: buf.join('\n') }) - 1;
        outLines.push(`${fencePrefix}\n${fencePrefix}ZXCODEBLOCK${idx}XZ\n${fencePrefix}`);
        inFence = false;
        buf = [];
      } else {
        buf.push(stripped);
      }
    }
  }
  if (inFence) {
    const idx = codeBlocks.push({ lang: fenceLang, code: buf.join('\n') }) - 1;
    outLines.push(`${fencePrefix}\n${fencePrefix}ZXCODEBLOCK${idx}XZ\n${fencePrefix}`);
  }
  let text = outLines.join('\n');

  text = text.replace(/(?<!`)(`+)(?!`)((?:[^\n]|\n(?![ \t]*\n))+?)(?<!`)\1(?!`)/g, (_, ticks, inner) => {
    const code = inner.length >= 2 && inner.startsWith(' ') && inner.endsWith(' ') && inner.trim()
      ? inner.slice(1, -1)
      : inner;
    const idx = inlineCodes.push(code) - 1;
    return `ZXINLINECODE${idx}XZ`;
  });

  text = text.replace(/(^|\n)([ \t]*(?:>[ \t]*)*)(?<!\\)\$\$([\s\S]+?)(?<!\\)\$\$/g, (_, pre, prefix, tex) => {
    const idx = mathBlocks.push({ tex: normalizeTex(tex), display: true }) - 1;
    return `${pre}${prefix}ZXMATH${idx}XZ`;
  });
  text = text.replace(/(?<!\\)\$\$([\s\S]+?)(?<!\\)\$\$/g, (_, tex) => {
    const idx = mathBlocks.push({ tex: normalizeTex(tex), display: true }) - 1;
    return `ZXMATH${idx}XZ`;
  });
  text = text.replace(/(^|\n)([ \t]*(?:>[ \t]*)*)\\\[([\s\S]+?)\\\]/g, (_, pre, prefix, tex) => {
    const idx = mathBlocks.push({ tex: normalizeTex(tex), display: true }) - 1;
    return `${pre}${prefix}ZXMATH${idx}XZ`;
  });
  text = text.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => {
    const idx = mathBlocks.push({ tex: normalizeTex(tex), display: true }) - 1;
    return `ZXMATH${idx}XZ`;
  });

  text = text.replace(/\\\((.+?)\\\)/g, (_, tex) => {
    const idx = mathBlocks.push({ tex: normalizeTex(tex), display: false }) - 1;
    return `ZXMATH${idx}XZ`;
  });

  // Guard inline $...$ against unescaped currency prefixes (e.g. "$8,000 万美元... **$1.275$")
  {
    const inlineMathRe = /(?<!\\)\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$/g;
    let out = '';
    let cursor = 0;
    let m;
    while ((m = inlineMathRe.exec(text)) !== null) {
      const tex = m[1];
      const looksLikeCurrencyLeak =
        (/^\d/.test(tex) && (/[\u4e00-\u9fff]/.test(tex) || /\*\*/.test(tex) || /\b(?:USD|EUR|RMB|million|billion|thousand|trillion|dollars?)\b/i.test(tex)) && !/[\\=^_+/<>]/.test(tex))
        || /\*\*/.test(tex);
      if (looksLikeCurrencyLeak) {
        out += text.slice(cursor, m.index + 1);
        cursor = m.index + 1;
        inlineMathRe.lastIndex = m.index + 1;
        continue;
      }
      out += text.slice(cursor, m.index);
      const idx = mathBlocks.push({ tex: normalizeTex(tex), display: false }) - 1;
      out += `ZXMATH${idx}XZ`;
      cursor = m.index + m[0].length;
    }
    text = out + text.slice(cursor);
  }

  text = fixCjkEmphasis(text);

  const renderer = new window.marked.Renderer();
  renderer.image = function (token) {
    let href = typeof token === 'string' ? token : token.href;
    const alt = typeof token === 'string' ? (arguments[2] || '') : (token.text || '');
    let dimAttrs = '';
    const dimMatch = String(href || '').match(/#dims=(\d+)x(\d+)$/);
    if (dimMatch) {
      dimAttrs = ` width="${dimMatch[1]}" height="${dimMatch[2]}"`;
      href = href.slice(0, dimMatch.index);
    }
    const src = joinBase(CFG.assetBase, href);
    const cap = alt ? `<figcaption>${esc(alt)}</figcaption>` : '';
    const imgAlt = cap ? '' : esc(alt);
    return `<figure class="md-figure" data-caption="${esc(alt)}"><img src="${esc(src)}" alt="${imgAlt}"${dimAttrs} loading="lazy" decoding="async" tabindex="0" role="button" aria-label="${esc(alt ? `放大查看图片：${alt}` : '放大查看图片')}">${cap}</figure>`;
  };

  const parser = new window.marked.Marked({ gfm: true, breaks: false, renderer });
  parser.use({ tokenizer: { code() { return false; } } });
  let html = parser.parse(text);
  html = html.replace(/(<img\b[^>]*?\bsrc=["'])(assets\/[^"']+)(["'])/gi, (_, a, b, c) => a + esc(joinBase(CFG.assetBase, b)) + c);

  const CALLOUT_LABELS = { NOTE: 'NOTE', TIP: 'TIP', IMPORTANT: 'IMPORTANT', WARNING: 'WARNING', CAUTION: 'CAUTION' };
  html = html.replace(/<blockquote>\s*<p>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*\n?([\s\S]*?)<\/blockquote>/gi, (_, kind, rest) => {
    const k = kind.toUpperCase();
    const cleaned = rest.replace(/^<\/p>/i, '');
    const body = rest.trimStart().startsWith('</p>') ? cleaned : `<p>${rest}`;
    return `<blockquote class="callout callout-${k.toLowerCase()}"><div class="callout-title">${CALLOUT_LABELS[k] || k}</div>${body}</blockquote>`;
  });

  const renderTex = item => {
    try {
      if (!window.katex) return item.display ? `<pre>${esc(item.tex)}</pre>` : `<code>${esc(item.tex)}</code>`;
      return window.katex.renderToString(item.tex, {
        displayMode: item.display,
        throwOnError: false,
        strict: false,
        output: 'html',
        macros: { ...KATEX_MACROS },
      });
    } catch {
      return item.display ? `<pre>${esc(item.tex)}</pre>` : `<code>${esc(item.tex)}</code>`;
    }
  };

  html = html.replace(/<p>\s*ZXMATH(\d+)XZ\s*<\/p>/g, (_, i) => {
    const item = mathBlocks[Number(i)];
    return item ? renderTex(item) : '';
  });
  html = html.replace(/ZXMATH(\d+)XZ/g, (_, i) => {
    const item = mathBlocks[Number(i)];
    return item ? renderTex(item) : '';
  });

  const renderCodeBlock = i => {
    const blk = codeBlocks[Number(i)];
    if (!blk) return '';
    const cls = blk.lang ? ` class="language-${esc(blk.lang)}"` : '';
    return `<pre><code${cls}>${esc(blk.code)}</code></pre>`;
  };
  html = html.replace(/<p>\s*ZXCODEBLOCK(\d+)XZ\s*<\/p>/g, (_, i) => renderCodeBlock(i));
  html = html.replace(/ZXCODEBLOCK(\d+)XZ/g, (_, i) => renderCodeBlock(i));
  html = html.replace(/ZXINLINECODE(\d+)XZ/g, (_, i) => `<code>${esc(inlineCodes[Number(i)] ?? '')}</code>`);

  return html;
}

function enhanceProse(proseEl, { idPrefix = 'sec-', checkInlineKatexAlways = false } = {}) {
  if (!proseEl) return [];

  let needsAsyncHljs = false;
  proseEl.querySelectorAll('pre').forEach(pre => {
    const code = pre.querySelector('code');
    if (code) {
      if (window.hljs) {
        try { window.hljs.highlightElement(code); } catch {}
      } else {
        needsAsyncHljs = true;
      }
    }
    const langMatch = code?.className.match(/language-([a-z0-9_+-]+)/i);
    const lang = langMatch ? langMatch[1] : 'text';
    const wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    const bar = document.createElement('div');
    bar.className = 'code-bar';
    bar.innerHTML = `<span>${esc(lang)}</span><button type="button" class="code-copy">${icon('copy')}<span>copy</span></button>`;
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(bar);
    wrap.appendChild(pre);
    const copyBtn = bar.querySelector('.code-copy');
    let timer = null;
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(code ? code.textContent : pre.textContent);
        clearTimeout(timer);
        copyBtn.classList.add('copied');
        copyBtn.innerHTML = `${icon('check')}<span>copied</span>`;
        timer = setTimeout(() => {
          copyBtn.classList.remove('copied');
          copyBtn.innerHTML = `${icon('copy')}<span>copy</span>`;
        }, 1600);
      } catch {}
    };
  });

  const maxInlineW = proseEl.clientWidth - 4;
  if (maxInlineW > 0 && (checkInlineKatexAlways || window.innerWidth <= 900)) {
    proseEl.querySelectorAll('.katex').forEach(k => {
      if (k.closest('.katex-display')) return;
      if (k.scrollWidth > maxInlineW) {
        const span = document.createElement('span');
        span.className = 'katex-inline-scroll';
        k.parentNode.insertBefore(span, k);
        span.appendChild(k);
      }
    });
  }

  enhanceAsciiMindMaps(proseEl, lightboxCtrl);

  const imgs = [...proseEl.querySelectorAll('img')];
  const openImgAt = idx => {
    const gallery = imgs.map(im => ({
      src: im.src,
      alt: im.closest('figure')?.dataset.caption || im.alt || im.closest('figure')?.querySelector('figcaption')?.textContent || '',
      sourceEl: im,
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

  const headings = [...proseEl.querySelectorAll('h2, h3')];
  headings.forEach((h, i) => { h.id = `${idPrefix}${i}`; });

  if (needsAsyncHljs) {
    ensureHljs().then(() => {
      if (!proseEl.isConnected || !window.hljs) return;
      proseEl.querySelectorAll('pre code').forEach(c => {
        try { window.hljs.highlightElement(c); } catch {}
      });
    }).catch(() => {});
  }

  return headings;
}

async function renderReader(docId, version, routeOpts = {}) {
  resetReaderOverlay();

  const entry = docMap.get(docId);
  if (!entry) {
    $('#main').innerHTML = `<div class="empty"><h1>讲义不存在</h1><a class="text-button" href="#">返回全部学科</a></div>`;
    setOutline('');
    return;
  }
  const { doc, track, course, subj, index } = entry;
  recordHistory(docId);
  renderNav(subj.id);
  setBreadcrumb(`${course.name} / ${doc.title}`);
  document.title = `${plainTitle(doc.title)} — ${plainTitle(course.name)}`;

  const studioHelpers = { $, esc, icon, joinBase, CFG, setOutline, replayMainFade };
  if (course.courseType === 'english-36' && (doc.status === 'upcoming' || !doc.file)) {
    const studio = await loadAudioStudio();
    if (version !== renderVersion) return;
    studio.renderUpcomingChapter(doc, track, course, subj, studioHelpers);
    return;
  }

  const isEnglishChapter = course.courseType === 'english-36' && !doc.isOverview;
  let studioModPromise = null;
  if (isEnglishChapter) {
    studioModPromise = loadAudioStudio().then(studio => {
      studio.loadChapterVocab(doc, studioHelpers).catch(() => null);
      const earlySeason = course.id?.includes('english-01') ? 's1'
        : course.id?.includes('english-02') ? 's2'
        : course.id?.includes('english-03') ? 's3'
        : course.id?.includes('english-04') ? 'fn'
        : course.id?.includes('english-05') ? 'ah'
        : '';
      studio.loadScenesManifest(studioHelpers, earlySeason).catch(() => ({}));
      if (doc.audioManifest) {
        studio.prefetchAudioManifest(joinBase(CFG.audioBase || '', doc.audioManifest)).catch(() => null);
      }
      return studio;
    });
  }

  $('#main').innerHTML = `<div class="loading">$ rendering markdown &amp; katex…</div>`;

  const mdUrl = joinBase(CFG.contentBase, doc.file);
  const [mdText, , studioMod] = await Promise.all([
    fetchMarkdown(doc),
    ensureMarked(),
    studioModPromise || Promise.resolve(null),
  ]);
  if (version !== renderVersion) return;

  if (/\$|\\\(|\\\[/.test(mdText)) {
    await ensureKatex().catch(() => {});
    if (version !== renderVersion) return;
  }

  const renderedHtml = renderMarkdownWithMath(mdText);

  let prevDoc = index > 0 ? track.docs[index - 1] : null;
  let nextDoc = index < track.docs.length - 1 ? track.docs[index + 1] : null;
  if (course.courseType === 'english-36' && !doc.isOverview) {
    const allStageDocs = course.tracks.filter(t => !t.stageMeta?.isOverview).flatMap(t => t.docs);
    const flatIdx = allStageDocs.findIndex(d => d.id === doc.id);
    if (flatIdx >= 0) {
      prevDoc = flatIdx > 0 ? allStageDocs[flatIdx - 1] : null;
      nextDoc = flatIdx < allStageDocs.length - 1 ? allStageDocs[flatIdx + 1] : null;
    }
  }

  const companion = getCompanionDoc(docId);
  const companionSplitHref = companion ? buildSplitHash(doc.id, companion.doc.id) : buildSplitHash(doc.id, '');
  const companionBadgeLabel = companion
    ? (companion.currentIsPractice ? '对应正课' : `配套${companion.partnerRole}`)
    : '';
  const companionStripHtml = companion
    ? `<div class="companion-strip" role="region" aria-label="配套讲义快捷跳转">
        <div class="companion-strip-info">
          <span class="companion-badge">${esc(companionBadgeLabel)}</span>
          <span class="companion-title">${renderInlineTitle(companion.doc.title)}</span>
        </div>
        <div class="companion-strip-actions">
          <a class="companion-btn is-primary" href="#read/${companion.doc.id}">跳转${esc(companion.partnerRole)}</a>
          <a class="companion-btn" href="${companionSplitHref}">${icon('layout')}同屏对照</a>
        </div>
      </div>`
    : '';
  const companionFooterHtml = companion
    ? `<div class="companion-footer-bar">
        <span class="companion-footer-label">${esc(companionBadgeLabel)}：${renderInlineTitle(companion.doc.title)}</span>
        <div class="companion-strip-actions">
          <a class="companion-btn is-primary" href="#read/${companion.doc.id}">跳转${esc(companion.partnerRole)}</a>
          <a class="companion-btn" href="${companionSplitHref}">${icon('layout')}同屏对照</a>
        </div>
      </div>`
    : '';

  const pdfUrl = doc.pdf ? joinBase(CFG.pdfBase || '', doc.pdf) : '';
  const bannerHtml = (isEnglishChapter && studioMod) ? studioMod.renderChapterBannerHtml(doc, track, course, studioHelpers) : '';
  const backHref = course.courseType === 'english-36'
    ? `#course/${course.id}`
    : `#course/${course.id}?track=${track.id}`;
  const docDone = isDocDone(docId);

  $('#main').innerHTML = `
    <a class="back-link" href="${backHref}">${icon('left')} ${esc(course.name)}${course.courseType === 'english-36' ? '' : ` (${esc(track.name)})`}</a>
    <article class="reader">
      <h1>${renderInlineTitle(doc.title)}</h1>
      <div class="article-meta">
        <span>${esc(subj.label)} · ${esc(track.name)}</span>
        ${currentEdition === 'tikz' ? '<span class="edition-pill">TikZ</span>' : ''}
        <span>${doc.isAux ? esc(doc.num) : `#${esc(doc.num)}`}</span>
        <span>${doc.minutes} min read</span>
        <div class="reader-controls">
          ${pdfUrl && !isEnglishChapter ? `<a class="reader-btn eng-pdf-btn" href="${esc(pdfUrl)}" target="_blank" rel="noopener">PDF</a><a class="reader-btn eng-pdf-btn" href="${esc(pdfUrl)}" download>↓ PDF</a>` : ''}
          <button type="button" class="reader-btn ${docDone ? 'active' : ''}" id="btn-done" aria-pressed="${docDone}" title="标记本章阅读完成">${docDone ? `${icon('check')}已读` : '标记已读'}</button>
          <button type="button" class="reader-btn" id="btn-font" title="循环切换字号">A+</button>
          <button type="button" class="reader-btn" id="btn-serif" title="切换衬线字体">衬线</button>
          <button type="button" class="reader-btn" id="btn-width" title="切换宽窄版面">宽栏</button>
          <button type="button" class="reader-btn" id="btn-split" title="双讲义分屏对照">${icon('layout')}分屏</button>
          <a class="reader-btn" href="${esc(mdUrl)}" target="_blank" rel="noopener">raw.md</a>
        </div>
      </div>
      ${companionStripHtml}
      ${bannerHtml}
      ${isEnglishChapter ? '<div id="audio-studio-root"></div><div id="eng-mod-bar-mount"></div>' : ''}
      <div id="ex-reader-bar-mount"></div>
      <div class="reader-exercise-mount" id="reader-exercise-mount" hidden></div>
      <div class="prose" id="prose">${renderedHtml}</div>
      ${isEnglishChapter ? '<div id="eng-mod-nav-mount"></div>' : ''}
      ${companionFooterHtml}
      <nav class="chapter-nav" aria-label="章节切换">
        ${prevDoc ? `<a href="#read/${prevDoc.id}"><small>prev</small><strong>${renderInlineTitle(prevDoc.title)}</strong></a>` : '<span></span>'}
        ${nextDoc ? `<a class="next" href="#read/${nextDoc.id}"><small>next</small><strong>${renderInlineTitle(nextDoc.title)}</strong></a>` : '<span></span>'}
      </nav>
    </article>
  `;

  $('#btn-split')?.addEventListener('click', () => {
    location.hash = companionSplitHref;
  });

  const doneBtn = $('#btn-done');
  const syncDoneBtn = next => {
    if (!doneBtn) return;
    doneBtn.classList.toggle('active', next);
    doneBtn.setAttribute('aria-pressed', String(next));
    doneBtn.innerHTML = next ? `${icon('check')}已读` : '标记已读';
  };
  doneBtn?.addEventListener('click', () => syncDoneBtn(toggleDocDone(docId, {
    title: plainTitle(doc.title),
    sub: `${course.name} · ${track.name}`,
  })));

  let englishSyncProseFromAudio = null;
  if (isEnglishChapter && studioMod) {
    let switchTabFn = null;
    const proseEl = $('#prose');
    studioMod.loadChapterVocab(doc, studioHelpers).then(vocabIdx => {
      if (vocabIdx && proseEl && proseEl.isConnected) {
        studioMod.applyProseVocabHighlights(proseEl, vocabIdx);
      }
    });
    studioMod.mountAudioStudio($('#audio-studio-root'), doc, track, course, {
      ...studioHelpers,
      onTabChange: tabId => englishSyncProseFromAudio?.(tabId),
    }).then(api => {
      switchTabFn = api?.selectTab || null;
    });
    studioMod.bindChapterBannerEvents($('#main'), tab => {
      switchTabFn?.(tab);
      englishSyncProseFromAudio?.(tab);
    });
  }

  // Reader typography & width toggles (coordinated via addEventListener so fx-suite won't clobber)
  const rootEl = document.documentElement;
  const syncWideAttrs = on => {
    if (on) { rootEl.dataset.wide = '1'; rootEl.dataset.width = 'wide'; }
    else { delete rootEl.dataset.wide; delete rootEl.dataset.width; }
    try {
      localStorage.setItem('terminal-wide', on ? '1' : '0');
      localStorage.setItem('terminal-width', on ? 'wide' : '');
    } catch {}
  };
  const fontBtn = $('#btn-font');
  if (fontBtn) {
    fontBtn.dataset.boundBy = 'app';
    const syncFontBtn = () => {
      const idx = getFontTierIdx();
      fontBtn.textContent = `A${['-', '', '+', '++', '+++'][idx] || '+'}`;
      fontBtn.classList.toggle('active', idx > 1);
    };
    syncFontBtn();
    fontBtn.addEventListener('click', () => {
      if (fontBtn.dataset.fxTierHandled === '1') return;
      setFontTierIdx((getFontTierIdx() + 1) % FONT_TIERS.length);
      syncFontBtn();
    });
  }
  const widthBtn = $('#btn-width');
  if (widthBtn) {
    widthBtn.dataset.boundBy = 'app';
    const initWide = rootEl.dataset.wide === '1' || rootEl.dataset.width === 'wide';
    widthBtn.classList.toggle('active', initWide);
    widthBtn.setAttribute('aria-pressed', String(initWide));
    widthBtn.addEventListener('click', () => {
      if (widthBtn.dataset.fxHandled === '1') return;
      const next = !(rootEl.dataset.wide === '1' || rootEl.dataset.width === 'wide');
      syncWideAttrs(next);
      widthBtn.classList.toggle('active', next);
      widthBtn.setAttribute('aria-pressed', String(next));
    });
  }
  const serifBtn = $('#btn-serif');
  if (serifBtn) {
    serifBtn.dataset.boundBy = 'app';
    const initSerif = rootEl.dataset.serif === '1' || rootEl.dataset.serif === 'on';
    serifBtn.classList.toggle('active', initSerif);
    serifBtn.setAttribute('aria-pressed', String(initSerif));
    serifBtn.addEventListener('click', () => {
      if (serifBtn.dataset.fxHandled === '1') return;
      const next = !(rootEl.dataset.serif === '1' || rootEl.dataset.serif === 'on');
      if (next) rootEl.dataset.serif = '1'; else delete rootEl.dataset.serif;
      try { localStorage.setItem('terminal-serif', next ? '1' : '0'); } catch {}
      serifBtn.classList.toggle('active', next);
      serifBtn.setAttribute('aria-pressed', String(next));
    });
  }

  // Code blocks, inline KaTeX overflow wrapping, Lightbox gallery, Outline headings
  const allHeadings = enhanceProse($('#prose'), { idPrefix: 'sec-', checkInlineKatexAlways: false });

  let activeHeadings = allHeadings;
  let tocLinks = [];
  let mobileLinks = [];
  let tocIO = null;

  function setActiveTocIdx(activeIdx) {
    tocLinks.forEach((a, i) => a.classList.toggle('active', i === activeIdx));
    mobileLinks.forEach((a, i) => a.classList.toggle('active', i === activeIdx));
  }

  function rebuildTocForHeadings(targetHeadings) {
    if (tocIO) { tocIO.disconnect(); tocIO = null; }
    activeHeadings = targetHeadings;
    if (!targetHeadings.length) {
      setOutline('');
      if (mobileReaderBar) mobileReaderBar.hidden = true;
      tocLinks = [];
      mobileLinks = [];
      return;
    }
    const tocMarkup = targetHeadings.map(h => {
      const sid = h.id || '';
      return `<a href="#${sid}" class="${h.tagName === 'H3' ? 'toc-h3' : ''}" data-sec-id="${sid}">${headingTocHtml(h)}</a>`;
    }).join('');
    setOutline(tocMarkup);
    if (mobileTocList) mobileTocList.innerHTML = tocMarkup;
    if (mobileReaderBar) mobileReaderBar.hidden = false;

    const bindTocClicks = (container, closeAfter) => {
      if (!container) return;
      container.querySelectorAll('a').forEach(a => {
        a.onclick = e => {
          e.preventDefault();
          if (closeAfter) closeMobileToc();
          const target = document.getElementById(a.dataset.secId);
          const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        };
      });
    };
    bindTocClicks($('#toc'), false);
    bindTocClicks(mobileTocList, true);
    tocLinks = [...($('#toc')?.querySelectorAll('a') || [])];
    mobileLinks = mobileTocList ? [...mobileTocList.querySelectorAll('a')] : [];

    if ('IntersectionObserver' in window && targetHeadings.length) {
      const idxByEl = new Map(targetHeadings.map((h, i) => [h, i]));
      let currentActive = 0;
      setActiveTocIdx(0);
      tocIO = new IntersectionObserver(entries => {
        let bestAbove = -1;
        for (const ent of entries) {
          if (ent.isIntersecting) {
            const idx = idxByEl.get(ent.target);
            if (idx !== undefined && (bestAbove < 0 || idx < bestAbove)) bestAbove = idx;
          }
        }
        if (bestAbove >= 0) {
          currentActive = bestAbove;
          setActiveTocIdx(currentActive);
        } else {
          for (let i = targetHeadings.length - 1; i >= 0; i--) {
            if (targetHeadings[i].getBoundingClientRect().top <= 120) {
              if (i !== currentActive) {
                currentActive = i;
                setActiveTocIdx(currentActive);
              }
              break;
            }
          }
        }
      }, { rootMargin: '-64px 0px -70% 0px', threshold: 0 });
      targetHeadings.forEach(h => tocIO.observe(h));
    }
  }

  // Native In-Place Exercise Mode (Slides + Q/A Split + Lecture-Split launch)
  const extractedExercises = extractExercisesFromProse($('#prose'));
  let readerSlidesActive = false;

  const syncReaderQueryState = (deckState = null) => {
    const h = location.hash || '';
    if (!h.startsWith('#read/')) return;
    const [basePath, qs = ''] = h.slice(1).split('?');
    const params = new URLSearchParams(qs);
    if (deckState) {
      params.set('view', 'slides');
      params.set('deck', deckState.deckLayout);
      params.set('q', String(deckState.qIndex + 1));
      if (deckState.filter !== 'all') params.set('filter', deckState.filter);
      else params.delete('filter');
    } else {
      params.delete('view');
      params.delete('mode');
      params.delete('layout');
      params.delete('deck');
      params.delete('q');
      params.delete('filter');
    }
    const nextQs = params.toString();
    const nextHash = `#${basePath}${nextQs ? '?' + nextQs : ''}`;
    if (location.hash !== nextHash) {
      history.replaceState(null, '', location.pathname + location.search + nextHash);
    }
  };

  let enterReaderSlides = null;
  let exitReaderSlides = null;

  if (extractedExercises.items.length > 0) {
    loadCssOnce(`./exercise-mode.css?v=${ASSET_VER}`);
    const proseEl = $('#prose');
    const readerEl = document.querySelector('article.reader');
    const barMount = $('#ex-reader-bar-mount');
    const exMount = $('#reader-exercise-mount');
    const controlsEl = document.querySelector('.reader-controls');
    const splitBtnEl = $('#btn-split');
    const { all: exAll, example: exEx, guided: exGd, homework: exHw } = extractedExercises.counts;
    const breakdown = [exEx ? `例题 ${exEx}` : '', exGd ? `引导 ${exGd}` : '', exHw ? `课后 ${exHw}` : ''].filter(Boolean).join(' · ');
    const mainRefDocId = (companion && companion.currentIsPractice) ? companion.doc.id : docId;

    const openSplitWithLecture = (opts = {}) => {
      const targetQ = Number.isFinite(opts.qIndex) ? opts.qIndex + 1 : 1;
      const qp = new URLSearchParams();
      qp.set('right', 'slides');
      if (targetQ > 1) qp.set('rq', String(targetQ));
      if (opts.filter && opts.filter !== 'all') qp.set('rf', opts.filter);
      location.hash = `#split/${mainRefDocId}/${docId}?${qp.toString()}`;
    };

    const syncModeChrome = () => {
      const btnEx = $('#btn-exercise');
      if (btnEx) {
        btnEx.classList.toggle('active', readerSlidesActive);
        btnEx.setAttribute('aria-pressed', String(readerSlidesActive));
      }
      if (barMount) {
        barMount.querySelector('[data-reader-view="prose"]')?.classList.toggle('active', !readerSlidesActive);
        barMount.querySelector('[data-reader-view="slides"]')?.classList.toggle('active', readerSlidesActive);
      }
      if (readerEl && !readerSlidesActive) {
        readerEl.classList.remove('is-qa-wide');
      }
    };

    if (barMount) {
      barMount.innerHTML = `
        <div class="ex-reader-bar" role="region" aria-label="阅读与刷题视图切换">
          <div class="ex-reader-tabs" role="tablist">
            <button type="button" role="tab" class="ex-reader-tab active" data-reader-view="prose">${exIcon('book')}<span>讲义正文</span></button>
            <button type="button" role="tab" class="ex-reader-tab" data-reader-view="slides">${exIcon('slides')}<span>习题 Slides (${exAll})</span></button>
            <button type="button" class="ex-reader-tab" data-reader-view="split-lecture" title="左栏讲义正文、右栏习题 Slides 同屏对照">${exIcon('splitLecture')}<span>讲义 + Slides 分屏</span></button>
          </div>
          <span class="ex-reader-meta-note">${esc(breakdown)}</span>
        </div>
      `;
      barMount.querySelector('[data-reader-view="prose"]')?.addEventListener('click', () => exitReaderSlides?.());
      barMount.querySelector('[data-reader-view="slides"]')?.addEventListener('click', () => enterReaderSlides?.());
      barMount.querySelector('[data-reader-view="split-lecture"]')?.addEventListener('click', () => {
        openSplitWithLecture(activeReaderDeck ? activeReaderDeck.getState() : {});
      });
    }

    if (controlsEl) {
      const exBtn = document.createElement('button');
      exBtn.type = 'button';
      exBtn.className = 'reader-btn is-exercise';
      exBtn.id = 'btn-exercise';
      exBtn.title = `切换习题 Slides（${breakdown}）`;
      exBtn.innerHTML = `${exIcon('slides')}<span>Slides (${exAll})</span>`;
      exBtn.addEventListener('click', () => {
        if (readerSlidesActive) exitReaderSlides?.();
        else enterReaderSlides?.();
      });
      if (splitBtnEl && splitBtnEl.parentNode === controlsEl) {
        controlsEl.insertBefore(exBtn, splitBtnEl);
      } else {
        controlsEl.appendChild(exBtn);
      }
    }

    exitReaderSlides = ({ scrollToEl = null } = {}) => {
      if (!readerSlidesActive) return;
      readerSlidesActive = false;
      activeReaderDeck?.destroy?.();
      activeReaderDeck = null;
      exitReaderSlidesFn = null;
      if (exMount) exMount.hidden = true;
      if (proseEl) proseEl.hidden = false;
      syncModeChrome();
      syncReaderQueryState(null);
      rebuildTocForHeadings(allHeadings);
      if (scrollToEl && scrollToEl.isConnected) {
        proseEl?.querySelectorAll('.ex-ref-highlight').forEach(el => el.classList.remove('ex-ref-highlight'));
        scrollToEl.classList.add('ex-ref-highlight');
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        scrollToEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      } else {
        updateScrollState();
      }
    };

    enterReaderSlides = (opts = {}) => {
      if (!exMount || !proseEl) return;
      if (activeReaderDeck) {
        activeReaderDeck.destroy();
        activeReaderDeck = null;
      }
      readerSlidesActive = true;
      proseEl.hidden = true;
      exMount.hidden = false;
      exitReaderSlidesFn = () => exitReaderSlides();

      activeReaderDeck = createInlineExerciseDeck(exMount, {
        docId,
        extracted: extractedExercises,
        initialFilter: opts.filter || 'all',
        initialDeckLayout: opts.deckLayout,
        initialQIndex: Number.isFinite(opts.qIndex) ? opts.qIndex : 0,
        initialSide: opts.side || 'question',
        compact: false,
        esc,
        lightboxCtrl,
        onTocSync: (tocMarkup, bindFn) => {
          if (tocIO) { tocIO.disconnect(); tocIO = null; }
          if (!tocMarkup) {
            setOutline('');
            if (mobileReaderBar) mobileReaderBar.hidden = true;
            return;
          }
          setOutline(tocMarkup);
          if (mobileTocList) mobileTocList.innerHTML = tocMarkup;
          if (mobileReaderBar) mobileReaderBar.hidden = false;
          bindFn($('#toc'));
          bindFn(mobileTocList);
          mobileTocList?.querySelectorAll('a').forEach(a => {
            a.addEventListener('click', closeMobileToc);
          });
        },
        onProgress: pct => {
          const prog = $('#read-progress');
          if (prog) prog.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
        },
        onStateChange: st => {
          if (readerEl) readerEl.classList.toggle('is-qa-wide', st.deckLayout === 'qa-split');
          syncReaderQueryState(st);
        },
        onLocateInProse: item => {
          exitReaderSlides({ scrollToEl: item?.sourceEl || null });
        },
        onOpenSplitLecture: st => openSplitWithLecture(st),
      });
      syncModeChrome();
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      (barMount || exMount).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    };

    injectProseExerciseEntry(proseEl, extractedExercises, {
      inSplitPane: false,
      onOpenSlides: opts => enterReaderSlides(opts),
      onOpenQaSplit: opts => enterReaderSlides({ ...opts, deckLayout: 'qa-split' }),
      onOpenSplitWithLecture: opts => openSplitWithLecture(opts),
    });

    if (routeOpts.view === 'slides' || routeOpts.mode === 'exercise') {
      enterReaderSlides({
        filter: routeOpts.filter || 'all',
        deckLayout: routeOpts.deck || (routeOpts.layout === 'split' ? 'qa-split' : undefined),
        qIndex: routeOpts.qIndex,
      });
    }
  }

  // Compact 5-Tab Modular Split for Academic English Chapters (with Full-Chapter toggle)
  if (isEnglishChapter) {
    const proseEl = $('#prose');
    const barMount = $('#eng-mod-bar-mount');
    const navMount = $('#eng-mod-nav-mount');
    const children = [...proseEl.children];
    const h2Blocks = [];
    let leadNodes = [];
    let curBlock = null;
    for (const node of children) {
      if (node.tagName === 'H2') {
        curBlock = { title: node.textContent || '', nodes: [node] };
        h2Blocks.push(curBlock);
      } else if (curBlock) {
        curBlock.nodes.push(node);
      } else {
        leadNodes.push(node);
      }
    }

    const hasLegacyParts = h2Blocks.some(b => /part\s*[1-8]/i.test(b.title));
    if (!hasLegacyParts) {
      proseEl.classList.add('is-afterclass-notes');
      if (barMount) barMount.innerHTML = '';
      if (navMount) navMount.innerHTML = '';
      rebuildTocForHeadings(allHeadings);
    } else if (h2Blocks.length >= 4 && barMount) {
      const classifyMod = title => {
        const t = title.toLowerCase();
        if (/part\s*3|shadowing|影子跟读/.test(t)) return 1;
        if (/part\s*4|scene dialogue|五幕连续剧|三幕连续剧|三幕剧|高张力三幕剧|绑定场景对话/.test(t)) return 2;
        if (/part\s*5|part\s*6|functional|drills|mind-map|cue-card|句型|思维导图/.test(t)) return 3;
        if (/part\s*7|part\s*8|q&a|rubric|盲盒|评估量表/.test(t)) return 4;
        return 0;
      };
      const mods = [
        { id: 'intro_read', label: '🎬 导览与精读', audioTab: 'readings', nodes: [...leadNodes] },
        { id: 'shadowing', label: '🎙️ 跟读实验室', audioTab: 'shadowing', nodes: [] },
        { id: 'dialogue', label: '🎭 连续剧正片', audioTab: 'dialogue', nodes: [] },
        { id: 'drills_task', label: '⚡ 句型与实战', audioTab: 'drills', nodes: [] },
        { id: 'qa_rubric', label: '🎲 盲盒与复盘', audioTab: 'qa_box', nodes: [] },
      ];
      h2Blocks.forEach(blk => {
        const idx = classifyMod(blk.title);
        mods[idx].nodes.push(...blk.nodes);
      });
      // Strip trailing standalone <hr> inside each module for clean cards
      mods.forEach(m => {
        while (m.nodes.length && m.nodes[m.nodes.length - 1].tagName === 'HR') {
          const hr = m.nodes.pop();
          hr.hidden = true;
        }
      });

      const activeMods = mods.filter(m => m.nodes.length > 0);
      if (activeMods.length >= 2) {
      let activeModIdx = 0;
      let expandAll = false;

      const applyModView = ({ syncStudio = false, scrollTop = false } = {}) => {
        if (expandAll) {
          children.forEach(el => { el.hidden = false; });
          rebuildTocForHeadings(allHeadings);
        } else {
          const curMod = activeMods[activeModIdx];
          const visSet = new Set(curMod.nodes);
          children.forEach(el => { el.hidden = !visSet.has(el); });
          const visHeads = allHeadings.filter(h => visSet.has(h));
          rebuildTocForHeadings(visHeads);
          if (syncStudio && curMod.audioTab) {
            const studioBtn = document.querySelector(`.studio-tab[data-tab="${curMod.audioTab}"]`);
            if (studioBtn && !studioBtn.disabled) studioBtn.click();
          }
        }
        barMount.innerHTML = `
          <div class="eng-mod-bar" role="tablist" aria-label="本讲模块导航">
            <div class="eng-mod-tabs">
              ${activeMods.map((m, i) => `
                <button type="button" role="tab" class="eng-mod-tab ${!expandAll && i === activeModIdx ? 'active' : ''}" data-midx="${i}" aria-selected="${!expandAll && i === activeModIdx}">
                  ${esc(m.label)}
                </button>`).join('')}
            </div>
            <button type="button" class="eng-mod-expand ${expandAll ? 'active' : ''}" id="eng-mod-expand-btn" title="展开整章全部文本">
              ${expandAll ? '📑 收起为 5 模块' : '📄 全章展开'}
            </button>
          </div>`;

        if (navMount) {
          if (expandAll) {
            navMount.innerHTML = '';
          } else {
            const prevM = activeModIdx > 0 ? activeMods[activeModIdx - 1] : null;
            const nextM = activeModIdx < activeMods.length - 1 ? activeMods[activeModIdx + 1] : null;
            navMount.innerHTML = `
              <div class="eng-mod-nav">
                ${prevM ? `<button type="button" class="eng-mod-step" data-step="${activeModIdx - 1}">← 上一模块：${esc(prevM.label)}</button>` : '<span></span>'}
                ${nextM ? `<button type="button" class="eng-mod-step next" data-step="${activeModIdx + 1}">下一模块：${esc(nextM.label)} →</button>` : '<span></span>'}
              </div>`;
            navMount.querySelectorAll('.eng-mod-step').forEach(btn => {
              btn.onclick = () => {
                activeModIdx = Number(btn.dataset.step);
                applyModView({ syncStudio: true, scrollTop: true });
              };
            });
          }
        }

        barMount.querySelectorAll('.eng-mod-tab').forEach(btn => {
          btn.onclick = () => {
            expandAll = false;
            activeModIdx = Number(btn.dataset.midx);
            applyModView({ syncStudio: true, scrollTop: false });
          };
        });
        barMount.querySelector('#eng-mod-expand-btn')?.addEventListener('click', () => {
          expandAll = !expandAll;
          applyModView({ syncStudio: false, scrollTop: false });
        });

        if (scrollTop) {
          const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
          barMount.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        }
      };

      englishSyncProseFromAudio = audioTab => {
        if (expandAll) return;
        const map = {
          episode_intro: 'intro_read',
          readings: 'intro_read',
          shadowing: 'shadowing',
          dialogue: 'dialogue',
          drills: 'drills_task',
          qa_box: 'qa_rubric',
          episode_outro: 'qa_rubric',
        };
        const targetId = map[audioTab];
        const found = activeMods.findIndex(m => m.id === targetId);
        if (found >= 0 && found !== activeModIdx) {
          activeModIdx = found;
          applyModView({ syncStudio: false, scrollTop: false });
        }
      };

      applyModView({ syncStudio: false, scrollTop: false });
      } else {
        rebuildTocForHeadings(allHeadings);
      }
    } else {
      rebuildTocForHeadings(allHeadings);
    }
  } else {
    if (!readerSlidesActive) rebuildTocForHeadings(allHeadings);
  }

  let lastScrollY = window.scrollY;
  let scrollRaf = 0;
  let restoreDismissed = false;
  const updateScrollState = () => {
    scrollRaf = 0;
    if (readerSlidesActive) return;
    const docEl = document.documentElement;
    const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
    const curY = window.scrollY;
    const pct = Math.min(100, Math.max(0, (curY / maxScroll) * 100));
    const prog = $('#read-progress');
    if (prog) prog.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;

    saveScrollProgress(docId, curY, pct, {
      title: plainTitle(doc.title),
      sub: `${course.name} · ${track.name}`,
    });
    if (!doc.isAux && pct >= 85 && markDocDone(docId, {
      title: plainTitle(doc.title),
      sub: `${course.name} · ${track.name}`,
    })) {
      syncDoneBtn(true);
    }

    if (mobileReaderBar && !mobileReaderBar.hidden) {
      const delta = curY - lastScrollY;
      if (curY > 140 && delta > 14 && pct < 96) {
        mobileReaderBar.classList.add('is-scroll-hidden');
        lastScrollY = curY;
      } else if (curY < 80 || delta < -10 || pct >= 96) {
        mobileReaderBar.classList.remove('is-scroll-hidden');
        lastScrollY = curY;
      }
    } else {
      lastScrollY = curY;
    }
  };
  const onScroll = () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollState);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  updateScrollState();
  const tmCleanup = window.TailMemory?.bindReader?.({
    id: docId,
    title: plainTitle(doc.title),
    sub: `${course.name} · ${track.name}`,
    href: `/lectures/#read/${docId}`,
    proseEl: $('#prose'),
    toolsEl: document.querySelector('.reader-controls'),
    manageDoneBtn: false,
    manageResumePill: true,
    autoDonePct: 0,
  });
  let headerCleanup = null;
  const readerH1 = document.querySelector('article.reader h1');
  if (readerH1) {
    const bindHdr = () => { headerCleanup = window.ZjfMotion?.bindScrollHeaderTitle?.(readerH1) || null; };
    if (window.ZjfMotion) bindHdr();
    else window.addEventListener('zjf:motion-ready', bindHdr, { once: true });
  }
  scrollCleanup = () => {
    window.removeEventListener('scroll', onScroll);
    if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
    if (tocIO) { tocIO.disconnect(); tocIO = null; }
    if (tmCleanup) tmCleanup();
    if (headerCleanup) headerCleanup();
  };
  startReadingTimer(doc.minutes || 10);
  const usedReaderFlip = window.ZjfMotion?.animateNavTarget?.({
    containerEl: $('#main'),
    headerEl: $('article.reader'),
    titleEl: readerH1,
    bodyEl: $('#prose'),
    targetId: docId,
  });
  if (!usedReaderFlip) replayMainFade();

  if (nextDoc && nextDoc.file) {
    const idlePrefetch = typeof requestIdleCallback === 'function'
      ? fn => requestIdleCallback(fn, { timeout: 2500 })
      : fn => setTimeout(fn, 1500);
    idlePrefetch(() => {
      if (version !== renderVersion) return;
      prefetchEntry(nextDoc.id);
    });
  }
}

const FONT_TIERS = ['sm', 'md', 'lg', 'xl', 'xxl'];
function getFontTierIdx() {
  const cur = document.documentElement.dataset.fontTier;
  const idx = FONT_TIERS.indexOf(cur);
  if (idx >= 0) return idx;
  return document.documentElement.dataset.font === 'large' ? 2 : 1;
}
function setFontTierIdx(idx) {
  const clamped = Math.max(0, Math.min(FONT_TIERS.length - 1, idx));
  const tier = FONT_TIERS[clamped];
  document.documentElement.dataset.fontTier = tier;
  try { localStorage.setItem('terminal-font-tier', tier); } catch {}
  return clamped;
}

function setSplitRatio(pct, persist = true) {
  const clamped = Math.max(25, Math.min(75, Math.round(pct * 10) / 10));
  splitState.ratio = clamped;
  const panes = $('#split-panes');
  if (panes) panes.style.setProperty('--split-left', `${clamped}%`);
  if (persist) {
    try { localStorage.setItem(SPLIT_RATIO_KEY, String(clamped)); } catch {}
  }
}

function getPaneRoleLabel(side, docId) {
  const sideLabel = side === 'left' ? '左' : '右';
  const entry = docId ? docMap.get(docId) : null;
  if (!entry) return sideLabel;
  const partnerTrack = getCompanionTrack(entry.course, entry.track);
  if (!partnerTrack) return sideLabel;
  return isPracticeTrackName(entry.track.name) ? getPracticeKind(entry.track.name) : '正课';
}

function navigatePaneChapter(side, newDocId) {
  if (!docMap.has(newDocId)) return;
  const leftEntry = splitState.leftId ? docMap.get(splitState.leftId) : null;
  const rightEntry = splitState.rightId ? docMap.get(splitState.rightId) : null;
  const wasPaired = areCompanionEntries(leftEntry, rightEntry);

  let nextLeft = side === 'left' ? newDocId : splitState.leftId;
  let nextRight = side === 'right' ? newDocId : splitState.rightId;
  if (wasPaired && splitState.syncChapters) {
    const newComp = getCompanionDoc(newDocId);
    if (newComp && newComp.exact) {
      if (side === 'left') nextRight = newComp.doc.id;
      else nextLeft = newComp.doc.id;
    }
  }
  location.hash = buildSplitHash(nextLeft, nextRight, splitState.paneViews);
}

function updateSplitToolbar() {
  const leftEntry = splitState.leftId ? docMap.get(splitState.leftId) : null;
  const rightEntry = splitState.rightId ? docMap.get(splitState.rightId) : null;
  const paired = areCompanionEntries(leftEntry, rightEntry);
  const isLectureSlidesSplit = (splitState.paneViews.left === 'slides') !== (splitState.paneViews.right === 'slides');

  const badge = $('#split-mode-badge');
  if (badge) {
    if (isLectureSlidesSplit) {
      badge.textContent = splitState.paneViews.right === 'slides' ? '讲义 ⇄ Slides' : 'Slides ⇄ 讲义';
      badge.classList.add('is-paired');
    } else if (paired) {
      const lr = getPaneRoleLabel('left', splitState.leftId);
      const rr = getPaneRoleLabel('right', splitState.rightId);
      badge.textContent = `${lr} ⇄ ${rr}`;
      badge.classList.add('is-paired');
    } else {
      badge.textContent = '双讲义分屏';
      badge.classList.remove('is-paired');
    }
  }

  const syncBtn = $('#split-sync-btn');
  if (syncBtn) {
    syncBtn.hidden = !paired;
    syncBtn.classList.toggle('active', splitState.syncChapters);
    syncBtn.setAttribute('aria-pressed', String(splitState.syncChapters));
  }

  const decBtn = $('#split-font-dec');
  const incBtn = $('#split-font-inc');
  const tierIdx = getFontTierIdx();
  if (decBtn) decBtn.disabled = tierIdx === 0;
  if (incBtn) incBtn.disabled = tierIdx === FONT_TIERS.length - 1;

  const serifBtn = $('#split-serif-btn');
  if (serifBtn) {
    const isSerif = document.documentElement.dataset.serif === '1' || document.documentElement.dataset.serif === 'on';
    serifBtn.classList.toggle('active', isSerif);
    serifBtn.setAttribute('aria-pressed', String(isSerif));
  }

  const ws = $('#split-workspace');
  if (ws) ws.dataset.mobileView = splitState.mobileView;
  document.querySelectorAll('.split-mobile-tab').forEach(btn => {
    const mv = btn.dataset.mview;
    const active = mv === splitState.mobileView;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
    if (mv === 'left') {
      btn.textContent = leftEntry ? `左 · ${getPaneRoleLabel('left', splitState.leftId)}` : '左栏';
    } else if (mv === 'right') {
      btn.textContent = rightEntry ? `右 · ${getPaneRoleLabel('right', splitState.rightId)}` : '右栏';
    }
  });

  ['left', 'right'].forEach(side => {
    $(`#split-pane-${side}`)?.classList.toggle('is-focused', splitState.activePane === side);
  });
}

function mountSplitViewSeg(side) {
  const headEl = $(`#split-head-${side}`);
  const headActions = headEl?.querySelector('.split-pane-actions');
  const paneExercises = splitState.paneExtracted[side];
  const applyPaneView = splitState.paneApplyView[side];
  if (!headActions || !paneExercises?.items?.length || !applyPaneView) return;
  headActions.querySelectorAll('.split-view-seg').forEach(el => el.remove());

  const { all: pAll, example: pEx, guided: pGd, homework: pHw } = paneExercises.counts;
  const pBreakdown = [pEx ? `例题 ${pEx}` : '', pGd ? `引导 ${pGd}` : '', pHw ? `课后 ${pHw}` : ''].filter(Boolean).join(' · ');
  const curView = splitState.paneViews[side] === 'slides' ? 'slides' : 'prose';

  const seg = document.createElement('div');
  seg.className = 'split-view-seg';
  seg.setAttribute('role', 'tablist');
  seg.setAttribute('aria-label', '栏内阅读与 Slides 切换');
  seg.innerHTML = `
    <button type="button" role="tab" class="split-view-btn ${curView === 'prose' ? 'active' : ''}" data-pane-view="prose" aria-selected="${curView === 'prose'}" title="讲义正文">正文</button>
    <button type="button" role="tab" class="split-view-btn ${curView === 'slides' ? 'active' : ''}" data-pane-view="slides" aria-selected="${curView === 'slides'}" title="习题 Slides（${esc(pBreakdown)}）">Slides (${pAll})</button>
  `;
  seg.querySelectorAll('.split-view-btn').forEach(btn => {
    btn.addEventListener('click', () => applyPaneView(btn.dataset.paneView, btn.dataset.paneView === 'slides' ? { deckLayout: 'slides' } : {}));
  });
  const tocBtn = headActions.querySelector('.split-toc-btn');
  if (tocBtn) headActions.insertBefore(seg, tocBtn);
  else headActions.prepend(seg);
}

function renderSplitPaneHeader(side, docId) {
  const headEl = $(`#split-head-${side}`);
  if (!headEl) return;
  const entry = docId ? docMap.get(docId) : null;
  const oppSide = side === 'left' ? 'right' : 'left';
  const oppId = splitState[oppSide + 'Id'];
  const roleLabel = getPaneRoleLabel(side, docId);
  const isPractice = entry && isPracticeTrackName(entry.track.name);

  if (!entry) {
    headEl.innerHTML = `
      <span class="split-role-tag">${esc(roleLabel)}</span>
      <span class="split-head-empty">未选择讲义</span>
      <div class="split-pane-actions">
        <button type="button" class="split-pane-btn" data-action="pick">🔍 搜索讲义</button>
        ${oppId ? `<button type="button" class="split-pane-btn" data-action="close" title="关闭此分栏">×</button>` : ''}
      </div>
    `;
    headEl.querySelector('[data-action="pick"]')?.addEventListener('click', () => openCmd({ targetPane: side }));
    headEl.querySelector('[data-action="close"]')?.addEventListener('click', () => {
      location.hash = `#read/${oppId}`;
    });
    return;
  }

  const comp = getCompanionDoc(docId);
  const showPairOpp = Boolean(comp && comp.doc.id !== oppId);
  const optionsHtml = entry.track.docs.map(d => {
    const prefix = d.isAux ? d.num : `#${d.num}`;
    return `<option value="${esc(d.id)}" ${d.id === docId ? 'selected' : ''}>${esc(prefix)} · ${esc(plainTitle(d.title))}</option>`;
  }).join('');

  headEl.innerHTML = `
    <span class="split-role-tag ${isPractice ? 'is-practice' : 'is-main'}">${esc(roleLabel)}</span>
    <a class="split-course-pill" href="#course/${entry.course.id}?track=${entry.track.id}" title="${esc(entry.course.name)} (${esc(entry.track.name)})">${esc(entry.course.name)}</a>
    <select class="split-chap-select" aria-label="${side === 'left' ? '左栏' : '右栏'}章节选择">${optionsHtml}</select>
    <div class="split-pane-actions">
      ${showPairOpp ? `<button type="button" class="split-pane-btn is-accent" data-action="pair-opp" title="在另一栏打开对应${esc(comp.partnerRole)}">⇄ 对照${esc(comp.partnerRole)}</button>` : ''}
      <button type="button" class="split-pane-btn split-toc-btn" data-action="toc" aria-expanded="false" title="本讲目录">目录</button>
      <button type="button" class="split-pane-btn" data-action="pick" title="更换本栏讲义">换讲义</button>
      <a class="split-pane-btn" href="#read/${docId}" title="在单栏阅读此讲义">单栏</a>
      <button type="button" class="split-pane-btn" data-action="close" title="关闭本栏">×</button>
    </div>
  `;

  headEl.querySelector('.split-chap-select')?.addEventListener('change', e => {
    navigatePaneChapter(side, e.target.value);
  });
  headEl.querySelector('[data-action="pair-opp"]')?.addEventListener('click', () => {
    if (!comp) return;
    const nextLeft = side === 'left' ? docId : comp.doc.id;
    const nextRight = side === 'right' ? docId : comp.doc.id;
    location.hash = buildSplitHash(nextLeft, nextRight);
  });
  headEl.querySelector('[data-action="toc"]')?.addEventListener('click', e => {
    e.stopPropagation();
    const pop = $(`#split-toc-${side}`);
    const btn = e.currentTarget;
    if (!pop) return;
    const willOpen = pop.hidden;
    closeAllSplitTocs();
    pop.hidden = !willOpen;
    btn.setAttribute('aria-expanded', String(willOpen));
  });
  headEl.querySelector('[data-action="pick"]')?.addEventListener('click', () => openCmd({ targetPane: side }));
  headEl.querySelector('[data-action="close"]')?.addEventListener('click', () => {
    if (oppId) location.hash = `#read/${oppId}`;
    else location.hash = '#';
  });

  if (splitState.renderedIds[side] === docId) {
    mountSplitViewSeg(side);
  }
}

function renderSplitEmptyPicker(side) {
  const scrollEl = $(`#split-scroll-${side}`);
  if (!scrollEl) return;
  const oppSide = side === 'left' ? 'right' : 'left';
  const oppId = splitState[oppSide + 'Id'];
  const oppEntry = oppId ? docMap.get(oppId) : null;
  const oppComp = oppId ? getCompanionDoc(oppId) : null;

  const setSideDoc = targetId => {
    const nextLeft = side === 'left' ? targetId : splitState.leftId;
    const nextRight = side === 'right' ? targetId : splitState.rightId;
    location.hash = buildSplitHash(nextLeft, nextRight);
  };

  let recommendedHtml = '';
  if (oppComp) {
    recommendedHtml = `
      <section class="split-pick-section">
        <div class="split-pick-head"><strong>// 推荐对照</strong><span>${esc(oppComp.course.name)}</span></div>
        <button type="button" class="split-pick-hero" data-pick-doc="${esc(oppComp.doc.id)}">
          <span class="companion-badge">${oppComp.currentIsPractice ? '对应正课' : `配套${esc(oppComp.partnerRole)}`}</span>
          <strong>${renderInlineTitle(oppComp.doc.title)}</strong>
          <small>${esc(oppComp.track.name)} · ${oppComp.doc.minutes} min →</small>
        </button>
      </section>`;
  }

  let sameCourseHtml = '';
  if (oppEntry) {
    const defaultTrack = oppComp?.track || oppEntry.track;
    sameCourseHtml = `
      <section class="split-pick-section" id="split-same-course-${side}">
        <div class="split-pick-head"><strong>// 同课程章节</strong><span>${esc(oppEntry.course.name)}</span></div>
        <div class="split-pick-tabs">
          ${oppEntry.course.tracks.map(t => `<button type="button" class="split-pick-tab ${t.id === defaultTrack.id ? 'active' : ''}" data-pick-track="${esc(t.id)}">${esc(t.name)}</button>`).join('')}
        </div>
        <div class="split-pick-list" id="split-pick-course-list-${side}"></div>
      </section>`;
  }

  const recentDocs = getHistory().filter(id => id !== oppId).map(id => docMap.get(id)).filter(Boolean).slice(0, 6);
  const recentHtml = recentDocs.length
    ? `<section class="split-pick-section">
        
        <div class="split-pick-list">${recentDocs.map(e => `
          <button type="button" class="split-pick-row" data-pick-doc="${esc(e.doc.id)}">
            <span class="split-pick-num">${esc(e.subj.short)}</span>
            <span class="split-pick-title">${renderInlineTitle(e.doc.title)}</span>
            <span class="split-pick-meta">${esc(e.course.name)}</span>
          </button>`).join('')}</div>
      </section>`
    : '';

  scrollEl.innerHTML = `
    <div class="split-empty-picker">
      <div class="split-empty-head">
        <h2>选择${side === 'left' ? '左栏' : '右栏'}讲义</h2>
        <p>可打开任意两份讲义对照阅读，或一键配对当前课程的正课与习题课 / Lab。</p>
        <button type="button" class="companion-btn is-primary" id="split-empty-search-${side}">🔍 搜索全站任意讲义 (⌘K)</button>
      </div>
      ${recommendedHtml}
      ${sameCourseHtml}
      ${recentHtml}
    </div>
  `;

  scrollEl.querySelector(`#split-empty-search-${side}`)?.addEventListener('click', () => openCmd({ targetPane: side }));

  if (oppEntry) {
    const renderCourseTrack = trackId => {
      const tr = oppEntry.course.tracks.find(t => t.id === trackId) || oppEntry.course.tracks[0];
      const listEl = scrollEl.querySelector(`#split-pick-course-list-${side}`);
      if (!listEl || !tr) return;
      listEl.innerHTML = tr.docs.map(d => `
        <button type="button" class="split-pick-row ${d.id === oppId ? 'is-current-opp' : ''}" data-pick-doc="${esc(d.id)}">
          <span class="split-pick-num">${esc(d.isAux ? d.num : `#${d.num}`)}</span>
          <span class="split-pick-title">${renderInlineTitle(d.title)}</span>
          <span class="split-pick-meta">${d.minutes} min</span>
        </button>`).join('');
      listEl.querySelectorAll('[data-pick-doc]').forEach(btn => {
        btn.onclick = () => setSideDoc(btn.dataset.pickDoc);
      });
    };
    const initTrack = oppComp?.track?.id || oppEntry.track.id;
    renderCourseTrack(initTrack);
    scrollEl.querySelectorAll('[data-pick-track]').forEach(tabBtn => {
      tabBtn.onclick = () => {
        scrollEl.querySelectorAll('[data-pick-track]').forEach(b => b.classList.toggle('active', b === tabBtn));
        renderCourseTrack(tabBtn.dataset.pickTrack);
      };
    });
  }

  scrollEl.querySelectorAll('[data-pick-doc]').forEach(btn => {
    btn.onclick = () => setSideDoc(btn.dataset.pickDoc);
  });
}

async function renderSplitPane(side, docId) {
  const pVer = ++splitState.paneVersions[side];
  splitState.renderedIds[side] = docId;
  renderSplitPaneHeader(side, docId);

  const tocPop = $(`#split-toc-${side}`);
  const progBar = $(`#split-prog-${side}`);
  const scrollEl = $(`#split-scroll-${side}`);
  if (tocPop) { tocPop.hidden = true; tocPop.innerHTML = ''; }
  if (progBar) progBar.style.width = '0%';
  if (!scrollEl) return;

  if (!docId) {
    renderSplitEmptyPicker(side);
    return;
  }

  const headEl = $(`#split-head-${side}`);
  headEl?.querySelectorAll('.split-view-seg').forEach(el => el.remove());
  splitState.paneDecks[side]?.destroy?.();
  splitState.paneDecks[side] = null;
  splitState.paneExtracted[side] = null;
  splitState.paneHeadings[side] = [];
  splitState.paneApplyView[side] = null;

  const entry = docMap.get(docId);
  if (!entry) {
    renderSplitEmptyPicker(side);
    return;
  }

  recordHistory(docId);
  const { doc, track, course, subj, index } = entry;
  if (course.courseType === 'english-36' && (doc.status === 'upcoming' || !doc.file)) {
    scrollEl.innerHTML = `<div class="empty"><h2>本讲内容筹备中</h2><p>${renderInlineTitle(doc.title)}</p></div>`;
    return;
  }

  scrollEl.innerHTML = `<div class="loading">$ rendering markdown &amp; katex…</div>`;

  const mdUrl = joinBase(CFG.contentBase, doc.file);
  let mdText;
  try {
    [mdText] = await Promise.all([fetchMarkdown(doc), ensureMarked()]);
  } catch (err) {
    if (!splitState.active || pVer !== splitState.paneVersions[side]) return;
    scrollEl.innerHTML = `<div class="empty"><h2>加载失败</h2><p>${esc(err.message)}</p><button type="button" class="text-button" data-retry-pane="${side}">重试</button></div>`;
    scrollEl.querySelector('[data-retry-pane]')?.addEventListener('click', () => renderSplitPane(side, docId));
    return;
  }
  if (!splitState.active || pVer !== splitState.paneVersions[side]) return;

  if (/\$|\\\(|\\\[/.test(mdText)) {
    await ensureKatex().catch(() => {});
    if (!splitState.active || pVer !== splitState.paneVersions[side]) return;
  }

  const renderedHtml = renderMarkdownWithMath(mdText);

  let prevDoc = index > 0 ? track.docs[index - 1] : null;
  let nextDoc = index < track.docs.length - 1 ? track.docs[index + 1] : null;
  if (course.courseType === 'english-36' && !doc.isOverview) {
    const allStageDocs = course.tracks.filter(t => !t.stageMeta?.isOverview).flatMap(t => t.docs);
    const flatIdx = allStageDocs.findIndex(d => d.id === doc.id);
    if (flatIdx >= 0) {
      prevDoc = flatIdx > 0 ? allStageDocs[flatIdx - 1] : null;
      nextDoc = flatIdx < allStageDocs.length - 1 ? allStageDocs[flatIdx + 1] : null;
    }
  }
  const pdfUrl = doc.pdf ? joinBase(CFG.pdfBase || '', doc.pdf) : '';

  scrollEl.innerHTML = `
    <article class="reader split-reader">
      <h1>${renderInlineTitle(doc.title)}</h1>
      <div class="split-doc-meta">
        <span>${esc(subj.label)} · ${esc(track.name)}</span>
        ${currentEdition === 'tikz' ? '<span class="edition-pill">TikZ</span>' : ''}
        <span>${doc.isAux ? esc(doc.num) : `#${esc(doc.num)}`}</span>
        <span>${doc.minutes} min read</span>
        <div class="split-doc-links">
          ${pdfUrl ? `<a class="reader-btn" href="${esc(pdfUrl)}" target="_blank" rel="noopener">PDF</a>` : ''}
          <a class="reader-btn" href="${esc(mdUrl)}" target="_blank" rel="noopener">raw.md</a>
        </div>
      </div>
      <div class="split-deck-mount" id="split-deck-${side}" hidden></div>
      <div class="prose" id="split-prose-${side}">${renderedHtml}</div>
      <nav class="chapter-nav" aria-label="章节切换">
        ${prevDoc ? `<button type="button" class="split-nav-card" data-nav-doc="${esc(prevDoc.id)}"><small>prev</small><strong>${renderInlineTitle(prevDoc.title)}</strong></button>` : '<span></span>'}
        ${nextDoc ? `<button type="button" class="split-nav-card next" data-nav-doc="${esc(nextDoc.id)}"><small>next</small><strong>${renderInlineTitle(nextDoc.title)}</strong></button>` : '<span></span>'}
      </nav>
    </article>
  `;

  scrollEl.scrollTop = 0;

  scrollEl.querySelectorAll('.split-nav-card').forEach(btn => {
    btn.onclick = () => navigatePaneChapter(side, btn.dataset.navDoc);
  });

  const proseEl = $(`#split-prose-${side}`);
  const deckMountEl = $(`#split-deck-${side}`);
  const headings = enhanceProse(proseEl, { idPrefix: `split-${side}-sec-`, checkInlineKatexAlways: true });
  splitState.paneHeadings[side] = headings;

  const renderProseToc = () => {
    if (!tocPop) return;
    if (headings.length) {
      tocPop.innerHTML = `<div class="split-toc-head">本讲目录</div>` + headings.map(h =>
        `<a href="#${h.id}" class="${h.tagName === 'H3' ? 'toc-h3' : ''}" data-sec-id="${h.id}">${headingTocHtml(h)}</a>`
      ).join('');
      tocPop.querySelectorAll('a').forEach(a => {
        a.onclick = e => {
          e.preventDefault();
          closeAllSplitTocs();
          const target = document.getElementById(a.dataset.secId);
          if (target) {
            const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
            target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          }
        };
      });
    } else {
      tocPop.innerHTML = `<div class="split-toc-empty">本讲无子标题</div>`;
    }
  };
  renderProseToc();

  const paneExercises = extractExercisesFromProse(proseEl);
  splitState.paneExtracted[side] = paneExercises;

  const syncSplitUrlQuery = () => {
    const h = location.hash || '';
    if (!h.startsWith('#split')) return;
    const nextHash = buildSplitHash(splitState.leftId, splitState.rightId, splitState.paneViews);
    if (location.hash !== nextHash) {
      history.replaceState(null, '', location.pathname + location.search + nextHash);
    }
  };

  const applyPaneView = (targetView, deckOpts = {}) => {
    const nextView = (targetView === 'slides' && paneExercises.items.length > 0) ? 'slides' : 'prose';
    splitState.paneViews[side] = nextView;

    headEl?.querySelectorAll('.split-view-btn').forEach(btn => {
      const active = btn.dataset.paneView === nextView;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (nextView === 'slides' && deckMountEl) {
      splitState.paneDecks[side]?.destroy?.();
      proseEl.hidden = true;
      deckMountEl.hidden = false;
      scrollEl.scrollTop = 0;

      const oppSide = side === 'left' ? 'right' : 'left';
      const canLocateOpp = () =>
        splitState.paneViews[oppSide] === 'prose' &&
        splitState[oppSide + 'Id'] === docId &&
        Boolean($(`#split-prose-${oppSide}`));

      splitState.paneDecks[side] = createInlineExerciseDeck(deckMountEl, {
        docId,
        extracted: paneExercises,
        initialFilter: deckOpts.filter || 'all',
        initialDeckLayout: deckOpts.deckLayout,
        initialQIndex: Number.isFinite(deckOpts.qIndex) ? deckOpts.qIndex : 0,
        initialSide: deckOpts.side || 'question',
        compact: true,
        esc,
        lightboxCtrl,
        onTocSync: (tocMarkup, bindFn) => {
          if (!tocPop) return;
          if (!tocMarkup) {
            tocPop.innerHTML = `<div class="split-toc-empty">暂无题目</div>`;
            return;
          }
          tocPop.innerHTML = `<div class="split-toc-head">本讲题单</div>` + tocMarkup;
          bindFn(tocPop);
          tocPop.querySelectorAll('a').forEach(a => {
            a.addEventListener('click', closeAllSplitTocs);
          });
        },
        onProgress: pct => {
          if (progBar) progBar.style.width = `${pct.toFixed(1)}%`;
          if (splitState.activePane === side) {
            const rp = $('#read-progress');
            if (rp) rp.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
          }
        },
        onLocateInProse: item => {
          if (canLocateOpp()) {
            const oppProse = $(`#split-prose-${oppSide}`);
            let target = item.sourceHeadingId
              ? oppProse.querySelector(`[id="${CSS.escape(item.sourceHeadingId)}"]`)
              : null;
            if (!target) {
              const needle = (item.label || item.titlePlain || '').replace(/\s+/g, '');
              for (const h of oppProse.querySelectorAll('h2, h3, h4, h5')) {
                if (h.textContent.replace(/\s+/g, '').includes(needle)) { target = h; break; }
              }
            }
            if (target) {
              oppProse.querySelectorAll('.ex-ref-highlight').forEach(el => el.classList.remove('ex-ref-highlight'));
              target.classList.add('ex-ref-highlight');
              const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
              target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
              return;
            }
          }
          applyPaneView('prose');
          if (item.sourceEl && item.sourceEl.isConnected) {
            proseEl.querySelectorAll('.ex-ref-highlight').forEach(el => el.classList.remove('ex-ref-highlight'));
            item.sourceEl.classList.add('ex-ref-highlight');
            const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
            item.sourceEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          }
        },
      });
    } else {
      splitState.paneDecks[side]?.destroy?.();
      splitState.paneDecks[side] = null;
      if (deckMountEl) deckMountEl.hidden = true;
      if (proseEl) proseEl.hidden = false;
      renderProseToc();
      onPaneScroll();
    }
    updateSplitToolbar();
    syncSplitUrlQuery();
  };
  splitState.paneApplyView[side] = applyPaneView;

  if (paneExercises.items.length > 0) {
    loadCssOnce(`./exercise-mode.css?v=${ASSET_VER}`);
    const { all: pAll, example: pEx, guided: pGd, homework: pHw } = paneExercises.counts;
    const pBreakdown = [pEx ? `例题 ${pEx}` : '', pGd ? `引导 ${pGd}` : '', pHw ? `课后 ${pHw}` : ''].filter(Boolean).join(' · ');

    mountSplitViewSeg(side);

    const oppSide = side === 'left' ? 'right' : 'left';
    const launchFromProse = opts => {
      // Bidirectional sync: if opposite pane shows the same chapter in Slides (or any Slides), jump it!
      if (splitState.paneViews[oppSide] === 'slides' && splitState[oppSide + 'Id'] === docId && splitState.paneDecks[oppSide]) {
        if (opts.item?.key && splitState.paneDecks[oppSide].jumpToKey(opts.item.key)) {
          splitState.activePane = oppSide;
          updateSplitToolbar();
          return;
        }
      }
      applyPaneView('slides', { deckLayout: 'slides', ...opts });
    };

    injectProseExerciseEntry(proseEl, paneExercises, {
      inSplitPane: true,
      onOpenSlides: launchFromProse,
      onOpenQaSplit: opts => launchFromProse({ ...opts, deckLayout: 'qa-split' }),
      onOpenSplitWithLecture: null,
    });
  }

  const tocLinks = tocPop ? [...tocPop.querySelectorAll('a')] : [];
  function onPaneScroll() {
    if (splitState.paneViews[side] === 'slides') return;
    const maxS = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
    const pct = scrollEl.scrollHeight <= scrollEl.clientHeight
      ? 100
      : Math.min(100, Math.max(0, (scrollEl.scrollTop / maxS) * 100));
    if (progBar) progBar.style.width = `${pct.toFixed(1)}%`;
    if (splitState.activePane === side) {
      const rp = $('#read-progress');
      if (rp) rp.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
    }
    if (headings.length && tocLinks.length) {
      const containerTop = scrollEl.getBoundingClientRect().top;
      let activeIdx = 0;
      for (let i = 0; i < headings.length; i++) {
        if (headings[i].getBoundingClientRect().top - containerTop <= 96) activeIdx = i;
        else break;
      }
      tocLinks.forEach((a, i) => a.classList.toggle('active', i === activeIdx));
    }
  };
  scrollEl.onscroll = onPaneScroll;
  if (splitState.paneViews[side] === 'slides' && paneExercises.items.length > 0) {
    applyPaneView('slides', splitState.paneInitialOpts[side] || {});
  } else {
    onPaneScroll();
  }
}

function mountSplitShell() {
  resetReaderOverlay();
  document.body.classList.add('is-split-mode');
  splitState.active = true;
  splitState.renderedEdition = currentEdition;
  splitState.renderedIds = { left: undefined, right: undefined };
  setOutline('');

  $('#main').innerHTML = `
    <div class="split-workspace" id="split-workspace" data-mobile-view="${esc(splitState.mobileView)}">
      <div class="split-toolbar">
        <div class="split-toolbar-left">
          <span class="split-mode-badge" id="split-mode-badge">双讲义分屏</span>
          <div class="split-mobile-tabs" role="tablist" aria-label="分屏视图切换">
            <button type="button" role="tab" class="split-mobile-tab" data-mview="left">左栏</button>
            <button type="button" role="tab" class="split-mobile-tab" data-mview="right">右栏</button>
            <button type="button" role="tab" class="split-mobile-tab" data-mview="stack">上下</button>
          </div>
        </div>
        <div class="split-toolbar-actions">
          <button type="button" class="split-tool-btn" id="split-font-dec" title="缩小字号">A-</button>
          <button type="button" class="split-tool-btn" id="split-font-inc" title="放大字号">A+</button>
          <button type="button" class="split-tool-btn" id="split-serif-btn" title="切换衬线字体">衬线</button>
          <button type="button" class="split-tool-btn" id="split-sync-btn" hidden title="翻章时自动同步配套讲义">🔗 同步翻章</button>
          <button type="button" class="split-tool-btn" id="split-swap-btn" title="互换左右讲义">⇄ 互换</button>
          <button type="button" class="split-tool-btn" id="split-link-btn" title="复制分屏链接">link</button>
          <button type="button" class="split-tool-btn is-exit" id="split-exit-btn" title="退出分屏返回单栏阅读">${icon('x')}退出分屏</button>
        </div>
      </div>
      <div class="split-panes" id="split-panes">
        <section class="split-pane" id="split-pane-left" data-side="left" aria-label="左侧讲义">
          <header class="split-pane-head" id="split-head-left"></header>
          <div class="split-pane-progress"><div class="split-pane-progress-bar" id="split-prog-left"></div></div>
          <div class="split-pane-toc-pop" id="split-toc-left" hidden></div>
          <div class="split-pane-scroll" id="split-scroll-left"></div>
        </section>
        <div class="split-divider" id="split-divider" role="separator" aria-orientation="vertical" tabindex="0" aria-label="拖动调整左右分屏比例（双击恢复 50%）" title="拖动调整左右宽度（双击恢复 50%）"></div>
        <section class="split-pane" id="split-pane-right" data-side="right" aria-label="右侧讲义">
          <header class="split-pane-head" id="split-head-right"></header>
          <div class="split-pane-progress"><div class="split-pane-progress-bar" id="split-prog-right"></div></div>
          <div class="split-pane-toc-pop" id="split-toc-right" hidden></div>
          <div class="split-pane-scroll" id="split-scroll-right"></div>
        </section>
      </div>
    </div>
  `;

  setSplitRatio(splitState.ratio, false);

  $('#split-font-dec')?.addEventListener('click', () => {
    setFontTierIdx(getFontTierIdx() - 1);
    updateSplitToolbar();
  });
  $('#split-font-inc')?.addEventListener('click', () => {
    setFontTierIdx(getFontTierIdx() + 1);
    updateSplitToolbar();
  });
  $('#split-serif-btn')?.addEventListener('click', () => {
    const next = !(document.documentElement.dataset.serif === '1' || document.documentElement.dataset.serif === 'on');
    if (next) document.documentElement.dataset.serif = '1';
    else delete document.documentElement.dataset.serif;
    try { localStorage.setItem('terminal-serif', next ? '1' : '0'); } catch {}
    updateSplitToolbar();
  });
  $('#split-sync-btn')?.addEventListener('click', () => {
    splitState.syncChapters = !splitState.syncChapters;
    try { localStorage.setItem(SPLIT_SYNC_KEY, splitState.syncChapters ? '1' : '0'); } catch {}
    updateSplitToolbar();
  });
  $('#split-swap-btn')?.addEventListener('click', () => {
    location.hash = buildSplitHash(splitState.rightId, splitState.leftId, {
      left: splitState.paneViews.right,
      right: splitState.paneViews.left,
    });
  });
  let copyTimer = null;
  $('#split-link-btn')?.addEventListener('click', async () => {
    const btn = $('#split-link-btn');
    try {
      await navigator.clipboard.writeText(location.href);
      clearTimeout(copyTimer);
      btn.classList.add('active');
      btn.textContent = 'copied ✓';
      copyTimer = setTimeout(() => {
        btn.classList.remove('active');
        btn.textContent = 'link';
      }, 1600);
    } catch {}
  });
  $('#split-exit-btn')?.addEventListener('click', () => {
    const target = splitState[splitState.activePane + 'Id'] || splitState.leftId || splitState.rightId;
    location.hash = target ? `#read/${target}` : '#';
  });

  document.querySelectorAll('.split-mobile-tab').forEach(btn => {
    btn.onclick = () => {
      splitState.mobileView = btn.dataset.mview;
      if (splitState.mobileView === 'left' || splitState.mobileView === 'right') {
        splitState.activePane = splitState.mobileView;
      }
      updateSplitToolbar();
    };
  });

  ['left', 'right'].forEach(side => {
    const pane = $(`#split-pane-${side}`);
    const activate = () => {
      if (splitState.activePane !== side) {
        splitState.activePane = side;
        updateSplitToolbar();
      }
    };
    pane?.addEventListener('pointerdown', activate);
    pane?.addEventListener('focusin', activate);
  });

  const divider = $('#split-divider');
  const panesEl = $('#split-panes');
  if (divider && panesEl) {
    let dragging = false;
    const onMove = e => {
      if (!dragging) return;
      const rect = panesEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(pct, false);
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      divider.classList.remove('is-dragging');
      document.body.style.userSelect = '';
      setSplitRatio(splitState.ratio, true);
    };
    divider.addEventListener('pointerdown', e => {
      if (window.innerWidth <= 960) return;
      e.preventDefault();
      dragging = true;
      divider.classList.add('is-dragging');
      document.body.style.userSelect = 'none';
      divider.setPointerCapture?.(e.pointerId);
    });
    divider.addEventListener('pointermove', onMove);
    divider.addEventListener('pointerup', onUp);
    divider.addEventListener('pointercancel', onUp);
    divider.addEventListener('dblclick', () => setSplitRatio(50, true));
    divider.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); setSplitRatio(splitState.ratio - 3, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setSplitRatio(splitState.ratio + 3, true); }
      else if (e.key === 'Home') { e.preventDefault(); setSplitRatio(50, true); }
    });
  }

  const onDocClick = e => {
    if (!e.target.closest('.split-pane-toc-pop') && !e.target.closest('.split-toc-btn')) {
      closeAllSplitTocs();
    }
  };
  document.addEventListener('click', onDocClick);
  splitState.cleanups.push(() => {
    clearTimeout(copyTimer);
    document.removeEventListener('click', onDocClick);
    document.body.style.userSelect = '';
  });

  startReadingTimer(15);
}

async function renderSplit(rawLeft, rawRight, version, splitOpts = {}) {
  const leftId = rawLeft && rawLeft !== '_' && docMap.has(rawLeft) ? rawLeft : '';
  const rightId = rawRight && rawRight !== '_' && docMap.has(rawRight) ? rawRight : '';

  const needsShell = !splitState.active || !$('#split-workspace') || splitState.renderedEdition !== currentEdition;
  if (needsShell) {
    mountSplitShell();
  }

  splitState.leftId = leftId;
  splitState.rightId = rightId;
  splitState.paneViews = {
    left: splitOpts.leftView === 'slides' ? 'slides' : 'prose',
    right: splitOpts.rightView === 'slides' ? 'slides' : 'prose',
  };
  splitState.paneInitialOpts = {
    left: splitOpts.leftDeckOpts || null,
    right: splitOpts.rightDeckOpts || null,
  };
  if (leftId && !rightId && splitState.mobileView === 'right') splitState.mobileView = 'left';
  if (rightId && !leftId && splitState.mobileView === 'left') splitState.mobileView = 'right';

  const topBtn = $('#split-top-btn');
  if (topBtn) {
    topBtn.classList.add('active');
    topBtn.setAttribute('aria-pressed', 'true');
  }

  const leftEntry = leftId ? docMap.get(leftId) : null;
  const rightEntry = rightId ? docMap.get(rightId) : null;
  renderNav(leftEntry?.subj.id || rightEntry?.subj.id || 'all');

  const shortLabel = e => (e ? `${e.course.name}·${e.doc.isAux ? e.doc.num : `#${e.doc.num}`}` : '未选');
  setBreadcrumb(`分屏 / ${shortLabel(leftEntry)} ⇄ ${shortLabel(rightEntry)}`);
  document.title = leftEntry || rightEntry
    ? `分屏：${leftEntry ? plainTitle(leftEntry.doc.title) : '待选'} ⇄ ${rightEntry ? plainTitle(rightEntry.doc.title) : '待选'} — lectures`
    : '双讲义分屏 — lectures';

  updateSplitToolbar();

  const tasks = [];
  for (const [side, targetId] of [['left', leftId], ['right', rightId]]) {
    if (splitState.renderedIds[side] !== targetId) {
      tasks.push(renderSplitPane(side, targetId));
    } else {
      renderSplitPaneHeader(side, targetId);
      if (splitState.paneApplyView[side]) {
        splitState.paneApplyView[side](splitState.paneViews[side], splitState.paneInitialOpts[side] || {});
      }
    }
  }
  await Promise.all(tasks);
  if (version !== renderVersion) return;
  updateSplitToolbar();
}

let timerCleanup = null;
const topbarEl = $('#topbar');
if (topbarEl) {
  const syncTopbar = () => topbarEl.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', syncTopbar, { passive: true });
  syncTopbar();
}
function stopReadingTimer() {
  if (timerCleanup) { timerCleanup(); timerCleanup = null; }
}
function startReadingTimer(estimatedMinutes = 10) {
  stopReadingTimer();
  const wrap = $('#reading-timer');
  const clock = $('#timer-clock');
  const toggleBtn = $('#timer-toggle');
  const toast = $('#timer-toast');
  if (!wrap || !clock || !toggleBtn) return;

  let seconds = 0, paused = false, toastTimer = null;
  const shown = new Set();
  const milestones = [5, 15, 30, 45, 60];
  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const showToast = msg => {
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('is-show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-show');
      setTimeout(() => { toast.hidden = true; }, 220);
    }, 5200);
  };
  const renderClock = () => {
    clock.textContent = fmt(seconds);
    wrap.classList.toggle('is-paused', paused || document.hidden);
    toggleBtn.innerHTML = paused ? icon('play') : icon('pause');
  };
  wrap.hidden = false;
  requestAnimationFrame(() => wrap.classList.add('is-visible'));
  renderClock();
  const iv = setInterval(() => {
    if (paused || document.hidden) return;
    seconds += 1;
    renderClock();
    const mins = Math.floor(seconds / 60);
    if (seconds % 60 === 0 && milestones.includes(mins) && !shown.has(mins)) {
      shown.add(mins);
      const hint = mins >= 30 ? '已深度阅读很久，建议起身远眺放松一下' : mins >= 15 ? '保持专注，顺便眨眨眼放松肩颈' : '渐入佳境';
      showToast(`已阅读 ${mins} 分钟 · ${hint}`);
    } else if (estimatedMinutes >= 3 && seconds === estimatedMinutes * 60 && !shown.has('est')) {
      shown.add('est');
      if (!shown.has(estimatedMinutes)) showToast(`已达到预计阅读时长 ${estimatedMinutes} 分钟`);
    }
  }, 1000);
  const onVis = () => renderClock();
  document.addEventListener('visibilitychange', onVis);
  toggleBtn.onclick = () => { paused = !paused; renderClock(); };
  if (toast) toast.onclick = () => { toast.classList.remove('is-show'); setTimeout(() => { toast.hidden = true; }, 180); };
  timerCleanup = () => {
    clearInterval(iv);
    clearTimeout(toastTimer);
    document.removeEventListener('visibilitychange', onVis);
    wrap.classList.remove('is-visible', 'is-paused');
    wrap.hidden = true;
    if (toast) { toast.classList.remove('is-show'); toast.hidden = true; }
  };
}

async function route() {
  const version = ++renderVersion;
  try {
    const raw = location.hash.slice(1);
    const [view, qs = ''] = raw.split('?');
    const params = new URLSearchParams(qs);
    const isSplitRoute = view === 'split' || view.startsWith('split/');

    if (!(isSplitRoute && splitState.active && $('#split-workspace'))) {
      stopReadingTimer();
    }

    if (isSplitRoute) {
      const rest = view === 'split' ? '' : view.slice(6);
      const [leftPart = '', rightPart = ''] = rest.split('/');
      const leftClean = leftPart && leftPart !== '_' ? leftPart : '';
      const rightClean = rightPart && rightPart !== '_' ? rightPart : '';
      if (!leftClean || !rightClean) {
        await ensureAllSubjectsLoaded();
      } else {
        const sids = [inferSubjectId(leftClean), inferSubjectId(rightClean)];
        if (sids.some(s => !s)) {
          await ensureAllSubjectsLoaded();
        } else {
          await Promise.all([...new Set(sids)].map(sid => ensureSubjectLoaded(sid)));
        }
      }
      if (version !== renderVersion) return;
      const lq = Number(params.get('lq'));
      const rq = Number(params.get('rq'));
      await renderSplit(leftPart, rightPart, version, {
        leftView: params.get('left') === 'slides' ? 'slides' : 'prose',
        rightView: params.get('right') === 'slides' ? 'slides' : 'prose',
        leftDeckOpts: {
          qIndex: Number.isFinite(lq) && lq > 0 ? lq - 1 : 0,
          filter: params.get('lf') || 'all',
          deckLayout: params.get('ld') || 'slides',
        },
        rightDeckOpts: {
          qIndex: Number.isFinite(rq) && rq > 0 ? rq - 1 : 0,
          filter: params.get('rf') || 'all',
          deckLayout: params.get('rd') || 'slides',
        },
      });
      return;
    }

    if (view === 'english/universe') {
      await ensureSubjectLoaded('english');
      if (version !== renderVersion) return;
      const { renderEnglishUniverse } = await loadMeridianExtras();
      renderEnglishUniverse({ $, esc, icon, joinBase, CFG, resetReaderOverlay, renderNav, setBreadcrumb, setOutline, replayMainFade, catalog });
    } else if (view === 'english/lexicon') {
      const { renderEnglishLexicon } = await loadMeridianExtras();
      await renderEnglishLexicon({ $, esc, icon, joinBase, CFG, resetReaderOverlay, renderNav, setBreadcrumb, setOutline, replayMainFade, catalog });
    } else if (view.startsWith('read/')) {
      let docId = view.slice(5);
      let sid = inferSubjectId(docId);
      if (sid) await ensureSubjectLoaded(sid);
      else await ensureAllSubjectsLoaded();
      if (!docMap.has(docId)) {
        const aliases = await loadIdAliases();
        const mapped = aliases?.docs?.[docId];
        if (mapped) {
          docId = mapped;
          sid = inferSubjectId(docId);
          if (sid) await ensureSubjectLoaded(sid);
        }
      }
      if (version !== renderVersion) return;
      const exView = params.get('view');
      const exMode = params.get('mode');
      const exDeck = params.get('deck');
      const exLayout = params.get('layout');
      const exFilter = params.get('filter');
      const exQ = Number(params.get('q'));
      await renderReader(docId, version, {
        view: exView,
        mode: exMode,
        deck: exDeck,
        layout: exLayout,
        filter: exFilter,
        qIndex: Number.isFinite(exQ) && exQ > 0 ? exQ - 1 : 0,
      });
    } else if (view.startsWith('course/')) {
      let courseId = view.slice(7);
      let sid = inferSubjectId(courseId);
      if (sid) await ensureSubjectLoaded(sid);
      else await ensureAllSubjectsLoaded();
      if (!courseMap.has(courseId)) {
        const aliases = await loadIdAliases();
        const mapped = aliases?.courses?.[courseId];
        if (mapped) {
          courseId = mapped;
          sid = inferSubjectId(courseId);
          if (sid) await ensureSubjectLoaded(sid);
        }
      }
      if (version !== renderVersion) return;
      await renderCourse(courseId, params.get('track'));
    } else if (view.startsWith('subject/')) {
      renderOverview(view.slice(8));
    } else {
      renderOverview('all');
    }
    if (version === renderVersion) {
      window.scrollTo(0, 0);
      $('#main').focus({ preventScroll: true });
    }
  } catch (err) {
    if (version === renderVersion) {
      resetReaderOverlay();
      $('#main').innerHTML = `<div class="empty"><h1>Failed to load</h1><p>${esc(err.message)}</p><button class="text-button" id="err-reload">reload</button></div>`;
      $('#err-reload').onclick = () => location.reload();
    }
  }
}

async function handleTopSplitToggle() {
  if (splitState.active) {
    const target = splitState[splitState.activePane + 'Id'] || splitState.leftId || splitState.rightId;
    location.hash = target ? `#read/${target}` : '#';
    return;
  }
  const raw = location.hash.slice(1);
  const [view, qs = ''] = raw.split('?');
  const params = new URLSearchParams(qs);
  if (view.startsWith('read/')) {
    const id = view.slice(5);
    const sid = inferSubjectId(id);
    if (sid) await ensureSubjectLoaded(sid);
    if (docMap.has(id)) {
      const comp = getCompanionDoc(id);
      location.hash = comp ? buildSplitHash(id, comp.doc.id) : buildSplitHash(id, '');
      return;
    }
  } else if (view.startsWith('course/')) {
    const cid = view.slice(7);
    const sid = inferSubjectId(cid);
    if (sid) await ensureSubjectLoaded(sid);
    const c = courseMap.get(cid);
    if (c) {
      const tr = c.tracks.find(t => t.id === params.get('track')) || c.tracks[0];
      const pt = getCompanionTrack(c, tr);
      if (tr && pt) {
        const isPr = isPracticeTrackName(tr.name);
        const mainT = isPr ? pt : tr;
        const pracT = isPr ? tr : pt;
        const firstM = getFirstNumberedDoc(mainT);
        const firstP = (firstM && pracT.docs.find(d => d.num === firstM.num)) || getFirstNumberedDoc(pracT);
        location.hash = buildSplitHash(firstM?.id || '', firstP?.id || '');
        return;
      }
      const firstDoc = getFirstNumberedDoc(tr);
      location.hash = buildSplitHash(firstDoc?.id || '', '');
      return;
    }
  }
  const lastHistId = getHistory()[0];
  if (lastHistId) {
    const sid = inferSubjectId(lastHistId);
    if (sid) await ensureSubjectLoaded(sid);
  }
  const lastId = getHistory().find(id => docMap.has(id));
  if (lastId) {
    const comp = getCompanionDoc(lastId);
    location.hash = comp ? buildSplitHash(lastId, comp.doc.id) : buildSplitHash(lastId, '');
    return;
  }
  location.hash = '#split/';
}

const prefetchedIds = new Set();
function prefetchEntry(docId) {
  if (!docId || prefetchedIds.has(docId)) return;
  const entry = docMap.get(docId);
  if (!entry) return;
  prefetchedIds.add(docId);
  const { doc, course } = entry;
  if (doc.file) fetchMarkdown(doc).catch(() => {});
  if (course.courseType === 'english-36' && !doc.isOverview) {
    loadAudioStudio().then(studio => {
      studio.loadChapterVocab(doc, { CFG, joinBase }).catch(() => null);
      if (doc.audioManifest) {
        studio.prefetchAudioManifest(joinBase(CFG.audioBase || '', doc.audioManifest)).catch(() => null);
      }
    }).catch(() => {});
  }
}

function bindLinkPrefetch() {
  let hoverTimer = 0;
  document.addEventListener('pointerenter', e => {
    const a = e.target?.closest?.('a[href^="#read/"]');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    const docId = href.slice(6).split('?')[0];
    if (!docId || prefetchedIds.has(docId)) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => prefetchEntry(docId), 80);
  }, { capture: true, passive: true });
}

async function init() {
  try {
    const pref = getPreferredEdition();
    let cat;
    if (pref === 'tikz') {
      try {
        cat = await loadCatalog('tikz');
        currentEdition = 'tikz';
        tikzAvailable = true;
      } catch {
        tikzAvailable = false;
        currentEdition = 'orig';
        cat = await loadCatalog('orig');
      }
    } else {
      currentEdition = 'orig';
      cat = await loadCatalog('orig');
      // Probe TikZ catalog in background without blocking first render
      fetch(EDITION_INDEXES.tikz, { method: 'HEAD' })
        .then(probe => {
          if (probe.ok) {
            tikzAvailable = true;
            updateEditionUI();
          }
        })
        .catch(() => {});
    }

    indexCatalog(cat);
    updateEditionUI();
    try {
      const savedQ = JSON.parse(localStorage.getItem('junfeng-audio-queue-v1') || 'null');
      if (savedQ && Array.isArray(savedQ.queue) && savedQ.queue.length > 0) {
        loadAudioStudio().then(studio => {
          studio.initPersistentPlayer({ $, esc, icon, joinBase, CFG, setOutline, replayMainFade });
        }).catch(() => {});
      }
    } catch {}
    bindLinkPrefetch();

    $('#edition-switch')?.querySelectorAll('.edition-btn').forEach(btn => {
      btn.onclick = () => switchEdition(btn.dataset.edition);
    });
    $('#split-top-btn')?.addEventListener('click', handleTopSplitToggle);

    await route();
    window.addEventListener('hashchange', route);
  } catch (err) {
    $('#main').innerHTML = `<div class="empty"><h1>Initialization failed</h1><p>${esc(err.message)}</p></div>`;
  }
}

init();
