import {
  ASSET_VER,
  AVATAR_FILES,
  DEFAULT_SPEAKER_CAST,
  SPEAKER_ROLE_MAP,
  normalizeSpeakerId,
  speakerDisplayName,
  speakerRoleZh,
  speakerClass,
  getAvatarUrl,
} from './modules/cast-data.js?v=7706b2d6';
import {
  VOCAB_STORAGE_KEY,
  buildWordRevealHtml,
  loadChapterVocab,
  renderEnWithVocab,
  renderZhWithVocab,
  hideVocabTip,
  applyProseVocabHighlights,
} from './modules/vocab-engine.js?v=7706b2d6';

export { loadChapterVocab, applyProseVocabHighlights };

// Meridian Trilogy — Immersive Vinyl Stage, Synced Lyrics Viewport,
// Persistent Cross-Route Mini Player, Accessible Queue Drawer & Editorial Cast Portraits
// 100% Harmonized with junfeng-lectures Theme Tokens (Dark & Light)

const SPEEDS = [0.75, 0.85, 1.0, 1.1, 1.25];
const QUEUE_STORAGE_KEY = 'junfeng-audio-queue-v1';
const VOL_STORAGE_KEY = 'junfeng-audio-vol-v1';
const POS_STORAGE_KEY = 'junfeng-audio-pos-v1';

function escHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function setTextIfChanged(el, next) {
  if (!el) return;
  const s = String(next ?? '');
  if (el.textContent !== s) el.textContent = s;
}

const CLOZE_STOPWORDS = new Set([
  'about', 'after', 'again', 'could', 'every', 'first', 'found', 'great', 'house',
  'might', 'never', 'other', 'place', 'point', 'right', 'shall', 'should', 'since',
  'small', 'sound', 'still', 'study', 'their', 'there', 'these', 'thing', 'think',
  'those', 'three', 'under', 'water', 'where', 'which', 'while', 'world', 'would',
  'write', 'years', 'really', 'going', 'being', 'having', 'doing', 'actually',
  'professor', 'hello', 'thank', 'thanks', 'please', 'sorry', 'welcome', 'today',
]);

const AUDIO_GROUP_LABELS = {
  audio_00_episode_intro: { tab: 'episode_intro', label: '00 冷开场' },
  audio_01_readings: { tab: 'readings', label: '01 双声精读' },
  audio_02_shadowing: { tab: 'shadowing', label: '02 影子跟读' },
  audio_03_scene_dialogue: { tab: 'dialogue', label: '03 连续剧正片' },
  audio_04_drills: { tab: 'drills', label: '04 交互对练' },
  audio_05_qa_box: { tab: 'qa_box', label: '05 高压盲盒' },
  audio_06_episode_outro: { tab: 'episode_outro', label: '06 片尾彩蛋' },
};

const STAGE_SETTING_LABELS = {
  1: 'Campus 1-on-1 · Office Hours & Advising',
  2: 'Cross-Cultural Group · Project Room',
  3: 'Seminar Discussion · Debate Table',
  4: 'Data Presentation · Lecture Hall',
  5: 'Formal Debate · Policy Chamber',
  6: 'International Symposium · Defense Panel',
};

const QA_BUFFER_OPENERS = [
  'That is a very thoughtful question — let me address the core point first.',
  'I appreciate you raising that concern; from our evidence, two factors stand out.',
];

const EN_SENT_ABBRS = [
  'Dr.', 'Mr.', 'Mrs.', 'Ms.', 'Prof.', 'St.', 'vs.', 'e.g.', 'i.e.',
  'U.S.', 'U.K.', 'Ph.D.', 'a.m.', 'p.m.', 'No.', 'Vol.', 'Fig.',
  'Inc.', 'Ltd.', 'Jr.', 'Sr.', 'etc.'
];

function splitEnSentences(text) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  let prot = raw;
  for (let i = 0; i < EN_SENT_ABBRS.length; i++) {
    prot = prot.split(EN_SENT_ABBRS[i]).join(`__ABBR${i}__`);
  }
  prot = prot.replace(/(\d)\.(\d)/g, '$1__DEC__$2');
  const matches = prot.replace(/([.!?]+["'”’)\]]*)\s+/g, '$1\u0001').split('\u0001');
  return matches
    .map(part => {
      let s = part.replace(/__DEC__/g, '.');
      for (let i = 0; i < EN_SENT_ABBRS.length; i++) {
        s = s.split(`__ABBR${i}__`).join(EN_SENT_ABBRS[i]);
      }
      return s.trim();
    })
    .filter(Boolean);
}

function splitZhSentences(text) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const matches = raw.match(/[^。！？]+(?:[。！？]+[”’」』）)]*|$)/g) || [];
  return matches.map(s => s.trim()).filter(Boolean);
}

function splitLongestByDelimiter(list, delim, requireSpaceAfter) {
  let bestIdx = -1;
  let bestLen = -1;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const needle = requireSpaceAfter ? `${delim} ` : delim;
    const pos = item.indexOf(needle);
    if (pos >= 0 && pos + needle.length < item.length && item.length > bestLen) {
      bestLen = item.length;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return false;
  const target = list[bestIdx];
  const needle = requireSpaceAfter ? `${delim} ` : delim;
  const pos = target.indexOf(needle);
  const splitAt = pos + delim.length;
  const left = target.slice(0, splitAt).trim();
  const right = target.slice(splitAt).trim();
  if (!left || !right) return false;
  list.splice(bestIdx, 1, left, right);
  return true;
}

function groupToTargetCount(items, targetCount, joiner) {
  if (targetCount <= 1) return [items.join(joiner)];
  if (items.length <= targetCount) return items.slice();
  const cum = [0];
  for (let i = 0; i < items.length; i++) {
    cum.push(cum[i] + Math.max(1, items[i].length));
  }
  const totalLen = cum[items.length];
  const out = [];
  let start = 0;
  for (let g = 1; g < targetCount; g++) {
    const targetPos = (g / targetCount) * totalLen;
    const minEnd = start + 1;
    const maxEnd = items.length - (targetCount - g);
    let bestEnd = minEnd;
    let bestDiff = Math.abs(cum[minEnd] - targetPos);
    for (let end = minEnd + 1; end <= maxEnd; end++) {
      const diff = Math.abs(cum[end] - targetPos);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestEnd = end;
      }
    }
    out.push(items.slice(start, bestEnd).join(joiner));
    start = bestEnd;
  }
  out.push(items.slice(start).join(joiner));
  return out;
}

function alignBilingualSentences(enText, zhText) {
  const es = splitEnSentences(enText);
  const zhRaw = String(zhText || '').trim();
  if (!es.length) {
    const enRaw = String(enText || '').trim();
    return (enRaw || zhRaw) ? [{ en: enRaw, zh: zhRaw }] : [];
  }
  const zs = splitZhSentences(zhRaw);
  if (!zs.length) {
    return es.map(en => ({ en, zh: '' }));
  }
  while (zs.length < es.length) {
    if (!splitLongestByDelimiter(zs, '；', false) && !splitLongestByDelimiter(zs, '——', false)) {
      break;
    }
  }
  while (es.length < zs.length) {
    if (!splitLongestByDelimiter(es, ';', true)) {
      break;
    }
  }
  if (es.length === zs.length) {
    return es.map((en, i) => ({ en, zh: zs[i] }));
  }
  if (es.length > zs.length) {
    const groupedEn = groupToTargetCount(es, zs.length, ' ');
    return groupedEn.map((en, i) => ({ en, zh: zs[i] }));
  }
  const groupedZh = groupToTargetCount(zs, es.length, '');
  return es.map((en, i) => ({ en, zh: groupedZh[i] }));
}

function buildSentenceCuesFromTurns(turns, { onlyIfLong = false } = {}) {
  const cues = [];
  const list = Array.isArray(turns) ? turns : [];
  for (let tIdx = 0; tIdx < list.length; tIdx++) {
    const tn = list[tIdx];
    const start = Number.isFinite(tn.start_s) ? tn.start_s : 0;
    const end = Number.isFinite(tn.end_s) ? tn.end_s : (start + 2);
    const dur = Math.max(0.2, end - start);
    const enText = String(tn.text || '').trim();
    const zhText = String(tn.text_zh || '').trim();
    const wordCount = enText ? enText.split(/\s+/).length : 0;
    const pairs = (onlyIfLong && wordCount <= 35)
      ? [{ en: enText, zh: zhText }]
      : alignBilingualSentences(enText, zhText);
    if (!pairs.length) continue;
    const weights = pairs.map(p => Math.max(8, p.en.replace(/\s+/g, ' ').length));
    const totalW = weights.reduce((acc, w) => acc + w, 0) || 1;
    let cursor = start;
    for (let j = 0; j < pairs.length; j++) {
      const cStart = j === 0 ? start : cursor;
      const cEnd = j === pairs.length - 1 ? end : Math.min(end, cStart + (dur * weights[j]) / totalW);
      cursor = cEnd;
      cues.push({
        turnIdx: tIdx,
        sentIdx: j,
        isTurnStart: j === 0,
        speaker: tn.speaker,
        text: pairs[j].en,
        text_zh: pairs[j].zh,
        start_s: cStart,
        end_s: Math.max(cStart, cEnd),
      });
    }
  }
  return cues;
}

function buildShadowingNaturalCues(nat, slow) {
  if (!nat?.text) return [];
  const pairs = alignBilingualSentences(nat.text, nat.text_zh);
  if (!pairs.length) return [];
  const totalDur = Number(nat.duration_s) > 0 ? Number(nat.duration_s) : 30;
  const slowChunks = Array.isArray(slow?.chunks) ? slow.chunks : [];

  let weights = null;
  if (slowChunks.length) {
    const chunkStats = slowChunks.map(ck => ({
      words: String(ck.text || '').trim().split(/\s+/).filter(Boolean).length,
      dur: Math.max(0.1, (Number(ck.end_s) || 0) - (Number(ck.start_s) || 0)),
    }));
    const totalChunkWords = chunkStats.reduce((acc, c) => acc + c.words, 0);
    const totalPairWords = pairs.reduce(
      (acc, p) => acc + p.en.trim().split(/\s+/).filter(Boolean).length,
      0
    );
    if (totalChunkWords > 0 && Math.abs(totalChunkWords - totalPairWords) <= Math.max(3, Math.round(totalPairWords * 0.1))) {
      const matched = [];
      let cIdx = 0;
      let valid = true;
      for (let i = 0; i < pairs.length; i++) {
        const targetWords = pairs[i].en.trim().split(/\s+/).filter(Boolean).length;
        let accWords = 0;
        let accDur = 0;
        if (i === pairs.length - 1) {
          while (cIdx < chunkStats.length) {
            accDur += chunkStats[cIdx].dur;
            cIdx += 1;
          }
        } else {
          while (cIdx < chunkStats.length && (accWords === 0 || accWords < targetWords)) {
            const nextWords = accWords + chunkStats[cIdx].words;
            if (accWords > 0 && Math.abs(nextWords - targetWords) > Math.abs(accWords - targetWords)) {
              break;
            }
            accWords = nextWords;
            accDur += chunkStats[cIdx].dur;
            cIdx += 1;
          }
        }
        if (accDur <= 0) {
          valid = false;
          break;
        }
        matched.push(accDur);
      }
      if (valid && matched.length === pairs.length) {
        weights = matched;
      }
    }
  }

  if (!weights) {
    weights = pairs.map(p => Math.max(8, p.en.replace(/\s+/g, ' ').length));
  }
  const totalW = weights.reduce((acc, w) => acc + w, 0) || 1;
  let cursor = 0;
  return pairs.map((p, idx) => {
    const cStart = idx === 0 ? 0 : cursor;
    const cEnd = idx === pairs.length - 1 ? totalDur : Math.min(totalDur, cStart + (totalDur * weights[idx]) / totalW);
    cursor = cEnd;
    return {
      text: p.en,
      text_zh: p.zh,
      start_s: cStart,
      end_s: Math.max(cStart, cEnd),
      estimated: true,
    };
  });
}

// Vocab engine extracted to ./modules/vocab-engine.js

// =========================================================================
// Helpers & SVG Artwork
// =========================================================================
function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function fmtTimePad(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function fmtSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Helper functions & cast/avatar imported from ./modules/cast-data.js

function isReducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function eqIndicatorHtml(isPlaying) {
  return `<span class="eq-bars ${isPlaying ? 'is-playing' : ''}" aria-hidden="true"><i></i><i></i><i></i></span><span class="eq-static-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg></span>`;
}

// 6 Distinct Original Abstract Geometric SVG Center Labels (Stage 1–6)
// Uses theme-harmonized tokens, ZERO text inside art, ZERO external images
function stageCenterLabelSvg(stageNum) {
  const s = Number(stageNum) || 1;
  switch (s) {
    case 1:
      // Stage 1 (B1 · Campus 1-on-1): Concentric Orbital Arcs + Golden Ratio Dual Circles
      return `
        <circle cx="100" cy="100" r="36" fill="var(--surface2)"/>
        <circle cx="92" cy="100" r="18" fill="none" stroke="var(--amber)" stroke-width="2.2"/>
        <circle cx="108" cy="100" r="18" fill="none" stroke="var(--eng-teal)" stroke-width="2.2" opacity="0.9"/>
        <path d="M72 82 A34 34 0 0 1 128 82" fill="none" stroke="var(--sand)" stroke-width="1.5" stroke-dasharray="3 3"/>
        <circle cx="100" cy="74" r="3.2" fill="var(--amber)"/>`;
    case 2:
      // Stage 2 (B1->B1+ · Cross-Cultural Group): Interlocking Tri-Petal Venn Geometry
      return `
        <circle cx="100" cy="100" r="36" fill="var(--surface2)"/>
        <circle cx="100" cy="86" r="14" fill="var(--amber-soft)" stroke="var(--amber)" stroke-width="1.8"/>
        <circle cx="88" cy="108" r="14" fill="var(--eng-teal-soft)" stroke="var(--eng-teal)" stroke-width="1.8"/>
        <circle cx="112" cy="108" r="14" fill="var(--eng-green-soft)" stroke="var(--eng-green)" stroke-width="1.8"/>`;
    case 3:
      // Stage 3 (B1+ · Seminar Debate): Opposing Prism Triangles & Axis
      return `
        <circle cx="100" cy="100" r="36" fill="var(--surface2)"/>
        <polygon points="100,68 124,110 76,110" fill="var(--amber-soft)" stroke="var(--amber)" stroke-width="1.8"/>
        <polygon points="100,132 124,90 76,90" fill="var(--eng-teal-soft)" stroke="var(--eng-teal)" stroke-width="1.8"/>
        <line x1="70" y1="100" x2="130" y2="100" stroke="var(--sand)" stroke-width="1.2" opacity="0.7"/>`;
    case 4:
      // Stage 4 (B1+->B2 · Data & Visualization): Radial Bar Chart + Trend Arc
      return `
        <circle cx="100" cy="100" r="36" fill="var(--surface2)"/>
        <rect x="78" y="102" width="6" height="16" rx="2" fill="var(--eng-teal)"/>
        <rect x="88" y="92" width="6" height="26" rx="2" fill="var(--sand)"/>
        <rect x="98" y="84" width="6" height="34" rx="2" fill="var(--amber)"/>
        <rect x="108" y="95" width="6" height="23" rx="2" fill="var(--eng-green)"/>
        <rect x="118" y="78" width="6" height="40" rx="2" fill="var(--eng-coral)"/>
        <path d="M76 96 Q98 70 124 76" fill="none" stroke="var(--amber)" stroke-width="1.6"/>`;
    case 5:
      // Stage 5 (B2 · Formal Debate & Policy): Balanced Concentric Octagon & Scales
      return `
        <circle cx="100" cy="100" r="36" fill="var(--surface2)"/>
        <polygon points="100,68 122,78 132,100 122,122 100,132 78,122 68,100 78,78" fill="none" stroke="var(--amber)" stroke-width="1.8"/>
        <rect x="83" y="83" width="34" height="34" transform="rotate(45 100 100)" fill="var(--eng-coral-soft)" stroke="var(--eng-coral)" stroke-width="1.6"/>
        <circle cx="100" cy="100" r="10" fill="none" stroke="var(--eng-teal)" stroke-width="1.6"/>`;
    default:
      // Stage 6 (B2->B2+ · International Symposium): Starburst Compass / Crown
      return `
        <circle cx="100" cy="100" r="36" fill="var(--surface2)"/>
        <path d="M100 66 L106 94 L134 100 L106 106 L100 134 L94 106 L66 100 L94 94 Z" fill="var(--amber-soft)" stroke="var(--amber)" stroke-width="1.6"/>
        <circle cx="100" cy="100" r="22" fill="none" stroke="var(--eng-teal)" stroke-width="1.4" stroke-dasharray="4 3"/>
        <circle cx="100" cy="100" r="11" fill="none" stroke="var(--sand)" stroke-width="1.5"/>`;
  }
}

function buildVinylSvg(stageNum, spinning = false, uid = 'v') {
  const grooves = [88, 82, 76, 70, 64, 58, 52, 46]
    .map(r => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--vinyl-groove)" stroke-width="0.9"/>`)
    .join('');
  return `
    <svg class="vinyl-disc-svg ${spinning ? 'is-spinning' : ''}" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <linearGradient id="sheen-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="var(--vinyl-sheen)" stop-opacity="0.9"/>
          <stop offset="45%" stop-color="transparent" stop-opacity="0"/>
          <stop offset="55%" stop-color="transparent" stop-opacity="0"/>
          <stop offset="100%" stop-color="var(--vinyl-sheen)" stop-opacity="0.7"/>
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="97" fill="var(--vinyl-rim)" stroke="var(--line)" stroke-width="2"/>
      ${grooves}
      <circle cx="100" cy="100" r="95" fill="url(#sheen-${uid})"/>
      <circle cx="100" cy="100" r="40" fill="none" stroke="var(--amber)" stroke-width="2.2"/>
      ${stageCenterLabelSvg(stageNum)}
      <circle cx="100" cy="100" r="6" fill="var(--bg)" stroke="var(--amber)" stroke-width="2"/>
    </svg>`;
}

let sharedChimeCtx = null;
function unlockSharedChimeCtx() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedChimeCtx) sharedChimeCtx = new AudioCtx();
    if (sharedChimeCtx.state === 'suspended') sharedChimeCtx.resume().catch(() => {});
    return sharedChimeCtx;
  } catch {
    return null;
  }
}
if (typeof document !== 'undefined') {
  const unlockOnce = () => unlockSharedChimeCtx();
  document.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
  document.addEventListener('keydown', unlockOnce, { once: true, passive: true });
}

function playSynthChime(kind = 'soft') {
  try {
    const ctx = unlockSharedChimeCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const freqs = kind === 'start' ? [587.33, 880] : kind === 'end' ? [784, 523.25] : [659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });
  } catch {}
}

function buildClozeHtml(text, turnIdx, esc) {
  let blankCounter = 0;
  const tokens = String(text || '').split(/(\b[A-Za-z][A-Za-z'-]{4,}\b)/g);
  return tokens.map((tok, i) => {
    if (i % 2 === 1) {
      const lower = tok.toLowerCase();
      const hash = (turnIdx * 31 + i * 17 + lower.charCodeAt(0)) % 4;
      if (!CLOZE_STOPWORDS.has(lower) && hash === 0 && blankCounter < 4) {
        blankCounter += 1;
        const hint = `${tok[0]}${'_'.repeat(Math.min(6, Math.max(3, tok.length - 1)))}`;
        return `<button type="button" class="cloze-blank" data-word="${esc(tok)}" title="点击揭晓">${esc(hint)}</button>`;
      }
    }
    return esc(tok);
  }).join('');
}

// Smooth container-only vertical scroll animation (240ms cubic ease-out, never scrolls outer page)
function smoothCenterInsideContainer(container, targetEl) {
  if (!container || !targetEl || container.classList.contains('is-expanded')) return;
  if (container.scrollHeight <= container.clientHeight + 2) return;
  const cRect = container.getBoundingClientRect();
  const tRect = targetEl.getBoundingClientRect();
  const currentTop = container.scrollTop;
  const targetTop = tRect.height > cRect.height * 0.72
    ? currentTop + (tRect.top - cRect.top) - 18
    : currentTop + (tRect.top - cRect.top) - (cRect.height / 2) + (tRect.height / 2);
  const clamped = Math.max(0, Math.min(container.scrollHeight - container.clientHeight, targetTop));
  if (Math.abs(clamped - currentTop) < 3) return;

  if (isReducedMotion()) {
    container.scrollTop = clamped;
    return;
  }

  const start = performance.now();
  const dur = 240;
  if (container._scrollAnimId) cancelAnimationFrame(container._scrollAnimId);
  const step = now => {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    container.scrollTop = currentTop + (clamped - currentTop) * eased;
    if (t < 1) container._scrollAnimId = requestAnimationFrame(step);
    else container._scrollAnimId = null;
  };
  container._scrollAnimId = requestAnimationFrame(step);
}

// =========================================================================
// SINGLETON PERSISTENT AUDIO ENGINE + CROSS-ROUTE MINI PLAYER + QUEUE DRAWER
// =========================================================================
const engine = {
  initialized: false,
  audio: new Audio(),
  helpers: null,
  queue: [],       // [{ id, url, title, subtitle, docId, chapterId, stage, group, subKey, duration_s }]
  currentIndex: -1,
  isPlaying: false,
  speed: 1.0,
  volume: 1.0,
  muted: false,
  repeatTrack: false,
  // A-B Loop (active when playing shadowing track)
  loopA: null,
  loopB: null,
  loopEnabled: false,
  loopChunkIdx: null,
  loopTrackUrl: '',
  // rAF handle
  rafId: null,
  lastRafSyncTs: 0,
  // Mounted stage view callback (set when inside an English chapter reader, detached on route leave)
  stageListener: null,
  // Current chapter/course context for "载入本章5轨" / "载入本阶段" inside queue drawer
  activeContext: null,
  // Drawer state
  drawerOpen: false,
  drawerReturnFocusSel: '',
  clearConfirmPending: false,
  // Clear A-B loop & restore resume tracking
  pendingResumeTime: null,
  pendingResumeUrl: '',
  lastPosSaveTs: 0,
  lastMediaPosTs: 0,
  // DOM refs
  miniEl: null,
  miniRefs: null,
  scrimEl: null,
  drawerEl: null,
  liveRegionEl: null,
  miniHiddenByUser: false,
};

engine.audio.preload = 'none';

const SCENE_ASSET_VER = '7706b2d6';
const scenesManifestCache = new Map();
const sceneImgLoaded = new Set();
const sceneImgPromises = new Map();
const manifestCache = new Map();

function getSceneImageUrl(frameFile, helpers, { full = false } = {}) {
  if (!frameFile) return '';
  const cfg = helpers?.CFG || {};
  const joinFn = helpers?.joinBase || ((base, rel) => (base ? `${base.replace(/\/+$/, '')}/${rel.replace(/^\/+/, '')}` : `./${rel.replace(/^\.\//, '')}`));
  const isMobile = !full && typeof window !== 'undefined' && window.innerWidth <= 760;
  const subDir = isMobile ? 'assets/english-36/scenes/m' : 'assets/english-36/scenes';
  return joinFn(cfg.assetBase || '', `${subDir}/${frameFile}?v=${SCENE_ASSET_VER}`);
}

function preloadSceneImage(url) {
  if (!url) return Promise.resolve('');
  if (sceneImgLoaded.has(url)) return Promise.resolve(url);
  if (sceneImgPromises.has(url)) return sceneImgPromises.get(url);
  const p = new Promise(resolve => {
    const img = new Image();
    const finish = ok => {
      if (ok) sceneImgLoaded.add(url);
      resolve(ok ? url : '');
    };
    img.onload = () => {
      if (img.decode) img.decode().catch(() => {}).finally(() => finish(true));
      else finish(true);
    };
    img.onerror = () => finish(false);
    img.src = url;
  });
  sceneImgPromises.set(url, p);
  return p;
}

export function prefetchAudioManifest(manifestUrl) {
  if (!manifestUrl) return Promise.resolve(null);
  if (manifestCache.has(manifestUrl)) return manifestCache.get(manifestUrl);
  const p = fetch(manifestUrl)
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .catch(err => {
      manifestCache.delete(manifestUrl);
      throw err;
    });
  manifestCache.set(manifestUrl, p);
  return p;
}

export function loadScenesManifest(helpers, seasonCode = '') {
  const key = seasonCode || '__all__';
  if (scenesManifestCache.has(key)) return scenesManifestCache.get(key);
  const joinFn = helpers?.joinBase || ((base, rel) => (base ? `${base.replace(/\/+$/, '')}/${rel.replace(/^\/+/, '')}` : `./${rel.replace(/^\.\//, '')}`));
  const fallbackFull = () => {
    if (key !== '__all__' && scenesManifestCache.has('__all__')) return scenesManifestCache.get('__all__');
    const fullUrl = joinFn('', 'data/scenes.json');
    const fp = fetch(fullUrl)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .catch(() => {
        scenesManifestCache.delete('__all__');
        return {};
      });
    if (!scenesManifestCache.has('__all__')) scenesManifestCache.set('__all__', fp);
    return fp;
  };
  const p = seasonCode
    ? fetch(joinFn('', `data/scenes/${seasonCode}.json`))
        .then(r => (r.ok ? r.json() : fallbackFull()))
        .catch(() => fallbackFull())
    : fallbackFull();
  scenesManifestCache.set(key, p);
  p.then(v => { if (!v || !Object.keys(v).length) scenesManifestCache.delete(key); });
  return p;
}

function resolveSeasonCode(course, rawManifest) {
  const cid = String(course?.id || rawManifest?.course_id || '');
  if (cid.includes('english-01') || cid === 'academic-english-36') return 's1';
  if (cid.includes('english-02') || cid === 'meridian-year-abroad-24') return 's2';
  if (cid.includes('english-03') || cid === 'meridian-deep-water-24') return 's3';
  if (cid.includes('english-04') || cid === 'meridian-field-notes-16') return 'fn';
  if (cid.includes('english-05') || cid === 'meridian-after-hours-8') return 'ah';
  return String(rawManifest?.season_code || '');
}

function currentTrack() {
  if (engine.currentIndex >= 0 && engine.currentIndex < engine.queue.length) {
    return engine.queue[engine.currentIndex];
  }
  return null;
}

function saveQueueState() {
  try {
    const payload = {
      queue: engine.queue.slice(0, 120),
      currentIndex: engine.currentIndex,
      speed: engine.speed,
    };
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

function readTrackPositions() {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeTrackPositions(map) {
  try {
    const entries = Object.entries(map);
    if (entries.length > 60) {
      entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
      map = Object.fromEntries(entries.slice(0, 60));
    }
    localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

function getSavedTrackPosition(url) {
  if (!url) return 0;
  const rec = readTrackPositions()[url];
  const t = Number(rec?.t);
  return Number.isFinite(t) && t > 2 ? t : 0;
}

function clearTrackPosition(url) {
  if (!url) return;
  const map = readTrackPositions();
  if (url in map) {
    delete map[url];
    writeTrackPositions(map);
  }
}

function saveTrackPosition(url, t, dur, force = false) {
  if (!url) return;
  const now = Date.now();
  if (!force && now - engine.lastPosSaveTs < 3000) return;
  engine.lastPosSaveTs = now;
  const pos = Number(t) || 0;
  const d = Number(dur) || 0;
  if (pos < 2 || (d > 0 && d - pos < 3)) {
    clearTrackPosition(url);
    return;
  }
  const map = readTrackPositions();
  map[url] = { t: Math.round(pos * 10) / 10, d: Math.round(d), ts: now };
  writeTrackPositions(map);
}

function syncMediaSessionMetadata(tr) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (!tr || typeof window.MediaMetadata !== 'function') return;
  try {
    let artworkSrc = '';
    try { artworkSrc = new URL('./icons/icon-512.png', location.href).href; } catch {}
    const artwork = artworkSrc ? [{ src: artworkSrc, sizes: '512x512', type: 'image/png' }] : [];
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: tr.title || 'Junfeng Audio Studio',
      artist: tr.subtitle || 'Meridian English Audio Studio',
      album: tr.stage ? `Meridian Stage ${tr.stage}` : 'Junfeng Lectures',
      artwork,
    });
  } catch {}
}

function syncMediaSessionPosition(force = false) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (typeof navigator.mediaSession.setPositionState !== 'function') return;
  const now = performance.now();
  if (!force && now - engine.lastMediaPosTs < 1000) return;
  const dur = engine.audio.duration;
  if (!Number.isFinite(dur) || dur <= 0) return;
  const pos = Math.min(dur, Math.max(0, Number(engine.audio.currentTime) || 0));
  const rate = Number(engine.audio.playbackRate) || 1.0;
  engine.lastMediaPosTs = now;
  try {
    navigator.mediaSession.setPositionState({
      duration: dur,
      playbackRate: rate > 0 ? rate : 1.0,
      position: pos,
    });
  } catch {}
}

function getEffectiveCurrentTime() {
  if (engine.pendingResumeTime !== null && engine.pendingResumeUrl === (engine.audio.datasetUrl || '')) {
    return engine.pendingResumeTime;
  }
  return engine.audio.currentTime || 0;
}

function loadQueueState() {
  try {
    const rawVol = localStorage.getItem(VOL_STORAGE_KEY);
    if (rawVol != null) {
      const v = parseFloat(rawVol);
      if (Number.isFinite(v) && v >= 0 && v <= 1) {
        engine.volume = v;
        engine.audio.volume = v;
      }
    }
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.queue) && parsed.queue.length) {
      engine.queue = parsed.queue.filter(it => it && it.url && it.title);
      engine.currentIndex = Math.min(
        engine.queue.length - 1,
        Math.max(0, Number(parsed.currentIndex) || 0),
      );
      if (SPEEDS.includes(Number(parsed.speed))) engine.speed = Number(parsed.speed);
      const tr = currentTrack();
      if (tr) {
        // ALWAYS restore paused & lazy metadata — do NOT fetch audio bytes at boot
        engine.audio.src = tr.url;
        engine.audio.datasetUrl = tr.url;
        const saved = tr.group !== 'qa_box' ? getSavedTrackPosition(tr.url) : 0;
        if (saved > 2) {
          engine.pendingResumeTime = saved;
          engine.pendingResumeUrl = tr.url;
        } else {
          engine.audio.currentTime = 0;
        }
        engine.audio.playbackRate = tr.group === 'qa_box' ? 1.0 : engine.speed;
        syncMediaSessionMetadata(tr);
      }
    }
  } catch {}
}

function announceLive(msg) {
  if (!engine.liveRegionEl) return;
  engine.liveRegionEl.textContent = '';
  requestAnimationFrame(() => {
    if (engine.liveRegionEl) engine.liveRegionEl.textContent = msg;
  });
}

function shouldSpinVinyl() {
  return engine.isPlaying && !document.hidden && !isReducedMotion();
}

function startRafLoop() {
  if (engine.rafId) return;
  const tick = now => {
    const ct = engine.audio.currentTime || 0;
    // Enforce A-B loop every frame for exact loop boundary timing
    const tr = currentTrack();
    if (
      engine.loopEnabled &&
      engine.loopA !== null &&
      engine.loopB !== null &&
      engine.loopB > engine.loopA &&
      tr && tr.url === engine.loopTrackUrl &&
      ct >= engine.loopB
    ) {
      engine.audio.currentTime = engine.loopA;
    }
    if (now - engine.lastRafSyncTs >= 50) {
      engine.lastRafSyncTs = now;
      syncMiniProgress();
      engine.stageListener?.onTick?.(getEffectiveCurrentTime());
      if (tr && tr.group !== 'qa_box') {
        saveTrackPosition(tr.url, ct, engine.audio.duration || tr.duration_s || 0, false);
      }
      syncMediaSessionPosition(false);
    }
    if (engine.isPlaying) {
      engine.rafId = requestAnimationFrame(tick);
    } else {
      engine.rafId = null;
    }
  };
  engine.lastRafSyncTs = 0;
  engine.rafId = requestAnimationFrame(tick);
}

function stopRafLoop() {
  if (engine.rafId) {
    cancelAnimationFrame(engine.rafId);
    engine.rafId = null;
  }
}

function playTrackObject(trackObj, { autoPlay = true, addToQueue = true, startTime = null } = {}) {
  if (!trackObj || !trackObj.url) return;
  engine.miniHiddenByUser = false;

  const prevUrl = engine.audio.datasetUrl || '';
  if (prevUrl && prevUrl !== trackObj.url && currentTrack()?.group !== 'qa_box') {
    saveTrackPosition(prevUrl, engine.audio.currentTime || 0, engine.audio.duration || currentTrack()?.duration_s || 0, true);
  }

  // Clear A-B loop if switching tracks
  if (engine.loopTrackUrl && engine.loopTrackUrl !== trackObj.url) {
    engine.loopA = null;
    engine.loopB = null;
    engine.loopEnabled = false;
    engine.loopChunkIdx = null;
    engine.loopTrackUrl = '';
  }

  let idx = engine.queue.findIndex(q => q.url === trackObj.url);
  if (idx >= 0) {
    engine.queue[idx] = { ...engine.queue[idx], ...trackObj };
    engine.currentIndex = idx;
  } else if (addToQueue) {
    const insertAt = engine.currentIndex >= 0 ? engine.currentIndex + 1 : 0;
    engine.queue.splice(insertAt, 0, trackObj);
    engine.currentIndex = insertAt;
  } else {
    engine.queue = [trackObj];
    engine.currentIndex = 0;
  }

  const sameSrc = engine.audio.datasetUrl === trackObj.url;
  const resumeAt = Number.isFinite(startTime)
    ? startTime
    : (!sameSrc && trackObj.group !== 'qa_box' ? getSavedTrackPosition(trackObj.url) : null);

  if (!sameSrc) {
    if (Number.isFinite(resumeAt) && resumeAt > 0) {
      engine.pendingResumeTime = resumeAt;
      engine.pendingResumeUrl = trackObj.url;
    } else {
      engine.pendingResumeTime = null;
      engine.pendingResumeUrl = '';
    }
    engine.audio.src = trackObj.url;
    engine.audio.datasetUrl = trackObj.url;
    engine.audio.load();
  } else if (Number.isFinite(startTime)) {
    engine.pendingResumeTime = null;
    engine.pendingResumeUrl = '';
    try { engine.audio.currentTime = startTime; } catch {}
  }
  engine.audio.playbackRate = trackObj.group === 'qa_box' ? 1.0 : engine.speed;
  saveQueueState();
  syncMediaSessionMetadata(trackObj);
  renderPersistentMini();
  renderQueueDrawer();
  engine.stageListener?.onTrackChange?.(trackObj);

  if (autoPlay) {
    engine.audio.play().catch(err => {
      if (err?.name !== 'AbortError') {
        engine.isPlaying = false;
        stopRafLoop();
        syncVinylSpinState();
        renderPersistentMini();
      }
    });
  }
}

function playQueueIndex(idx, autoPlay = true, { startTime = null } = {}) {
  if (idx < 0 || idx >= engine.queue.length) return;
  const prevUrl = engine.audio.datasetUrl || '';
  const tr = engine.queue[idx];
  if (prevUrl && prevUrl !== tr.url && currentTrack()?.group !== 'qa_box') {
    saveTrackPosition(prevUrl, engine.audio.currentTime || 0, engine.audio.duration || currentTrack()?.duration_s || 0, true);
  }
  engine.currentIndex = idx;
  engine.miniHiddenByUser = false;
  if (engine.loopTrackUrl && engine.loopTrackUrl !== tr.url) {
    engine.loopA = null;
    engine.loopB = null;
    engine.loopEnabled = false;
    engine.loopChunkIdx = null;
    engine.loopTrackUrl = '';
  }
  const resumeAt = Number.isFinite(startTime)
    ? startTime
    : (tr.group !== 'qa_box' ? getSavedTrackPosition(tr.url) : null);
  if (Number.isFinite(resumeAt) && resumeAt > 0) {
    engine.pendingResumeTime = resumeAt;
    engine.pendingResumeUrl = tr.url;
  } else {
    engine.pendingResumeTime = null;
    engine.pendingResumeUrl = '';
  }
  engine.audio.src = tr.url;
  engine.audio.datasetUrl = tr.url;
  engine.audio.load();
  engine.audio.playbackRate = tr.group === 'qa_box' ? 1.0 : engine.speed;
  saveQueueState();
  syncMediaSessionMetadata(tr);
  renderPersistentMini();
  renderQueueDrawer();
  engine.stageListener?.onTrackChange?.(tr);
  if (autoPlay) {
    engine.audio.play().catch(err => {
      if (err?.name !== 'AbortError') {
        engine.isPlaying = false;
        stopRafLoop();
        syncVinylSpinState();
        renderPersistentMini();
      }
    });
  }
}

function playNextInQueue() {
  if (engine.currentIndex + 1 < engine.queue.length) {
    playQueueIndex(engine.currentIndex + 1, true);
    announceLive(`下一轨：${currentTrack()?.title || ''}`);
  }
}

function playPrevInQueue() {
  if (engine.audio.currentTime > 3) {
    engine.audio.currentTime = 0;
    return;
  }
  if (engine.currentIndex > 0) {
    playQueueIndex(engine.currentIndex - 1, true);
    announceLive(`上一轨：${currentTrack()?.title || ''}`);
  } else {
    engine.audio.currentTime = 0;
  }
}

function enqueueTracks(tracksList, { replace = false, autoPlayFirst = false, label = '' } = {}) {
  if (!tracksList.length) return;
  engine.miniHiddenByUser = false;
  if (replace) {
    engine.queue = [...tracksList];
    engine.currentIndex = 0;
    playQueueIndex(0, autoPlayFirst);
  } else {
    const existing = new Set(engine.queue.map(q => q.url));
    const added = [];
    for (const tr of tracksList) {
      if (!existing.has(tr.url)) {
        engine.queue.push(tr);
        existing.add(tr.url);
        added.push(tr);
      }
    }
    if (engine.currentIndex < 0 && engine.queue.length) {
      playQueueIndex(0, autoPlayFirst);
    } else {
      saveQueueState();
      renderPersistentMini();
      renderQueueDrawer();
    }
    announceLive(label ? `${label}（新增 ${added.length} 轨）` : `已加入队列 ${added.length} 轨`);
  }
}

// Build queue-ready tracks from a chapter's audio_manifest.json
function manifestToQueueTracks(rawManifest, manifestUrl, doc) {
  const tr = rawManifest.tracks || rawManifest;
  const audioDirBase = manifestUrl.replace(/\/[^/]+$/, '');
  const resolveUrl = rel => (!rel ? '' : (/^(https?:|\/)/.test(rel) ? rel : `${audioDirBase}/${rel.replace(/^\.\//, '')}`));
  const cm = doc.chapterMeta || {};
  const stage = cm.stage || rawManifest.stage || 1;
  const chPrefix = `CH ${doc.num || String(cm.number || '').padStart(2, '0')}`;
  const subBase = `${chPrefix} · ${cm.themeZh || rawManifest.title_zh || doc.title}`;
  const out = [];

  const epIntro = tr.audio_00_episode_intro;
  if (epIntro?.file) {
    out.push({
      id: `${doc.id}:episode_intro`,
      url: resolveUrl(epIntro.file),
      title: `00 冷开场 · ${epIntro.title || 'Cold Open'}`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'episode_intro',
      subKey: 'episode_intro',
      duration_s: epIntro.duration_s || 0,
    });
  }
  const rA = tr.audio_01_readings?.reading_a;
  if (rA?.file) {
    out.push({
      id: `${doc.id}:reading_a`,
      url: resolveUrl(rA.file),
      title: `01A 精读 · ${rA.title || 'Reading A'}`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'readings',
      subKey: 'reading_a',
      duration_s: rA.duration_s || 0,
    });
  }
  const rB = tr.audio_01_readings?.reading_b;
  if (rB?.file) {
    out.push({
      id: `${doc.id}:reading_b`,
      url: resolveUrl(rB.file),
      title: `01B 精读 · ${rB.title || 'Reading B'}`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'readings',
      subKey: 'reading_b',
      duration_s: rB.duration_s || 0,
    });
  }
  const shSlow = tr.audio_02_shadowing?.slow_chunked;
  if (shSlow?.file) {
    out.push({
      id: `${doc.id}:slow_chunked`,
      url: resolveUrl(shSlow.file),
      title: `02 跟读 · 慢速意群断句 (${shSlow.speed || 0.85}x)`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'shadowing',
      subKey: 'slow_chunked',
      duration_s: shSlow.duration_s || 0,
    });
  }
  const shNat = tr.audio_02_shadowing?.natural_flow;
  if (shNat?.file) {
    out.push({
      id: `${doc.id}:natural_flow`,
      url: resolveUrl(shNat.file),
      title: `02 跟读 · 自然流利连读 (${shNat.speed || 1.0}x)`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'shadowing',
      subKey: 'natural_flow',
      duration_s: shNat.duration_s || 0,
    });
  }
  const dlg = tr.audio_03_scene_dialogue;
  if (dlg?.file) {
    out.push({
      id: `${doc.id}:dialogue`,
      url: resolveUrl(dlg.file),
      title: `03 连续剧正片 · ${dlg.scenario || cm.scenarioZh || 'Scene Dialogue'}`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'dialogue',
      subKey: 'dialogue',
      duration_s: dlg.duration_s || 0,
    });
  }
  const dr = tr.audio_04_drills;
  if (dr?.file) {
    out.push({
      id: `${doc.id}:drills`,
      url: resolveUrl(dr.file),
      title: `04 交互对练 · ${(dr.items || []).length} 组 × ${dr.repeat_pause_s || 4}s 留白`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'drills',
      subKey: 'drills',
      duration_s: dr.duration_s || 0,
    });
  }
  const epOutro = tr.audio_06_episode_outro;
  if (epOutro?.file) {
    out.push({
      id: `${doc.id}:episode_outro`,
      url: resolveUrl(epOutro.file),
      title: `06 片尾彩蛋 · ${epOutro.title || 'Outro & Preview'}`,
      subtitle: subBase,
      docId: doc.id,
      chapterId: cm.chapterId || rawManifest.chapter_id || '',
      stage,
      group: 'episode_outro',
      subKey: 'episode_outro',
      duration_s: epOutro.duration_s || 0,
    });
  }
  return out;
}

async function loadStageIntoQueue(track, helpers) {
  if (!track?.docs?.length) return;
  const readyDocs = track.docs.filter(d => d.audioManifest);
  if (!readyDocs.length) {
    announceLive('本阶段暂无已生成的配套音频');
    return;
  }
  const allTracks = [];
  for (const d of readyDocs) {
    try {
      const mUrl = helpers.joinBase(helpers.CFG.audioBase || '', d.audioManifest);
      const raw = await prefetchAudioManifest(mUrl);
      if (raw) allTracks.push(...manifestToQueueTracks(raw, mUrl, d));
    } catch {}
  }
  if (allTracks.length) {
    enqueueTracks(allTracks, { replace: false, autoPlayFirst: false, label: `已载入 ${track.name}` });
  }
}

// =========================================================================
// Persistent Mini Player DOM & Sync
// =========================================================================
function syncMiniProgress() {
  if (!engine.miniEl || engine.miniEl.hidden) return;
  const tr = currentTrack();
  const dur = engine.audio.duration || tr?.duration_s || 0;
  const cur = getEffectiveCurrentTime();
  const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
  const pctStr = `${pct.toFixed(1)}%`;

  const refs = engine.miniRefs || {
    fill: engine.miniEl.querySelector('#pmini-fill'),
    edgeFill: engine.miniEl.querySelector('#pmini-edge-fill'),
    curEl: engine.miniEl.querySelector('#pmini-cur'),
    durEl: engine.miniEl.querySelector('#pmini-dur'),
  };
  if (refs.fill && refs.fill.style.width !== pctStr) refs.fill.style.width = pctStr;
  if (refs.edgeFill && refs.edgeFill.style.width !== pctStr) refs.edgeFill.style.width = pctStr;
  setTextIfChanged(refs.curEl, fmtTime(cur));
  setTextIfChanged(refs.durEl, fmtTime(dur));
}

function syncVinylSpinState() {
  const spin = shouldSpinVinyl();
  document.querySelectorAll('.vinyl-disc-svg').forEach(svg => {
    svg.classList.toggle('is-spinning', spin);
  });
  document.querySelectorAll('.eq-bars').forEach(eq => {
    eq.classList.toggle('is-playing', spin);
  });
  engine.stageListener?.onPlayState?.(engine.isPlaying);
}

function renderPersistentMini() {
  if (!engine.miniEl || !engine.helpers) return;
  const { esc } = engine.helpers;
  const tr = currentTrack();
  const show = Boolean(tr) && !engine.miniHiddenByUser;
  engine.miniEl.hidden = !show;
  document.body.classList.toggle('has-mini-player', show);
  if (!show) return;

  const spin = shouldSpinVinyl();
  const dur = engine.audio.duration || tr.duration_s || 0;
  const cur = getEffectiveCurrentTime();
  const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
  const volPct = Math.round((engine.muted ? 0 : engine.volume) * 100);

  engine.miniEl.innerHTML = `
    <div class="mini-edge-seek" id="pmini-edge-seek" role="slider" aria-label="移动端顶部进度条" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="${Math.round(cur)}" aria-valuetext="${fmtTime(cur)} / ${fmtTime(dur)}">
      <div class="mini-edge-track"><div class="mini-edge-fill" id="pmini-edge-fill" style="width:${pct.toFixed(2)}%"></div></div>
    </div>

    <div class="pmini-left">
      <div class="pmini-vinyl">${buildVinylSvg(tr.stage || 1, spin, 'mini')}</div>
      <div class="pmini-meta">
        <a class="pmini-title" href="${tr.docId ? `#read/${esc(tr.docId)}` : '#'}" title="跳转到对应章节">${esc(tr.title)}</a>
        <div class="pmini-sub">${esc(tr.subtitle || '')}</div>
      </div>
    </div>

    <div class="pmini-center">
      <div class="pmini-controls">
        <button type="button" class="pmini-icon-btn" id="pmini-prev" aria-label="上一轨" title="上一轨">⏮</button>
        <button type="button" class="pmini-icon-btn" id="pmini-back5" aria-label="后退 5 秒" title="后退 5 秒">-5s</button>
        <button type="button" class="pmini-play-btn" id="pmini-play" aria-label="${engine.isPlaying ? '暂停' : '播放'}">${engine.isPlaying ? '❚❚' : '▶'}</button>
        <button type="button" class="pmini-icon-btn" id="pmini-fwd5" aria-label="前进 5 秒" title="前进 5 秒">+5s</button>
        <button type="button" class="pmini-icon-btn" id="pmini-next" aria-label="下一轨" title="下一轨">⏭</button>
      </div>
      <div class="pmini-seek-row">
        <span class="pmini-time" id="pmini-cur">${fmtTime(cur)}</span>
        <div class="pmini-scrubber" id="pmini-scrubber" role="slider" tabindex="0" aria-label="播放进度" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="${Math.round(cur)}" aria-valuetext="${fmtTime(cur)} / ${fmtTime(dur)}">
          <div class="pmini-scrubber-track"><div class="pmini-scrubber-fill" id="pmini-fill" style="width:${pct.toFixed(2)}%"></div></div>
        </div>
        <span class="pmini-time" id="pmini-dur">${fmtTime(dur)}</span>
      </div>
    </div>

    <div class="pmini-right">
      <div class="pmini-mobile-controls">
        <button type="button" class="pmini-play-btn" id="pmini-play-m" aria-label="${engine.isPlaying ? '暂停' : '播放'}">${engine.isPlaying ? '❚❚' : '▶'}</button>
        <button type="button" class="pmini-icon-btn" id="pmini-next-m" aria-label="下一轨">⏭</button>
      </div>
      <button type="button" class="pmini-icon-btn pmini-desktop-only" id="pmini-speed" title="切换倍速">${engine.speed}x</button>
      <button type="button" class="pmini-icon-btn pmini-desktop-only" id="pmini-mute" aria-label="静音切换" title="静音">${engine.muted || volPct === 0 ? '🔇' : '🔊'}</button>
      <input type="range" class="pmini-vol" id="pmini-vol" min="0" max="1" step="0.05" value="${engine.muted ? 0 : engine.volume}" aria-label="音量">
      <button type="button" class="pmini-icon-btn ${engine.drawerOpen ? 'active' : ''}" id="pmini-queue-btn" aria-label="打开播放队列" aria-expanded="${engine.drawerOpen}" aria-controls="queue-drawer">
        <span>队列</span>
        <span class="pmini-queue-badge">${engine.queue.length}</span>
      </button>
      <button type="button" class="pmini-icon-btn pmini-desktop-only" id="pmini-close" aria-label="隐藏底栏播放器" title="暂停并收起底栏">✕</button>
    </div>
  `;

  engine.miniRefs = {
    fill: engine.miniEl.querySelector('#pmini-fill'),
    edgeFill: engine.miniEl.querySelector('#pmini-edge-fill'),
    curEl: engine.miniEl.querySelector('#pmini-cur'),
    durEl: engine.miniEl.querySelector('#pmini-dur'),
  };

  const togglePlay = () => {
    if (engine.audio.paused) engine.audio.play().catch(() => {});
    else engine.audio.pause();
  };
  engine.miniEl.querySelector('#pmini-play')?.addEventListener('click', togglePlay);
  engine.miniEl.querySelector('#pmini-play-m')?.addEventListener('click', togglePlay);
  engine.miniEl.querySelector('#pmini-prev')?.addEventListener('click', playPrevInQueue);
  engine.miniEl.querySelector('#pmini-next')?.addEventListener('click', playNextInQueue);
  engine.miniEl.querySelector('#pmini-next-m')?.addEventListener('click', playNextInQueue);
  engine.miniEl.querySelector('#pmini-back5')?.addEventListener('click', () => {
    engine.audio.currentTime = Math.max(0, engine.audio.currentTime - 5);
    syncMiniProgress();
  });
  engine.miniEl.querySelector('#pmini-fwd5')?.addEventListener('click', () => {
    engine.audio.currentTime = Math.min(engine.audio.duration || tr.duration_s || 0, engine.audio.currentTime + 5);
    syncMiniProgress();
  });
  engine.miniEl.querySelector('#pmini-speed')?.addEventListener('click', () => {
    const idx = SPEEDS.indexOf(engine.speed);
    engine.speed = SPEEDS[(idx + 1) % SPEEDS.length];
    if (currentTrack()?.group !== 'qa_box') engine.audio.playbackRate = engine.speed;
    saveQueueState();
    renderPersistentMini();
    engine.stageListener?.onSpeedChange?.(engine.speed);
  });
  engine.miniEl.querySelector('#pmini-mute')?.addEventListener('click', () => {
    engine.muted = !engine.muted;
    engine.audio.muted = engine.muted;
    renderPersistentMini();
    engine.stageListener?.onVolumeChange?.();
  });
  engine.miniEl.querySelector('#pmini-vol')?.addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    engine.volume = Number.isFinite(v) ? v : 1;
    engine.muted = engine.volume === 0;
    engine.audio.volume = engine.volume;
    engine.audio.muted = engine.muted;
    const muteBtn = engine.miniEl.querySelector('#pmini-mute');
    if (muteBtn) muteBtn.textContent = engine.muted ? '🔇' : '🔊';
    try { localStorage.setItem(VOL_STORAGE_KEY, String(engine.volume)); } catch {}
    engine.stageListener?.onVolumeChange?.();
  });
  engine.miniEl.querySelector('#pmini-queue-btn')?.addEventListener('click', () => {
    if (engine.drawerOpen) closeQueueDrawer();
    else openQueueDrawer('#pmini-queue-btn');
  });
  engine.miniEl.querySelector('#pmini-close')?.addEventListener('click', () => {
    engine.audio.pause();
    engine.miniHiddenByUser = true;
    renderPersistentMini();
  });

  const bindMiniSeek = el => {
    if (!el) return;
    const seek = e => {
      const rect = el.getBoundingClientRect();
      const x = e.clientX;
      const pctSeek = Math.min(1, Math.max(0, (x - rect.left) / Math.max(1, rect.width)));
      const d = engine.audio.duration || tr.duration_s || 0;
      if (d > 0) {
        engine.pendingResumeTime = null;
        engine.audio.currentTime = pctSeek * d;
        syncMiniProgress();
        engine.stageListener?.onTick?.(engine.audio.currentTime);
      }
    };
    let down = false;
    el.addEventListener('pointerdown', e => {
      down = true;
      try { if (e.pointerId != null) el.setPointerCapture?.(e.pointerId); } catch {}
      seek(e);
    });
    el.addEventListener('pointermove', e => { if (down) seek(e); });
    const endDrag = () => { down = false; };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('lostpointercapture', endDrag);
    el.addEventListener('keydown', e => {
      const d = engine.audio.duration || tr.duration_s || 0;
      if (!d) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        engine.pendingResumeTime = null;
        const delta = e.key === 'ArrowRight' ? 5 : -5;
        engine.audio.currentTime = Math.min(d, Math.max(0, getEffectiveCurrentTime() + delta));
        syncMiniProgress();
        engine.stageListener?.onTick?.(engine.audio.currentTime);
      }
    });
  };
  bindMiniSeek(engine.miniEl.querySelector('#pmini-scrubber'));
  bindMiniSeek(engine.miniEl.querySelector('#pmini-edge-seek'));
}

// =========================================================================
// Accessible Right Slide-Over Queue Drawer
// =========================================================================
function openQueueDrawer(triggerSel = '#pmini-queue-btn') {
  if (!engine.drawerEl || !engine.scrimEl) return;
  engine.drawerReturnFocusSel = typeof triggerSel === 'string'
    ? triggerSel
    : (triggerSel?.id ? `#${triggerSel.id}` : '#pmini-queue-btn');
  engine.drawerOpen = true;
  engine.clearConfirmPending = false;
  engine.scrimEl.hidden = false;
  engine.drawerEl.hidden = false;
  renderQueueDrawer();
  renderPersistentMini();
  requestAnimationFrame(() => {
    engine.scrimEl.classList.add('is-open');
    engine.drawerEl.classList.add('is-open');
    engine.drawerEl.querySelector('#queue-close-btn')?.focus();
  });
}

function closeQueueDrawer() {
  if (!engine.drawerOpen || !engine.drawerEl || !engine.scrimEl) return;
  engine.drawerOpen = false;
  engine.clearConfirmPending = false;
  engine.scrimEl.classList.remove('is-open');
  engine.drawerEl.classList.remove('is-open');
  renderPersistentMini();
  setTimeout(() => {
    if (!engine.drawerOpen) {
      engine.scrimEl.hidden = true;
      engine.drawerEl.hidden = true;
    }
  }, 220);
  const retEl = engine.drawerReturnFocusSel ? document.querySelector(engine.drawerReturnFocusSel) : null;
  if (retEl && typeof retEl.focus === 'function') {
    retEl.focus({ preventScroll: true });
  }
}

function renderQueueDrawer() {
  if (!engine.drawerEl || !engine.helpers) return;
  const { esc } = engine.helpers;
  const cur = currentTrack();
  const upNext = engine.queue
    .map((item, idx) => ({ item, idx }))
    .filter(({ idx }) => idx > engine.currentIndex);
  const played = engine.queue
    .map((item, idx) => ({ item, idx }))
    .filter(({ idx }) => idx < engine.currentIndex);
  const ctx = engine.activeContext;
  const chapCount = ctx?.chapterTracks?.length || 0;

  const renderQueueRow = ({ item, idx }, isUpcoming) => `
    <div class="queue-row" data-qidx="${idx}">
      <button type="button" class="queue-row-main js-q-play" data-qidx="${idx}">
        <div class="queue-row-text">
          <div class="queue-row-title">${esc(item.title)}</div>
          <div class="queue-row-sub">${esc(item.subtitle || '')} · ${fmtTime(item.duration_s || 0)}</div>
        </div>
      </button>
      <div class="queue-row-btns">
        ${isUpcoming ? `<button type="button" class="q-act-btn js-q-up" data-qidx="${idx}" aria-label="上移 ${esc(item.title)}" title="上移" ${idx <= engine.currentIndex + 1 ? 'disabled' : ''}>↑</button>` : ''}
        ${isUpcoming ? `<button type="button" class="q-act-btn js-q-down" data-qidx="${idx}" aria-label="下移 ${esc(item.title)}" title="下移" ${idx >= engine.queue.length - 1 ? 'disabled' : ''}>↓</button>` : ''}
        <button type="button" class="q-act-btn js-q-next" data-qidx="${idx}" aria-label="设为下一首播放" title="下一首播放">⤴</button>
        <button type="button" class="q-act-btn danger js-q-del" data-qidx="${idx}" aria-label="从队列移除" title="移除">✕</button>
      </div>
    </div>`;

  engine.drawerEl.innerHTML = `
    <div class="queue-drawer-head">
      <h2>// 播放队列 <span class="pmini-queue-badge">${engine.queue.length}</span></h2>
      <button type="button" class="q-act-btn" id="queue-close-btn" aria-label="关闭播放队列">✕</button>
    </div>
    <div class="queue-drawer-actions">
      ${chapCount ? `<button type="button" class="eng-mini-btn" id="q-load-chapter">+ 载入本章 ${chapCount} 轨</button>` : ''}
      ${ctx?.stageTrack ? `<button type="button" class="eng-mini-btn" id="q-load-stage">+ 载入本阶段</button>` : ''}
      ${upNext.length ? (
        engine.clearConfirmPending
          ? `<button type="button" class="eng-mini-btn active" id="q-clear-confirm">确认清空待播 (${upNext.length})?</button>
             <button type="button" class="eng-mini-btn" id="q-clear-cancel">取消</button>`
          : `<button type="button" class="eng-mini-btn" id="q-clear-req">清空待播</button>`
      ) : ''}
    </div>
    <div class="queue-drawer-body">
      <div>
        <div class="queue-sec-label"><span>NOW PLAYING</span><span>${cur ? fmtTime(cur.duration_s || 0) : ''}</span></div>
        ${cur ? `
          <div class="queue-row is-active">
            <button type="button" class="queue-row-main" id="q-cur-toggle" aria-label="播放或暂停当前音轨">
              ${eqIndicatorHtml(shouldSpinVinyl())}
              <div class="queue-row-text">
                <div class="queue-row-title">${esc(cur.title)}</div>
                <div class="queue-row-sub">${esc(cur.subtitle || '')}</div>
              </div>
            </button>
          </div>` : `<div class="queue-empty">当前未选中音轨 · 点击任意章节音轨即可加入播放</div>`}
      </div>

      <div>
        <div class="queue-sec-label"><span>UP NEXT</span><span>${upNext.length} tracks</span></div>
        ${upNext.length ? `<div class="queue-list">${upNext.map(it => renderQueueRow(it, true)).join('')}</div>` : `<div class="queue-empty">待播队列为空 · 可点击上方「载入本章音轨」或「载入本阶段」</div>`}
      </div>

      ${played.length ? `
        <div>
          <div class="queue-sec-label"><span>PLAYED</span><span>${played.length} tracks</span></div>
          <div class="queue-list">${played.map(it => renderQueueRow(it, false)).join('')}</div>
        </div>` : ''}
    </div>
  `;

  engine.drawerEl.querySelector('#queue-close-btn')?.addEventListener('click', closeQueueDrawer);
  engine.drawerEl.querySelector('#q-cur-toggle')?.addEventListener('click', () => {
    if (engine.audio.paused) engine.audio.play().catch(() => {});
    else engine.audio.pause();
  });
  engine.drawerEl.querySelector('#q-load-chapter')?.addEventListener('click', () => {
    if (ctx?.chapterTracks?.length) {
      enqueueTracks(ctx.chapterTracks, { replace: false, autoPlayFirst: false, label: `已载入本章 ${ctx.chapterTracks.length} 轨` });
    }
  });
  engine.drawerEl.querySelector('#q-load-stage')?.addEventListener('click', () => {
    if (ctx?.stageTrack) loadStageIntoQueue(ctx.stageTrack, engine.helpers);
  });
  engine.drawerEl.querySelector('#q-clear-req')?.addEventListener('click', () => {
    engine.clearConfirmPending = true;
    renderQueueDrawer();
  });
  engine.drawerEl.querySelector('#q-clear-cancel')?.addEventListener('click', () => {
    engine.clearConfirmPending = false;
    renderQueueDrawer();
  });
  engine.drawerEl.querySelector('#q-clear-confirm')?.addEventListener('click', () => {
    engine.queue = engine.currentIndex >= 0 ? engine.queue.slice(0, engine.currentIndex + 1) : [];
    engine.clearConfirmPending = false;
    saveQueueState();
    renderPersistentMini();
    renderQueueDrawer();
    announceLive('已清空待播队列');
  });

  engine.drawerEl.querySelectorAll('.js-q-play').forEach(btn => {
    btn.onclick = () => playQueueIndex(Number(btn.dataset.qidx), true);
  });
  engine.drawerEl.querySelectorAll('.js-q-up').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.qidx);
      if (idx <= engine.currentIndex + 1) return;
      const [item] = engine.queue.splice(idx, 1);
      engine.queue.splice(idx - 1, 0, item);
      saveQueueState();
      renderQueueDrawer();
      announceLive(`已上移：${item.title}`);
    };
  });
  engine.drawerEl.querySelectorAll('.js-q-down').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.qidx);
      if (idx <= engine.currentIndex || idx >= engine.queue.length - 1) return;
      const [item] = engine.queue.splice(idx, 1);
      engine.queue.splice(idx + 1, 0, item);
      saveQueueState();
      renderQueueDrawer();
      announceLive(`已下移：${item.title}`);
    };
  });
  engine.drawerEl.querySelectorAll('.js-q-next').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.qidx);
      if (idx < 0 || idx >= engine.queue.length) return;
      const [item] = engine.queue.splice(idx, 1);
      if (idx < engine.currentIndex) engine.currentIndex -= 1;
      const target = Math.min(engine.queue.length, engine.currentIndex + 1);
      engine.queue.splice(target, 0, item);
      saveQueueState();
      renderQueueDrawer();
      announceLive(`已设为下一首播放：${item.title}`);
    };
  });
  engine.drawerEl.querySelectorAll('.js-q-del').forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.qidx);
      if (idx < 0 || idx >= engine.queue.length) return;
      const [removed] = engine.queue.splice(idx, 1);
      if (idx < engine.currentIndex) engine.currentIndex -= 1;
      saveQueueState();
      renderPersistentMini();
      renderQueueDrawer();
      announceLive(`已移除：${removed.title}`);
    };
  });
}

export function initPersistentPlayer(helpers) {
  engine.helpers = helpers;
  if (engine.initialized) return;
  engine.initialized = true;

  // Create persistent bottom mini player, scrim, drawer, and aria-live region
  const miniEl = document.createElement('aside');
  miniEl.id = 'persistent-mini';
  miniEl.className = 'persistent-mini';
  miniEl.setAttribute('aria-label', '全局迷你音频播放器');
  miniEl.hidden = true;

  const scrimEl = document.createElement('div');
  scrimEl.id = 'queue-scrim';
  scrimEl.className = 'queue-scrim';
  scrimEl.hidden = true;
  scrimEl.onclick = closeQueueDrawer;

  const drawerEl = document.createElement('aside');
  drawerEl.id = 'queue-drawer';
  drawerEl.className = 'queue-drawer';
  drawerEl.setAttribute('role', 'dialog');
  drawerEl.setAttribute('aria-modal', 'true');
  drawerEl.setAttribute('aria-label', '播放队列');
  drawerEl.hidden = true;

  const liveEl = document.createElement('div');
  liveEl.className = 'sr-only';
  liveEl.setAttribute('aria-live', 'polite');
  liveEl.setAttribute('aria-atomic', 'true');

  document.body.append(miniEl, scrimEl, drawerEl, liveEl);
  engine.miniEl = miniEl;
  engine.scrimEl = scrimEl;
  engine.drawerEl = drawerEl;
  engine.liveRegionEl = liveEl;

  // Keyboard Escape + Focus Trap inside Queue Drawer
  document.addEventListener('keydown', e => {
    if (!engine.drawerOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeQueueDrawer();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = [...drawerEl.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Pause vinyl spin cleanly when tab hidden & flush playback position
  document.addEventListener('visibilitychange', () => {
    syncVinylSpinState();
    if (document.hidden) {
      const tr = currentTrack();
      if (tr && tr.group !== 'qa_box') {
        saveTrackPosition(tr.url, engine.audio.currentTime || 0, engine.audio.duration || tr.duration_s || 0, true);
      }
    }
  });
  window.addEventListener('pagehide', () => {
    const tr = currentTrack();
    if (tr && tr.group !== 'qa_box') {
      saveTrackPosition(tr.url, engine.audio.currentTime || 0, engine.audio.duration || tr.duration_s || 0, true);
    }
  });

  // Register native MediaSession action handlers (lock screen / headphone controls)
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => { engine.audio.play().catch(() => {}); });
      navigator.mediaSession.setActionHandler('pause', () => { engine.audio.pause(); });
      navigator.mediaSession.setActionHandler('previoustrack', playPrevInQueue);
      navigator.mediaSession.setActionHandler('nexttrack', playNextInQueue);
      navigator.mediaSession.setActionHandler('seekbackward', d => {
        engine.pendingResumeTime = null;
        engine.audio.currentTime = Math.max(0, (engine.audio.currentTime || 0) - (d?.seekOffset || 10));
        syncMiniProgress();
        syncMediaSessionPosition(true);
        engine.stageListener?.onTick?.(engine.audio.currentTime || 0);
      });
      navigator.mediaSession.setActionHandler('seekforward', d => {
        engine.pendingResumeTime = null;
        const dur = engine.audio.duration || currentTrack()?.duration_s || 0;
        engine.audio.currentTime = Math.min(dur || 1e9, (engine.audio.currentTime || 0) + (d?.seekOffset || 10));
        syncMiniProgress();
        syncMediaSessionPosition(true);
        engine.stageListener?.onTick?.(engine.audio.currentTime || 0);
      });
      navigator.mediaSession.setActionHandler('seekto', d => {
        if (Number.isFinite(d?.seekTime)) {
          engine.pendingResumeTime = null;
          engine.audio.currentTime = Math.max(0, d.seekTime);
          syncMiniProgress();
          syncMediaSessionPosition(true);
          engine.stageListener?.onTick?.(engine.audio.currentTime || 0);
        }
      });
    } catch {}
  }

  // Audio Element Lifecycle
  window.addEventListener('jf:audio-play', ev => {
    if (ev.detail?.source !== 'studio' && !engine.audio.paused) {
      engine.audio.pause();
    }
  });
  engine.audio.addEventListener('play', () => {
    window.dispatchEvent(new CustomEvent('jf:audio-play', { detail: { source: 'studio' } }));
    engine.isPlaying = true;
    startRafLoop();
    syncVinylSpinState();
    syncMediaSessionMetadata(currentTrack());
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.playbackState = 'playing'; } catch {}
    }
    syncMediaSessionPosition(true);
    renderPersistentMini();
    if (engine.drawerOpen) renderQueueDrawer();
  });
  engine.audio.addEventListener('pause', () => {
    engine.isPlaying = false;
    stopRafLoop();
    syncVinylSpinState();
    const tr = currentTrack();
    if (tr && tr.group !== 'qa_box') {
      saveTrackPosition(tr.url, engine.audio.currentTime || 0, engine.audio.duration || tr.duration_s || 0, true);
    }
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.playbackState = 'paused'; } catch {}
    }
    syncMediaSessionPosition(true);
    renderPersistentMini();
    if (engine.drawerOpen) renderQueueDrawer();
  });
  engine.audio.addEventListener('loadedmetadata', () => {
    if (engine.pendingResumeTime !== null && engine.pendingResumeUrl === engine.audio.datasetUrl) {
      const target = engine.pendingResumeTime;
      const dur = engine.audio.duration;
      const clamped = Number.isFinite(dur) && dur > 3 ? Math.min(Math.max(0, target), dur - 2) : Math.max(0, target);
      engine.pendingResumeTime = null;
      engine.pendingResumeUrl = '';
      try { engine.audio.currentTime = clamped; } catch {}
    }
    syncMiniProgress();
    syncMediaSessionPosition(true);
    engine.stageListener?.onTick?.(getEffectiveCurrentTime());
  });
  engine.audio.addEventListener('seeked', () => {
    syncMediaSessionPosition(true);
  });
  engine.audio.addEventListener('timeupdate', () => {
    // Fallback sync when paused/seeking (rAF drives smooth sync while playing)
    if (!engine.isPlaying) {
      syncMiniProgress();
      engine.stageListener?.onTick?.(getEffectiveCurrentTime());
    }
  });
  engine.audio.addEventListener('ended', () => {
    engine.isPlaying = false;
    stopRafLoop();
    syncVinylSpinState();
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.playbackState = 'paused'; } catch {}
    }
    const tr = currentTrack();
    if (tr) clearTrackPosition(tr.url);

    // Let active Q&A Blind Box intercept ended event first
    if (engine.stageListener?.onEnded?.() === true) {
      renderPersistentMini();
      return;
    }

    if (engine.repeatTrack && tr && tr.group !== 'qa_box') {
      engine.audio.currentTime = (engine.loopEnabled && engine.loopA !== null && engine.loopTrackUrl === tr.url) ? engine.loopA : 0;
      engine.audio.play().catch(() => {});
      return;
    }

    // Auto-advance to next item in queue (skip auto-advance after qa_box clip)
    if (tr?.group !== 'qa_box' && engine.currentIndex + 1 < engine.queue.length) {
      playQueueIndex(engine.currentIndex + 1, true);
      return;
    }
    renderPersistentMini();
    if (engine.drawerOpen) renderQueueDrawer();
  });

  engine.audio.addEventListener('error', () => {
    engine.isPlaying = false;
    stopRafLoop();
    syncVinylSpinState();
    renderPersistentMini();
    if (engine.drawerOpen) renderQueueDrawer();
    announceLive('音频加载失败，请稍后重试');
  });

  loadQueueState();
  renderPersistentMini();
}

// Detach chapter stage view on navigation WITHOUT stopping persistent playback!
export function detachAudioStage() {
  hideVocabTip();
  if (engine.stageListener) {
    try { engine.stageListener.onDetach?.(); } catch {}
    engine.stageListener = null;
  }
  engine.activeContext = null;
}

// =========================================================================
// 1. Course Landing Hub
// =========================================================================
export function renderEnglishCourse(course, subj, activeStageParam, helpers) {
  const { $, esc, icon, joinBase, CFG, setOutline, replayMainFade } = helpers;
  const meta = course.courseMeta || {};
  const overviewTrack = course.tracks.find(t => t.stageMeta?.isOverview);
  const overviewDoc = overviewTrack?.docs?.[0] || null;
  const stageTracks = course.tracks.filter(t => !t.stageMeta?.isOverview);
  const blueprint = meta.lessonBlueprint || [];
  const speakerCast = (meta.speakerCast && meta.speakerCast.length) ? meta.speakerCast : DEFAULT_SPEAKER_CAST;

  const allChapters = stageTracks.flatMap(t => t.docs);
  const readyCount = meta.readyCount ?? allChapters.filter(d => d.status !== 'upcoming' && d.file).length;
  const audioCount = meta.audioReadyCount ?? allChapters.filter(d => d.audioReady).length;
  const lessonsPerChapter = meta.lessonsPerChapter || 8;

  let selectedStage = activeStageParam || 'all';
  let filterQuery = '';

  const castStripHtml = `
    <section class="eng-cast-strip" aria-labelledby="eng-cast-heading">
      <div class="eng-cast-head">
        <h2 id="eng-cast-heading">本季角色</h2>
        <span>${speakerCast.length} 位</span>
      </div>
      <div class="eng-cast-grid">
        ${speakerCast.map(c => {
          const avUrl = getAvatarUrl(c.id, helpers);
          const dName = c.character_en || speakerDisplayName(c.id);
          const role = (c.role_zh || c.role_en || '').replace(`${dName} · `, '');
          return `
            <div class="eng-cast-item" data-cast-id="${esc(c.id)}">
              ${avUrl ? `<img class="eng-cast-avatar" src="${esc(avUrl)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : ''}
              <div class="eng-cast-name">${esc(dName)}</div>
              <div class="eng-cast-role">${esc(role)}</div>
            </div>`;
        }).join('')}
      </div>
    </section>`;

  const blueprintHtml = blueprint.length
    ? `<section class="eng-blueprint-panel" id="eng-blueprint-panel" hidden aria-label="学习指南">
        <div class="eng-blueprint-head">
          <span>课前预热与每讲 ${lessonsPerChapter} 课时安排</span>
          <button type="button" class="eng-mini-btn" id="eng-blueprint-close">收起</button>
        </div>
        <div class="eng-blueprint-grid">
          ${blueprint.map(l => `
            <div class="eng-lesson-card">
              <div class="eng-lesson-top">
                <span class="eng-lesson-code">${esc(l.code)}</span>
                <span style="color:var(--dim)">${esc(l.title_en || '')}</span>
              </div>
              <div class="eng-lesson-title">${esc(l.title_zh)}</div>
              <div class="eng-lesson-focus">${esc(l.focus_zh)}</div>
              <div class="eng-lesson-audio-chips">
                ${(l.audio_groups || []).map(g => `<span class="eng-audio-chip">♪ ${esc(AUDIO_GROUP_LABELS[g]?.label || g)}</span>`).join('')}
              </div>
            </div>`).join('')}
        </div>
      </section>`
    : '';

  $('#main').innerHTML = `
    <a class="back-link" href="#subject/${esc(subj.id)}">${icon('left')} 返回英语目录</a>
    <section class="eng-hero">
      <p class="eyebrow"><span>//</span> 子午线三部曲 · CEFR ${esc(meta.cefrRange || course.code || '')}${meta.lexileRange ? ` · Lexile ${esc(meta.lexileRange)}` : ''}</p>
      <h1>${esc(course.name)}</h1>
      ${meta.titleEn ? `<div class="eng-hero-sub-en">${esc(meta.titleEn)}</div>` : ''}
      ${meta.subtitleZh ? `<p class="eng-hero-sub-zh">${esc(meta.subtitleZh)}</p>` : ''}
      <dl class="hero-stats-row">
        <div class="hero-stat"><dt>阶段</dt><dd>${stageTracks.length}</dd></div>
        <div class="hero-stat"><dt>讲数</dt><dd>${allChapters.length}${readyCount < allChapters.length ? `<small>已上线 ${readyCount} 讲</small>` : ''}</dd></div>
        <div class="hero-stat"><dt>课时</dt><dd>${meta.totalLessons ?? allChapters.length * lessonsPerChapter}<small>每讲 ${lessonsPerChapter} 课时</small></dd></div>
        <div class="hero-stat"><dt>配套音频</dt><dd>${audioCount}<small>讲</small></dd></div>
      </dl>
      <div class="eng-hero-actions">
        ${overviewDoc ? `<a class="eng-action-btn primary" href="#read/${esc(overviewDoc.id)}">阅读课程总纲</a>` : ''}
        ${blueprint.length ? `<button type="button" class="eng-action-btn" id="eng-toggle-blueprint" aria-expanded="false" aria-controls="eng-blueprint-panel">查看学习指南</button>` : ''}
        <button type="button" class="eng-action-btn" id="eng-open-queue">播放队列 (${engine.queue.length})</button>
        <a class="eng-action-btn" href="#english/universe">🕸️ 人物与十年图谱</a>
        <a class="eng-action-btn" href="#english/lexicon">📚 12 主题词库</a>
      </div>
      ${blueprintHtml}
      ${castStripHtml}
    </section>

    <div class="eng-toolbar">
      <div class="eng-stage-pills" id="eng-stage-pills" role="tablist" aria-label="按阶段筛选">
        <button type="button" role="tab" aria-selected="${selectedStage === 'all'}" class="eng-stage-pill ${selectedStage === 'all' ? 'active' : ''}" data-stage="all">全部 <small>${allChapters.length}</small></button>
        ${stageTracks.map(t => {
          const sm = t.stageMeta || {};
          const code = sm.code || t.id;
          return `<button type="button" role="tab" aria-selected="${selectedStage === code}" class="eng-stage-pill ${selectedStage === code ? 'active' : ''}" data-stage="${esc(code)}">阶段 ${esc(sm.stage ?? '')} <small>${esc(sm.cefr || '')}</small></button>`;
        }).join('')}
      </div>
      <label class="search">
        ${icon('search')}
        <input id="eng-search" type="search" placeholder="筛选主题、场景、技能或章号…" aria-label="筛选章节">
      </label>
    </div>

    <div id="eng-stages-body"></div>
  `;

  $('#main')?.querySelectorAll('.eng-cast-avatar').forEach(img => {
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true });
  });

  const bpPanel = $('#eng-blueprint-panel');
  const bpBtn = $('#eng-toggle-blueprint');
  const bpClose = $('#eng-blueprint-close');
  if (bpBtn && bpPanel) {
    bpBtn.onclick = () => {
      bpPanel.hidden = !bpPanel.hidden;
      bpBtn.classList.toggle('primary', !bpPanel.hidden);
      bpBtn.setAttribute('aria-expanded', String(!bpPanel.hidden));
    };
  }
  if (bpClose && bpPanel) {
    bpClose.onclick = () => {
      bpPanel.hidden = true;
      bpBtn?.classList.remove('primary');
      bpBtn?.setAttribute('aria-expanded', 'false');
    };
  }
  $('#eng-open-queue')?.addEventListener('click', e => openQueueDrawer(e.currentTarget));

  function renderChapterCard(doc) {
    const cm = doc.chapterMeta || {};
    const isUpcoming = doc.status === 'upcoming' || !doc.file;
    const pdfUrl = doc.pdf ? joinBase(CFG.pdfBase || '', doc.pdf) : '';
    const durLabel = doc.audioDurationS ? fmtTime(doc.audioDurationS) : '';
    const chLessons = (cm.lessons && cm.lessons.length) ? cm.lessons : blueprint;
    const isCurDoc = currentTrack()?.docId === doc.id;

    return `
      <article class="eng-ch-card ${isUpcoming ? 'is-upcoming' : ''}" ${isCurDoc ? 'style="border-left:3px solid var(--amber)"' : ''}>
        <div class="eng-ch-top">
          <div class="eng-ch-top-left">
            <span class="eng-badge amber">CH ${esc(doc.num)}</span>
            ${cm.cefr ? `<span class="eng-badge">${esc(cm.cefr)}</span>` : ''}
            ${cm.lexile ? `<span class="eng-badge">${esc(cm.lexile)}</span>` : ''}
            ${isCurDoc ? eqIndicatorHtml(shouldSpinVinyl()) : ''}
          </div>
          <div class="eng-ch-top-right">
            ${doc.audioReady
              ? `<span class="eng-badge green">♪ ${doc.audioTrackCount ? `${doc.audioTrackCount} 段音频` : '音频已上线'}${durLabel ? ' · ' + durLabel : ''}</span>`
              : `<span class="eng-badge" title="配套音频待生成">♪ 待生成</span>`}
            ${isUpcoming ? `<span class="eng-badge">编写中</span>` : ''}
          </div>
        </div>

        <a class="eng-ch-main-link" href="#read/${esc(doc.id)}">
          <div class="eng-ch-title-zh">${esc(cm.themeZh || doc.title)}</div>
          ${cm.themeEn ? `<div class="eng-ch-title-en">${esc(cm.themeEn)}</div>` : ''}
          <div class="eng-ch-meta-rows">
            ${cm.scenarioZh ? `<div class="eng-ch-meta-row"><span class="eng-ch-meta-label">场景</span><span>${esc(cm.scenarioZh)}${cm.scenarioEn && !cm.scenarioZh.includes(cm.scenarioEn) ? ` · ${esc(cm.scenarioEn)}` : ''}</span></div>` : ''}
            ${cm.speakingSkillZh ? `<div class="eng-ch-meta-row"><span class="eng-ch-meta-label">技能</span><span>${esc(cm.speakingSkillZh)}</span></div>` : ''}
          </div>
        </a>

        <div class="eng-ch-footer">
          <div class="eng-ch-footer-left">
            ${chLessons.length ? `<button type="button" class="eng-mini-btn js-toggle-lessons" data-doc="${esc(doc.id)}" aria-expanded="false">课时导览 ▾</button>` : ''}
            ${pdfUrl ? `<a class="eng-mini-btn" href="${esc(pdfUrl)}" target="_blank" rel="noopener" title="在线查看 PDF">PDF ↗</a>` : ''}
            ${pdfUrl ? `<a class="eng-mini-btn" href="${esc(pdfUrl)}" download title="下载本章 PDF">↓ PDF</a>` : ''}
          </div>
          <a class="eng-ch-open-link" href="#read/${esc(doc.id)}">${isUpcoming ? '查看大纲 →' : '进入学习 →'}</a>
        </div>

        ${chLessons.length ? `
          <div class="eng-ch-lessons-drawer" id="lessons-${esc(doc.id)}" hidden>
            ${chLessons.map(l => {
              const code = typeof l === 'string' ? '' : (l.code || `L${l.lesson ?? ''}`);
              const title = typeof l === 'string' ? l : (l.title_zh || l.title || '');
              return `<div class="eng-ch-lesson-line"><strong>${esc(code)}</strong><span>${esc(title)}</span></div>`;
            }).join('')}
          </div>` : ''}
      </article>`;
  }

  function renderStages() {
    const q = filterQuery.trim().toLocaleLowerCase();
    const container = $('#eng-stages-body');
    const visibleTracks = stageTracks.filter(t => {
      const code = t.stageMeta?.code || t.id;
      return selectedStage === 'all' || selectedStage === code;
    });

    const sectionsHtml = [];
    const tocItems = [];

    for (const t of visibleTracks) {
      const sm = t.stageMeta || {};
      const matchedDocs = t.docs.filter(d => {
        if (!q) return true;
        const cm = d.chapterMeta || {};
        const hay = `${d.num} ${d.title} ${cm.chapterId || ''} ${cm.themeZh || ''} ${cm.themeEn || ''} ${cm.scenarioZh || ''} ${cm.scenarioEn || ''} ${cm.speakingSkillZh || ''} ${cm.speakingSkillEn || ''} ${cm.cefr || ''} ${sm.titleZh || ''}`.toLocaleLowerCase();
        return hay.includes(q);
      });
      if (!matchedDocs.length) continue;

      const stagePdfUrl = sm.stagePdf ? joinBase(CFG.pdfBase || '', sm.stagePdf) : '';
      const secId = `eng-sec-${sm.code || t.id}`;
      tocItems.push(`<a href="#${esc(secId)}" data-jump="${esc(secId)}">阶段 ${esc(sm.stage ?? '')} · ${esc(sm.cefr || '')}</a>`);
      const hasAnyStageAudio = t.docs.some(d => d.audioReady);

      sectionsHtml.push(`
        <section class="eng-stage-section" id="${esc(secId)}">
          <div class="eng-stage-head">
            <div class="eng-stage-title-wrap">
              <div class="eng-stage-badges">
                <span class="eng-badge amber">阶段 ${esc(sm.stage ?? '')}</span>
                ${sm.cefr ? `<span class="eng-badge teal">CEFR ${esc(sm.cefr)}</span>` : ''}
                ${sm.lexile ? `<span class="eng-badge">Lexile ${esc(sm.lexile)}</span>` : ''}
                ${sm.chapterRange ? `<span class="eng-badge">${esc(sm.chapterRange)}</span>` : ''}
              </div>
              <h2>${esc(sm.titleZh || t.name)}</h2>
              ${sm.titleEn ? `<div class="eng-stage-en">${esc(sm.titleEn)}</div>` : ''}
            </div>
            <div class="eng-stage-pdf-group">
              ${hasAnyStageAudio ? `<button type="button" class="eng-mini-btn js-queue-stage" data-track-id="${esc(t.id)}">+ 加入本阶段队列</button>` : ''}
              ${stagePdfUrl ? `<a class="eng-mini-btn" href="${esc(stagePdfUrl)}" target="_blank" rel="noopener">阶段 PDF ↗</a>` : ''}
              ${stagePdfUrl ? `<a class="eng-mini-btn" href="${esc(stagePdfUrl)}" download>↓ 下载${sm.stagePdfSizeBytes ? ` (${fmtSize(sm.stagePdfSizeBytes)})` : ''}</a>` : ''}
            </div>
          </div>
          <div class="eng-ch-grid">${matchedDocs.map(renderChapterCard).join('')}</div>
        </section>`);
    }

    if (!sectionsHtml.length) {
      container.innerHTML = `<div class="empty"><h2>未找到匹配章节</h2><p>可按主题、技能、级别或讲次（如 01）搜索。</p><button class="text-button" id="eng-clear-q">清除筛选</button></div>`;
      $('#eng-clear-q').onclick = () => {
        filterQuery = '';
        $('#eng-search').value = '';
        selectedStage = 'all';
        syncPills();
        renderStages();
      };
      setOutline('');
      return;
    }

    container.innerHTML = sectionsHtml.join('');
    setOutline(tocItems.join(''));

    container.querySelectorAll('.js-toggle-lessons').forEach(btn => {
      btn.onclick = () => {
        const drawer = document.getElementById(`lessons-${btn.dataset.doc}`);
        if (!drawer) return;
        const open = drawer.hidden;
        drawer.hidden = !open;
        btn.classList.toggle('active', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? '收起导览 ▴' : '课时导览 ▾';
      };
    });
    container.querySelectorAll('.js-queue-stage').forEach(btn => {
      btn.onclick = async () => {
        const trk = stageTracks.find(s => s.id === btn.dataset.trackId);
        if (!trk) return;
        btn.disabled = true;
        btn.textContent = '载入中…';
        await loadStageIntoQueue(trk, helpers);
        btn.disabled = false;
        btn.textContent = '✓ 已加入队列';
      };
    });

    $('#toc')?.querySelectorAll('[data-jump]').forEach(a => {
      a.onclick = e => {
        e.preventDefault();
        const target = document.getElementById(a.dataset.jump);
        if (target) target.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      };
    });
  }

  function syncPills() {
    $('#eng-stage-pills')?.querySelectorAll('.eng-stage-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.stage === selectedStage);
    });
  }

  $('#eng-stage-pills')?.querySelectorAll('.eng-stage-pill').forEach(btn => {
    btn.onclick = () => {
      selectedStage = btn.dataset.stage;
      syncPills();
      renderStages();
    };
  });
  $('#eng-search').oninput = e => {
    filterQuery = e.target.value;
    renderStages();
  };

  renderStages();
  replayMainFade();
}

// =========================================================================
// 2. Chapter Banner + PDF Buttons + Interactive 8-Lesson Guide
// =========================================================================
export function renderChapterBannerHtml(doc, track, course, helpers) {
  const { esc } = helpers;
  const cm = doc.chapterMeta;
  if (!cm) return '';
  const blueprint = (cm.lessons && cm.lessons.length) ? cm.lessons : (course.courseMeta?.lessonBlueprint || []);

  return `
    <section class="eng-reader-banner" aria-label="章节学习概览">
      <div class="eng-reader-badges">
        <span class="eng-badge amber">STAGE 0${esc(cm.stage)} · CH ${esc(doc.num)}</span>
        ${cm.cefr ? `<span class="eng-badge teal">CEFR ${esc(cm.cefr)}</span>` : ''}
        ${cm.lexile ? `<span class="eng-badge">Lexile ${esc(cm.lexile)}</span>` : ''}
        ${doc.audioReady ? `<span class="eng-badge green">♪ 配套音频 · ${fmtTime(doc.audioDurationS)}</span>` : ''}
        <button type="button" class="eng-banner-toggle" id="eng-banner-toggle" aria-expanded="false">详情 ▾</button>
      </div>
      <div class="eng-banner-body" id="eng-banner-body">
        ${cm.themeEn ? `<div class="eng-reader-en-title">${esc(cm.themeEn)}</div>` : ''}
        <dl class="eng-reader-grid">
          <div class="eng-reader-kv">
            <dt>绑定场景 · Bound Scenario</dt>
            <dd>${esc(cm.scenarioZh || '—')}${cm.scenarioEn && !String(cm.scenarioZh || '').includes(cm.scenarioEn) ? `<small>${esc(cm.scenarioEn)}</small>` : ''}</dd>
          </div>
          <div class="eng-reader-kv">
            <dt>核心口语技能 · Core Speaking Skill</dt>
            <dd>${esc(cm.speakingSkillZh || '—')}${cm.speakingSkillEn ? `<small>${esc(cm.speakingSkillEn)}</small>` : ''}</dd>
          </div>
        </dl>
        <div class="eng-reader-specs">
          <div class="eng-reader-spec-items">
            ${cm.readingWordsMin ? `<span>精读 ${cm.readingWordsMin}–${cm.readingWordsMax} 词/篇</span>` : ''}
            ${cm.vocabCount ? `<span>核心词汇 ${cm.vocabCount} 个</span>` : ''}
            ${cm.dialogueSpeakers ? `<span>连续剧多角色 · ${cm.dialogueSpeed || 1.0}x</span>` : ''}
            ${cm.liveTaskMin ? `<span>实战输出 ${esc(cm.liveTaskMin)} min</span>` : ''}
          </div>
          <div style="display:inline-flex;gap:6px;flex-wrap:wrap">
            ${blueprint.length ? `<button type="button" class="eng-mini-btn" id="eng-reader-lessons-toggle">🧭 本讲 8 课时导览 ▾</button>` : ''}
          </div>
        </div>
        ${blueprint.length ? `
          <div class="eng-blueprint-panel" id="eng-reader-lessons-panel" hidden style="margin-top:12px">
            <div class="eng-blueprint-grid">
              ${blueprint.map(l => `
                <div class="eng-lesson-card">
                  <div class="eng-lesson-top">
                    <span class="eng-lesson-code">${esc(l.code || '')}</span>
                    <span style="color:var(--dim)">${esc(l.title_en || '')}</span>
                  </div>
                  <div class="eng-lesson-title">${esc(l.title_zh || '')}</div>
                  <div class="eng-lesson-focus">${esc(l.focus_zh || '')}</div>
                  <div class="eng-lesson-audio-chips">
                    ${(l.audio_groups || []).map(g => {
                      const info = AUDIO_GROUP_LABELS[g];
                      return info
                        ? `<button type="button" class="eng-audio-chip js-jump-studio-tab" data-tab="${esc(info.tab)}">♪ 打开 ${esc(info.label)}</button>`
                        : '';
                    }).join('')}
                  </div>
                </div>`).join('')}
            </div>
          </div>` : ''}
      </div>
    </section>`;
}

export function bindChapterBannerEvents(rootEl, onSelectAudioTab) {
  const banner = rootEl.querySelector('.eng-reader-banner');
  const bannerToggle = rootEl.querySelector('#eng-banner-toggle');
  if (banner && bannerToggle) {
    bannerToggle.onclick = () => {
      const expanded = banner.classList.toggle('is-expanded');
      bannerToggle.setAttribute('aria-expanded', String(expanded));
      bannerToggle.textContent = expanded ? '收起 ▴' : '详情 ▾';
    };
  }
  const toggleBtn = rootEl.querySelector('#eng-reader-lessons-toggle');
  const panel = rootEl.querySelector('#eng-reader-lessons-panel');
  if (toggleBtn && panel) {
    toggleBtn.onclick = () => {
      const open = panel.hidden;
      panel.hidden = !open;
      toggleBtn.classList.toggle('active', open);
      toggleBtn.textContent = open ? '🧭 收起 8 课时导览 ▴' : '🧭 本讲 8 课时导览 ▾';
    };
  }
  rootEl.querySelectorAll('.js-jump-studio-tab').forEach(btn => {
    btn.onclick = () => {
      if (onSelectAudioTab) onSelectAudioTab(btn.dataset.tab);
      const studioEl = rootEl.querySelector('#audio-studio-root');
      if (studioEl) studioEl.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    };
  });
}

// =========================================================================
// 3. Upcoming Chapter View (when lecture.md not yet authored)
// =========================================================================
export function renderUpcomingChapter(doc, track, course, subj, helpers) {
  const { $, esc, icon, setOutline, replayMainFade } = helpers;
  const bannerHtml = renderChapterBannerHtml(doc, track, course, helpers);

  $('#main').innerHTML = `
    <a class="back-link" href="#course/${esc(course.id)}">${icon('left')} ${esc(course.name)}</a>
    <article class="reader">
      <div class="reader-eyebrow">
        <span>${esc(subj.label)}</span><span>/</span><span>${esc(course.name)}</span><span>/</span><span>${esc(track.name)}</span>
      </div>
      <h1>${esc(doc.title)}</h1>
      ${bannerHtml}
      <div id="audio-studio-root"></div>
      <div class="eng-upcoming-box">
        <h2>// 本讲正文正在编写与录制中</h2>
        <p>大纲元数据与 8 课时训练框架已锁定。正文讲义、PDF 与 5 组配套音频生成后将自动同步上线。</p>
      </div>
    </article>
  `;
  setOutline('');
  let switchTabFn = null;
  if (doc.audioManifest) {
    mountAudioStudio($('#audio-studio-root'), doc, track, course, helpers).then(api => { switchTabFn = api?.selectTab; });
  }
  bindChapterBannerEvents($('#main'), tab => switchTabFn?.(tab));
  replayMainFade();
}

// =========================================================================
// 4. STYLE 1 IMMERSIVE VINYL STAGE + SYNCED LYRICS VIEWPORT
// =========================================================================
let mountStudioSeq = 0;

export async function mountAudioStudio(mountEl, doc, trackOrCourse, courseArg, helpersArg) {
  const myMountSeq = ++mountStudioSeq;
  // Support both 4-arg (mountEl, doc, course, helpers) and 5-arg (mountEl, doc, track, course, helpers)
  let stageTrack = null;
  let course = courseArg;
  let helpers = helpersArg;
  if (!helpersArg) {
    course = trackOrCourse;
    helpers = courseArg;
  } else {
    stageTrack = trackOrCourse;
  }

  detachAudioStage();
  if (!mountEl) return null;
  const { esc, joinBase, CFG } = helpers;
  const cm = doc.chapterMeta || {};
  const stageNum = cm.stage || 1;

  if (!doc.audioManifest) {
    mountEl.innerHTML = `
      <section class="vinyl-stage" aria-label="配套音频工作台">
        <div class="stage-top-bar">
          <span class="stage-top-left"><span class="stage-live-dot"></span>VINYL STUDIO · 配套音频</span>
          <span class="stage-top-actions">pending</span>
        </div>
        <div class="studio-pending">// 本讲配套音频（精读 / 跟读 / 情景对话 / 句型操练 / 追问盲盒）正在录制生成中。</div>
      </section>`;
    return null;
  }

  mountEl.innerHTML = `
    <section class="vinyl-stage" aria-label="配套音频工作台">
      <div class="stage-top-bar">
        <span class="stage-top-left"><span class="stage-live-dot"></span>VINYL STUDIO · 加载音频清单…</span>
      </div>
    </section>`;

  const manifestUrl = joinBase(CFG.audioBase || '', doc.audioManifest);
  const audioDirBase = manifestUrl.replace(/\/[^/]+$/, '');

  let rawManifest;
  let vocabIndex = null;
  let scenesMap = {};
  const earlySeason = resolveSeasonCode(course, { course_id: doc.id });
  try {
    const [mRes, vRes, sRes] = await Promise.allSettled([
      prefetchAudioManifest(manifestUrl),
      loadChapterVocab(doc, helpers),
      loadScenesManifest(helpers, earlySeason),
    ]);
    if (myMountSeq !== mountStudioSeq || !mountEl.isConnected) return null;
    if (mRes.status !== 'fulfilled') throw mRes.reason;
    rawManifest = mRes.value;
    vocabIndex = vRes.status === 'fulfilled' ? vRes.value : null;
    scenesMap = (sRes.status === 'fulfilled' && sRes.value) ? sRes.value : {};
    const resolvedSeason = resolveSeasonCode(course, rawManifest);
    if (resolvedSeason && resolvedSeason !== earlySeason) {
      scenesMap = await loadScenesManifest(helpers, resolvedSeason).catch(() => scenesMap);
      if (myMountSeq !== mountStudioSeq || !mountEl.isConnected) return null;
    }
  } catch (err) {
    if (myMountSeq !== mountStudioSeq || !mountEl.isConnected) return null;
    mountEl.innerHTML = `
      <section class="vinyl-stage">
        <div class="stage-top-bar"><span class="stage-top-left">VINYL STUDIO</span></div>
        <div class="studio-pending">// 音频清单加载失败：${esc(err.message)}</div>
      </section>`;
    return null;
  }

  const tr = rawManifest.tracks || rawManifest;
  const epIntro = tr.audio_00_episode_intro || null;
  const readings = tr.audio_01_readings || {};
  const shadowing = tr.audio_02_shadowing || {};
  const dialogue = tr.audio_03_scene_dialogue || null;
  const drills = tr.audio_04_drills || null;
  const qaItems = Array.isArray(tr.audio_05_qa_box)
    ? tr.audio_05_qa_box
    : (tr.audio_05_qa_box?.items || []);
  const epOutro = tr.audio_06_episode_outro || null;

  const resolveTrackUrl = relFile => {
    if (!relFile) return '';
    if (/^(https?:|\/)/.test(relFile)) return relFile;
    return `${audioDirBase}/${relFile.replace(/^\.\//, '')}`;
  };

  const chapterQueueTracks = manifestToQueueTracks(rawManifest, manifestUrl, doc);
  engine.activeContext = {
    doc,
    chapterTracks: chapterQueueTracks,
    stageTrack: stageTrack || course?.tracks?.find(t => t.docs?.some(d => d.id === doc.id)) || null,
  };

  // Determine initial tab (if persistent player is ALREADY playing a track from THIS chapter, sync to it!)
  let initTab = 'readings';
  let initReadingKey = readings.reading_a ? 'reading_a' : 'reading_b';
  let initShadowMode = shadowing.slow_chunked ? 'slow_chunked' : 'natural_flow';
  const curGlobal = currentTrack();
  if (curGlobal && curGlobal.docId === doc.id && curGlobal.group) {
    initTab = curGlobal.group;
    if (curGlobal.group === 'readings' && curGlobal.subKey) initReadingKey = curGlobal.subKey;
    if (curGlobal.group === 'shadowing' && curGlobal.subKey) initShadowMode = curGlobal.subKey;
  }

  const tabsMeta = [
    ...(epIntro ? [{ id: 'episode_intro', num: '00', label: '冷开场', ready: true }] : []),
    { id: 'readings', num: '01', label: '双声精读', ready: Boolean(readings.reading_a || readings.reading_b) },
    { id: 'shadowing', num: '02', label: '影子跟读', ready: Boolean(shadowing.slow_chunked || shadowing.natural_flow) },
    { id: 'dialogue', num: '03', label: '连续剧正片', ready: Boolean(dialogue) },
    { id: 'drills', num: '04', label: '交互对练', ready: Boolean(drills) },
    { id: 'qa_box', num: '05', label: '高压盲盒', ready: qaItems.length > 0 },
    ...(epOutro ? [{ id: 'episode_outro', num: '06', label: '片尾彩蛋', ready: true }] : []),
  ];
  if (!tabsMeta.find(t => t.id === initTab && t.ready)) {
    const firstReady = tabsMeta.find(t => t.ready);
    if (firstReady) initTab = firstReady.id;
  }

  const state = {
    tab: initTab,
    readingKey: initReadingKey,
    shadowMode: initShadowMode,
    lyricsOn: true,           // Reading & Shadowing & Drills synchronized lyrics toggle (equal-height blind mode when false)
    lyricsExpanded: false,
    activeCues: [],
    lastKaraokeKey: '',
    showZh: (() => { try { return localStorage.getItem('eng-studio-zh') !== '0'; } catch { return true; } })(),
    vocabOn: (() => { try { return localStorage.getItem(VOCAB_STORAGE_KEY) !== '0'; } catch { return true; } })(),
    dialogueMode: 'full',     // 'blind' | 'cloze' | 'full'
    dialogueLogOpen: false,   // Galgame script backlog toggle
    dialogueTurnIdx: 0,
    sceneFrames: (() => {
      const seasonPrefix = resolveSeasonCode(course, rawManifest);
      const chKey = `${seasonPrefix}_${cm.chapterId || rawManifest.chapter_id || ''}`;
      const list = Array.isArray(scenesMap[chKey]) ? scenesMap[chKey] : (Array.isArray(scenesMap[doc.id]) ? scenesMap[doc.id] : []);
      return list.slice().sort((a, b) => (a.beat_pct ?? 0) - (b.beat_pct ?? 0));
    })(),
    activeSceneIdx: -1,
    activeBackdropLayer: 'a',
    sceneLoadSeq: 0,
    actCardTimer: null,
    manualSceneIdx: -1,
    manualSceneUntil: 0,
    renderedAvgTurnIdx: -1,
    renderedAvgMode: '',
    renderedAvgShowZh: null,
    renderedAvgLitIdx: -1,
    renderedAvgSpokenAll: false,
    stageRefs: null,
    cachedDlgWords: null,
    lastActiveLineIdx: -1,
    lastSyncedSpeaker: '',
    soundExpanded: window.innerWidth > 760,
    lastCenteredIdx: -1,
    userScrollPauseUntil: 0,
    activeSpeakerId: '',
    // Q&A Blind Box state
    qaCurrentIdx: -1,
    qaPhase: 'idle',          // idle | listening | buffer | speaking | done
    qaRemaining: 0,
    qaTotalSec: 45,
    qaPaused: false,
    qaSoundOn: true,
    qaDrawn: new Set(),
    qaPracticed: new Set(),
    qaShowText: false,
    qaShowHint: false,
    qaInterval: null,
  };

  function clearQaTimer() {
    if (state.qaInterval) {
      clearInterval(state.qaInterval);
      state.qaInterval = null;
    }
  }

  function getActiveTrackSpec() {
    const chPrefix = `CH ${doc.num}`;
    const subBase = `${chPrefix} · ${cm.themeZh || rawManifest.title_zh || doc.title}`;

    if (state.tab === 'episode_intro' && epIntro) {
      return {
        id: `${doc.id}:episode_intro`,
        url: resolveTrackUrl(epIntro.file),
        kicker: 'AUDIO 00 · COLD OPEN',
        title: epIntro.title || 'Episode Cold Open',
        queueTitle: `00 冷开场 · ${epIntro.title || 'Cold Open'}`,
        subtitle: subBase,
        meta: `${(epIntro.speakers || []).map(speakerDisplayName).join(' / ')} · ${epIntro.speed || 0.95}x · ${fmtSize(epIntro.size_bytes)}`,
        docId: doc.id,
        chapterId: cm.chapterId || rawManifest.chapter_id || '',
        stage: stageNum,
        group: 'episode_intro',
        subKey: 'episode_intro',
        duration_s: epIntro.duration_s || 0,
        raw: epIntro,
      };
    }
    if (state.tab === 'episode_outro' && epOutro) {
      return {
        id: `${doc.id}:episode_outro`,
        url: resolveTrackUrl(epOutro.file),
        kicker: 'AUDIO 06 · OUTRO & PREVIEW',
        title: epOutro.title || 'Outro & Next Episode Preview',
        queueTitle: `06 片尾彩蛋 · ${epOutro.title || 'Outro'}`,
        subtitle: subBase,
        meta: `${(epOutro.speakers || []).map(speakerDisplayName).join(' / ')} · ${epOutro.speed || 0.95}x · ${fmtSize(epOutro.size_bytes)}`,
        docId: doc.id,
        chapterId: cm.chapterId || rawManifest.chapter_id || '',
        stage: stageNum,
        group: 'episode_outro',
        subKey: 'episode_outro',
        duration_s: epOutro.duration_s || 0,
        raw: epOutro,
      };
    }
    if (state.tab === 'readings') {
      const r = readings[state.readingKey] || readings.reading_a || readings.reading_b;
      if (!r) return null;
      const spkLabel = (r.speakers && r.speakers.length > 1)
        ? r.speakers.map(speakerDisplayName).join(' × ')
        : speakerDisplayName(r.speaker || 'Narrator');
      return {
        id: `${doc.id}:${state.readingKey}`,
        url: resolveTrackUrl(r.file),
        kicker: state.readingKey === 'reading_a' ? 'AUDIO 01 · READING A' : 'AUDIO 01 · READING B',
        title: r.title || (state.readingKey === 'reading_a' ? 'Reading A' : 'Reading B'),
        queueTitle: `${state.readingKey === 'reading_a' ? '01A 精读' : '01B 精读'} · ${r.title || state.readingKey}`,
        subtitle: subBase,
        meta: `${spkLabel} · ${r.speed || 1.0}x · ${fmtSize(r.size_bytes)}`,
        docId: doc.id,
        chapterId: cm.chapterId || rawManifest.chapter_id || '',
        stage: stageNum,
        group: 'readings',
        subKey: state.readingKey,
        duration_s: r.duration_s || 0,
        raw: r,
      };
    }
    if (state.tab === 'shadowing') {
      const s = shadowing[state.shadowMode] || shadowing.slow_chunked || shadowing.natural_flow;
      if (!s) return null;
      const isSlow = state.shadowMode === 'slow_chunked';
      return {
        id: `${doc.id}:${state.shadowMode}`,
        url: resolveTrackUrl(s.file),
        kicker: isSlow ? `AUDIO 02 · SLOW CHUNKED ${s.speed || 0.85}X` : `AUDIO 02 · NATURAL FLOW ${s.speed || 1.0}X`,
        title: isSlow ? '影子跟读 · 慢速意群断句版' : '影子跟读 · 自然流利连读版',
        queueTitle: isSlow ? '02 跟读 · 慢速意群断句' : '02 跟读 · 自然流利连读',
        subtitle: subBase,
        meta: `${speakerDisplayName(s.speaker || 'Narrator')} · ${s.speed || (isSlow ? 0.85 : 1.0)}x${isSlow && s.chunk_pause_s ? ` · ${s.chunk_pause_s}s 停顿` : ''} · ${fmtSize(s.size_bytes)}`,
        docId: doc.id,
        chapterId: cm.chapterId || rawManifest.chapter_id || '',
        stage: stageNum,
        group: 'shadowing',
        subKey: state.shadowMode,
        duration_s: s.duration_s || 0,
        raw: s,
      };
    }
    if (state.tab === 'dialogue' && dialogue) {
      return {
        id: `${doc.id}:dialogue`,
        url: resolveTrackUrl(dialogue.file),
        kicker: 'AUDIO 03 · SCENE DIALOGUE',
        title: dialogue.scenario || cm.scenarioZh || 'Bound Academic Dialogue',
        queueTitle: `03 情景对话 · ${dialogue.scenario || cm.scenarioZh || ''}`,
        subtitle: subBase,
        meta: `${(dialogue.speakers || []).map(sp => speakerDisplayName(sp)).join(' / ')} · ${dialogue.speed || 1.0}x · ${fmtSize(dialogue.size_bytes)}`,
        docId: doc.id,
        chapterId: cm.chapterId || rawManifest.chapter_id || '',
        stage: stageNum,
        group: 'dialogue',
        subKey: 'dialogue',
        duration_s: dialogue.duration_s || 0,
        raw: dialogue,
      };
    }
    if (state.tab === 'drills' && drills) {
      return {
        id: `${doc.id}:drills`,
        url: resolveTrackUrl(drills.file),
        kicker: `AUDIO 04 · ${drills.repeat_pause_s || 4}S PAUSE DRILLS`,
        title: `高频功能句型操练（${(drills.items || []).length} 组）`,
        queueTitle: `04 句型操练 · ${(drills.items || []).length} 组 × ${drills.repeat_pause_s || 4}s`,
        subtitle: subBase,
        meta: `${speakerDisplayName(drills.speaker || 'Narrator')} · 示范 #1 → ${drills.repeat_pause_s || 4}s 留白 → 复核 #2 · ${fmtSize(drills.size_bytes)}`,
        docId: doc.id,
        chapterId: cm.chapterId || rawManifest.chapter_id || '',
        stage: stageNum,
        group: 'drills',
        subKey: 'drills',
        duration_s: drills.duration_s || 0,
        raw: drills,
      };
    }
    if (state.tab === 'qa_box') {
      const q = state.qaCurrentIdx >= 0 ? qaItems[state.qaCurrentIdx] : null;
      return {
        id: q ? `${doc.id}:${q.id}` : `${doc.id}:qa_box`,
        url: q ? resolveTrackUrl(q.file) : '',
        kicker: q ? `AUDIO 05 · Q&A BLIND BOX · ${q.id}` : 'AUDIO 05 · HIGH-PRESSURE Q&A BOX',
        title: q ? `${q.id} · ${SPEAKER_ROLE_MAP[q.speaker]?.role_zh || q.speaker || '评委追问'}` : '高压追问盲盒（Q1–Q8）',
        queueTitle: q ? `05 追问盲盒 · ${q.id}` : '05 追问盲盒',
        subtitle: subBase,
        meta: q ? `${speakerDisplayName(q.speaker || 'Panelist')} · ${q.speed || 1.05}x · 3s 缓冲 + 45s 限时作答` : `${qaItems.length} 题随机抽取 · 3s 缓冲 + 45s 限时作答`,
        docId: doc.id,
        chapterId: cm.chapterId || rawManifest.chapter_id || '',
        stage: stageNum,
        group: 'qa_box',
        subKey: q?.id || 'qa_box',
        duration_s: q?.duration_s || 0,
        raw: q,
      };
    }
    return null;
  }

  function isThisTrackLoaded(spec) {
    if (!spec?.url) return false;
    return currentTrack()?.url === spec.url;
  }

  function isThisTrackPlaying(spec) {
    return isThisTrackLoaded(spec) && engine.isPlaying;
  }

  // Shell DOM
  mountEl.innerHTML = `
    <section class="vinyl-stage ${engine.isPlaying ? 'is-playing' : ''} ${state.vocabOn ? '' : 'is-vocab-off'}" id="vinyl-stage-card" aria-label="沉浸式黑胶音频工作台">
      <div class="stage-top-bar">
        <span class="stage-top-left">
          <span class="stage-live-dot"></span>
          <span>VINYL STUDIO · STAGE 0${esc(stageNum)} · CH ${esc(doc.num)}</span>
          <span class="stage-header-speaker" id="stage-header-speaker" hidden>
            <img id="stage-header-speaker-img" alt="">
            <span id="stage-header-speaker-label"></span>
          </span>
        </span>
        <div class="stage-top-actions">
          <span>${esc(rawManifest.bitrate_kbps || 64)}kbps MP3 · ${fmtTime(rawManifest.total_duration_s || 0)}</span>
          <button type="button" class="eng-mini-btn ${state.showZh ? 'is-on' : ''}" id="stage-toggle-zh" title="全局开关中文字幕">${state.showZh ? '中文字幕: 开' : '中文字幕: 关'}</button>
          <button type="button" class="eng-mini-btn ${state.vocabOn ? 'is-on' : ''}" id="stage-toggle-vocab" title="开关生僻词与核心词中英同步高亮">${state.vocabOn ? '生词高亮: 开' : '生词高亮: 关'}</button>
          <button type="button" class="eng-mini-btn" id="stage-enqueue-ch">+ 载入本章全部音轨</button>
          <button type="button" class="eng-mini-btn" id="stage-open-queue">播放队列 (${engine.queue.length})</button>
        </div>
      </div>

      <div class="studio-tabs" role="tablist" aria-label="音频模块切换">
        ${tabsMeta.map(t => `
          <button type="button" role="tab" class="studio-tab ${t.id === state.tab ? 'active' : ''} ${t.ready ? '' : 'is-missing'}" data-tab="${t.id}" aria-selected="${t.id === state.tab}" ${t.ready ? '' : 'disabled'}>
            <span class="studio-tab-num">${t.num}</span>
            <span>${t.label}</span>
          </button>`).join('')}
      </div>

      <div class="stage-split" id="stage-split">
        <div class="stage-left" id="stage-left"></div>
        <div class="stage-right" id="stage-right"></div>
      </div>
    </section>
  `;

  const stageCard = mountEl.querySelector('#vinyl-stage-card');
  const stageSplit = mountEl.querySelector('#stage-split');
  const stageLeft = mountEl.querySelector('#stage-left');
  const stageRight = mountEl.querySelector('#stage-right');
  if (vocabIndex) bindVocabInteractions(stageCard, vocabIndex);

  mountEl.querySelector('#stage-toggle-zh')?.addEventListener('click', e => {
    state.showZh = !state.showZh;
    try { localStorage.setItem('eng-studio-zh', state.showZh ? '1' : '0'); } catch {}
    e.currentTarget.textContent = state.showZh ? '中文字幕: 开' : '中文字幕: 关';
    e.currentTarget.classList.toggle('is-on', state.showZh);
    state.renderedAvgTurnIdx = -1;
    renderStage();
  });
  mountEl.querySelector('#stage-toggle-vocab')?.addEventListener('click', e => {
    state.vocabOn = !state.vocabOn;
    try { localStorage.setItem(VOCAB_STORAGE_KEY, state.vocabOn ? '1' : '0'); } catch {}
    e.currentTarget.textContent = state.vocabOn ? '生词高亮: 开' : '生词高亮: 关';
    e.currentTarget.classList.toggle('is-on', state.vocabOn);
    stageCard.classList.toggle('is-vocab-off', !state.vocabOn);
    document.getElementById('prose')?.classList.toggle('is-vocab-off', !state.vocabOn);
    hideVocabTip();
  });
  mountEl.querySelector('#stage-enqueue-ch')?.addEventListener('click', () => {
    enqueueTracks(chapterQueueTracks, { replace: false, autoPlayFirst: false, label: `已载入 CH ${doc.num} 全部音轨` });
    const qBtn = mountEl.querySelector('#stage-open-queue');
    if (qBtn) qBtn.textContent = `播放队列 (${engine.queue.length})`;
  });
  mountEl.querySelector('#stage-open-queue')?.addEventListener('click', e => openQueueDrawer(e.currentTarget));

  // Dynamic Active Speaker Portrait across ALL 5 Tabs (Vinyl Center + Stage Chip + Header Badge)
  function updateVinylCenterPortrait(speakerId) {
    const canon = normalizeSpeakerId(speakerId) || 'Narrator';
    const hdrChip = mountEl.querySelector('#stage-header-speaker');
    const portraitBox = stageLeft.querySelector('#vinyl-center-portrait');
    if (
      state.activeSpeakerId === canon &&
      state.lastSyncedSpeaker === canon &&
      (!hdrChip || !hdrChip.hidden) &&
      (!portraitBox || portraitBox.classList.contains('is-visible'))
    ) {
      return;
    }
    state.lastSyncedSpeaker = canon;

    const url = getAvatarUrl(canon, helpers);
    const displayName = speakerDisplayName(canon);
    const roleZh = speakerRoleZh(canon);

    const hdrImg = mountEl.querySelector('#stage-header-speaker-img');
    const hdrLbl = mountEl.querySelector('#stage-header-speaker-label');
    if (hdrChip && hdrImg && hdrLbl) {
      if (url) {
        if (hdrImg.dataset.src !== url) {
          hdrImg.dataset.src = url;
          hdrImg.src = url;
          hdrImg.alt = canon;
        }
        setTextIfChanged(hdrLbl, `${displayName} · ${roleZh}`);
        if (hdrChip.hidden) hdrChip.hidden = false;
      } else if (!hdrChip.hidden) {
        hdrChip.hidden = true;
      }
    }

    const chip = stageLeft.querySelector('#stage-speaker-chip');
    const chipImg = stageLeft.querySelector('#stage-speaker-chip-img');
    const chipName = stageLeft.querySelector('#stage-speaker-chip-name');
    const chipRole = stageLeft.querySelector('#stage-speaker-chip-role');
    if (chip && chipImg && chipName && chipRole) {
      if (url) {
        if (chipImg.dataset.src !== url) {
          chipImg.dataset.src = url;
          chipImg.src = url;
          chipImg.alt = canon;
        }
        setTextIfChanged(chipName, displayName);
        setTextIfChanged(chipRole, roleZh);
        if (chip.hidden) chip.hidden = false;
      } else if (!chip.hidden) {
        chip.hidden = true;
      }
    }

    const portraitImg = stageLeft.querySelector('#vinyl-center-img');
    if (!portraitBox || !portraitImg) return;

    if (!url) {
      portraitBox.classList.remove('is-visible');
      state.activeSpeakerId = '';
      return;
    }
    if (state.activeSpeakerId !== canon || !portraitBox.classList.contains('is-visible')) {
      state.activeSpeakerId = canon;
      if (portraitImg.dataset.src !== url) {
        portraitImg.dataset.src = url;
        portraitImg.src = url;
        portraitImg.alt = canon;
      }
      if (!portraitImg.dataset.failed) {
        portraitBox.classList.add('is-visible');
      }
    }
  }

  function resolveDefaultSpeakerForSpec(spec) {
    if (state.tab === 'qa_box') {
      if (state.qaCurrentIdx >= 0 && qaItems[state.qaCurrentIdx]?.speaker) {
        return qaItems[state.qaCurrentIdx].speaker;
      }
      return qaItems[0]?.speaker || 'Prof_Male';
    }
    if (state.tab === 'dialogue') {
      const turns = dialogue?.turns || [];
      return turns[state.dialogueTurnIdx]?.speaker || turns[0]?.speaker || dialogue?.speakers?.[0] || 'Lin_CN_Student';
    }
    if (state.tab === 'episode_intro' || state.tab === 'episode_outro' || state.tab === 'readings') {
      const turns = spec?.raw?.turns || [];
      if (turns.length) return turns[0].speaker || 'Narrator';
    }
    if (state.tab === 'drills') {
      const firstIt = drills?.items?.[0];
      if (firstIt?.prompt_speaker) return firstIt.prompt_speaker;
    }
    return spec?.raw?.speaker || 'Narrator';
  }

  function renderStageLeft(spec) {
    const spin = isThisTrackPlaying(spec) && !document.hidden && !isReducedMotion();
    const volPct = Math.round((engine.muted ? 0 : engine.volume) * 100);
    const defaultSpk = normalizeSpeakerId(resolveDefaultSpeakerForSpec(spec)) || 'Narrator';
    const defaultAvatar = getAvatarUrl(defaultSpk, helpers);
    stageLeft.innerHTML = `
      <div class="vinyl-platter">
        ${buildVinylSvg(stageNum, spin, `stage-${stageNum}`)}
        <div class="vinyl-center-portrait ${defaultAvatar ? 'is-visible' : ''}" id="vinyl-center-portrait" aria-hidden="true">
          <img id="vinyl-center-img" ${defaultAvatar ? `src="${esc(defaultAvatar)}" data-src="${esc(defaultAvatar)}"` : ''} alt="${esc(defaultSpk)}">
        </div>
      </div>
      <div class="stage-speaker-chip" id="stage-speaker-chip" ${defaultAvatar ? '' : 'hidden'}>
        <img id="stage-speaker-chip-img" ${defaultAvatar ? `src="${esc(defaultAvatar)}" data-src="${esc(defaultAvatar)}"` : ''} alt="${esc(defaultSpk)}">
        <div class="stage-speaker-chip-meta">
          <strong id="stage-speaker-chip-name">${esc(speakerDisplayName(defaultSpk))}</strong>
          <span id="stage-speaker-chip-role">${esc(speakerRoleZh(defaultSpk))}</span>
        </div>
      </div>
      <div class="vinyl-identity">
        <div class="vinyl-track-kicker">${esc(spec?.kicker || 'AUDIO STUDIO')}</div>
        <div class="vinyl-track-title">${esc(spec?.title || doc.title)}</div>
        <div class="vinyl-track-meta">${esc(spec?.meta || '')}</div>
      </div>
      <div class="vinyl-sound-wrap">
        <button type="button" class="sound-toggle-btn" id="stage-sound-toggle" aria-expanded="${state.soundExpanded}" title="音量控制">
          <span>${engine.muted || volPct === 0 ? '🔇' : '🔊'}</span>
          <span>Sound</span>
        </button>
        <div class="sound-slider-wrap" id="stage-sound-slider-wrap" ${state.soundExpanded ? '' : 'hidden'}>
          <input type="range" class="sound-range" id="stage-vol-range" min="0" max="1" step="0.05" value="${engine.muted ? 0 : engine.volume}" aria-label="音量">
          <span class="sound-pct" id="stage-vol-pct">${volPct}%</span>
        </div>
      </div>
    `;

    const pImg = stageLeft.querySelector('#vinyl-center-img');
    const pBox = stageLeft.querySelector('#vinyl-center-portrait');
    if (pImg && pBox) {
      pImg.addEventListener('error', () => {
        pImg.dataset.failed = '1';
        pBox.classList.remove('is-visible');
      });
      pImg.addEventListener('load', () => {
        delete pImg.dataset.failed;
        if (state.activeSpeakerId) pBox.classList.add('is-visible');
      });
    }
    state.activeSpeakerId = '';
    updateVinylCenterPortrait(defaultSpk);

    stageLeft.querySelector('#stage-sound-toggle')?.addEventListener('click', e => {
      if (window.innerWidth <= 760) {
        state.soundExpanded = !state.soundExpanded;
        const wrap = stageLeft.querySelector('#stage-sound-slider-wrap');
        if (wrap) wrap.hidden = !state.soundExpanded;
        e.currentTarget.setAttribute('aria-expanded', String(state.soundExpanded));
      } else {
        engine.muted = !engine.muted;
        engine.audio.muted = engine.muted;
        const iconSpan = e.currentTarget.querySelector('span');
        if (iconSpan) iconSpan.textContent = (engine.muted || engine.volume === 0) ? '🔇' : '🔊';
        const rng = stageLeft.querySelector('#stage-vol-range');
        const pctEl = stageLeft.querySelector('#stage-vol-pct');
        if (rng) rng.value = engine.muted ? 0 : engine.volume;
        if (pctEl) pctEl.textContent = `${Math.round((engine.muted ? 0 : engine.volume) * 100)}%`;
        renderPersistentMini();
      }
    });
    stageLeft.querySelector('#stage-vol-range')?.addEventListener('input', e => {
      const v = parseFloat(e.target.value);
      engine.volume = Number.isFinite(v) ? v : 1;
      engine.muted = engine.volume === 0;
      engine.audio.volume = engine.volume;
      engine.audio.muted = engine.muted;
      const pctEl = stageLeft.querySelector('#stage-vol-pct');
      if (pctEl) pctEl.textContent = `${Math.round(engine.volume * 100)}%`;
      const iconSpan = stageLeft.querySelector('#stage-sound-toggle span');
      if (iconSpan) iconSpan.textContent = engine.muted ? '🔇' : '🔊';
      try { localStorage.setItem(VOL_STORAGE_KEY, String(engine.volume)); } catch {}
      const pVol = engine.miniEl?.querySelector('#pmini-vol');
      const pMute = engine.miniEl?.querySelector('#pmini-mute');
      if (pVol) pVol.value = engine.muted ? 0 : engine.volume;
      if (pMute) pMute.textContent = engine.muted ? '🔇' : '🔊';
    });
  }

  function renderTransportBlock(spec, pauseMarks = []) {
    const playing = isThisTrackPlaying(spec);
    const loaded = isThisTrackLoaded(spec);
    const dur = (loaded && engine.audio.duration) ? engine.audio.duration : (spec.duration_s || 0);
    const cur = loaded ? getEffectiveCurrentTime() : 0;
    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;

    const pauseMarksHtml = pauseMarks.map(m => {
      const left = Math.min(100, Math.max(0, (m.start / Math.max(1, dur)) * 100));
      const width = Math.min(100 - left, Math.max(0.5, ((m.end - m.start) / Math.max(1, dur)) * 100));
      return `<div class="studio-pause-mark" style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%" title="4.0s 跟读留白"></div>`;
    }).join('');

    return `
      <div class="stage-transport">
        <div class="transport-row">
          <div class="transport-primary-group">
            <button type="button" class="transport-btn" id="st-prev" aria-label="上一轨" title="上一轨">⏮</button>
            <button type="button" class="transport-btn" id="st-back" aria-label="后退 5 秒">-5s</button>
            <button type="button" class="transport-play-btn ${playing ? 'is-playing' : ''}" id="st-play" aria-label="${playing ? '暂停' : '播放'}">${playing ? '❚❚' : '▶'}</button>
            <button type="button" class="transport-btn" id="st-fwd" aria-label="前进 5 秒">+5s</button>
            <button type="button" class="transport-btn" id="st-next" aria-label="下一轨" title="下一轨">⏭</button>
          </div>
          <div class="transport-time" id="st-time">${fmtTimePad(cur)} / ${fmtTimePad(dur)}</div>
        </div>

        <div class="studio-scrubber-wrap" id="st-scrubber" role="slider" aria-label="播放进度条" tabindex="0" aria-valuemin="0" aria-valuemax="${Math.round(dur)}" aria-valuenow="${Math.round(cur)}" aria-valuetext="${fmtTimePad(cur)} / ${fmtTimePad(dur)}">
          <div class="studio-scrubber-track">
            ${pauseMarksHtml}
            <div class="studio-ab-range" id="st-ab-range" hidden></div>
            <div class="studio-scrubber-fill" id="st-fill" style="width:${pct.toFixed(2)}%"></div>
            <div class="studio-scrubber-thumb" id="st-thumb" style="left:${pct.toFixed(2)}%"></div>
          </div>
        </div>

        <div class="transport-bottom">
          <div class="speed-group" role="group" aria-label="播放倍速">
            ${SPEEDS.map(sp => `<button type="button" class="speed-btn ${engine.speed === sp ? 'active' : ''}" data-speed="${sp}">${sp}x</button>`).join('')}
          </div>
          <div class="transport-extras">
            <button type="button" class="transport-btn ${engine.repeatTrack ? 'active' : ''}" id="st-repeat" aria-pressed="${engine.repeatTrack}">↻ 循环</button>
            <a class="transport-btn" href="${esc(spec.url)}" download title="下载 MP3">↓ MP3</a>
          </div>
        </div>
      </div>`;
  }

  function ensureTrackLoaded(spec, autoPlay = false, startTime = null) {
    if (!spec?.url) return;
    if (!isThisTrackLoaded(spec)) {
      playTrackObject({
        id: spec.id,
        url: spec.url,
        title: spec.queueTitle || spec.title,
        subtitle: spec.subtitle,
        docId: spec.docId,
        chapterId: spec.chapterId,
        stage: spec.stage,
        group: spec.group,
        subKey: spec.subKey,
        duration_s: spec.duration_s,
      }, { autoPlay, addToQueue: true, startTime });
    } else {
      if (Number.isFinite(startTime)) {
        engine.pendingResumeTime = null;
        engine.pendingResumeUrl = '';
        try { engine.audio.currentTime = startTime; } catch {}
      }
      if (autoPlay && engine.audio.paused) {
        engine.audio.play().catch(() => {});
      }
    }
  }

  function bindTransportBlock(spec) {
    stageRight.querySelector('#st-play')?.addEventListener('click', () => {
      if (!isThisTrackLoaded(spec)) {
        ensureTrackLoaded(spec, true);
        return;
      }
      if (engine.audio.paused) engine.audio.play().catch(() => {});
      else engine.audio.pause();
    });
    stageRight.querySelector('#st-prev')?.addEventListener('click', playPrevInQueue);
    stageRight.querySelector('#st-next')?.addEventListener('click', playNextInQueue);
    stageRight.querySelector('#st-back')?.addEventListener('click', () => {
      ensureTrackLoaded(spec, false);
      engine.pendingResumeTime = null;
      engine.audio.currentTime = Math.max(0, engine.audio.currentTime - 5);
      syncStageAtTime(engine.audio.currentTime);
    });
    stageRight.querySelector('#st-fwd')?.addEventListener('click', () => {
      ensureTrackLoaded(spec, false);
      engine.pendingResumeTime = null;
      engine.audio.currentTime = Math.min(engine.audio.duration || spec.duration_s || 0, engine.audio.currentTime + 5);
      syncStageAtTime(engine.audio.currentTime);
    });
    stageRight.querySelector('#st-repeat')?.addEventListener('click', e => {
      engine.repeatTrack = !engine.repeatTrack;
      e.currentTarget.classList.toggle('active', engine.repeatTrack);
      e.currentTarget.setAttribute('aria-pressed', String(engine.repeatTrack));
    });
    stageRight.querySelectorAll('.speed-btn').forEach(btn => {
      btn.onclick = () => {
        engine.speed = parseFloat(btn.dataset.speed) || 1.0;
        if (currentTrack()?.group !== 'qa_box') engine.audio.playbackRate = engine.speed;
        saveQueueState();
        stageRight.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderPersistentMini();
      };
    });

    const scrubber = stageRight.querySelector('#st-scrubber');
    if (scrubber) {
      const seekFromEvent = e => {
        const rect = scrubber.getBoundingClientRect();
        const clientX = e.clientX;
        const pct = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
        ensureTrackLoaded(spec, false);
        const dur = engine.audio.duration || spec.duration_s || 0;
        if (dur > 0) {
          engine.pendingResumeTime = null;
          engine.audio.currentTime = pct * dur;
          syncMiniProgress();
          syncStageAtTime(engine.audio.currentTime);
        }
      };
      let dragging = false;
      scrubber.addEventListener('pointerdown', e => {
        dragging = true;
        try { if (e.pointerId != null) scrubber.setPointerCapture?.(e.pointerId); } catch {}
        seekFromEvent(e);
      });
      scrubber.addEventListener('pointermove', e => { if (dragging) seekFromEvent(e); });
      const endDrag = () => { dragging = false; };
      scrubber.addEventListener('pointerup', endDrag);
      scrubber.addEventListener('pointercancel', endDrag);
      scrubber.addEventListener('lostpointercapture', endDrag);
      scrubber.addEventListener('keydown', e => {
        const dur = engine.audio.duration || spec.duration_s || 0;
        if (!dur) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          ensureTrackLoaded(spec, false);
          engine.pendingResumeTime = null;
          const delta = e.key === 'ArrowRight' ? 5 : -5;
          engine.audio.currentTime = Math.min(dur, Math.max(0, getEffectiveCurrentTime() + delta));
          syncMiniProgress();
          syncStageAtTime(engine.audio.currentTime);
        }
      });
    }
  }

  function renderBlindCardHtml(title, tip) {
    return `
      <div class="lyrics-blind-card">
        <span class="lyrics-blind-icon">🎧 BLIND LISTENING · 盲听模式</span>
        <div class="lyrics-blind-title">${esc(title)}</div>
        <div class="lyrics-blind-desc">${esc(tip)}</div>
        <button type="button" class="eng-action-btn primary" id="st-show-lyrics-btn">开启同步字幕</button>
      </div>`;
  }

  function bindLyricsScrollPause() {
    const vp = stageRight.querySelector('#lyrics-viewport');
    if (!vp) return;
    const markManual = () => { state.userScrollPauseUntil = Date.now() + 2600; };
    vp.addEventListener('wheel', markManual, { passive: true });
    vp.addEventListener('touchstart', markManual, { passive: true });
  }

  function lyricsViewportClass() {
    return `lyrics-viewport${state.lyricsExpanded ? ' is-expanded' : ''}`;
  }

  function renderExpandBtnHtml() {
    if (!state.lyricsOn) return '';
    return `<button type="button" class="transport-btn ${state.lyricsExpanded ? 'active' : ''}" id="st-toggle-expand" title="展开或收起全文字幕">${state.lyricsExpanded ? '收起视口' : '展开全文'}</button>`;
  }

  function bindExpandBtn() {
    stageRight.querySelector('#st-toggle-expand')?.addEventListener('click', () => {
      state.lyricsExpanded = !state.lyricsExpanded;
      renderStage();
    });
  }

  // ---------- Render Right Column per Tab ----------
  function renderStage() {
    stageCard.querySelectorAll('.studio-tab').forEach(btn => {
      const act = btn.dataset.tab === state.tab;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-selected', String(act));
    });
    const qBtn = mountEl.querySelector('#stage-open-queue');
    if (qBtn) qBtn.textContent = `播放队列 (${engine.queue.length})`;

    if (state.tab !== 'qa_box') clearQaTimer();
    state.lastCenteredIdx = -1;
    state.activeSceneIdx = -1;
    state.sceneLoadSeq = (state.sceneLoadSeq || 0) + 1;
    state.renderedAvgTurnIdx = -1;
    state.renderedAvgMode = '';
    state.renderedAvgShowZh = null;
    state.renderedAvgLitIdx = -1;
    state.renderedAvgSpokenAll = false;
    state.stageRefs = null;
    state.cachedDlgWords = null;
    state.lastActiveLineIdx = -1;
    state.lastSyncedSpeaker = '';
    state.activeCues = [];
    state.lastKaraokeKey = '';

    const isAvg = state.tab === 'dialogue' || state.tab === 'qa_box';
    stageSplit?.classList.toggle('is-avg-mode', isAvg);
    stageSplit?.classList.toggle('is-expanded-lyrics', Boolean(state.lyricsExpanded && !isAvg && state.lyricsOn));

    const spec = getActiveTrackSpec();
    renderStageLeft(spec);

    if (!spec) {
      stageRight.innerHTML = `<div class="studio-pending">当前模块暂无音频。</div>`;
      return;
    }

    if (state.tab === 'episode_intro' || state.tab === 'episode_outro') renderTurnStoryRight(spec);
    else if (state.tab === 'readings') renderReadingsRight(spec);
    else if (state.tab === 'shadowing') renderShadowingRight(spec);
    else if (state.tab === 'dialogue') renderDialogueRight(spec);
    else if (state.tab === 'drills') renderDrillsRight(spec);
    else if (state.tab === 'qa_box') renderQaBoxRight(spec);

    state.stageRefs = {
      fill: stageRight.querySelector('#st-fill'),
      thumb: stageRight.querySelector('#st-thumb'),
      timeEl: stageRight.querySelector('#st-time'),
      abEl: stageRight.querySelector('#st-ab-range'),
      abStatus: stageRight.querySelector('#ab-status'),
      avgSceneEl: stageRight.querySelector('#avg-scene'),
      bgA: stageRight.querySelector('#cinema-bg-a'),
      bgB: stageRight.querySelector('#cinema-bg-b'),
      beatDots: stageRight.querySelectorAll('.cinema-beat-dot'),
      capActEl: stageRight.querySelector('#cinema-caption-act'),
      capTxtEl: stageRight.querySelector('#cinema-caption-text'),
      actCardEl: stageRight.querySelector('#cinema-act-card'),
      actEyeEl: stageRight.querySelector('#cinema-act-eyebrow'),
      actCapEl: stageRight.querySelector('#cinema-act-caption'),
      charCards: stageRight.querySelectorAll('.avg-char-card'),
      np: stageRight.querySelector('#avg-nameplate'),
      npImg: stageRight.querySelector('#avg-nameplate-img'),
      npName: stageRight.querySelector('#avg-nameplate-name'),
      npRole: stageRight.querySelector('#avg-nameplate-role'),
      cnt: stageRight.querySelector('#avg-turn-counter'),
      locEl: stageRight.querySelector('#avg-scene-location'),
      dlgTextEl: stageRight.querySelector('#avg-dialog-text'),
      dlgZhEl: stageRight.querySelector('#avg-dialog-zh'),
      liveStage: stageRight.querySelector('#drill-live-stage'),
      badgeEl: stageRight.querySelector('#drill-phase-badge'),
      numEl: stageRight.querySelector('#drill-countdown-num'),
      fillEl: stageRight.querySelector('#drill-pause-fill'),
      lines: stageRight.querySelectorAll('.js-lyric-line'),
      vp: stageRight.querySelector('#lyrics-viewport'),
    };

    syncStageAtTime(isThisTrackLoaded(spec) ? getEffectiveCurrentTime() : 0);
  }

  function renderTurnCueListHtml(cues) {
    const hasAnyAvatar = cues.some(c => Boolean(getAvatarUrl(c.speaker, helpers)));
    return cues.map((cue, idx) => {
      const avUrl = cue.isTurnStart ? getAvatarUrl(cue.speaker, helpers) : '';
      const spkCls = speakerClass(cue.speaker);
      const leadHtml = cue.isTurnStart
        ? (avUrl ? `<span class="turn-avatar-wrap"><img class="js-turn-av" src="${esc(avUrl)}" alt="${esc(cue.speaker)}" loading="lazy"></span>` : (hasAnyAvatar ? `<span class="turn-cont-spacer" aria-hidden="true"></span>` : ''))
        : (hasAnyAvatar ? `<span class="turn-cont-spacer" aria-hidden="true"></span>` : '');
      const enRes = renderEnWithVocab(cue.text, vocabIndex, { wordReveal: true, esc });
      const zhHtml = state.showZh && cue.text_zh ? renderZhWithVocab(cue.text_zh, enRes.matchedIds, vocabIndex, esc) : '';
      return `
        <button type="button" class="lyric-line js-lyric-line ${cue.isTurnStart ? 'is-turn-start' : 'is-turn-cont'}" data-idx="${idx}" data-start="${cue.start_s ?? 0}">
          ${leadHtml}
          <span class="lyric-ts">${fmtTime(cue.start_s ?? 0)}</span>
          <span class="lyric-body">
            ${cue.isTurnStart ? `<span class="cue-speaker ${spkCls}">${esc(speakerDisplayName(cue.speaker))}</span>` : ''}
            <span class="lyric-en">${enRes.html}</span>
            ${zhHtml ? `<span class="lyric-zh">${zhHtml}</span>` : ''}
          </span>
        </button>`;
    }).join('');
  }

  function renderTurnStoryRight(spec) {
    const turns = spec.raw?.turns || [];
    const cues = buildSentenceCuesFromTurns(turns, { onlyIfLong: true });
    state.activeCues = cues;
    const lyricsBodyHtml = !state.lyricsOn
      ? renderBlindCardHtml(spec.title, '盲听模式：先仅凭声音感受人物情绪与冲突，随时可切换同步台词。')
      : `<div class="${lyricsViewportClass()}" id="lyrics-viewport">
          ${renderTurnCueListHtml(cues)}
        </div>`;

    stageRight.innerHTML = `
      ${renderTransportBlock(spec)}
      <div class="lyrics-panel">
        <div class="lyrics-head">
          <span>// ${esc(spec.title)} (${turns.length} 话轮 · ${cues.length} 句 · 点击任意句跳转)</span>
          <div class="lyrics-mode-group">
            ${renderExpandBtnHtml()}
            <button type="button" class="transport-btn ${state.lyricsOn ? 'active' : ''}" id="st-toggle-lyrics">${state.lyricsOn ? '切换盲听' : '开启字幕'}</button>
          </div>
        </div>
        ${lyricsBodyHtml}
      </div>
    `;
    bindTransportBlock(spec);
    bindLyricsScrollPause();
    bindExpandBtn();
    stageRight.querySelectorAll('.js-turn-av').forEach(img => {
      img.addEventListener('error', () => { if (img.parentNode) img.parentNode.style.display = 'none'; }, { once: true });
    });
    const toggleLyrics = () => { state.lyricsOn = !state.lyricsOn; renderStage(); };
    stageRight.querySelector('#st-toggle-lyrics')?.addEventListener('click', toggleLyrics);
    stageRight.querySelector('#st-show-lyrics-btn')?.addEventListener('click', toggleLyrics);
    stageRight.querySelectorAll('.js-lyric-line').forEach(btn => {
      btn.onclick = () => {
        const st = parseFloat(btn.dataset.start) || 0;
        ensureTrackLoaded(spec, true, st);
        state.userScrollPauseUntil = 0;
        syncStageAtTime(st);
      };
    });
  }

  function renderReadingsRight(spec) {
    const rA = readings.reading_a;
    const rB = readings.reading_b;
    const turns = spec.raw?.turns || [];
    const sentences = spec.raw?.sentences || [];
    const cues = turns.length
      ? buildSentenceCuesFromTurns(turns, { onlyIfLong: false })
      : sentences;
    state.activeCues = cues;

    const lyricsBodyHtml = !state.lyricsOn
      ? renderBlindCardHtml(spec.title, '盲听训练：先不看文本捕捉文章主旨、因果链与关键学术数据，听完可随时切换同步字幕复核。')
      : (turns.length
        ? `<div class="${lyricsViewportClass()}" id="lyrics-viewport">
            ${renderTurnCueListHtml(cues)}
          </div>`
        : (sentences.length
          ? `<div class="${lyricsViewportClass()}" id="lyrics-viewport">
              ${sentences.map((s, i) => {
                const enRes = renderEnWithVocab(s.text, vocabIndex, { wordReveal: true, esc });
                const zhHtml = state.showZh && s.text_zh ? renderZhWithVocab(s.text_zh, enRes.matchedIds, vocabIndex, esc) : '';
                return `
                  <button type="button" class="lyric-line js-lyric-line" data-idx="${i}" data-start="${s.start_s}">
                    <span class="lyric-ts">${fmtTime(s.start_s)}</span>
                    <span class="lyric-body"><span class="lyric-en">${enRes.html}</span>${zhHtml ? `<span class="lyric-zh">${zhHtml}</span>` : ''}</span>
                  </button>`;
              }).join('')}
            </div>`
          : `<div class="lyrics-blind-card">
              <span class="lyrics-blind-icon">♪ 精读音频已就绪</span>
              <div class="lyrics-blind-title">${esc(spec.title)}</div>
              <div class="lyrics-blind-desc">您可一边播放双声播客精读，一边对照下方 Reading 正文阅读。</div>
            </div>`));

    stageRight.innerHTML = `
      <div class="subtrack-row">
        ${rA ? `
          <button type="button" class="subtrack-pill ${state.readingKey === 'reading_a' ? 'active' : ''}" data-rkey="reading_a">
            <div class="subtrack-pill-top"><span>READING A</span><span>${fmtTime(rA.duration_s)}</span></div>
            <div class="subtrack-pill-title">${esc(rA.title || 'Reading A')}</div>
          </button>` : ''}
        ${rB ? `
          <button type="button" class="subtrack-pill ${state.readingKey === 'reading_b' ? 'active' : ''}" data-rkey="reading_b">
            <div class="subtrack-pill-top"><span>READING B</span><span>${fmtTime(rB.duration_s)}</span></div>
            <div class="subtrack-pill-title">${esc(rB.title || 'Reading B')}</div>
          </button>` : ''}
      </div>
      ${renderTransportBlock(spec)}
      <div class="lyrics-panel">
        <div class="lyrics-head">
          <span>// ${turns.length ? `双声道播客精读 (${turns.length} 段 · ${cues.length} 句 · 点击任意句跳转)` : `逐句同步精读字幕 ${sentences.length ? `(${sentences.length} 句)` : ''}`}</span>
          <div class="lyrics-mode-group">
            ${renderExpandBtnHtml()}
            <button type="button" class="transport-btn ${state.lyricsOn ? 'active' : ''}" id="st-toggle-lyrics">${state.lyricsOn ? '切换盲听' : '开启同步字幕'}</button>
          </div>
        </div>
        ${lyricsBodyHtml}
      </div>
    `;

    bindTransportBlock(spec);
    bindLyricsScrollPause();
    bindExpandBtn();
    stageRight.querySelectorAll('.js-turn-av').forEach(img => {
      img.addEventListener('error', () => { if (img.parentNode) img.parentNode.style.display = 'none'; }, { once: true });
    });

    stageRight.querySelectorAll('.subtrack-pill').forEach(btn => {
      btn.onclick = () => {
        const nextKey = btn.dataset.rkey;
        if (state.readingKey !== nextKey) {
          state.readingKey = nextKey;
          const nextSpec = getActiveTrackSpec();
          renderStage();
          if (nextSpec) ensureTrackLoaded(nextSpec, true);
        } else {
          ensureTrackLoaded(spec, engine.audio.paused);
        }
      };
    });
    const toggleLyrics = () => { state.lyricsOn = !state.lyricsOn; renderStage(); };
    stageRight.querySelector('#st-toggle-lyrics')?.addEventListener('click', toggleLyrics);
    stageRight.querySelector('#st-show-lyrics-btn')?.addEventListener('click', toggleLyrics);

    stageRight.querySelectorAll('.js-lyric-line').forEach(btn => {
      btn.onclick = () => {
        const st = parseFloat(btn.dataset.start) || 0;
        ensureTrackLoaded(spec, true, st);
        state.userScrollPauseUntil = 0;
        syncStageAtTime(st);
      };
    });
  }

  function renderShadowingRight(spec) {
    const slow = shadowing.slow_chunked;
    const nat = shadowing.natural_flow;
    const rawChunks = spec.raw?.chunks || [];
    const isNaturalSentences = !rawChunks.length && Boolean(nat?.text);
    const cues = rawChunks.length
      ? rawChunks
      : (isNaturalSentences ? buildShadowingNaturalCues(nat, slow) : []);
    state.activeCues = cues;
    const loopOnThis = engine.loopTrackUrl === spec.url;

    const lyricsBodyHtml = !state.lyricsOn
      ? renderBlindCardHtml(spec.title, '盲听跟读：脱离文字仅靠耳朵同步影子跟读（Shadowing），捕捉重音、弱读与升降调。')
      : (cues.length
        ? `<div class="${lyricsViewportClass()}" id="lyrics-viewport">
            ${cues.map((ck, idx) => {
              const isLooped = loopOnThis && engine.loopEnabled && engine.loopChunkIdx === idx;
              const enRes = renderEnWithVocab(ck.text, vocabIndex, { wordReveal: true, esc });
              const zhHtml = state.showZh && ck.text_zh ? renderZhWithVocab(ck.text_zh, enRes.matchedIds, vocabIndex, esc) : '';
              return `
                <div class="lyric-line js-lyric-line ${isLooped ? 'is-looped' : ''}" role="button" tabindex="0" data-idx="${idx}" data-start="${ck.start_s}">
                  <span class="lyric-ts">${fmtTime(ck.start_s)}</span>
                  <span class="lyric-body"><span class="lyric-en">${enRes.html}</span>${zhHtml ? `<span class="lyric-zh">${zhHtml}</span>` : ''}</span>
                  <span class="lyric-right">
                    <span class="cue-loop-btn ${isLooped ? 'active' : ''}" role="button" tabindex="0" data-loop-idx="${idx}" title="单句 A-B 循环">↻ 循环</span>
                  </span>
                </div>`;
            }).join('')}
          </div>`
        : `<div class="${lyricsViewportClass()}" id="lyrics-viewport">
            <div style="padding:14px 10px;font-family:var(--serif);font-size:15.5px;line-height:1.75;color:var(--ink)">
              <div>${esc(nat?.text || '')}</div>
              ${state.showZh && nat?.text_zh ? `<div class="lyric-zh" style="margin-top:8px">${esc(nat.text_zh)}</div>` : ''}
            </div>
          </div>`);

    stageRight.innerHTML = `
      <div class="subtrack-row">
        ${slow ? `
          <button type="button" class="subtrack-pill ${state.shadowMode === 'slow_chunked' ? 'active' : ''}" data-smode="slow_chunked">
            <div class="subtrack-pill-top"><span>SLOW CHUNKED · ${slow.speed || 0.85}x</span><span>${fmtTime(slow.duration_s)}</span></div>
            <div class="subtrack-pill-title">慢速意群断句（含 ${slow.chunk_pause_s || 0.4}s 停顿）</div>
          </button>` : ''}
        ${nat ? `
          <button type="button" class="subtrack-pill ${state.shadowMode === 'natural_flow' ? 'active' : ''}" data-smode="natural_flow">
            <div class="subtrack-pill-top"><span>NATURAL FLOW · ${nat.speed || 1.0}x</span><span>${fmtTime(nat.duration_s)}</span></div>
            <div class="subtrack-pill-title">自然流利连读（原生语流）</div>
          </button>` : ''}
      </div>

      ${renderTransportBlock(spec)}

      <div class="ab-bar">
        <div class="ab-controls">
          <button type="button" class="transport-btn ${loopOnThis && engine.loopA !== null ? 'active' : ''}" id="ab-set-a">设 A${loopOnThis && engine.loopA !== null ? ` (${fmtTime(engine.loopA)})` : ''}</button>
          <button type="button" class="transport-btn ${loopOnThis && engine.loopB !== null ? 'active' : ''}" id="ab-set-b">设 B${loopOnThis && engine.loopB !== null ? ` (${fmtTime(engine.loopB)})` : ''}</button>
          <button type="button" class="transport-btn ${loopOnThis && engine.loopEnabled ? 'active' : ''}" id="ab-toggle">${loopOnThis && engine.loopEnabled ? '● A-B 开' : '○ A-B 关'}</button>
          <button type="button" class="transport-btn" id="ab-clear">清除</button>
        </div>
        <span class="ab-status" id="ab-status"></span>
      </div>

      <div class="lyrics-panel">
        <div class="lyrics-head">
          <span>// ${isNaturalSentences ? `逐句同步字幕（${cues.length} 句 · 点击任意句跳转或 1-click 循环）` : `意群同步字幕（${cues.length} 意群 · 点击任意意群跳转或 1-click 循环）`}</span>
          <div class="lyrics-mode-group">
            ${renderExpandBtnHtml()}
            <button type="button" class="transport-btn ${state.lyricsOn ? 'active' : ''}" id="st-toggle-lyrics">${state.lyricsOn ? '盲听模式' : '开启字幕'}</button>
          </div>
        </div>
        ${lyricsBodyHtml}
      </div>
    `;

    bindTransportBlock(spec);
    bindLyricsScrollPause();
    bindExpandBtn();

    stageRight.querySelectorAll('.subtrack-pill').forEach(btn => {
      btn.onclick = () => {
        const nextMode = btn.dataset.smode;
        if (state.shadowMode !== nextMode) {
          state.shadowMode = nextMode;
          engine.loopA = null; engine.loopB = null; engine.loopEnabled = false; engine.loopChunkIdx = null;
          const nextSpec = getActiveTrackSpec();
          renderStage();
          if (nextSpec) ensureTrackLoaded(nextSpec, true);
        }
      };
    });

    const toggleLyrics = () => { state.lyricsOn = !state.lyricsOn; renderStage(); };
    stageRight.querySelector('#st-toggle-lyrics')?.addEventListener('click', toggleLyrics);
    stageRight.querySelector('#st-show-lyrics-btn')?.addEventListener('click', toggleLyrics);

    stageRight.querySelector('#ab-set-a')?.addEventListener('click', () => {
      ensureTrackLoaded(spec, false);
      engine.loopTrackUrl = spec.url;
      engine.loopA = engine.audio.currentTime || 0;
      engine.loopChunkIdx = null;
      if (engine.loopB !== null && engine.loopB <= engine.loopA) engine.loopB = null;
      renderStage();
    });
    stageRight.querySelector('#ab-set-b')?.addEventListener('click', () => {
      ensureTrackLoaded(spec, false);
      engine.loopTrackUrl = spec.url;
      const t = engine.audio.currentTime || 0;
      if (engine.loopA === null) engine.loopA = Math.max(0, t - 4);
      engine.loopB = Math.max(engine.loopA + 0.5, t);
      engine.loopEnabled = true;
      engine.loopChunkIdx = null;
      engine.audio.currentTime = engine.loopA;
      renderStage();
    });
    stageRight.querySelector('#ab-toggle')?.addEventListener('click', () => {
      if (engine.loopTrackUrl === spec.url && engine.loopA !== null && engine.loopB !== null && engine.loopB > engine.loopA) {
        engine.loopEnabled = !engine.loopEnabled;
        if (engine.loopEnabled) {
          engine.audio.currentTime = engine.loopA;
          if (engine.audio.paused) engine.audio.play().catch(() => {});
        }
        renderStage();
      }
    });
    stageRight.querySelector('#ab-clear')?.addEventListener('click', () => {
      engine.loopA = null; engine.loopB = null; engine.loopEnabled = false; engine.loopChunkIdx = null; engine.loopTrackUrl = '';
      renderStage();
    });

    stageRight.querySelectorAll('.js-lyric-line').forEach(btn => {
      const activate = e => {
        if (e.target.closest('.cue-loop-btn')) return;
        const st = parseFloat(btn.dataset.start) || 0;
        ensureTrackLoaded(spec, true, st);
        state.userScrollPauseUntil = 0;
        syncStageAtTime(st);
      };
      btn.onclick = activate;
      btn.onkeydown = e => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === btn) {
          e.preventDefault();
          activate(e);
        }
      };
    });
    stageRight.querySelectorAll('.cue-loop-btn').forEach(btn => {
      const triggerLoop = e => {
        e.stopPropagation();
        const idx = Number(btn.dataset.loopIdx);
        const ck = cues[idx];
        if (!ck) return;
        if (engine.loopTrackUrl === spec.url && engine.loopChunkIdx === idx && engine.loopEnabled) {
          engine.loopEnabled = false;
          engine.loopChunkIdx = null;
        } else {
          engine.loopTrackUrl = spec.url;
          engine.loopA = ck.start_s;
          engine.loopB = ck.end_s;
          engine.loopEnabled = true;
          engine.loopChunkIdx = idx;
          ensureTrackLoaded(spec, true, ck.start_s);
        }
        renderStage();
      };
      btn.onclick = triggerLoop;
      btn.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerLoop(e); } };
    });
  }

  function renderDialogueRight(spec) {
    const turns = dialogue?.turns || [];
    const castIds = [];
    const seenCast = new Set();
    for (const sp of (dialogue?.speakers || [])) {
      const c = normalizeSpeakerId(sp);
      if (c && !seenCast.has(c)) { seenCast.add(c); castIds.push(c); }
    }
    for (const tn of turns) {
      const c = normalizeSpeakerId(tn.speaker);
      if (c && !seenCast.has(c)) { seenCast.add(c); castIds.push(c); }
    }
    if (!castIds.length) castIds.push('Prof_Male', 'Lin_CN_Student');

    if (state.dialogueTurnIdx < 0 || state.dialogueTurnIdx >= turns.length) {
      state.dialogueTurnIdx = 0;
    }
    const initTurn = turns[state.dialogueTurnIdx] || turns[0] || { speaker: castIds[0], text: '', start_s: 0, end_s: 1 };
    const initCanon = normalizeSpeakerId(initTurn.speaker) || castIds[0];
    const initAv = getAvatarUrl(initCanon, helpers);
    const sceneSetting = dialogue?.scenario || cm.scenarioZh || STAGE_SETTING_LABELS[stageNum] || 'Academic Scene';

    const backlogHtml = `
      <div class="lyrics-panel avg-backlog" id="avg-backlog" ${state.dialogueLogOpen ? '' : 'hidden'}>
        <div class="lyrics-head">
          <span>// 剧本回看 LOG (${turns.length} 话轮 · 点击任意一句跳转)</span>
          <div class="lyrics-mode-group">
            ${state.dialogueMode === 'cloze' ? `<button type="button" class="transport-btn" id="dlg-reveal-all-log">全部揭晓</button>` : ''}
            <button type="button" class="transport-btn" id="avg-close-log">收起 Log</button>
          </div>
        </div>
        <div class="lyrics-viewport" id="lyrics-viewport">
          ${(() => {
            let lastSc = '';
            return turns.map((tn, idx) => {
              const avUrl = getAvatarUrl(tn.speaker, helpers);
              const spkCls = speakerClass(tn.speaker);
              const scHdr = (tn.scene && tn.scene !== lastSc)
                ? `<div class="avg-scene-divider">${esc(tn.scene)}</div>`
                : '';
              if (tn.scene) lastSc = tn.scene;
              return `${scHdr}
                <div class="lyric-line js-lyric-line ${idx === state.dialogueTurnIdx ? 'is-active' : ''}" role="button" tabindex="0" data-idx="${idx}" data-start="${tn.start_s ?? 0}" data-speaker="${esc(tn.speaker)}">
                  ${avUrl ? `<span class="turn-avatar-wrap"><img class="js-turn-av" src="${esc(avUrl)}" alt="${esc(tn.speaker)}" loading="lazy"></span>` : ''}
                  <span class="lyric-ts">${fmtTime(tn.start_s ?? 0)}</span>
                  <span class="lyric-body">
                    <span class="cue-speaker ${spkCls}">${esc(speakerDisplayName(tn.speaker))}</span>
                    ${(() => {
                      if (state.dialogueMode === 'cloze') return `<span>${buildClozeHtml(tn.text, idx, esc)}</span>`;
                      const enRes = renderEnWithVocab(tn.text, vocabIndex, { wordReveal: false, esc });
                      const zhHtml = state.showZh && tn.text_zh ? renderZhWithVocab(tn.text_zh, enRes.matchedIds, vocabIndex, esc) : '';
                      return `<span>${enRes.html}</span>${zhHtml ? `<span class="lyric-zh">${zhHtml}</span>` : ''}`;
                    })()}
                  </span>
                </div>`;
            }).join('');
          })()}
        </div>
      </div>`;

    const hasCinema = state.sceneFrames.length > 0;
    const firstFrame = state.sceneFrames[0] || null;
    const firstFrameUrl = firstFrame
      ? getSceneImageUrl(firstFrame.file, { CFG, joinBase })
      : '';
    if (hasCinema) {
      state.activeSceneIdx = 0;
      state.activeBackdropLayer = 'a';
      if (firstFrameUrl) preloadSceneImage(firstFrameUrl);
      if (state.sceneFrames.length > 1) {
        const schedulePreload = typeof requestIdleCallback === 'function'
          ? fn => requestIdleCallback(fn, { timeout: 1200 })
          : fn => setTimeout(fn, 400);
        schedulePreload(() => {
          state.sceneFrames.slice(1).forEach(fr => {
            if (!fr?.file) return;
            preloadSceneImage(getSceneImageUrl(fr.file, { CFG, joinBase }));
          });
        });
      }
    } else {
      state.activeSceneIdx = -1;
    }
    const beatsHtml = hasCinema
      ? `<div class="cinema-beats" id="cinema-beats" aria-label="情景分镜切换">
          ${state.sceneFrames.map((f, idx) => `<button type="button" class="cinema-beat-dot ${idx === 0 ? 'is-active' : ''}" data-beat-idx="${idx}" title="${esc(f.act || `Beat ${idx + 1}`)}${f.caption_zh ? ' · ' + esc(f.caption_zh) : ''}"><span class="cinema-beat-pip"></span><span class="cinema-beat-lbl">${idx + 1} · ${esc(f.act || `Scene ${idx + 1}`)}</span></button>`).join('')}
        </div>`
      : '';

    const sceneBarHtml = `
          <div class="avg-scene-bar">
            <span class="avg-location-tag">
              <span class="avg-location-dot"></span>
              <span id="avg-scene-location">SCENE · ${esc(initTurn.scene || sceneSetting)}</span>
            </span>
            <div class="lyrics-mode-group">
              <button type="button" class="transport-btn ${state.dialogueMode === 'blind' ? 'active' : ''}" data-dmode="blind">盲听隐藏</button>
              <button type="button" class="transport-btn ${state.dialogueMode === 'cloze' ? 'active' : ''}" data-dmode="cloze">挖空 Cloze</button>
              <button type="button" class="transport-btn ${state.dialogueMode === 'full' ? 'active' : ''}" data-dmode="full">显示全文</button>
              ${state.dialogueMode === 'cloze' ? `<button type="button" class="transport-btn" id="dlg-reveal-all">全部揭晓</button>` : ''}
            </div>
          </div>`;

    const cinemaStageHeaderHtml = hasCinema
      ? `<div class="cinema-stage-wrap">
          <div class="cinema-viewport" id="cinema-viewport" title="点击放大查看场景图">
            <div class="cinema-backdrop" aria-hidden="true">
              <div class="cinema-backdrop-layer kb-zoom-in is-active is-instant" id="cinema-bg-a"${firstFrameUrl ? ` style="background-image:url(&quot;${esc(firstFrameUrl)}&quot;)"` : ''}></div>
              <div class="cinema-backdrop-layer kb-pan-right" id="cinema-bg-b"></div>
              <div class="cinema-mood-vignette"></div>
              <div class="cinema-scrim"></div>
            </div>
            <div class="cinema-act-card" id="cinema-act-card" hidden aria-live="polite">
              <div class="cinema-act-eyebrow" id="cinema-act-eyebrow"></div>
              <div class="cinema-act-caption" id="cinema-act-caption"></div>
            </div>
          </div>
          ${sceneBarHtml}
          <div class="cinema-hud-bottom">
            <div class="cinema-caption-bar" id="cinema-caption-bar">
              <span class="cinema-caption-act" id="cinema-caption-act">${esc(firstFrame?.act || 'Scene 1')}</span>
              <span class="cinema-caption-text" id="cinema-caption-text">${esc(firstFrame?.caption_zh || '')}</span>
            </div>
            <div class="cinema-hud-controls">
              ${beatsHtml}
              <button type="button" class="cinema-zoom-btn" id="cinema-zoom-btn" title="放大查看完整场景图">⤢ 看大图</button>
            </div>
          </div>
        </div>`
      : sceneBarHtml;

    stageRight.innerHTML = `
      <div class="avg-stage-shell">
        <div class="avg-scene stage-bg-${stageNum}${hasCinema ? ' has-cinema' : ''}" id="avg-scene" data-mood="${esc(initTurn.mood || firstFrame?.mood || 'neutral')}">
          ${cinemaStageHeaderHtml}

          <div class="avg-cast-stage" id="avg-cast-stage" aria-label="情景对话出场角色">
            ${castIds.map(cid => {
              const av = getAvatarUrl(cid, helpers);
              const isSpk = cid === initCanon;
              const cls = speakerClass(cid);
              return `
                <button type="button" class="avg-char-card ${cls} ${isSpk ? 'is-speaking' : 'is-dimmed'}" data-char="${esc(cid)}" title="跳转到 ${esc(speakerDisplayName(cid))} 的发言">
                  <span class="avg-char-speaking-pill">♪ SPEAKING</span>
                  ${av ? `<img class="avg-char-portrait" src="${esc(av)}" alt="${esc(cid)}">` : ''}
                  <div class="avg-char-plaque">
                    <div class="avg-char-name">${esc(speakerDisplayName(cid))}</div>
                    <div class="avg-char-role">${esc(speakerRoleZh(cid))}</div>
                  </div>
                </button>`;
            }).join('')}
          </div>

          <div class="avg-dialog-wrap">
            <div class="avg-dialog-box" id="avg-dialog-box">
              <div class="avg-dialog-head">
                <div class="avg-nameplate ${speakerClass(initCanon)}" id="avg-nameplate">
                  ${initAv ? `<img id="avg-nameplate-img" src="${esc(initAv)}" alt="${esc(initCanon)}">` : ''}
                  <span id="avg-nameplate-name">${esc(speakerDisplayName(initCanon))}</span>
                  <span class="avg-nameplate-role" id="avg-nameplate-role">· ${esc(speakerRoleZh(initCanon))}</span>
                </div>
                <div class="avg-turn-counter" id="avg-turn-counter">TURN ${String(state.dialogueTurnIdx + 1).padStart(2, '0')} / ${String(turns.length).padStart(2, '0')} · ${fmtTime(initTurn.start_s ?? 0)}</div>
              </div>

              <div class="avg-dialog-text" id="avg-dialog-text"></div>
              <div class="avg-dialog-zh" id="avg-dialog-zh" hidden></div>

              <div class="avg-controls-bar">
                <span class="avg-controls-left">
                  <span class="avg-next-caret" aria-hidden="true">▾</span>
                  <span id="avg-status-hint">${turns.length} 话轮 · 音频驱动同步演出</span>
                </span>
                <div class="avg-controls-right">
                  <button type="button" class="transport-btn" id="avg-prev-turn" title="上一句">⏮ 上一句</button>
                  <button type="button" class="transport-btn" id="avg-replay-turn" title="重听本句">↻ 重听本句</button>
                  <button type="button" class="transport-btn" id="avg-next-turn" title="下一句">⏭ 下一句</button>
                  <button type="button" class="transport-btn ${state.dialogueLogOpen ? 'active' : ''}" id="avg-toggle-log">📜 剧本回看 (Log)</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        ${renderTransportBlock(spec)}
        ${backlogHtml}
      </div>
    `;

    bindTransportBlock(spec);
    bindLyricsScrollPause();

    stageRight.querySelectorAll('.js-turn-av').forEach(img => {
      img.addEventListener('error', () => { if (img.parentNode) img.parentNode.style.display = 'none'; }, { once: true });
    });

    const jumpToTurn = idx => {
      if (!turns.length) return;
      const clamped = Math.max(0, Math.min(turns.length - 1, idx));
      state.dialogueTurnIdx = clamped;
      const tn = turns[clamped];
      const st = tn?.start_s ?? 0;
      ensureTrackLoaded(spec, true, st);
      state.userScrollPauseUntil = 0;
      updateVinylCenterPortrait(tn?.speaker || '');
      syncStageAtTime(st);
    };

    stageRight.querySelectorAll('[data-dmode]').forEach(btn => {
      btn.onclick = () => {
        state.dialogueMode = btn.dataset.dmode;
        renderStage();
      };
    });
    const revealAllCloze = () => {
      stageRight.querySelectorAll('.cloze-blank').forEach(b => {
        b.textContent = b.dataset.word;
        b.classList.add('is-revealed');
      });
    };
    stageRight.querySelector('#dlg-reveal-all')?.addEventListener('click', revealAllCloze);
    stageRight.querySelector('#dlg-reveal-all-log')?.addEventListener('click', revealAllCloze);

    stageRight.querySelector('#avg-prev-turn')?.addEventListener('click', () => jumpToTurn(state.dialogueTurnIdx - 1));
    stageRight.querySelector('#avg-replay-turn')?.addEventListener('click', () => jumpToTurn(state.dialogueTurnIdx));
    stageRight.querySelector('#avg-next-turn')?.addEventListener('click', () => jumpToTurn(state.dialogueTurnIdx + 1));

    // Touch gestures on dialogue card: horizontal swipe -> next/prev turn, double-tap text -> replay current turn
    const dlgBoxEl = stageRight.querySelector('#avg-dialog-box');
    const dlgTextEl = stageRight.querySelector('#avg-dialog-text');
    if (dlgBoxEl) {
      let swX = 0;
      let swY = 0;
      let swT = 0;
      let swIgnore = false;
      let pulseTimer = 0;
      const pulseBox = () => {
        dlgBoxEl.classList.add('is-gesture-pulse');
        clearTimeout(pulseTimer);
        pulseTimer = setTimeout(() => dlgBoxEl.classList.remove('is-gesture-pulse'), 240);
      };
      dlgBoxEl.addEventListener('touchstart', e => {
        if (e.touches.length !== 1 || e.target.closest('button, a, input, .avg-controls-bar')) {
          swIgnore = true;
          return;
        }
        swIgnore = false;
        swX = e.touches[0].clientX;
        swY = e.touches[0].clientY;
        swT = Date.now();
      }, { passive: true });
      dlgBoxEl.addEventListener('touchend', e => {
        if (swIgnore || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - swX;
        const dy = e.changedTouches[0].clientY - swY;
        const dt = Date.now() - swT;
        if (dt < 600 && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          jumpToTurn(state.dialogueTurnIdx + (dx < 0 ? 1 : -1));
          pulseBox();
        }
      }, { passive: true });

      if (dlgTextEl) {
        let tapX = 0;
        let tapY = 0;
        let lastTapTs = 0;
        dlgTextEl.addEventListener('touchstart', e => {
          if (e.touches.length === 1) {
            tapX = e.touches[0].clientX;
            tapY = e.touches[0].clientY;
          }
        }, { passive: true });
        dlgTextEl.addEventListener('touchend', e => {
          if (!e.changedTouches.length || e.target.closest('.vocab-hl, .cloze-blank, button, a')) return;
          const dx = Math.abs(e.changedTouches[0].clientX - tapX);
          const dy = Math.abs(e.changedTouches[0].clientY - tapY);
          if (dx >= 12 || dy >= 12) return;
          const now = Date.now();
          if (now - lastTapTs < 320) {
            lastTapTs = 0;
            jumpToTurn(state.dialogueTurnIdx);
            pulseBox();
          } else {
            lastTapTs = now;
          }
        }, { passive: true });
      }
    }

    const toggleLog = () => {
      state.dialogueLogOpen = !state.dialogueLogOpen;
      const logEl = stageRight.querySelector('#avg-backlog');
      const logBtn = stageRight.querySelector('#avg-toggle-log');
      if (logEl) logEl.hidden = !state.dialogueLogOpen;
      if (logBtn) logBtn.classList.toggle('active', state.dialogueLogOpen);
    };
    stageRight.querySelector('#avg-toggle-log')?.addEventListener('click', toggleLog);
    stageRight.querySelector('#avg-close-log')?.addEventListener('click', toggleLog);

    stageRight.querySelectorAll('.avg-char-card').forEach(card => {
      card.onclick = () => {
        const targetChar = card.dataset.char;
        let nextIdx = turns.findIndex((tn, i) => i > state.dialogueTurnIdx && normalizeSpeakerId(tn.speaker) === targetChar);
        if (nextIdx < 0) nextIdx = turns.findIndex(tn => normalizeSpeakerId(tn.speaker) === targetChar);
        if (nextIdx >= 0) jumpToTurn(nextIdx);
      };
    });

    stageRight.querySelectorAll('.cinema-beat-dot').forEach(btn => {
      btn.onclick = () => {
        const bIdx = Number(btn.dataset.beatIdx);
        if (!Number.isFinite(bIdx) || bIdx < 0 || bIdx >= state.sceneFrames.length) return;
        state.manualSceneIdx = bIdx;
        state.manualSceneUntil = Date.now() + 12000;
        syncStageAtTime(isThisTrackLoaded(spec) ? getEffectiveCurrentTime() : 0);
      };
    });

    function openCinemaLightbox(startIdx) {
      const frames = state.sceneFrames || [];
      if (!frames.length) return;
      document.getElementById('cinema-lightbox')?.remove();
      let curIdx = Math.max(0, Math.min(frames.length - 1, Number(startIdx) || 0));

      const lb = document.createElement('div');
      lb.className = 'cinema-lightbox';
      lb.id = 'cinema-lightbox';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.setAttribute('aria-label', '场景分镜大图预览');
      lb.innerHTML = `
        <div class="cinema-lightbox-stage">
          <img class="cinema-lightbox-img" id="cinema-lightbox-img" alt="">
        </div>
        <div class="cinema-lightbox-meta">
          <div class="cinema-lightbox-caption">
            <span class="cinema-lightbox-counter" id="cinema-lightbox-counter"></span>
            <span class="cinema-lightbox-act" id="cinema-lightbox-act"></span>
            <span class="cinema-lightbox-text" id="cinema-lightbox-text"></span>
          </div>
          <div class="cinema-lightbox-actions">
            <button type="button" class="cinema-lightbox-btn" id="cinema-lb-prev">← 上一幕</button>
            <button type="button" class="cinema-lightbox-btn" id="cinema-lb-next">下一幕 →</button>
            <button type="button" class="cinema-lightbox-btn is-close" id="cinema-lb-close">✕ 关闭</button>
          </div>
        </div>
      `;
      document.body.appendChild(lb);

      const renderFrame = idx => {
        curIdx = (idx + frames.length) % frames.length;
        const fr = frames[curIdx];
        const url = joinBase(CFG.assetBase || '', `assets/english-36/scenes/${fr.file}?v=${SCENE_ASSET_VER}`);
        const imgEl = lb.querySelector('#cinema-lightbox-img');
        const cntEl = lb.querySelector('#cinema-lightbox-counter');
        const actEl = lb.querySelector('#cinema-lightbox-act');
        const txtEl = lb.querySelector('#cinema-lightbox-text');
        if (imgEl) {
          imgEl.src = url;
          imgEl.alt = fr.caption_zh || fr.act || `Scene ${curIdx + 1}`;
        }
        if (cntEl) cntEl.textContent = `${curIdx + 1} / ${frames.length}`;
        if (actEl) actEl.textContent = fr.act || `Scene ${curIdx + 1}`;
        if (txtEl) txtEl.textContent = fr.caption_zh || '';
      };

      const closeLightbox = () => {
        document.removeEventListener('keydown', onKeyDown, true);
        lb.remove();
        if (state.closeCinemaLightbox === closeLightbox) state.closeCinemaLightbox = null;
      };
      state.closeCinemaLightbox = closeLightbox;

      const onKeyDown = e => {
        const cmdOpen = Boolean(document.getElementById('cmd-modal') && !document.getElementById('cmd-modal').hidden);
        const tag = document.activeElement?.tagName;
        if (cmdOpen || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          closeLightbox();
        } else if (e.key === 'ArrowLeft') renderFrame(curIdx - 1);
        else if (e.key === 'ArrowRight') renderFrame(curIdx + 1);
      };
      document.addEventListener('keydown', onKeyDown, true);

      lb.addEventListener('click', e => {
        if (e.target === lb || e.target.classList.contains('cinema-lightbox-stage')) closeLightbox();
      });
      lb.querySelector('#cinema-lb-prev')?.addEventListener('click', () => renderFrame(curIdx - 1));
      lb.querySelector('#cinema-lb-next')?.addEventListener('click', () => renderFrame(curIdx + 1));
      lb.querySelector('#cinema-lb-close')?.addEventListener('click', closeLightbox);
      renderFrame(curIdx);
    }

    stageRight.querySelector('#cinema-zoom-btn')?.addEventListener('click', e => {
      e.stopPropagation();
      openCinemaLightbox(Math.max(0, state.activeSceneIdx));
    });
    stageRight.querySelector('#cinema-viewport')?.addEventListener('click', e => {
      if (e.target.closest('button, a, .avg-scene-bar, .cinema-hud-controls')) return;
      openCinemaLightbox(Math.max(0, state.activeSceneIdx));
    });

    stageRight.querySelectorAll('.js-lyric-line').forEach(btn => {
      const activate = e => {
        if (e.target.closest('.cloze-blank')) return;
        jumpToTurn(Number(btn.dataset.idx) || 0);
      };
      btn.onclick = activate;
      btn.onkeydown = e => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === btn) {
          e.preventDefault();
          activate(e);
        }
      };
    });
    stageRight.querySelectorAll('.cloze-blank').forEach(b => {
      b.onclick = e => {
        e.stopPropagation();
        b.textContent = b.dataset.word;
        b.classList.add('is-revealed');
      };
    });
  }

  function renderDrillsRight(spec) {
    const items = drills?.items || [];
    const isCallResp = drills?.mode === 'call_response' || items.some(it => Boolean(it.prompt_text));
    const pauseMarks = items
      .filter(it => it.pause_start_s != null && it.pause_end_s != null)
      .map(it => ({ start: it.pause_start_s, end: it.pause_end_s }));

    const lyricsBodyHtml = !state.lyricsOn
      ? renderBlindCardHtml(spec.title, isCallResp ? '盲听交互对练：先听教授/队友的真实触发句，在 4.0 秒留白内脱口接招，再听高分示范！' : '盲听句型操练：听到原声示范后，在 4.0 秒留白倒计时内脱口复述，再听原声复核！')
      : `<div class="${lyricsViewportClass()}" id="lyrics-viewport">
          ${items.map((it, idx) => {
            const pRes = it.prompt_text ? renderEnWithVocab(it.prompt_text, vocabIndex, { wordReveal: false, esc }) : null;
            const pZhHtml = pRes && state.showZh && it.prompt_text_zh ? renderZhWithVocab(it.prompt_text_zh, pRes.matchedIds, vocabIndex, esc) : '';
            const rRes = renderEnWithVocab(it.text, vocabIndex, { wordReveal: false, esc });
            const rZhHtml = state.showZh && it.text_zh ? renderZhWithVocab(it.text_zh, rRes.matchedIds, vocabIndex, esc) : '';
            return `
              <button type="button" class="lyric-line js-lyric-line" data-idx="${idx}" data-start="${it.play1_start_s || 0}">
                <span class="lyric-ts">${esc(it.id || `D${idx + 1}`)}</span>
                <span class="lyric-body">
                  ${it.function ? `<span class="cue-func-tag">${esc(it.function)}</span>` : ''}
                  ${pRes ? `<span class="drill-prompt-line"><strong class="${speakerClass(it.prompt_speaker || 'Prof_Male')}">${esc(speakerDisplayName(it.prompt_speaker || 'Prof_Male'))}:</strong> ${pRes.html}${pZhHtml ? `<span class="lyric-zh">${pZhHtml}</span>` : ''}</span>` : ''}
                  <span>${it.prompt_text ? `<strong class="${speakerClass(it.response_speaker || 'Lin_CN_Student')}">${esc(speakerDisplayName(it.response_speaker || 'Lin_CN_Student'))}:</strong> ` : ''}${rRes.html}</span>
                  ${rZhHtml ? `<span class="lyric-zh">${rZhHtml}</span>` : ''}
                </span>
              </button>`;
          }).join('')}
        </div>`;

    stageRight.innerHTML = `
      ${renderTransportBlock(spec, pauseMarks)}
      <div class="drill-live-stage" id="drill-live-stage">
        <div class="drill-phase-top">
          <span class="drill-phase-badge" id="drill-phase-badge">⏸ 准备开始 · 点击播放或任意句型</span>
          <span class="drill-countdown-num" id="drill-countdown-num">${(drills.repeat_pause_s || 4.0).toFixed(1)}s 留白</span>
        </div>
        <div class="drill-pause-meter"><div class="drill-pause-meter-fill" id="drill-pause-fill"></div></div>
      </div>
      <div class="lyrics-panel">
        <div class="lyrics-head">
          <span>// ${items.length} 组${isCallResp ? '双人抛球交互对练（触发句 → ' : '高频学术功能表达（示范 #1 → '}${drills.repeat_pause_s || 4}s 留白 → ${isCallResp ? '高分示范）' : '复核 #2）'}</span>
          <div class="lyrics-mode-group">
            ${renderExpandBtnHtml()}
            <button type="button" class="transport-btn ${state.lyricsOn ? 'active' : ''}" id="st-toggle-lyrics">${state.lyricsOn ? '盲听隐藏' : '开启句型'}</button>
          </div>
        </div>
        ${lyricsBodyHtml}
      </div>
    `;

    bindTransportBlock(spec);
    bindLyricsScrollPause();
    bindExpandBtn();

    const toggleLyrics = () => { state.lyricsOn = !state.lyricsOn; renderStage(); };
    stageRight.querySelector('#st-toggle-lyrics')?.addEventListener('click', toggleLyrics);
    stageRight.querySelector('#st-show-lyrics-btn')?.addEventListener('click', toggleLyrics);

    stageRight.querySelectorAll('.js-lyric-line').forEach(btn => {
      btn.onclick = () => {
        const st = parseFloat(btn.dataset.start) || 0;
        ensureTrackLoaded(spec, true, st);
        state.userScrollPauseUntil = 0;
        syncStageAtTime(st);
      };
    });
  }

  // ---------- Tab 5: High-Pressure Q&A Blind Box ----------
  const RING_R = 38;
  const RING_C = 2 * Math.PI * RING_R;

  function updateQaRingOnly() {
    const consoleEl = stageRight.querySelector('#qa-console');
    const fg = stageRight.querySelector('#qa-ring-fg');
    const timeEl = stageRight.querySelector('#qa-ring-time');
    const meterFill = stageRight.querySelector('#qa-meter-fill');
    if (!consoleEl || !fg || !timeEl) return;
    const frac = state.qaTotalSec > 0 ? Math.max(0, Math.min(1, state.qaRemaining / state.qaTotalSec)) : 0;
    fg.style.strokeDashoffset = `${(RING_C * (1 - frac)).toFixed(2)}`;
    if (meterFill) meterFill.style.width = `${(frac * 100).toFixed(1)}%`;
    if (state.qaPhase === 'buffer') {
      timeEl.textContent = `${Math.ceil(state.qaRemaining)}s`;
    } else if (state.qaPhase === 'speaking') {
      const secs = Math.ceil(state.qaRemaining);
      timeEl.textContent = `00:${String(secs).padStart(2, '0')}`;
      consoleEl.classList.toggle('phase-urgent', secs <= 10);
    }
  }

  function startQaBuffer() {
    clearQaTimer();
    state.qaPhase = 'buffer';
    state.qaTotalSec = 3;
    state.qaRemaining = 3;
    state.qaPaused = false;
    if (state.qaSoundOn) playSynthChime('soft');
    renderStage();
    state.qaInterval = setInterval(() => {
      if (state.qaPaused) return;
      state.qaRemaining = Math.max(0, +(state.qaRemaining - 0.2).toFixed(2));
      updateQaRingOnly();
      if (state.qaRemaining <= 0) startQaSpeaking();
    }, 200);
  }

  function startQaSpeaking() {
    clearQaTimer();
    state.qaPhase = 'speaking';
    state.qaTotalSec = 45;
    state.qaRemaining = 45;
    state.qaPaused = false;
    if (state.qaSoundOn) playSynthChime('start');
    renderStage();
    state.qaInterval = setInterval(() => {
      if (state.qaPaused) return;
      state.qaRemaining = Math.max(0, +(state.qaRemaining - 0.2).toFixed(2));
      updateQaRingOnly();
      if (state.qaRemaining <= 0) {
        clearQaTimer();
        state.qaPhase = 'done';
        if (state.qaCurrentIdx >= 0) state.qaPracticed.add(state.qaCurrentIdx);
        if (state.qaSoundOn) playSynthChime('end');
        renderStage();
      }
    }, 200);
  }

  function launchQaItem(idx) {
    if (idx < 0 || idx >= qaItems.length) return;
    clearQaTimer();
    state.qaCurrentIdx = idx;
    state.qaDrawn.add(idx);
    state.qaPhase = 'listening';
    state.qaRemaining = 0;
    state.qaPaused = false;
    state.qaShowText = false;
    state.qaShowHint = false;
    const spec = getActiveTrackSpec();
    renderStage();
    if (spec?.url) {
      playTrackObject({
        id: spec.id,
        url: spec.url,
        title: spec.queueTitle,
        subtitle: spec.subtitle,
        docId: spec.docId,
        chapterId: spec.chapterId,
        stage: spec.stage,
        group: 'qa_box',
        subKey: spec.subKey,
        duration_s: spec.duration_s,
      }, { autoPlay: true, addToQueue: true });
    }
  }

  function drawRandomQa() {
    if (!qaItems.length) return;
    let pool = qaItems.map((_, i) => i).filter(i => !state.qaDrawn.has(i));
    if (!pool.length) {
      state.qaDrawn.clear();
      pool = qaItems.map((_, i) => i).filter(i => i !== state.qaCurrentIdx);
      if (!pool.length) pool = [0];
    }
    launchQaItem(pool[Math.floor(Math.random() * pool.length)]);
  }

  function renderQaBoxRight() {
    const item = state.qaCurrentIdx >= 0 ? qaItems[state.qaCurrentIdx] : null;
    const phaseClass = state.qaPhase === 'speaking' && state.qaRemaining <= 10
      ? 'phase-speaking phase-urgent'
      : `phase-${state.qaPhase}`;

    let ringTime = 'READY', ringSub = 'BLIND BOX', ringOffset = 0, meterPct = 0;
    let phaseTitle = '评审团已就位 · 点击「随机抽题」或下方 Q1–Q8 启动追问实战';
    let phaseDesc = '1. 盲听评委 1.05x 追问 → 2. 自动 3 秒缓冲倒计时 → 3. 自动 45 秒限时脱稿作答。';
    let badgeText = 'READY';

    if (item) {
      if (state.qaPhase === 'listening') {
        ringTime = item.id; ringSub = 'LISTEN'; ringOffset = RING_C * 0.25; meterPct = 100;
        phaseTitle = `🎧 正在播放 ${item.id}（${speakerDisplayName(item.speaker)} · ${item.speed || 1.05}x）`;
        phaseDesc = '专注抓听对方核心质疑点；播完后自动进入 3 秒缓冲倒计时。';
        badgeText = '♪ QUESTIONING';
      } else if (state.qaPhase === 'buffer') {
        const frac = state.qaRemaining / Math.max(1, state.qaTotalSec);
        ringTime = `${Math.ceil(state.qaRemaining)}s`; ringSub = 'BUFFER'; ringOffset = RING_C * (1 - frac); meterPct = frac * 100;
        phaseTitle = '⚡ 3 秒缓冲倒计时 — 快速立框架！';
        phaseDesc = '缓冲句稳场 → 2 个理由/证据 → 1 句收束。';
        badgeText = '⚡ 3s BUFFER';
      } else if (state.qaPhase === 'speaking') {
        const secs = Math.ceil(state.qaRemaining);
        const frac = state.qaRemaining / Math.max(1, state.qaTotalSec);
        ringTime = `00:${String(secs).padStart(2, '0')}`; ringSub = state.qaPaused ? 'PAUSED' : 'SPEAK'; ringOffset = RING_C * (1 - frac); meterPct = frac * 100;
        phaseTitle = secs <= 10 ? `🔥 剩余 ${secs} 秒 — 立即总结收尾！` : `🎙️ 45 秒限时作答中（${item.id}）`;
        phaseDesc = '保持语速平稳，优先调用本章功能句型直接回应质疑。';
        badgeText = '🎙️ YOUR TURN';
      } else if (state.qaPhase === 'done') {
        ringTime = 'DONE'; ringSub = item.id; ringOffset = 0; meterPct = 100;
        phaseTitle = `✓ ${item.id} 限时作答完成！`;
        phaseDesc = '可展开下方原文与应答思路卡复盘，或继续随机抽下一题。';
        badgeText = '✓ DONE';
      }
    }

    const panelistIds = [];
    const seenP = new Set();
    for (const q of qaItems) {
      const c = normalizeSpeakerId(q.speaker) || 'Prof_Male';
      if (!seenP.has(c)) { seenP.add(c); panelistIds.push(c); }
    }
    if (!panelistIds.length) panelistIds.push('Prof_Male', 'Prof_Female');

    const activeCanon = item ? (normalizeSpeakerId(item.speaker) || 'Prof_Male') : panelistIds[0];
    const activeAvatar = getAvatarUrl(activeCanon, helpers);
    const activeRole = speakerRoleZh(activeCanon);

    const spotlightHtml = item
      ? `<div class="avg-cast-stage is-single-examiner" aria-label="追问评委登场">
           <div class="avg-char-card is-examiner is-speaking ${speakerClass(activeCanon)}">
             <span class="avg-char-speaking-pill">${esc(badgeText)}</span>
             ${activeAvatar ? `<img class="avg-char-portrait" src="${esc(activeAvatar)}" alt="${esc(activeCanon)}">` : ''}
             <div class="avg-char-plaque">
               <div class="avg-char-name">${esc(item.id)} · ${esc(speakerDisplayName(activeCanon))}</div>
               <div class="avg-char-role">${esc(activeRole)}</div>
             </div>
           </div>
         </div>`
      : `<div class="avg-cast-stage" aria-label="本讲追问评委阵容">
           ${panelistIds.map((pid, idx) => {
             const av = getAvatarUrl(pid, helpers);
             return `
               <button type="button" class="avg-char-card ${speakerClass(pid)} ${idx === 0 ? 'is-speaking' : 'is-dimmed'} js-qa-char-pick" data-char="${esc(pid)}" title="抽选 ${esc(speakerDisplayName(pid))} 的追问">
                 <span class="avg-char-speaking-pill">PANELIST</span>
                 ${av ? `<img class="avg-char-portrait" src="${esc(av)}" alt="${esc(pid)}">` : ''}
                 <div class="avg-char-plaque">
                   <div class="avg-char-name">${esc(speakerDisplayName(pid))}</div>
                   <div class="avg-char-role">${esc(speakerRoleZh(pid))}</div>
                 </div>
               </button>`;
           }).join('')}
         </div>`;

    const qaEnRes = item ? renderEnWithVocab(item.text || '', vocabIndex, { wordReveal: false, esc }) : { html: '', matchedIds: [] };
    const qaZhHtml = item && state.showZh && item.text_zh ? renderZhWithVocab(item.text_zh, qaEnRes.matchedIds, vocabIndex, esc) : '';
    const qaHintHtml = item && item.hint_zh ? renderZhWithVocab(item.hint_zh, qaEnRes.matchedIds, vocabIndex, esc) : '';

    const dialogPromptHtml = !item
      ? `<div class="avg-blind-prompt">🎲 点击「随机抽题 (Blind Box)」或点击任意一位评委立绘，立即进入高压盲听追问！</div>`
      : (state.qaShowText
        ? `<div class="avg-dialog-text">${qaEnRes.html}</div>${qaZhHtml ? `<div class="avg-dialog-zh">${qaZhHtml}</div>` : ''}`
        : `<div class="avg-blind-prompt">🎧 盲听追问中（原文已隐藏）— 专注抓听评委质疑点，如需对照可点击下方「👁 查看追问原文」。</div>`);

    stageRight.innerHTML = `
      <div class="avg-stage-shell qa-box-wrap">
        <div class="avg-scene avg-qa-scene stage-bg-${stageNum} qa-console ${phaseClass}" id="qa-console">
          <div class="avg-scene-bar">
            <span class="avg-location-tag">
              <span class="avg-location-dot"></span>
              <span>Q&amp;A BLIND BOX · ${esc(STAGE_SETTING_LABELS[stageNum] || 'Defense Panel')}</span>
            </span>
            <div class="qa-hero-right">
              <span>已抽 ${state.qaDrawn.size}/${qaItems.length}</span>
              <span>·</span>
              <span>已练 ${state.qaPracticed.size}/${qaItems.length}</span>
              <button type="button" class="transport-btn ${state.qaSoundOn ? 'active' : ''}" id="qa-sound-btn">${state.qaSoundOn ? '🔔 提示音' : '🔕 静音'}</button>
              <button type="button" class="transport-btn" id="qa-reset-deck">重置</button>
            </div>
          </div>

          ${spotlightHtml}

          <div class="avg-dialog-wrap">
            <div class="avg-dialog-box">
              <div class="avg-dialog-head">
                <div class="avg-nameplate ${speakerClass(activeCanon)}">
                  ${activeAvatar ? `<img src="${esc(activeAvatar)}" alt="${esc(activeCanon)}">` : ''}
                  <span>${item ? `${esc(item.id)} · ${esc(speakerDisplayName(activeCanon))}` : '评审团 Panel'}</span>
                  <span class="avg-nameplate-role">· ${esc(item ? activeRole : `${qaItems.length} 题高压盲盒`)}</span>
                </div>
                <div class="avg-turn-counter">${item ? `${item.speed || 1.05}x · 3s + 45s` : '3s 缓冲 + 45s 作答'}</div>
              </div>

              <div class="qa-stage-row">
                <div class="qa-ring-box">
                  <svg class="qa-ring-svg" viewBox="0 0 90 90" aria-hidden="true">
                    <circle class="qa-ring-bg" cx="45" cy="45" r="${RING_R}"></circle>
                    <circle class="qa-ring-fg" id="qa-ring-fg" cx="45" cy="45" r="${RING_R}" stroke-dasharray="${RING_C.toFixed(2)}" stroke-dashoffset="${ringOffset.toFixed(2)}"></circle>
                  </svg>
                  <div class="qa-ring-label">
                    <span class="qa-ring-time" id="qa-ring-time">${esc(ringTime)}</span>
                    <span class="qa-ring-sub">${esc(ringSub)}</span>
                  </div>
                </div>
                <div class="qa-stage-info">
                  <div class="qa-phase-title">${esc(phaseTitle)}</div>
                  <div class="qa-phase-desc">${esc(phaseDesc)}</div>
                  ${dialogPromptHtml}
                </div>
              </div>

              <div class="avg-qa-meter" aria-hidden="true"><div class="avg-qa-meter-fill" id="qa-meter-fill" style="width:${meterPct.toFixed(1)}%"></div></div>

              <div class="avg-choice-row">
                <button type="button" class="qa-random-btn" id="qa-random-btn">🎲 ${item ? '抽下一题 (Blind Box)' : '随机抽题 (Blind Box)'}</button>
                ${item ? `
                  <button type="button" class="avg-choice-btn" id="qa-replay">↻ 重听 ${esc(item.id)}</button>
                  ${state.qaPhase === 'listening' ? `<button type="button" class="avg-choice-btn" id="qa-skip-buffer">⚡ 跳过听题 → 3s 缓冲</button>` : ''}
                  ${state.qaPhase === 'buffer' ? `<button type="button" class="avg-choice-btn active" id="qa-skip-speak">🎙️ 跳过缓冲 → 45s 作答</button>` : ''}
                  ${state.qaPhase === 'speaking' ? `
                    <button type="button" class="avg-choice-btn" id="qa-pause-btn">${state.qaPaused ? '▶ 继续计时' : '❚❚ 暂停计时'}</button>
                    <button type="button" class="avg-choice-btn" id="qa-add-15">+15s</button>
                    <button type="button" class="avg-choice-btn active" id="qa-finish-now">✓ 完成本题</button>
                  ` : ''}
                  ${state.qaPhase === 'done' ? `<button type="button" class="avg-choice-btn" id="qa-restart-45">↻ 重新 45s</button>` : ''}
                  <button type="button" class="avg-choice-btn ${state.qaShowHint ? 'active' : ''}" id="qa-toggle-hint">💡 应答思路卡（查看中文提示 / 缓冲句）</button>
                  <button type="button" class="avg-choice-btn ${state.qaShowText ? 'active' : ''}" id="qa-toggle-text">${state.qaShowText ? '隐藏追问原文' : '👁 查看追问原文'}</button>
                  <a class="transport-btn" href="${esc(resolveTrackUrl(item.file))}" download>↓ ${esc(item.id)}.mp3</a>
                ` : ''}
              </div>

              ${item && state.qaShowHint ? `
                <div class="qa-reveal-box">
                  <small>💡 应答思路卡 · 中文策略与稳场缓冲句</small>
                  ${qaHintHtml ? `<div>${qaHintHtml}</div>` : ''}
                  <div style="margin-top:6px;font-family:var(--mono);font-size:12px;color:var(--sand)">
                    缓冲句参考：${QA_BUFFER_OPENERS.map(op => `“${esc(op)}”`).join(' / ')}
                  </div>
                </div>` : ''}
            </div>
          </div>
        </div>

        <div class="qa-q-grid" role="group" aria-label="手动选择追问题目">
          ${qaItems.map((q, i) => `
            <button type="button" class="qa-q-btn ${i === state.qaCurrentIdx ? 'active' : ''} ${state.qaPracticed.has(i) ? 'done' : ''}" data-qidx="${i}">
              <span>${esc(q.id)}</span>
              <small>${state.qaPracticed.has(i) ? '✓ 已练' : `${Math.round(q.duration_s || 10)}s`}</small>
            </button>`).join('')}
        </div>
      </div>
    `;

    stageRight.querySelector('#qa-random-btn').onclick = drawRandomQa;
    stageRight.querySelector('#qa-sound-btn').onclick = () => { state.qaSoundOn = !state.qaSoundOn; renderStage(); };
    stageRight.querySelector('#qa-reset-deck').onclick = () => {
      engine.audio.pause();
      clearQaTimer();
      state.qaDrawn.clear();
      state.qaPracticed.clear();
      state.qaCurrentIdx = -1;
      state.qaPhase = 'idle';
      renderStage();
    };
    stageRight.querySelectorAll('.qa-q-btn').forEach(btn => {
      btn.onclick = () => launchQaItem(Number(btn.dataset.qidx));
    });
    stageRight.querySelectorAll('.js-qa-char-pick').forEach(btn => {
      btn.onclick = () => {
        const ch = btn.dataset.char;
        const idx = qaItems.findIndex(q => (normalizeSpeakerId(q.speaker) || 'Prof_Male') === ch);
        launchQaItem(idx >= 0 ? idx : 0);
      };
    });
    if (item) {
      stageRight.querySelector('#qa-replay')?.addEventListener('click', () => launchQaItem(state.qaCurrentIdx));
      stageRight.querySelector('#qa-skip-buffer')?.addEventListener('click', () => { engine.audio.pause(); startQaBuffer(); });
      stageRight.querySelector('#qa-skip-speak')?.addEventListener('click', () => { engine.audio.pause(); startQaSpeaking(); });
      stageRight.querySelector('#qa-pause-btn')?.addEventListener('click', () => { state.qaPaused = !state.qaPaused; renderStage(); });
      stageRight.querySelector('#qa-add-15')?.addEventListener('click', () => {
        state.qaRemaining += 15;
        state.qaTotalSec = Math.max(state.qaTotalSec, state.qaRemaining);
        updateQaRingOnly();
      });
      stageRight.querySelector('#qa-finish-now')?.addEventListener('click', () => {
        clearQaTimer(); state.qaPhase = 'done'; state.qaPracticed.add(state.qaCurrentIdx); renderStage();
      });
      stageRight.querySelector('#qa-restart-45')?.addEventListener('click', startQaSpeaking);
      stageRight.querySelector('#qa-toggle-text')?.addEventListener('click', () => { state.qaShowText = !state.qaShowText; renderStage(); });
      stageRight.querySelector('#qa-toggle-hint')?.addEventListener('click', () => { state.qaShowHint = !state.qaShowHint; renderStage(); });
    }
  }

  // ---------- rAF / Time-Driven Stage Sync (NEVER independent timer!) ----------
  function syncStageAtTime(cur) {
    const spec = getActiveTrackSpec();
    if (!spec || state.tab === 'qa_box') return;

    const loaded = isThisTrackLoaded(spec);
    const t = loaded
      ? (engine.pendingResumeTime !== null && engine.pendingResumeUrl === spec.url ? engine.pendingResumeTime : cur)
      : 0;
    const dur = (loaded && engine.audio.duration) ? engine.audio.duration : (spec.duration_s || 0);
    const pct = dur > 0 ? Math.min(100, Math.max(0, (t / dur) * 100)) : 0;
    const pctStr = `${pct.toFixed(1)}%`;

    const refs = state.stageRefs || {};
    const fill = refs.fill || stageRight.querySelector('#st-fill');
    const thumb = refs.thumb || stageRight.querySelector('#st-thumb');
    const timeEl = refs.timeEl || stageRight.querySelector('#st-time');
    if (fill && fill.style.width !== pctStr) fill.style.width = pctStr;
    if (thumb && thumb.style.left !== pctStr) thumb.style.left = pctStr;
    setTextIfChanged(timeEl, `${fmtTimePad(t)} / ${fmtTimePad(dur)}`);

    // Sync A-B overlay for Shadowing
    if (state.tab === 'shadowing') {
      const abEl = refs.abEl || stageRight.querySelector('#st-ab-range');
      const abStatus = refs.abStatus || stageRight.querySelector('#ab-status');
      const loopOnThis = engine.loopTrackUrl === spec.url;
      if (abEl) {
        if (loopOnThis && engine.loopA !== null && engine.loopB !== null && engine.loopB > engine.loopA && dur > 0) {
          if (abEl.hidden) abEl.hidden = false;
          const abLeft = `${((engine.loopA / dur) * 100).toFixed(2)}%`;
          const abWidth = `${Math.max(0.6, ((engine.loopB - engine.loopA) / dur) * 100).toFixed(2)}%`;
          if (abEl.style.left !== abLeft) abEl.style.left = abLeft;
          if (abEl.style.width !== abWidth) abEl.style.width = abWidth;
        } else if (!abEl.hidden) {
          abEl.hidden = true;
        }
      }
      if (abStatus) {
        if (loopOnThis && engine.loopA !== null && engine.loopB !== null) {
          setTextIfChanged(abStatus, `${engine.loopEnabled ? '● A-B 循环中' : '○ A-B 已设'}：${fmtTime(engine.loopA)} → ${fmtTime(engine.loopB)}`);
        } else if (loopOnThis && engine.loopA !== null) {
          setTextIfChanged(abStatus, `A 点 ${fmtTime(engine.loopA)}（请点击“设 B”）`);
        } else {
          setTextIfChanged(abStatus, '支持设 A/B 点或点击下方意群“↻ 循环”');
        }
      }
    }

    // Active line index computation
    const findCueIdx = (cues, padEnd = 0.12) => {
      if (!cues || !cues.length) return -1;
      for (let i = 0; i < cues.length; i++) {
        if (t >= (cues[i].start_s ?? 0) - 0.05 && t <= (cues[i].end_s ?? 9999) + padEnd) {
          return i;
        }
      }
      if (loaded && t > 0) {
        let lastBefore = 0;
        for (let i = 0; i < cues.length; i++) {
          if ((cues[i].start_s ?? 0) <= t) lastBefore = i;
        }
        return lastBefore;
      }
      return -1;
    };

    let activeIdx = -1;
    if (state.tab === 'episode_intro' || state.tab === 'episode_outro') {
      const cues = state.activeCues.length ? state.activeCues : (spec.raw?.turns || []);
      activeIdx = findCueIdx(cues, 0.12);
      if (activeIdx >= 0 && cues[activeIdx]?.speaker) {
        updateVinylCenterPortrait(cues[activeIdx].speaker);
      }
    } else if (state.tab === 'readings') {
      const cues = state.activeCues.length ? state.activeCues : (spec.raw?.turns || spec.raw?.sentences || []);
      activeIdx = findCueIdx(cues, 0.12);
      if (activeIdx >= 0 && cues[activeIdx]?.speaker) {
        updateVinylCenterPortrait(cues[activeIdx].speaker);
      }
    } else if (state.tab === 'shadowing') {
      const cues = state.activeCues.length ? state.activeCues : (spec.raw?.chunks || []);
      activeIdx = findCueIdx(cues, 0.15);
    } else if (state.tab === 'dialogue') {
      const turns = dialogue?.turns || [];
      for (let i = 0; i < turns.length; i++) {
        const tn = turns[i];
        if (tn.start_s != null && tn.end_s != null && t >= tn.start_s - 0.05 && t <= tn.end_s + 0.12) {
          activeIdx = i;
          break;
        }
      }
      if (activeIdx < 0 && turns.length) {
        if (loaded && t > 0) {
          // Keep the most recent turn before t
          let lastBefore = 0;
          for (let i = 0; i < turns.length; i++) {
            if ((turns[i].start_s ?? 0) <= t) lastBefore = i;
          }
          activeIdx = lastBefore;
        } else {
          activeIdx = Math.max(0, Math.min(turns.length - 1, state.dialogueTurnIdx));
        }
      }
      if (activeIdx >= 0 && turns[activeIdx]) {
        state.dialogueTurnIdx = activeIdx;
        const tn = turns[activeIdx];
        const canon = normalizeSpeakerId(tn.speaker) || 'Prof_Male';

        // 0. Sync 5-Frame Audio Cinema Backdrop & Dynamic Mood Grading
        const avgSceneEl = refs.avgSceneEl || stageRight.querySelector('#avg-scene');
        const frames = state.sceneFrames || [];
        if (frames.length > 0 && avgSceneEl) {
          const isManual = state.manualSceneIdx >= 0 && state.manualSceneIdx < frames.length && (engine.audio.paused || Date.now() < state.manualSceneUntil);
          let targetFrameIdx = 0;
          if (isManual) {
            targetFrameIdx = state.manualSceneIdx;
          } else {
            state.manualSceneIdx = -1;
            const prog = dur > 0 ? Math.max(0, Math.min(1, t / dur)) : (turns.length > 1 ? activeIdx / (turns.length - 1) : 0);
            for (let fi = 0; fi < frames.length; fi++) {
              if ((frames[fi].beat_pct ?? 0) <= prog + 0.005) targetFrameIdx = fi;
            }
          }
          if (targetFrameIdx !== state.activeSceneIdx) {
            const prevFrameIdx = state.activeSceneIdx;
            state.activeSceneIdx = targetFrameIdx;
            const frame = frames[targetFrameIdx];
            const imgUrl = getSceneImageUrl(frame.file, { CFG, joinBase });
            const seq = ++state.sceneLoadSeq;
            const kbClasses = ['kb-zoom-in', 'kb-pan-right', 'kb-zoom-out', 'kb-pan-left'];

            const applySwap = () => {
              if (seq !== state.sceneLoadSeq || !stageRight.isConnected) return;
              const nextLayerKey = state.activeBackdropLayer === 'a' ? 'b' : 'a';
              const nextLayer = nextLayerKey === 'a' ? (refs.bgA || stageRight.querySelector('#cinema-bg-a')) : (refs.bgB || stageRight.querySelector('#cinema-bg-b'));
              const prevLayer = nextLayerKey === 'a' ? (refs.bgB || stageRight.querySelector('#cinema-bg-b')) : (refs.bgA || stageRight.querySelector('#cinema-bg-a'));
              if (prevLayer && prevFrameIdx >= 0) {
                prevLayer.classList.remove('is-active', 'is-instant');
                prevLayer.classList.add('is-prev');
              } else if (prevLayer) {
                prevLayer.classList.remove('is-active', 'is-prev', 'is-instant');
              }
              if (nextLayer) {
                nextLayer.classList.remove('is-active', 'is-prev', 'is-instant');
                kbClasses.forEach(c => nextLayer.classList.remove(c));
                nextLayer.classList.add(kbClasses[targetFrameIdx % kbClasses.length]);
                if (prevFrameIdx < 0) {
                  nextLayer.classList.add('is-instant', 'is-active');
                  nextLayer.style.backgroundImage = `url("${imgUrl}")`;
                } else {
                  nextLayer.style.transition = 'none';
                  nextLayer.style.opacity = '0';
                  nextLayer.style.backgroundImage = `url("${imgUrl}")`;
                  void nextLayer.offsetWidth;
                  nextLayer.style.transition = '';
                  nextLayer.style.opacity = '';
                  nextLayer.classList.add('is-active');
                }
              }
              state.activeBackdropLayer = nextLayerKey;
            };

            if (sceneImgLoaded.has(imgUrl)) applySwap();
            else preloadSceneImage(imgUrl).then(applySwap);

            (refs.beatDots || stageRight.querySelectorAll('.cinema-beat-dot')).forEach((dot, dIdx) => {
              dot.classList.toggle('is-active', dIdx === targetFrameIdx);
            });
            const capActEl = refs.capActEl || stageRight.querySelector('#cinema-caption-act');
            const capTxtEl = refs.capTxtEl || stageRight.querySelector('#cinema-caption-text');
            if (capActEl) setTextIfChanged(capActEl, frame.act || `Scene ${targetFrameIdx + 1}`);
            if (capTxtEl) setTextIfChanged(capTxtEl, frame.caption_zh || '');
            if ((prevFrameIdx >= 0 || isManual) && (frame.act || frame.caption_zh)) {
              const cardEl = refs.actCardEl || stageRight.querySelector('#cinema-act-card');
              const eyeEl = refs.actEyeEl || stageRight.querySelector('#cinema-act-eyebrow');
              const capEl = refs.actCapEl || stageRight.querySelector('#cinema-act-caption');
              if (cardEl && eyeEl && capEl) {
                setTextIfChanged(eyeEl, frame.act || `SCENE ${targetFrameIdx + 1}`);
                setTextIfChanged(capEl, frame.caption_zh || '');
                cardEl.hidden = false;
                cardEl.classList.add('is-visible');
                if (state.actCardTimer) clearTimeout(state.actCardTimer);
                state.actCardTimer = setTimeout(() => {
                  cardEl.classList.remove('is-visible');
                  setTimeout(() => { if (!cardEl.classList.contains('is-visible')) cardEl.hidden = true; }, 350);
                }, 2800);
              }
            }
          }
        }
        if (avgSceneEl) {
          const nextMood = frames.length > 0
            ? (frames[Math.max(0, state.activeSceneIdx)]?.mood || 'neutral')
            : (tn.mood || 'neutral');
          if (avgSceneEl.dataset.mood !== nextMood) avgSceneEl.dataset.mood = nextMood;
        }

        const turnChanged =
          state.renderedAvgTurnIdx !== activeIdx ||
          state.renderedAvgMode !== state.dialogueMode ||
          state.renderedAvgShowZh !== state.showZh;

        const dlgTextEl = refs.dlgTextEl || stageRight.querySelector('#avg-dialog-text');
        if (turnChanged) {
          state.renderedAvgTurnIdx = activeIdx;
          state.renderedAvgMode = state.dialogueMode;
          state.renderedAvgShowZh = state.showZh;
          state.renderedAvgLitIdx = -1;
          state.renderedAvgSpokenAll = false;
          state.cachedDlgWords = null;

          updateVinylCenterPortrait(canon);

          // 1. Update Galgame standing spotlight cards
          (refs.charCards || stageRight.querySelectorAll('.avg-char-card')).forEach(card => {
            const isSpk = card.dataset.char === canon;
            card.classList.toggle('is-speaking', isSpk);
            card.classList.toggle('is-dimmed', !isSpk);
          });

          // 2. Update floating nameplate & turn counter
          const np = refs.np || stageRight.querySelector('#avg-nameplate');
          const npImg = refs.npImg || stageRight.querySelector('#avg-nameplate-img');
          const npName = refs.npName || stageRight.querySelector('#avg-nameplate-name');
          const npRole = refs.npRole || stageRight.querySelector('#avg-nameplate-role');
          const cnt = refs.cnt || stageRight.querySelector('#avg-turn-counter');
          const locEl = refs.locEl || stageRight.querySelector('#avg-scene-location');
          if (locEl && tn.scene) setTextIfChanged(locEl, tn.scene);
          if (np) {
            const npCls = `avg-nameplate ${speakerClass(canon)}`;
            if (np.className !== npCls) np.className = npCls;
            const avUrl = getAvatarUrl(canon, helpers);
            if (npImg && avUrl && npImg.dataset.src !== avUrl) {
              npImg.dataset.src = avUrl;
              npImg.src = avUrl;
              npImg.alt = canon;
            }
            setTextIfChanged(npName, speakerDisplayName(canon));
            setTextIfChanged(npRole, `· ${speakerRoleZh(canon)}`);
          }
          setTextIfChanged(cnt, `TURN ${String(activeIdx + 1).padStart(2, '0')} / ${String(turns.length).padStart(2, '0')} · ${fmtTime(tn.start_s ?? 0)}`);

          // 3. Render dialogue text & Chinese subtitle line once per turn/mode change
          let avgEnMatched = [];
          if (dlgTextEl) {
            if (state.dialogueMode === 'blind') {
              dlgTextEl.innerHTML = `<div class="avg-blind-prompt">🎧 盲听模式已开启 · 专注辨别 ${esc(speakerDisplayName(canon))} 的语气与立场，点击上方「显示全文」随时揭晓。</div>`;
            } else if (state.dialogueMode === 'cloze') {
              dlgTextEl.innerHTML = buildClozeHtml(tn.text, activeIdx, esc);
              dlgTextEl.querySelectorAll('.cloze-blank').forEach(b => {
                b.onclick = e => {
                  e.stopPropagation();
                  b.textContent = b.dataset.word;
                  b.classList.add('is-revealed');
                };
              });
            } else {
              const enRes = renderEnWithVocab(tn.text, vocabIndex, { wordReveal: true, esc });
              avgEnMatched = enRes.matchedIds;
              dlgTextEl.innerHTML = enRes.html;
              state.cachedDlgWords = dlgTextEl.querySelectorAll('.avg-word');
            }
          }

          const dlgZhEl = refs.dlgZhEl || stageRight.querySelector('#avg-dialog-zh');
          if (dlgZhEl) {
            const showThisZh = state.showZh && state.dialogueMode === 'full' && Boolean(tn.text_zh);
            if (dlgZhEl.hidden !== !showThisZh) dlgZhEl.hidden = !showThisZh;
            const nextZhHtml = showThisZh ? renderZhWithVocab(tn.text_zh, avgEnMatched, vocabIndex, esc) : '';
            if (dlgZhEl.dataset.zhHtml !== nextZhHtml) {
              dlgZhEl.dataset.zhHtml = nextZhHtml;
              dlgZhEl.innerHTML = nextZhHtml;
            }
          }
        }

        if (dlgTextEl && state.dialogueMode === 'full') {
          const words = state.cachedDlgWords || (state.cachedDlgWords = dlgTextEl.querySelectorAll('.avg-word'));
          const totalW = words.length;
          if (totalW > 0) {
            const spanDur = Math.max(0.25, (tn.end_s ?? (tn.start_s + 2)) - (tn.start_s ?? 0));
            const showAll = !loaded || (t === 0 && !engine.isPlaying);
            const frac = showAll ? 1 : Math.max(0, Math.min(1, (t - (tn.start_s ?? 0)) / spanDur));
            const litIdx = showAll ? totalW - 1 : Math.min(totalW - 1, Math.floor(frac * totalW));
            const isActPlaying = !showAll && engine.isPlaying;
            if (litIdx !== state.renderedAvgLitIdx || isActPlaying !== state.renderedAvgSpokenAll) {
              state.renderedAvgLitIdx = litIdx;
              state.renderedAvgSpokenAll = isActPlaying;
              words.forEach((wEl, wi) => {
                wEl.classList.toggle('is-spoken', wi <= litIdx);
                wEl.classList.toggle('is-current', isActPlaying && wi === litIdx);
              });
            }
          }
        }
      }
    } else if (state.tab === 'drills') {
      const items = drills?.items || [];
      const liveStage = refs.liveStage || stageRight.querySelector('#drill-live-stage');
      let phase = 'idle', activeItem = null, pauseLeft = 0, pauseTotal = drills?.repeat_pause_s || 4.0;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (t >= it.play1_start_s - 0.08 && t <= it.play2_end_s + 0.12) {
          activeIdx = i;
          activeItem = it;
          if (t < it.play1_end_s) phase = 'play1';
          else if (t < it.pause_end_s) {
            phase = 'pause';
            pauseTotal = Math.max(0.5, it.pause_end_s - it.pause_start_s);
            pauseLeft = Math.max(0, it.pause_end_s - t);
          } else phase = 'play2';
          break;
        }
      }
      if (liveStage) {
        const nextStageCls = `drill-live-stage ${phase !== 'idle' ? 'phase-' + phase : ''}`;
        if (liveStage.className !== nextStageCls) liveStage.className = nextStageCls;
        const badgeEl = refs.badgeEl || liveStage.querySelector('#drill-phase-badge');
        const numEl = refs.numEl || liveStage.querySelector('#drill-countdown-num');
        const fillEl = refs.fillEl || liveStage.querySelector('#drill-pause-fill');
        if (!activeItem) {
          setTextIfChanged(badgeEl, '⏸ 准备开始 · 点击播放或任意句型');
          setTextIfChanged(numEl, `${pauseTotal.toFixed(1)}s 留白`);
          if (fillEl && fillEl.style.width !== '0%') fillEl.style.width = '0%';
        } else if (phase === 'play1') {
          const isCr = Boolean(activeItem.prompt_text);
          if (isCr && activeItem.prompt_speaker) updateVinylCenterPortrait(activeItem.prompt_speaker);
          setTextIfChanged(
            badgeEl,
            isCr
              ? `▶ ${activeItem.id} ${speakerDisplayName(activeItem.prompt_speaker || 'Prof_Male')} 抛球 · 听清语境`
              : `▶ ${activeItem.id} 原声示范 #1 · 听重音与语调`
          );
          setTextIfChanged(numEl, isCr ? '听提问' : '听示范');
          if (fillEl && fillEl.style.width !== '0%') fillEl.style.width = '0%';
        } else if (phase === 'pause') {
          setTextIfChanged(badgeEl, `🎙️ ${activeItem.id} 留白接招 · 请立刻大声开口作答！`);
          setTextIfChanged(numEl, `${pauseLeft.toFixed(1)}s`);
          const pctFill = `${Math.min(100, ((pauseTotal - pauseLeft) / pauseTotal) * 100).toFixed(1)}%`;
          if (fillEl && fillEl.style.width !== pctFill) fillEl.style.width = pctFill;
        } else {
          const isCr = Boolean(activeItem.prompt_text);
          if (activeItem.response_speaker) updateVinylCenterPortrait(activeItem.response_speaker);
          setTextIfChanged(
            badgeEl,
            isCr
              ? `✓ ${activeItem.id} ${speakerDisplayName(activeItem.response_speaker || 'Lin_CN_Student')} 高分示范回应`
              : `✓ ${activeItem.id} 原声复核 #2 · 核验节奏发音`
          );
          setTextIfChanged(numEl, '示范');
          if (fillEl && fillEl.style.width !== '100%') fillEl.style.width = '100%';
        }
      }
    }

    // Apply active class + smooth 240ms container-only centering + word-by-word karaoke reveal
    const nextLineIdx = loaded ? activeIdx : -1;
    const lines = refs.lines || stageRight.querySelectorAll('.js-lyric-line');
    let activeEl = nextLineIdx >= 0 ? (lines[nextLineIdx] || null) : null;
    if (nextLineIdx !== state.lastActiveLineIdx) {
      state.lastActiveLineIdx = nextLineIdx;
      state.lastKaraokeKey = '';
      const vp = refs.vp || stageRight.querySelector('#lyrics-viewport');
      lines.forEach((el, idx) => {
        const isAct = loaded && idx === activeIdx;
        el.classList.toggle('is-active', isAct);
        if (!isAct) {
          el.classList.remove('is-karaoke-live');
          el.querySelectorAll('.avg-word.is-spoken, .avg-word.is-current').forEach(w => {
            w.classList.remove('is-spoken', 'is-current');
          });
        } else {
          activeEl = el;
        }
      });

      if (activeEl && activeIdx !== state.lastCenteredIdx && vp && Date.now() >= state.userScrollPauseUntil) {
        state.lastCenteredIdx = activeIdx;
        smoothCenterInsideContainer(vp, activeEl);
      }
    }

    if (activeEl && loaded && state.activeCues[activeIdx]) {
      const isLive = engine.isPlaying || t > 0;
      activeEl.classList.toggle('is-karaoke-live', isLive);
      const words = activeEl._cachedAvgWords || (activeEl._cachedAvgWords = activeEl.querySelectorAll('.avg-word'));
      if (words.length > 0) {
        const cue = state.activeCues[activeIdx];
        const spanDur = Math.max(0.25, (cue.end_s ?? ((cue.start_s ?? 0) + 2)) - (cue.start_s ?? 0));
        const showAll = !isLive;
        const frac = showAll ? 1 : Math.max(0, Math.min(1, (t - (cue.start_s ?? 0)) / spanDur));
        const litIdx = showAll ? words.length - 1 : Math.min(words.length - 1, Math.floor(frac * words.length));
        const isActPlaying = !showAll && engine.isPlaying;
        const kKey = `${activeIdx}:${litIdx}:${isActPlaying ? 1 : 0}`;
        if (kKey !== state.lastKaraokeKey) {
          state.lastKaraokeKey = kKey;
          words.forEach((wEl, wi) => {
            wEl.classList.toggle('is-spoken', wi <= litIdx);
            wEl.classList.toggle('is-current', isActPlaying && wi === litIdx);
          });
        }
      }
    }
  }

  // Register stage listener with singleton persistent engine
  engine.stageListener = {
    onTick(t) { syncStageAtTime(t); },
    onEnergy() {},
    onPlayState(playing) {
      const spec = getActiveTrackSpec();
      const thisPlaying = isThisTrackPlaying(spec);
      stageCard.classList.toggle('is-playing', thisPlaying);
      const playBtn = stageRight.querySelector('#st-play');
      if (playBtn) {
        playBtn.textContent = thisPlaying ? '❚❚' : '▶';
        playBtn.classList.toggle('is-playing', thisPlaying);
      }
      const disc = stageLeft.querySelector('.vinyl-disc-svg');
      if (disc) disc.classList.toggle('is-spinning', thisPlaying && !document.hidden && !isReducedMotion());
      if (isThisTrackLoaded(spec)) syncStageAtTime(getEffectiveCurrentTime());
    },
    onTrackChange(trObj) {
      if (trObj && trObj.docId === doc.id && trObj.group && trObj.group !== 'qa_box') {
        let changed = false;
        if (state.tab !== trObj.group) { state.tab = trObj.group; changed = true; }
        if (trObj.group === 'readings' && trObj.subKey && state.readingKey !== trObj.subKey) { state.readingKey = trObj.subKey; changed = true; }
        if (trObj.group === 'shadowing' && trObj.subKey && state.shadowMode !== trObj.subKey) { state.shadowMode = trObj.subKey; changed = true; }
        if (changed) renderStage();
      }
      const qBtn = mountEl.querySelector('#stage-open-queue');
      if (qBtn) qBtn.textContent = `播放队列 (${engine.queue.length})`;
      this.onPlayState(engine.isPlaying);
    },
    onSpeedChange(sp) {
      stageRight.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', parseFloat(b.dataset.speed) === sp));
    },
    onVolumeChange() {
      const rng = stageLeft.querySelector('#stage-vol-range');
      const pct = stageLeft.querySelector('#stage-vol-pct');
      if (rng) rng.value = engine.muted ? 0 : engine.volume;
      if (pct) pct.textContent = `${Math.round((engine.muted ? 0 : engine.volume) * 100)}%`;
    },
    onEnded() {
      if (state.tab === 'qa_box' && currentTrack()?.group === 'qa_box' && state.qaPhase === 'listening') {
        startQaBuffer();
        return true;
      }
      return false;
    },
    onDetach() {
      clearQaTimer();
      if (state.actCardTimer) { clearTimeout(state.actCardTimer); state.actCardTimer = null; }
      if (typeof state.closeCinemaLightbox === 'function') state.closeCinemaLightbox();
    },
  };

  // Tab Click Wiring (NEVER kills persistent playback unless user starts another track!)
  const selectTab = (tabId, { notifyHost = false } = {}) => {
    if (!tabsMeta.some(t => t.id === tabId && t.ready)) return;
    if (state.tab !== tabId) {
      state.tab = tabId;
      renderStage();
    }
    if (notifyHost && typeof helpers?.onTabChange === 'function') {
      helpers.onTabChange(tabId);
    }
  };
  stageCard.querySelectorAll('.studio-tab').forEach(btn => {
    btn.onclick = () => selectTab(btn.dataset.tab, { notifyHost: true });
  });

  renderStage();
  return { selectTab };
}
