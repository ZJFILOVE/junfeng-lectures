const WC_ICONS = {
  play: "<span class=\"reicon-wrap\" aria-hidden=\"true\"><svg class=\"reicon\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M7.23832 3.04445C5.65196 2.1818 3.75 3.31957 3.75 5.03299L3.75 18.9672C3.75 20.6806 5.65196 21.8184 7.23832 20.9557L20.0503 13.9886C21.6499 13.1188 21.6499 10.8814 20.0503 10.0116L7.23832 3.04445ZM2.25 5.03299C2.25 2.12798 5.41674 0.346438 7.95491 1.72669L20.7669 8.6938C23.411 10.1317 23.411 13.8685 20.7669 15.3064L7.95491 22.2735C5.41674 23.6537 2.25 21.8722 2.25 18.9672L2.25 5.03299Z\"/> </g></svg></span>",
  pause: "<span class=\"reicon-wrap\" aria-hidden=\"true\"><svg class=\"reicon\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><g fill=\"currentColor\"> <path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M5.948 1.25H6.052C6.95048 1.24997 7.6997 1.24995 8.29448 1.32991C8.92228 1.41432 9.48908 1.59999 9.94455 2.05546C10.4 2.51093 10.5857 3.07773 10.6701 3.70552C10.7501 4.30031 10.75 5.04953 10.75 5.94801V18.052C10.75 18.9505 10.7501 19.6997 10.6701 20.2945C10.5857 20.9223 10.4 21.4891 9.94455 21.9445C9.48908 22.4 8.92228 22.5857 8.29448 22.6701C7.6997 22.7501 6.95048 22.75 6.052 22.75H5.94801C5.04953 22.75 4.30031 22.7501 3.70552 22.6701C3.07773 22.5857 2.51093 22.4 2.05546 21.9445C1.59999 21.4891 1.41432 20.9223 1.32991 20.2945C1.24995 19.6997 1.24997 18.9505 1.25 18.052V5.948C1.24997 5.04952 1.24995 4.3003 1.32991 3.70552C1.41432 3.07773 1.59999 2.51093 2.05546 2.05546C2.51093 1.59999 3.07773 1.41432 3.70552 1.32991C4.3003 1.24995 5.04952 1.24997 5.948 1.25ZM3.90539 2.81654C3.44393 2.87858 3.24644 2.9858 3.11612 3.11612C2.9858 3.24644 2.87858 3.44393 2.81654 3.90539C2.7516 4.38843 2.75 5.03599 2.75 6V18C2.75 18.964 2.7516 19.6116 2.81654 20.0946C2.87858 20.5561 2.9858 20.7536 3.11612 20.8839C3.24644 21.0142 3.44393 21.1214 3.90539 21.1835C4.38843 21.2484 5.03599 21.25 6 21.25C6.96401 21.25 7.61157 21.2484 8.09461 21.1835C8.55607 21.1214 8.75357 21.0142 8.88389 20.8839C9.0142 20.7536 9.12143 20.5561 9.18347 20.0946C9.24841 19.6116 9.25 18.964 9.25 18V6C9.25 5.03599 9.24841 4.38843 9.18347 3.90539C9.12143 3.44393 9.0142 3.24644 8.88389 3.11612C8.75357 2.9858 8.55607 2.87858 8.09461 2.81654C7.61157 2.7516 6.96401 2.75 6 2.75C5.03599 2.75 4.38843 2.7516 3.90539 2.81654ZM17.948 1.25H18.052C18.9505 1.24997 19.6997 1.24995 20.2945 1.32991C20.9223 1.41432 21.4891 1.59999 21.9445 2.05546C22.4 2.51093 22.5857 3.07773 22.6701 3.70552C22.7501 4.30031 22.75 5.04953 22.75 5.94801V18.052C22.75 18.9505 22.7501 19.6997 22.6701 20.2945C22.5857 20.9223 22.4 21.4891 21.9445 21.9445C21.4891 22.4 20.9223 22.5857 20.2945 22.6701C19.6997 22.7501 18.9505 22.75 18.052 22.75H17.948C17.0495 22.75 16.3003 22.7501 15.7055 22.6701C15.0777 22.5857 14.5109 22.4 14.0555 21.9445C13.6 21.4891 13.4143 20.9223 13.3299 20.2945C13.2499 19.6997 13.25 18.9505 13.25 18.052V5.94801C13.25 5.04953 13.2499 4.3003 13.3299 3.70552C13.4143 3.07773 13.6 2.51093 14.0555 2.05546C14.5109 1.59999 15.0777 1.41432 15.7055 1.32991C16.3003 1.24995 17.0495 1.24997 17.948 1.25ZM15.9054 2.81654C15.4439 2.87858 15.2464 2.9858 15.1161 3.11612C14.9858 3.24644 14.8786 3.44393 14.8165 3.90539C14.7516 4.38843 14.75 5.03599 14.75 6V18C14.75 18.964 14.7516 19.6116 14.8165 20.0946C14.8786 20.5561 14.9858 20.7536 15.1161 20.8839C15.2464 21.0142 15.4439 21.1214 15.9054 21.1835C16.3884 21.2484 17.036 21.25 18 21.25C18.964 21.25 19.6116 21.2484 20.0946 21.1835C20.5561 21.1214 20.7536 21.0142 20.8839 20.8839C21.0142 20.7536 21.1214 20.5561 21.1835 20.0946C21.2484 19.6116 21.25 18.964 21.25 18V6C21.25 5.03599 21.2484 4.38843 21.1835 3.90539C21.1214 3.44393 21.0142 3.24644 20.8839 3.11612C20.7536 2.9858 20.5561 2.87858 20.0946 2.81654C19.6116 2.7516 18.964 2.75 18 2.75C17.036 2.75 16.3884 2.7516 15.9054 2.81654Z\"/> </g></svg></span>",
  close: "<span class=\"reicon-wrap\" aria-hidden=\"true\"><svg class=\"reicon\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><g fill=\"currentColor\"> <path d=\"M18.4697 19.5303C18.7626 19.8232 19.2374 19.8232 19.5303 19.5303C19.8232 19.2374 19.8232 18.7626 19.5303 18.4697L13.0607 12L19.5303 5.53033C19.8232 5.23744 19.8232 4.76256 19.5303 4.46967C19.2374 4.17678 18.7626 4.17678 18.4697 4.46967L12 10.9393L5.53033 4.46967C5.23744 4.17678 4.76256 4.17678 4.46967 4.46967C4.17678 4.76256 4.17678 5.23744 4.46967 5.53033L10.9393 12L4.46967 18.4697C4.17678 18.7626 4.17678 19.2374 4.46967 19.5303C4.76256 19.8232 5.23744 19.8232 5.53033 19.5303L12 13.0607L18.4697 19.5303Z\"/> </g></svg></span>",
};
// Lazy-loaded 6D Deep Word Card Drawer + 3-Voice Dual-Host Word Podcast Player

export const ASSET_VER = 'fe9d0554';

function escHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function wordKey(w) {
  return String(w || '').trim().toLowerCase();
}

export function wordBucket(w) {
  const alnum = wordKey(w).replace(/[^a-z0-9]/g, '');
  if (!alnum) return '__';
  return alnum.length >= 2 ? alnum.slice(0, 2) : alnum.padEnd(2, '_');
}

export function wordSlug(w) {
  const s = wordKey(w)
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]+/g, '')
    .replace(/^[_-]+|[_-]+$/g, '');
  return s || 'word';
}

export function wordAudioRelPath(w) {
  return `audio/words/${wordBucket(w)}/${wordSlug(w)}.webm`;
}

function defaultJoinBase(base, rel) {
  const cleanRel = String(rel || '').replace(/^\/+/, '');
  if (!base) return `./${cleanRel.replace(/^\.\//, '')}`;
  return `${String(base).replace(/\/+$/, '')}/${cleanRel}`;
}

function resolveHelpers(helpers) {
  const cfg = helpers?.CFG || window.LECTURES_CONFIG || {};
  const joinBase = helpers?.joinBase || defaultJoinBase;
  return { cfg, joinBase };
}

const bucketCache = new Map();

export async function loadWordCard(word, helpers = null) {
  const wk = wordKey(word);
  if (!wk) return null;
  const bkt = wordBucket(wk);
  if (!bucketCache.has(bkt)) {
    const { cfg, joinBase } = resolveHelpers(helpers);
    const url = `${joinBase(cfg.contentBase || '', `data/word_cards/${bkt}.json`)}?v=${ASSET_VER}`;
    const p = fetch(url)
      .then(res => {
        if (res.status === 404) return {};
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .catch(err => {
        bucketCache.delete(bkt);
        throw err;
      });
    bucketCache.set(bkt, p);
  }
  const shard = await bucketCache.get(bkt);
  return shard?.[wk] || null;
}

// =========================================================================
// Shared Dual-Host Word Podcast Audio Controller
// =========================================================================

const podcastAudio = new Audio();
podcastAudio.preload = 'metadata';

let activePodcastBtn = null;
let activePodcastWord = '';
let activePodcastDefaultLabel = '🎙 双人播客精讲';
let activePodcastUrl = '';
let podcastSpeed = 1.0;

// Drawer audio UI bindings
let drawerEl = null;
let drawerOpen = false;
let drawerPlayBtn = null;
let drawerSeekEl = null;
let drawerTimeEl = null;
let drawerSpeedBtn = null;
let clipAudioForDrawer = null;
let clipBtnForDrawer = null;
let clipStopAtForDrawer = 0;

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function resetPodcastBtn() {
  if (activePodcastBtn) {
    activePodcastBtn.classList.remove('is-playing');
    activePodcastBtn.textContent = activePodcastDefaultLabel;
    activePodcastBtn = null;
  }
}

function syncDrawerPlayerUI() {
  if (!drawerEl || !drawerOpen) return;
  const isThisAudio = Boolean(activePodcastUrl) && podcastAudio.src === activePodcastUrl;
  const playing = isThisAudio && !podcastAudio.paused;
  if (drawerPlayBtn) {
    drawerPlayBtn.innerHTML = playing ? `${WC_ICONS.pause} 暂停精讲` : `${WC_ICONS.play} 播放双人播客`;
    drawerPlayBtn.classList.toggle('is-playing', playing);
  }
  if (drawerSeekEl && isThisAudio && Number.isFinite(podcastAudio.duration) && podcastAudio.duration > 0) {
    drawerSeekEl.max = String(podcastAudio.duration);
    drawerSeekEl.value = String(podcastAudio.currentTime || 0);
  }
  if (drawerTimeEl && isThisAudio) {
    const dur = Number.isFinite(podcastAudio.duration) && podcastAudio.duration > 0 ? podcastAudio.duration : 0;
    drawerTimeEl.textContent = `${fmtTime(podcastAudio.currentTime || 0)} / ${fmtTime(dur)}`;
  }
}

export function stopWordPodcast() {
  if (!podcastAudio.paused) podcastAudio.pause();
  resetPodcastBtn();
  syncDrawerPlayerUI();
}

window.addEventListener('jf:audio-play', ev => {
  if (ev.detail?.source !== 'word-podcast') {
    stopWordPodcast();
  }
  if (ev.detail?.source !== 'word-drawer-clip') {
    stopDrawerClip();
  }
});

podcastAudio.addEventListener('timeupdate', syncDrawerPlayerUI);
podcastAudio.addEventListener('loadedmetadata', syncDrawerPlayerUI);
podcastAudio.addEventListener('play', syncDrawerPlayerUI);
podcastAudio.addEventListener('pause', syncDrawerPlayerUI);
podcastAudio.addEventListener('ended', () => {
  resetPodcastBtn();
  syncDrawerPlayerUI();
});
podcastAudio.addEventListener('error', () => {
  resetPodcastBtn();
  syncDrawerPlayerUI();
});

export function toggleWordPodcast(word, audioRelOrUrl, btnEl = null, helpers = null) {
  const { cfg, joinBase } = resolveHelpers(helpers);
  const resolvedRel = audioRelOrUrl || wordAudioRelPath(word);
  const fullUrl = /^https?:\/\//i.test(resolvedRel)
    ? resolvedRel
    : new URL(joinBase(cfg.audioBase || '', resolvedRel), window.location.href).href;

  const sameTrack = podcastAudio.src === fullUrl;
  if (sameTrack && !podcastAudio.paused) {
    stopWordPodcast();
    return;
  }

  stopWordPodcast();
  window.dispatchEvent(new CustomEvent('jf:audio-play', { detail: { source: 'word-podcast', word } }));

  activePodcastWord = wordKey(word);
  activePodcastUrl = fullUrl;
  if (btnEl) {
    activePodcastDefaultLabel = btnEl.dataset.defaultLabel || btnEl.textContent || '🎙 双人播客精讲';
    btnEl.dataset.defaultLabel = activePodcastDefaultLabel;
    activePodcastBtn = btnEl;
    btnEl.classList.add('is-playing');
    btnEl.innerHTML = `${WC_ICONS.pause} 暂停精讲`;
  }

  if (!sameTrack) {
    podcastAudio.src = fullUrl;
  }
  podcastAudio.playbackRate = podcastSpeed;
  podcastAudio.play().catch(() => {
    resetPodcastBtn();
    syncDrawerPlayerUI();
  });
  syncDrawerPlayerUI();
}

function stopDrawerClip() {
  clipStopAtForDrawer = 0;
  if (clipAudioForDrawer && !clipAudioForDrawer.paused) clipAudioForDrawer.pause();
  if (clipBtnForDrawer) {
    clipBtnForDrawer.classList.remove('is-playing');
    clipBtnForDrawer.innerHTML = `${WC_ICONS.play} 原剧原声`;
    clipBtnForDrawer = null;
  }
}

function toggleDrawerClip(btn, url, start, end) {
  if (!clipAudioForDrawer) {
    clipAudioForDrawer = new Audio();
    clipAudioForDrawer.addEventListener('timeupdate', () => {
      if (clipStopAtForDrawer > 0 && clipAudioForDrawer.currentTime >= clipStopAtForDrawer) {
        stopDrawerClip();
      }
    });
    clipAudioForDrawer.addEventListener('ended', stopDrawerClip);
    clipAudioForDrawer.addEventListener('error', stopDrawerClip);
  }
  if (clipBtnForDrawer === btn && !clipAudioForDrawer.paused) {
    stopDrawerClip();
    return;
  }
  stopDrawerClip();
  window.dispatchEvent(new CustomEvent('jf:audio-play', { detail: { source: 'word-drawer-clip' } }));
  clipBtnForDrawer = btn;
  btn.classList.add('is-playing');
  btn.innerHTML = `${WC_ICONS.pause} 正在试听…`;
  clipStopAtForDrawer = (Number.isFinite(end) ? end : start + 5) + 0.12;
  const fullUrl = new URL(url, window.location.href).href;
  const same = clipAudioForDrawer.src === fullUrl;
  if (!same) clipAudioForDrawer.src = fullUrl;
  const playFrom = () => {
    try { clipAudioForDrawer.currentTime = Math.max(0, start); } catch {}
    clipAudioForDrawer.play().catch(stopDrawerClip);
  };
  if (same && clipAudioForDrawer.readyState >= 1) playFrom();
  else clipAudioForDrawer.addEventListener('loadedmetadata', playFrom, { once: true });
}

// =========================================================================
// 6-Dimensional Deep Word Card Drawer UI
// =========================================================================

let drawerReturnFocus = null;
let drawerTriggerEl = null;
let drawerGestureCtrl = null;
let drawerCloseToken = 0;

function ensureDrawerShell() {
  if (drawerEl && document.body.contains(drawerEl)) return drawerEl;
  const wrap = document.createElement('div');
  wrap.id = 'wc-backdrop';
  wrap.className = 'wc-backdrop';
  wrap.hidden = true;
  wrap.innerHTML = `
    <aside class="wc-drawer" role="dialog" aria-modal="true" aria-labelledby="wc-title">
      <div class="wc-drawer-inner" id="wc-drawer-inner"></div>
    </aside>
  `;
  document.body.appendChild(wrap);
  const aside = wrap.querySelector('.wc-drawer');
  drawerGestureCtrl = window.ZjfMotion?.bindGestureDrawer?.({
    drawerEl: aside,
    backdropEl: wrap,
    edge: 'right',
    isOpenFn: () => drawerOpen,
    closeFn: closeWordCardDrawer,
    staggerSelector: '.wc-sec',
  }) || null;
  wrap.addEventListener('click', ev => {
    if (ev.target === wrap) closeWordCardDrawer();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && drawerOpen) {
      closeWordCardDrawer();
    }
  });
  drawerEl = wrap;
  return wrap;
}

export function closeWordCardDrawer() {
  if (!drawerEl || !drawerOpen) return;
  const token = ++drawerCloseToken;
  drawerOpen = false;
  stopDrawerClip();
  const ret = drawerReturnFocus;
  const trig = drawerTriggerEl;
  drawerReturnFocus = null;
  drawerTriggerEl = null;

  const finish = () => {
    if (token !== drawerCloseToken) return;
    drawerEl.hidden = true;
    document.body.classList.remove('wc-modal-open');
    if (ret && ret.isConnected) ret.focus({ preventScroll: true });
  };

  const M = window.ZjfMotion;
  const aside = drawerEl.querySelector('.wc-drawer');
  if (!M || !aside) { finish(); return; }
  if (M.isReduced()) {
    const a = M.animateElement(drawerEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease' });
    if (a) a.finished.then(finish).catch(finish);
    else finish();
    return;
  }
  const d = Math.round(M.dur('drawer') * 0.85);
  M.animateElement(drawerEl, [{ opacity: 1 }, { opacity: 0 }], { duration: d, easing: M.EASE_IO });
  let anim = null;
  if (!M.isMobile() && trig && trig.isConnected) {
    const tr = trig.getBoundingClientRect();
    const dr = aside.getBoundingClientRect();
    const dx = Math.min(200, Math.max(-200, (tr.left + tr.width / 2) - (dr.left + dr.width / 2)));
    const dy = Math.min(140, Math.max(-140, (tr.top + tr.height / 2) - (dr.top + dr.height / 2)));
    anim = M.animateElement(aside, [
      { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
      { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.9)`, opacity: 0 },
    ], { duration: d, easing: M.EASE_IO });
  } else {
    anim = M.animateElement(aside, [
      { transform: 'translate3d(0, 0, 0)' },
      { transform: 'translate3d(100%, 0, 0)' },
    ], { duration: d, easing: M.EASE_IO });
  }
  if (anim) anim.finished.then(finish).catch(finish);
  else finish();
}

export async function openWordCardDrawer(word, fallbackEntry = null, helpers = null) {
  drawerCloseToken += 1;
  const wasOpen = drawerOpen;
  if (!wasOpen) {
    drawerReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    drawerTriggerEl = drawerReturnFocus;
  }
  const shell = ensureDrawerShell();
  const aside = shell.querySelector('.wc-drawer');
  const inner = shell.querySelector('#wc-drawer-inner');
  const { cfg, joinBase } = resolveHelpers(helpers);
  const displayWord = fallbackEntry?.w || fallbackEntry?.en || word;

  drawerOpen = true;
  shell.hidden = false;
  document.body.classList.add('wc-modal-open');
  if (!wasOpen && window.ZjfMotion && aside) {
    const M = window.ZjfMotion;
    if (M.isReduced()) {
      M.animateElement(shell, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
    } else {
      const d = M.dur('drawer');
      M.animateElement(shell, [{ opacity: 0 }, { opacity: 1 }], { duration: Math.round(d * 0.8), easing: M.EASE_IO });
      if (M.isMobile()) {
        M.animateElement(aside, [
          { transform: 'translate3d(100%, 0, 0)' },
          { transform: 'translate3d(0, 0, 0)' },
        ], { duration: d, easing: M.EASE_IO });
      } else {
        drawerGestureCtrl?.onAfterOpen?.(drawerTriggerEl);
      }
    }
  }
  inner.innerHTML = `
    <div class="wc-head">
      <div>
        <h2 id="wc-title">${escHtml(displayWord)}</h2>
        <div class="wc-sub">正在加载六维深度词卡…</div>
      </div>
      <button type="button" class="wc-close" id="wc-close-btn" aria-label="关闭">${WC_ICONS.close}</button>
    </div>
    <div class="wc-loading">正在读取分片词卡数据…</div>
  `;
  inner.querySelector('#wc-close-btn')?.addEventListener('click', closeWordCardDrawer);
  inner.querySelector('#wc-close-btn')?.focus({ preventScroll: true });

  let card = null;
  try {
    card = await loadWordCard(displayWord, helpers);
  } catch (err) {
    if (!drawerOpen) return;
    inner.querySelector('.wc-loading').innerHTML = `词卡加载失败：${escHtml(err.message)}`;
    return;
  }
  if (!drawerOpen) return;

  if (!card) {
    inner.querySelector('.wc-loading').innerHTML = `暂未找到词条 <strong>${escHtml(displayWord)}</strong> 的六维深解数据。`;
    return;
  }

  const ipaTxt = card.ipa ? `/${card.ipa.replace(/^\/|\/$/g, '')}/` : '';
  const tierTxt = card.tier === 'core' ? '核心精讲' : (card.tier === 'inline' ? '随文精讲' : (card.cefr || ''));
  const audioRel = card.audio || fallbackEntry?.deepAudio || wordAudioRelPath(card.w);
  const audioFullUrl = new URL(joinBase(cfg.audioBase || '', audioRel), window.location.href).href;
  const durTxt = card.dur ? fmtTime(card.dur) : '0:45';
  const et = card.etym || {};
  const pron = card.pron || {};
  const clip = fallbackEntry?.clip || null;

  inner.innerHTML = `
    <div class="wc-head">
      <div class="wc-head-main">
        <div class="wc-title-row">
          <h2 id="wc-title">${escHtml(card.w)}</h2>
          ${ipaTxt ? `<span class="wc-ipa">${escHtml(ipaTxt)}</span>` : ''}
          ${card.pos ? `<span class="wc-pos">${escHtml(card.pos)}</span>` : ''}
          ${tierTxt ? `<span class="wc-badge">${escHtml(tierTxt)}</span>` : ''}
          ${card.cefr ? `<span class="wc-badge">${escHtml(card.cefr)}</span>` : ''}
        </div>
        <div class="wc-zh">${escHtml(card.zh || fallbackEntry?.zh || '')}</div>
      </div>
      <button type="button" class="wc-close" id="wc-close-btn" aria-label="关闭">${WC_ICONS.close}</button>
    </div>

    <section class="wc-player" aria-label="双人搭档播客精讲">
      <div class="wc-player-top">
        <span class="wc-player-title">男女双人搭档与原声示范播客</span>
        <span class="wc-player-meta">Fish 3.0 · 约 ${escHtml(durTxt)}</span>
      </div>
      <div class="wc-player-controls">
        <button type="button" class="wc-play-btn" id="wc-play-btn">${WC_ICONS.play} 播放双人播客</button>
        <input type="range" class="wc-seek" id="wc-seek" min="0" max="${card.dur || 50}" step="0.1" value="0" aria-label="播客进度">
        <span class="wc-time" id="wc-time">0:00 / ${escHtml(durTxt)}</span>
        <button type="button" class="wc-speed-btn" id="wc-speed-btn">${podcastSpeed}x</button>
      </div>
    </section>

    <section class="wc-sec">
      <h3>① 读音与避坑</h3>
      ${pron.stress ? `<div class="wc-pron-stress">${escHtml(pron.stress)}</div>` : ''}
      ${pron.tip ? `<p class="wc-p">${escHtml(pron.tip)}</p>` : ''}
    </section>

    <section class="wc-sec">
      <h3>② 词源双源故事</h3>
      <div class="wc-etym-meta">
        ${et.root ? `<span class="wc-root-pill">${escHtml(et.root)}</span>` : ''}
        ${et.rmean ? `<span class="wc-rmean">${escHtml(et.rmean)}</span>` : ''}
      </div>
      ${et.brk ? `<div class="wc-etym-brk"><code>${escHtml(et.brk)}</code></div>` : ''}
      ${et.story ? `<p class="wc-p">${escHtml(et.story)}</p>` : ''}
      ${et.cog?.length ? `
        <div class="wc-cogs">
          <span class="wc-cogs-lbl">同根家族：</span>
          ${et.cog.map(c => `<span class="wc-cog-pill">${escHtml(c)}</span>`).join('')}
        </div>` : ''}
    </section>

    <section class="wc-sec">
      <h3>③ 语义演化链</h3>
      <div class="wc-senses">
        ${(card.senses || []).map(s => `
          <div class="wc-sense-step">
            <div class="wc-sense-stage">${escHtml(s.stage)}</div>
            <div class="wc-sense-zh">${escHtml(s.zh)}</div>
            <div class="wc-sense-cue">${escHtml(s.en_cue)}</div>
          </div>`).join('')}
      </div>
    </section>

    <section class="wc-sec">
      <h3>④ 近义词光谱辨析</h3>
      <div class="wc-syn-grid">
        ${(card.synonyms || []).map(syn => `
          <div class="wc-syn-card">
            <div class="wc-syn-word">${escHtml(syn.w)}</div>
            <div class="wc-syn-diff">${escHtml(syn.diff)}</div>
            <div class="wc-syn-col">搭配：<code>${escHtml(syn.col)}</code></div>
          </div>`).join('')}
      </div>
    </section>

    <section class="wc-sec wc-pitfall">
      <h3>⑤ 中式避坑</h3>
      <p class="wc-p">${escHtml(card.pitfall || '')}</p>
    </section>

    <section class="wc-sec">
      <h3>⑥ 场景迁移句</h3>
      ${clip ? `
        <div class="wc-ex-item is-course-clip">
          <div class="wc-ex-top">
            <span class="wc-ex-scene">🎬 本课原声 · ${escHtml(clip.lbl || '')} ${clip.spk ? `· ${escHtml(clip.spk)}` : ''}</span>
            <button type="button" class="wc-clip-play" id="wc-course-clip-btn">▶ 原剧原声</button>
          </div>
          <div class="wc-ex-en">“${escHtml(clip.en)}”</div>
          ${clip.zh ? `<div class="wc-ex-zh">${escHtml(clip.zh)}</div>` : ''}
        </div>` : ''}
      <div class="wc-ex-list">
        ${(card.examples || []).map(ex => `
          <div class="wc-ex-item">
            <span class="wc-ex-scene">${escHtml(ex.scene)}</span>
            <div class="wc-ex-en">${escHtml(ex.en)}</div>
            <div class="wc-ex-zh">${escHtml(ex.zh)}</div>
          </div>`).join('')}
      </div>
    </section>
  `;

  inner.querySelector('#wc-close-btn')?.addEventListener('click', closeWordCardDrawer);
  inner.querySelector('#wc-close-btn')?.focus({ preventScroll: true });
  window.ZjfMotion?.staggerRevealChildren?.(inner, '.wc-sec', Math.round((window.ZjfMotion.dur('drawer') || 270) * 0.48));
  drawerPlayBtn = inner.querySelector('#wc-play-btn');
  drawerSeekEl = inner.querySelector('#wc-seek');
  drawerTimeEl = inner.querySelector('#wc-time');
  drawerSpeedBtn = inner.querySelector('#wc-speed-btn');

  drawerPlayBtn?.addEventListener('click', () => {
    toggleWordPodcast(card.w, audioRel, null, helpers);
  });

  drawerSeekEl?.addEventListener('input', () => {
    if (podcastAudio.src !== audioFullUrl) {
      toggleWordPodcast(card.w, audioRel, null, helpers);
    }
    const targetTime = parseFloat(drawerSeekEl.value);
    if (Number.isFinite(targetTime)) {
      try { podcastAudio.currentTime = targetTime; } catch {}
    }
  });

  drawerSpeedBtn?.addEventListener('click', () => {
    const speeds = [1.0, 1.25, 1.5, 0.85];
    const nextIdx = (speeds.indexOf(podcastSpeed) + 1) % speeds.length;
    podcastSpeed = speeds[nextIdx];
    podcastAudio.playbackRate = podcastSpeed;
    drawerSpeedBtn.textContent = `${podcastSpeed}x`;
  });

  const clipBtn = inner.querySelector('#wc-course-clip-btn');
  if (clipBtn && clip) {
    clipBtn.addEventListener('click', () => {
      const clipUrl = joinBase(cfg.audioBase || '', clip.u);
      toggleDrawerClip(clipBtn, clipUrl, parseFloat(clip.s) || 0, parseFloat(clip.e));
    });
  }

  activePodcastUrl = audioFullUrl;
  syncDrawerPlayerUI();
}
