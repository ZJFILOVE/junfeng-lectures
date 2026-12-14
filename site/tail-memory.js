/* ==========================================================================
 * zhujunfeng.top — Tailscale-Authenticated Personal Reading Memory Client
 * Public visitors: silent 0-error localStorage mode (NXDOMAIN fast-fail cached)
 * Owner on Tailnet: automatic NAS SQLite sync, cross-device paragraph resume,
 *                   permanent read badges, reading duration & private notes.
 * ========================================================================== */
(() => {
  if (window.TailMemory) return;

  const API_BASE = 'https://nas-5600h.tailca2c45.ts.net/memory/v1';
  const PROBE_TIMEOUT_MS = 1100;
  const PROBE_FAIL_TTL_MS = 10 * 60 * 1000;
  const PROBE_FAIL_KEY = 'zjf-mem-probe-fail-v1';
  const QUEUE_KEY = 'zjf-mem-queue-v1';

  const detectSpace = () => {
    const p = location.pathname || '/';
    if (p.startsWith('/daily')) return 'daily';
    if (p.startsWith('/lectures')) return 'lectures';
    if (p.startsWith('/stocks')) return 'stocks';
    if (p.startsWith('/focus')) return 'focus';
    if (p.startsWith('/music')) return 'music';
    return 'blog';
  };

  const SPACE = detectSpace();
  const ITEMS_KEY = `zjf-mem-items-v1:${SPACE}`;
  const SINCE_KEY = `zjf-mem-since-v1:${SPACE}`;
  const MIGRATED_KEY = `zjf-mem-migrated-v1:${SPACE}`;

  const esc = v =>
    String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));

  const readJson = (storage, key, fallback) => {
    try {
      const raw = storage.getItem(key);
      return raw ? (JSON.parse(raw) ?? fallback) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJson = (storage, key, val) => {
    try {
      storage.setItem(key, JSON.stringify(val));
    } catch {}
  };

  const guessClientDevice = () => {
    const ua = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(ua)) return 'tablet';
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone/i.test(ua)) return 'iphone';
    if (/Linux/i.test(ua)) return 'linux';
    if (/Mac/i.test(ua)) return 'mac';
    if (/Win/i.test(ua)) return 'windows';
    return 'web';
  };

  let itemsMap = readJson(localStorage, ITEMS_KEY, {});
  if (!itemsMap || typeof itemsMap !== 'object' || Array.isArray(itemsMap)) {
    itemsMap = {};
  }

  const state = {
    space: SPACE,
    isOwner: false,
    probed: false,
    owner: '',
    device: '',
    clientDevice: guessClientDevice(),
    recentGlobal: [],
    stats: null,
  };

  const listeners = new Set();
  const emitUpdate = (reason = 'sync') => {
    const detail = {
      reason,
      space: SPACE,
      isOwner: state.isOwner,
      device: state.device,
      stats: state.stats,
    };
    listeners.forEach(fn => {
      try { fn(detail); } catch {}
    });
    try {
      window.dispatchEvent(new CustomEvent('tail-memory:update', { detail }));
    } catch {}
  };

  const persistItems = () => {
    // Keep up to 4000 items locally per space so read marks never evict prematurely
    const entries = Object.entries(itemsMap);
    if (entries.length > 4000) {
      entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
      itemsMap = Object.fromEntries(entries.slice(0, 4000));
    }
    writeJson(localStorage, ITEMS_KEY, itemsMap);
  };

  const enqueueMutation = payload => {
    if (!payload || !payload.id) return;
    const sp = payload.space || SPACE;
    const qKey = `${sp}::${payload.id}`;
    const queue = readJson(localStorage, QUEUE_KEY, {});
    const prev = queue[qKey] || { space: sp, id: payload.id };

    const merged = { ...prev, ...payload, space: sp, id: payload.id };
    if (prev.addSec || payload.addSec) {
      merged.addSec = (prev.addSec || 0) + (payload.addSec || 0);
    }
    if (prev.touch || payload.touch) merged.touch = true;
    queue[qKey] = merged;

    const keys = Object.keys(queue);
    if (keys.length > 400) {
      keys
        .sort((a, b) => (queue[a]?.ts || 0) - (queue[b]?.ts || 0))
        .slice(0, keys.length - 400)
        .forEach(k => delete queue[k]);
    }
    writeJson(localStorage, QUEUE_KEY, queue);
  };

  // One-time migration of pre-existing localStorage histories into unified store
  const migrateLegacyLocalData = () => {
    try {
      if (localStorage.getItem(MIGRATED_KEY) === '1') return;
      const now = Date.now();
      let touched = false;

      if (SPACE === 'lectures') {
        const doneMap = readJson(localStorage, 'junfeng-read-done-v1', {});
        const scrollMap = readJson(localStorage, 'junfeng-scroll-pos-v1', {});
        const histList = readJson(localStorage, 'junfeng-lectures-history', []);
        const histMeta = readJson(localStorage, 'jf-lectures-history-meta-v1', {});

        const allIds = new Set([
          ...Object.keys(doneMap || {}),
          ...Object.keys(scrollMap || {}),
          ...(Array.isArray(histList) ? histList : []),
        ]);

        for (const id of allIds) {
          if (!id) continue;
          const sc = scrollMap?.[id];
          const dnTs = doneMap?.[id];
          const meta = histMeta?.[id] || {};
          const ts = Number(sc?.ts || dnTs || now);
          const rec = itemsMap[id] || { id, space: 'lectures', firstTs: ts };
          rec.visited = 1;
          rec.done = dnTs ? 1 : (rec.done || 0);
          if (sc) {
            rec.y = Number(sc.y || 0);
            rec.pct = Number(sc.pct || 0);
            rec.scrollTs = Number(sc.ts || ts);
          }
          if (meta.title) rec.title = meta.title;
          if (meta.courseName) rec.sub = meta.courseName;
          rec.href = `/lectures/#read/${id}`;
          rec.ts = Math.max(rec.ts || 0, ts);
          itemsMap[id] = rec;

          enqueueMutation({
            space: 'lectures',
            id,
            visited: true,
            title: rec.title || '',
            sub: rec.sub || '',
            href: rec.href,
            ...(rec.done ? { done: true } : {}),
            ...(sc ? { y: rec.y, pct: rec.pct } : {}),
            ts: rec.ts,
          });
          touched = true;
        }
      } else if (SPACE === 'daily') {
        const hist = readJson(localStorage, 'daily-read-history', []);
        if (Array.isArray(hist)) {
          hist.forEach((id, idx) => {
            if (!id) return;
            const ts = now - idx * 1000;
            itemsMap[id] = {
              ...(itemsMap[id] || {}),
              id,
              space: 'daily',
              visited: 1,
              href: `/daily/#article/${id}`,
              ts: itemsMap[id]?.ts || ts,
            };
            enqueueMutation({
              space: 'daily',
              id,
              visited: true,
              href: `/daily/#article/${id}`,
              ts: itemsMap[id].ts,
            });
            touched = true;
          });
        }
      } else if (SPACE === 'stocks') {
        const hist = readJson(localStorage, 'stocks-read-history', []);
        if (Array.isArray(hist)) {
          hist.forEach((id, idx) => {
            if (!id) return;
            const ts = now - idx * 1000;
            itemsMap[id] = {
              ...(itemsMap[id] || {}),
              id,
              space: 'stocks',
              visited: 1,
              href: `/stocks/#/segment/${encodeURIComponent(id)}`,
              ts: itemsMap[id]?.ts || ts,
            };
            enqueueMutation({
              space: 'stocks',
              id,
              visited: true,
              href: `/stocks/#/segment/${encodeURIComponent(id)}`,
              ts: itemsMap[id].ts,
            });
            touched = true;
          });
        }
      }

      if (touched) persistItems();
      localStorage.setItem(MIGRATED_KEY, '1');
    } catch {}
  };

  migrateLegacyLocalData();

  let flushTimer = 0;
  let flushing = false;

  const scheduleFlush = (delayMs = 1200) => {
    if (!state.isOwner) return;
    clearTimeout(flushTimer);
    flushTimer = setTimeout(() => {
      flushQueue(false);
    }, delayMs);
  };

  const applyServerItems = serverItems => {
    if (!serverItems || typeof serverItems !== 'object') return false;
    let changed = false;
    for (const raw of Object.values(serverItems)) {
      if (!raw || !raw.id) continue;
      if (raw.space && raw.space !== SPACE) continue;
      const prev = itemsMap[raw.id];
      itemsMap[raw.id] = {
        ...(prev || {}),
        ...raw,
      };
      changed = true;
    }
    if (changed) {
      persistItems();
      mirrorToLegacyStores();
    }
    return changed;
  };

  const mirrorToLegacyStores = () => {
    try {
      if (SPACE === 'lectures') {
        const doneMap = readJson(localStorage, 'junfeng-read-done-v1', {});
        let doneChanged = false;
        for (const [id, it] of Object.entries(itemsMap)) {
          const want = Boolean(it?.done);
          const has = Boolean(doneMap[id]);
          if (want && !has) {
            doneMap[id] = it.ts || Date.now();
            doneChanged = true;
          } else if (!want && has && it?.updatedTs) {
            delete doneMap[id];
            doneChanged = true;
          }
        }
        if (doneChanged) writeJson(localStorage, 'junfeng-read-done-v1', doneMap);
      }
    } catch {}
  };

  const flushQueue = async (keepalive = false) => {
    if (!state.isOwner || (flushing && !keepalive)) return;
    const queue = readJson(localStorage, QUEUE_KEY, {});
    const entries = Object.entries(queue);
    if (!entries.length) return;

    const batch = entries.map(([, v]) => v);
    if (keepalive) {
      // Clear optimistically before pagehide keepalive send
      writeJson(localStorage, QUEUE_KEY, {});
      try {
        fetch(`${API_BASE}/sync`, {
          method: 'POST',
          mode: 'cors',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            'X-Memory-Device': state.clientDevice,
          },
          body: JSON.stringify({
            space: SPACE,
            device: state.clientDevice,
            items: batch,
          }),
        }).catch(() => {});
      } catch {}
      return;
    }

    flushing = true;
    try {
      const resp = await fetch(`${API_BASE}/sync`, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
          'X-Memory-Device': state.clientDevice,
        },
        body: JSON.stringify({
          space: SPACE,
          device: state.clientDevice,
          items: batch,
        }),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (!data?.ok) return;

      // Remove only entries that haven't been mutated again while request was in flight
      const latestQueue = readJson(localStorage, QUEUE_KEY, {});
      for (const [k, sentVal] of entries) {
        if (latestQueue[k] && (latestQueue[k].ts || 0) <= (sentVal.ts || 0)) {
          delete latestQueue[k];
        }
      }
      writeJson(localStorage, QUEUE_KEY, latestQueue);

      if (data.device) state.device = data.device;
      if (data.stats) state.stats = data.stats;
      const changed = applyServerItems(data.items);
      updateTopbarPill();
      if (changed) emitUpdate('sync');
    } catch {
      // Keep items in offline queue for next connection
    } finally {
      flushing = false;
    }
  };

  const bootstrap = async (force = false) => {
    if (!force) {
      const lastFail = Number(sessionStorage.getItem(PROBE_FAIL_KEY) || '0');
      if (lastFail > 0 && Date.now() - lastFail < PROBE_FAIL_TTL_MS) {
        state.probed = true;
        return false;
      }
    }

    const hasLocalCache = Object.keys(itemsMap).length > 0;
    const since = hasLocalCache ? Number(localStorage.getItem(SINCE_KEY) || '0') : 0;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);

    try {
      const resp = await fetch(
        `${API_BASE}/bootstrap?space=${encodeURIComponent(SPACE)}&since=${since}`,
        {
          method: 'GET',
          mode: 'cors',
          signal: ctrl.signal,
          headers: { 'X-Memory-Device': state.clientDevice },
        }
      );
      clearTimeout(timer);
      if (!resp.ok) {
        sessionStorage.setItem(PROBE_FAIL_KEY, String(Date.now()));
        state.probed = true;
        return false;
      }
      const data = await resp.json();
      if (!data?.ok) {
        sessionStorage.setItem(PROBE_FAIL_KEY, String(Date.now()));
        state.probed = true;
        return false;
      }

      sessionStorage.removeItem(PROBE_FAIL_KEY);
      state.isOwner = true;
      state.probed = true;
      state.owner = data.owner || '';
      state.device = data.device || state.clientDevice;
      state.recentGlobal = Array.isArray(data.recentGlobal) ? data.recentGlobal : [];
      state.stats = data.stats || null;

      if (data.serverTs) {
        try { localStorage.setItem(SINCE_KEY, String(data.serverTs)); } catch {}
      }

      applyServerItems(data.items);
      mountOwnerTopbar();
      emitUpdate('bootstrap');

      // Flush any offline pending mutations immediately after bootstrap
      await flushQueue(false);
      return true;
    } catch {
      clearTimeout(timer);
      try { sessionStorage.setItem(PROBE_FAIL_KEY, String(Date.now())); } catch {}
      state.probed = true;
      return false;
    }
  };

  const fetchLatestItem = async id => {
    if (!state.isOwner || !id) return null;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 900);
      const resp = await fetch(
        `${API_BASE}/item?space=${encodeURIComponent(SPACE)}&id=${encodeURIComponent(id)}`,
        {
          method: 'GET',
          mode: 'cors',
          signal: ctrl.signal,
          headers: { 'X-Memory-Device': state.clientDevice },
        }
      );
      clearTimeout(timer);
      if (!resp.ok) return null;
      const data = await resp.json();
      if (data?.ok && data.item) {
        itemsMap[id] = { ...(itemsMap[id] || {}), ...data.item };
        persistItems();
        return itemsMap[id];
      }
    } catch {}
    return null;
  };

  // ==================== Semantic Paragraph Anchor Engine ====================
  const BLOCK_SELECTOR = 'h1, h2, h3, h4, p, pre, blockquote, table, figure, li';

  const getTopOffset = () => {
    const tb = document.getElementById('topbar');
    return (tb ? tb.getBoundingClientRect().height : 56) + 18;
  };

  const computeProseAnchor = proseEl => {
    if (!proseEl) return { anchor: '', ratio: 0 };
    const topLine = getTopOffset();
    const blocks = proseEl.querySelectorAll(BLOCK_SELECTOR);
    if (!blocks.length) return { anchor: '', ratio: 0 };

    let target = null;
    for (let i = 0; i < blocks.length; i++) {
      const r = blocks[i].getBoundingClientRect();
      if (r.height > 0 && r.bottom > topLine + 8) {
        target = blocks[i];
        break;
      }
    }
    if (!target) return { anchor: '', ratio: 0 };

    const rect = target.getBoundingClientRect();
    const ratio = Math.max(
      -0.5,
      Math.min(1.5, (topLine - rect.top) / Math.max(1, rect.height))
    );

    if (target.id) {
      return { anchor: `#${target.id}`, ratio: Number(ratio.toFixed(4)) };
    }
    const tag = target.tagName.toLowerCase();
    const sameTag = proseEl.querySelectorAll(tag);
    let idx = 0;
    for (let i = 0; i < sameTag.length; i++) {
      if (sameTag[i] === target) {
        idx = i;
        break;
      }
    }
    return { anchor: `${tag}:${idx}`, ratio: Number(ratio.toFixed(4)) };
  };

  const scrollToSavedAnchor = (proseEl, saved, smooth = true) => {
    if (!saved) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = !smooth || reduced ? 'auto' : 'smooth';
    const topLine = getTopOffset();

    if (proseEl && saved.anchor) {
      let el = null;
      if (saved.anchor.startsWith('#')) {
        const rawId = saved.anchor.slice(1);
        el = document.getElementById(rawId);
        if (el && !proseEl.contains(el)) el = null;
      } else if (saved.anchor.includes(':')) {
        const [tag, idxStr] = saved.anchor.split(':');
        const idx = parseInt(idxStr, 10);
        if (tag && Number.isFinite(idx) && idx >= 0) {
          const list = proseEl.querySelectorAll(tag);
          if (idx < list.length) el = list[idx];
        }
      }
      if (el) {
        const rect = el.getBoundingClientRect();
        const y = Math.max(
          0,
          window.scrollY + rect.top - topLine + (Number(saved.ratio) || 0) * rect.height
        );
        window.scrollTo({ top: y, behavior });
        return;
      }
    }

    const docEl = document.documentElement;
    const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
    if (saved.pct > 0) {
      window.scrollTo({ top: (saved.pct / 100) * maxScroll, behavior });
    } else if (saved.y > 0) {
      window.scrollTo({ top: saved.y, behavior });
    }
  };

  // ==================== Public State & Mutation Methods ====================
  const upsertLocal = (id, patch, meta = {}) => {
    if (!id) return null;
    const now = Date.now();
    const prev = itemsMap[id] || { id, space: SPACE, visited: 1, firstTs: now, ts: now };
    const next = {
      ...prev,
      visited: 1,
      ...(meta.title ? { title: meta.title } : {}),
      ...(meta.sub ? { sub: meta.sub } : {}),
      ...(meta.href ? { href: meta.href } : {}),
      ...patch,
    };
    itemsMap[id] = next;
    persistItems();
    return next;
  };

  const touch = (id, meta = {}) => {
    if (!id) return;
    const now = Date.now();
    const rec = upsertLocal(id, { ts: now }, meta);
    enqueueMutation({
      space: SPACE,
      id,
      visited: true,
      touch: true,
      title: rec.title || '',
      sub: rec.sub || '',
      href: rec.href || '',
      ts: now,
    });
    scheduleFlush(900);
  };

  let scrollSaveTimer = 0;
  const saveScroll = (id, pos = {}, meta = {}) => {
    if (!id) return;
    clearTimeout(scrollSaveTimer);
    scrollSaveTimer = setTimeout(() => {
      const now = Date.now();
      const y = Math.max(0, Math.round(pos.y ?? window.scrollY));
      const pct = Math.max(0, Math.min(100, Math.round((pos.pct ?? 0) * 10) / 10));
      const anchor = pos.anchor || '';
      const ratio = Number(pos.ratio || 0);
      const rec = upsertLocal(
        id,
        {
          y,
          pct,
          anchor,
          ratio,
          dev: state.device || state.clientDevice,
          scrollTs: now,
          ts: now,
        },
        meta
      );
      enqueueMutation({
        space: SPACE,
        id,
        visited: true,
        title: rec.title || '',
        sub: rec.sub || '',
        href: rec.href || '',
        y,
        pct,
        anchor,
        ratio,
        ts: now,
      });
      scheduleFlush(2400);
    }, 320);
  };

  const markDone = (id, meta = {}) => {
    if (!id) return false;
    const prev = itemsMap[id];
    if (prev?.done) return false;
    const now = Date.now();
    const rec = upsertLocal(id, { done: 1, ts: now }, meta);
    mirrorToLegacyStores();
    enqueueMutation({
      space: SPACE,
      id,
      visited: true,
      done: true,
      title: rec.title || '',
      sub: rec.sub || '',
      href: rec.href || '',
      ts: now,
    });
    scheduleFlush(400);
    emitUpdate('done');
    return true;
  };

  const toggleDone = (id, meta = {}) => {
    if (!id) return false;
    const now = Date.now();
    const nextDone = itemsMap[id]?.done ? 0 : 1;
    const rec = upsertLocal(id, { done: nextDone, ts: now, updatedTs: now }, meta);
    mirrorToLegacyStores();
    enqueueMutation({
      space: SPACE,
      id,
      visited: true,
      done: Boolean(nextDone),
      doneExplicit: true,
      title: rec.title || '',
      sub: rec.sub || '',
      href: rec.href || '',
      ts: now,
    });
    scheduleFlush(250);
    emitUpdate('done');
    return Boolean(nextDone);
  };

  const toggleStar = (id, meta = {}) => {
    if (!id) return false;
    const now = Date.now();
    const nextStar = itemsMap[id]?.star ? 0 : 1;
    const rec = upsertLocal(id, { star: nextStar, updatedTs: now }, meta);
    enqueueMutation({
      space: SPACE,
      id,
      visited: true,
      star: Boolean(nextStar),
      starExplicit: true,
      title: rec.title || '',
      sub: rec.sub || '',
      href: rec.href || '',
      ts: now,
    });
    scheduleFlush(200);
    emitUpdate('star');
    return Boolean(nextStar);
  };

  const saveNote = (id, noteText, meta = {}) => {
    if (!id) return;
    const now = Date.now();
    const clean = String(noteText ?? '').trim();
    const rec = upsertLocal(id, { note: clean, updatedTs: now }, meta);
    enqueueMutation({
      space: SPACE,
      id,
      visited: true,
      note: clean,
      noteExplicit: true,
      title: rec.title || '',
      sub: rec.sub || '',
      href: rec.href || '',
      ts: now,
    });
    scheduleFlush(300);
    emitUpdate('note');
  };

  const addReadSec = (id, sec, meta = {}) => {
    const delta = Math.max(0, Math.round(sec || 0));
    if (!id || delta <= 0) return;
    const now = Date.now();
    const prevSec = Number(itemsMap[id]?.sec || 0);
    const rec = upsertLocal(id, { sec: prevSec + delta, ts: now }, meta);
    enqueueMutation({
      space: SPACE,
      id,
      visited: true,
      addSec: delta,
      title: rec.title || '',
      sub: rec.sub || '',
      href: rec.href || '',
      ts: now,
    });
    scheduleFlush(1500);
  };

  // ==================== Styles & UI Injection ====================
  const injectStyles = () => {
    if (document.getElementById('zjf-tail-memory-css')) return;
    const st = document.createElement('style');
    st.id = 'zjf-tail-memory-css';
    st.textContent = `
      .read-mark {
        display: inline-flex; align-items: center; gap: 4px;
        font-family: var(--mono); font-size: 14px; line-height: 1;
        padding: 4px 8px; border-radius: var(--r-sm, 8px);
        color: var(--muted); background: var(--surface2); border: 1px solid var(--line);
      }
      .read-mark.is-done,
      .read-mark.is-star {
        color: var(--amber); border-color: var(--amber-dim); background: var(--amber-soft);
      }
      .archive-row-meta {
        display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0;
      }
      .tm-top-wrap { position: relative; display: inline-flex; align-items: center; }
      .tm-top-pill {
        display: inline-flex; align-items: center; gap: 8px;
        height: 36px; padding: 0 12px; border-radius: var(--r-sm, 8px);
        border: 1px solid var(--line);
        background: var(--surface);
        color: var(--ink); font-family: var(--mono); font-size: 14px;
        cursor: pointer; transition: border-color .15s, background .15s;
      }
      .tm-top-pill:hover {
        border-color: var(--amber);
        background: var(--amber-soft);
      }
      .tm-dot {
        width: 8px; height: 8px; border-radius: 8px;
        background: var(--amber);
      }
      .tm-popover[hidden] { display: none !important; }
      .tm-popover {
        position: absolute; top: calc(100% + 12px); right: 0; z-index: 1200;
        width: min(400px, calc(100vw - 24px));
        background: var(--surface); border: 1px solid var(--line);
        border-radius: var(--r-md, 12px);
        padding: 20px; font-family: var(--sans);
      }
      .tm-pop-head {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        font-family: var(--mono); font-size: 14px; font-weight: 600; color: var(--amber);
        padding-bottom: 12px;
      }
      .tm-pop-dev { color: var(--muted); font-size: 14px; font-weight: 400; }
      .tm-stats-row {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;
        margin: 12px 0;
      }
      .tm-stat-cell {
        background: var(--surface2);
        border-radius: var(--r-sm, 8px); padding: 8px; text-align: center;
      }
      .tm-stat-cell strong {
        display: block; font-family: var(--mono); font-size: 16px; color: var(--ink-strong, var(--ink));
      }
      .tm-stat-cell span { font-size: 14px; color: var(--muted); }
      .tm-tabs {
        display: flex; gap: 8px; margin-bottom: 12px;
      }
      .tm-tab-btn {
        flex: 1; padding: 8px 12px; font-family: var(--mono); font-size: 14px;
        background: transparent; border: 1px solid var(--line); color: var(--muted);
        border-radius: var(--r-sm, 8px); cursor: pointer;
      }
      .tm-tab-btn.active {
        color: var(--amber); border-color: var(--amber-dim); background: var(--amber-soft);
      }
      .tm-trail-list {
        display: flex; flex-direction: column; gap: 8px;
        max-height: 280px; overflow-y: auto;
      }
      .tm-trail-item {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 12px; border-radius: var(--r-sm, 8px);
        background: var(--surface2); border: 1px solid transparent;
        text-decoration: none; color: var(--ink); transition: border-color .14s;
      }
      .tm-trail-item:hover { border-color: var(--amber-dim); }
      .tm-trail-main { min-width: 0; flex: 1; }
      .tm-trail-title {
        font-size: 14px; font-weight: 500; white-space: nowrap;
        overflow: hidden; text-overflow: ellipsis; color: var(--ink-strong, var(--ink));
      }
      .tm-trail-sub {
        font-family: var(--mono); font-size: 14px; color: var(--muted);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 4px;
      }
      .tm-trail-badge {
        font-family: var(--mono); font-size: 14px; color: var(--amber);
        flex-shrink: 0; padding: 4px 8px; border-radius: 8px; background: var(--amber-soft);
      }
      .tm-note-box[hidden] { display: none !important; }
      .tm-note-box {
        margin: 16px 0 24px; padding: 16px 20px;
        background: var(--surface); border: 1px solid var(--amber-dim);
        border-radius: var(--r-md, 12px);
      }
      .tm-note-head {
        display: flex; align-items: center; justify-content: space-between;
        font-family: var(--mono); font-size: 14px; color: var(--amber); margin-bottom: 12px;
      }
      .tm-note-area {
        width: 100%; min-height: 80px; resize: vertical;
        background: var(--bg); color: var(--ink); border: 1px solid var(--line);
        border-radius: var(--r-sm, 8px); padding: 12px;
        font-family: var(--sans); font-size: 14px; line-height: 1.6;
      }
      .tm-note-area:focus { outline: none; border-color: var(--amber); }
      .tm-note-actions {
        display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px;
      }
      .resume-scroll-pill {
        position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%);
        z-index: 950; display: inline-flex; align-items: center; gap: 12px;
        padding: 8px 16px; border-radius: 20px;
        background: var(--surface); border: 1px solid var(--amber-dim);
        font-family: var(--mono); font-size: 14px; color: var(--ink);
        max-width: calc(100vw - 24px); white-space: nowrap;
      }
      .resume-scroll-pill .resume-go {
        border: 1px solid var(--amber-dim); background: var(--amber-soft);
        color: var(--amber); border-radius: 16px; padding: 4px 12px;
        font-family: var(--mono); font-size: 14px; cursor: pointer;
      }
      .resume-scroll-pill .resume-go:hover { background: var(--amber); color: #111; }
      .resume-scroll-pill .resume-x {
        display: inline-flex; align-items: center; justify-content: center;
        border: 0; background: transparent; color: var(--muted);
        cursor: pointer; padding: 0; width: 24px; height: 24px;
      }
      @media (max-width: 720px) {
        .tm-top-label { display: none; }
        .tm-popover { right: -36px; }
      }
    `;
    document.head.appendChild(st);
  };

  let topbarWrap = null;
  let activePopTab = 'global';

  const fmtDuration = sec => {
    const s = Number(sec || 0);
    if (s < 60) return `${s}s`;
    const m = Math.round(s / 60);
    if (m < 60) return `${m}m`;
    return `${(s / 3600).toFixed(1)}h`;
  };

  const renderPopoverBody = () => {
    if (!topbarWrap) return;
    const pop = topbarWrap.querySelector('.tm-popover');
    if (!pop || pop.hidden) return;

    const st = state.stats || {};
    const starredLocal = Object.values(itemsMap)
      .filter(x => x && (x.star || x.note))
      .sort((a, b) => (b.updatedTs || b.ts || 0) - (a.updatedTs || a.ts || 0));

    const list = activePopTab === 'starred'
      ? starredLocal
      : (state.recentGlobal.length
          ? state.recentGlobal
          : Object.values(itemsMap).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 12));

    const listHtml = list.length
      ? list.map(it => {
          const sp = it.space || SPACE;
          const href = it.href || '#';
          const statusTxt = it.done ? '已读' : (it.pct > 2 ? `${Math.round(it.pct)}%` : 'read');
          const devTxt = it.dev ? ` · ${it.dev}` : '';
          const starTxt = it.star ? '[藏] ' : (it.note ? '[记] ' : '');
          return `<a class="tm-trail-item" href="${esc(href)}">
            <div class="tm-trail-main">
              <div class="tm-trail-title">${starTxt}${esc(it.title || it.id)}</div>
              <div class="tm-trail-sub">[${esc(sp)}] ${esc(it.sub || '')}${esc(devTxt)}</div>
            </div>
            <span class="tm-trail-badge">${esc(statusTxt)}</span>
          </a>`;
        }).join('')
      : `<div style="padding:16px;text-align:center;color:var(--muted);font-size:12px;">暂无记录</div>`;

    pop.innerHTML = `
      <div class="tm-pop-head">
        <span>阅读轨迹</span>
        <span class="tm-pop-dev">${esc(state.device || 'tailnet')}</span>
      </div>
      <div class="tm-stats-row">
        <div class="tm-stat-cell"><strong>${st.totalVisited ?? Object.keys(itemsMap).length}</strong><span>全站已读</span></div>
        <div class="tm-stat-cell"><strong>${st.totalDone ?? 0}</strong><span>已学完</span></div>
        <div class="tm-stat-cell"><strong>${st.totalStarred ?? starredLocal.length}</strong><span>收藏/笔记</span></div>
        <div class="tm-stat-cell"><strong>${fmtDuration(st.todaySec || 0)}</strong><span>今日专注</span></div>
      </div>
      <div class="tm-tabs">
        <button type="button" class="tm-tab-btn ${activePopTab === 'global' ? 'active' : ''}" data-tm-tab="global">跨站最近轨迹</button>
        <button type="button" class="tm-tab-btn ${activePopTab === 'starred' ? 'active' : ''}" data-tm-tab="starred">本栏收藏与笔记 (${starredLocal.length})</button>
      </div>
      <div class="tm-trail-list">${listHtml}</div>
    `;

    pop.querySelectorAll('[data-tm-tab]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        activePopTab = btn.dataset.tmTab;
        renderPopoverBody();
      };
    });
    pop.querySelectorAll('.tm-trail-item').forEach(a => {
      a.onclick = () => { pop.hidden = true; };
    });
  };

  const updateTopbarPill = () => {
    if (!topbarWrap) return;
    const lbl = topbarWrap.querySelector('.tm-top-label');
    if (lbl) lbl.textContent = state.device || 'tail';
  };

  const mountOwnerTopbar = () => {
    if (!state.isOwner) return;
    injectStyles();
    if (topbarWrap && topbarWrap.isConnected) {
      updateTopbarPill();
      return;
    }
    const right = document.querySelector('.topbar-right');
    if (!right) return;

    topbarWrap = document.createElement('div');
    topbarWrap.className = 'tm-top-wrap';
    topbarWrap.innerHTML = `
      <button type="button" class="tm-top-pill" aria-label="Tailscale 个人记忆库" title="Tailscale 个人记忆库已连接 (nas-5600h)">
        <span class="tm-dot" aria-hidden="true"></span>
        <span class="tm-top-label">${esc(state.device || 'tail')}</span>
      </button>
      <div class="tm-popover" hidden role="dialog" aria-label="Tailscale 个人记忆面板"></div>
    `;

    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn && themeBtn.parentElement === right) {
      right.insertBefore(topbarWrap, themeBtn);
    } else {
      right.appendChild(topbarWrap);
    }

    const pillBtn = topbarWrap.querySelector('.tm-top-pill');
    const pop = topbarWrap.querySelector('.tm-popover');
    pillBtn.onclick = async e => {
      e.stopPropagation();
      const willOpen = pop.hidden;
      pop.hidden = !willOpen;
      if (willOpen) {
        renderPopoverBody();
        await bootstrap(true);
        renderPopoverBody();
      }
    };

    document.addEventListener('click', e => {
      if (pop && !pop.hidden && !topbarWrap.contains(e.target)) {
        pop.hidden = true;
      }
    });
  };

  // ==================== Unified Reader Binder ====================
  let activeReaderCleanup = null;

  const bindReader = opts => {
    if (activeReaderCleanup) {
      activeReaderCleanup();
      activeReaderCleanup = null;
    }
    const {
      id,
      title = '',
      sub = '',
      href = location.pathname + location.hash,
      proseEl = document.getElementById('prose'),
      toolsEl = document.querySelector('.reader-tools, .reader-controls'),
      manageDoneBtn = true,
      manageResumePill = true,
      autoDonePct = 85,
      onDoneChange = null,
    } = opts || {};

    if (!id || !proseEl) return () => {};
    injectStyles();

    const meta = { title, sub, href };
    const preOpenSaved = itemsMap[id] ? { ...itemsMap[id] } : null;
    touch(id, meta);

    let unmounted = false;
    let doneBtn = null;
    let starBtn = null;
    let noteBtn = null;
    let noteBox = null;

    const syncControlStates = () => {
      const cur = itemsMap[id] || {};
      if (doneBtn) {
        const dn = Boolean(cur.done);
        doneBtn.classList.toggle('active', dn);
        doneBtn.setAttribute('aria-pressed', String(dn));
        doneBtn.innerHTML = dn ? '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path d="M21.5303 5.46967C21.8232 5.76256 21.8232 6.23744 21.5303 6.53033L9.53033 18.5303C9.23744 18.8232 8.76256 18.8232 8.46967 18.5303L2.46967 12.5303C2.17678 12.2374 2.17678 11.7626 2.46967 11.4697C2.76256 11.1768 3.23744 11.1768 3.53033 11.4697L9 16.9393L20.4697 5.46967C20.7626 5.17678 21.2374 5.17678 21.5303 5.46967Z"/> </g></svg></span><span>已读</span>' : '<span>标记已读</span>';
      }
      if (starBtn) {
        const st = Boolean(cur.star);
        starBtn.classList.toggle('active', st);
        starBtn.innerHTML = st ? '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M11.292 3.30809C10.8982 3.82224 10.4538 4.61551 9.80827 5.77355L9.48057 6.36141C9.46082 6.39684 9.44132 6.43194 9.42201 6.4667C9.12127 7.0079 8.86745 7.46469 8.45844 7.77518C8.04503 8.08901 7.54106 8.20227 6.95535 8.3339C6.91771 8.34235 6.87973 8.35089 6.84141 8.35956L6.20506 8.50354C4.94974 8.78757 4.09576 8.98299 3.51082 9.21351C2.94002 9.43845 2.81953 9.62275 2.77361 9.77044C2.72514 9.9263 2.7237 10.1647 3.06494 10.7068C3.41129 11.257 3.99558 11.9432 4.85011 12.9425L5.28393 13.4498C5.30914 13.4793 5.33413 13.5084 5.35886 13.5373C5.76188 14.0074 6.09791 14.3993 6.25205 14.895C6.40526 15.3877 6.35448 15.9054 6.29291 16.5331C6.28913 16.5716 6.28532 16.6105 6.2815 16.6499L6.21591 17.3267C6.08682 18.6589 5.99978 19.5762 6.02922 20.2369C6.05859 20.8965 6.1979 21.0788 6.30865 21.1628C6.40716 21.2376 6.58925 21.3204 7.18248 21.1504C7.78535 20.9777 8.58659 20.6111 9.76202 20.0699L10.3578 19.7956C10.3945 19.7787 10.4309 19.7619 10.4669 19.7452C11.0117 19.4934 11.4843 19.2748 12 19.2748C12.5157 19.2748 12.9883 19.4934 13.5331 19.7452C13.5692 19.7619 13.6055 19.7787 13.6422 19.7956L14.238 20.0699C15.4134 20.6111 16.2147 20.9777 16.8176 21.1504C17.4108 21.3204 17.5929 21.2376 17.6914 21.1628C17.8021 21.0788 17.9414 20.8965 17.9708 20.2369C18.0002 19.5762 17.9132 18.6589 17.7841 17.3267L17.7185 16.6499C17.7147 16.6105 17.7109 16.5716 17.7071 16.5331C17.6456 15.9054 17.5948 15.3877 17.748 14.895C17.9021 14.3993 18.2382 14.0074 18.6412 13.5372C18.6659 13.5084 18.6909 13.4793 18.7161 13.4498L19.1499 12.9425C20.0044 11.9432 20.5887 11.257 20.9351 10.7068C21.2763 10.1647 21.2749 9.9263 21.2264 9.77044C21.1805 9.62275 21.06 9.43845 20.4892 9.21351C19.9043 8.98299 19.0503 8.78757 17.795 8.50354L17.1586 8.35956C17.1203 8.35089 17.0823 8.34235 17.0447 8.33389C16.459 8.20227 15.955 8.08901 15.5416 7.77518C15.1326 7.46469 14.8788 7.0079 14.578 6.4667C14.5587 6.43194 14.5392 6.39684 14.5195 6.36141L14.1918 5.77355C13.5462 4.61551 13.1018 3.82224 12.7081 3.30809C12.3147 2.79443 12.1138 2.75 12 2.75C11.8863 2.75 11.6853 2.79443 11.292 3.30809ZM10.1011 2.3961C10.5777 1.77363 11.1669 1.25 12 1.25C12.8331 1.25 13.4223 1.77363 13.899 2.3961C14.3674 3.00773 14.864 3.89876 15.471 4.98776L15.8296 5.63106C16.2222 6.33523 16.3226 6.48482 16.4486 6.58044C16.5698 6.67247 16.7262 6.7238 17.4896 6.89654L18.1897 7.05492C19.3653 7.32088 20.3338 7.53999 21.0392 7.81796C21.7714 8.10651 22.4121 8.5318 22.6588 9.32502C22.9029 10.1101 22.6285 10.8323 22.2045 11.5059C21.7925 12.1604 21.1344 12.9298 20.3306 13.8698L19.8561 14.4247C19.3391 15.0292 19.2311 15.1772 19.1803 15.3404C19.1286 15.5069 19.1334 15.6992 19.2115 16.5052L19.2831 17.2433C19.4048 18.4994 19.5041 19.5236 19.4693 20.3037C19.434 21.0977 19.2536 21.8601 18.5984 22.3576C17.9308 22.8643 17.1542 22.8072 16.4044 22.5924C15.6774 22.3841 14.7711 21.9667 13.6705 21.46L13.0149 21.1581C12.2975 20.8278 12.1439 20.7748 12 20.7748C11.8561 20.7748 11.7025 20.8278 10.9852 21.1581L10.3295 21.46C9.22898 21.9667 8.32265 22.3841 7.59565 22.5924C6.84587 22.8072 6.0692 22.8643 5.40168 22.3576C4.7464 21.8601 4.56607 21.0977 4.5307 20.3037C4.49595 19.5236 4.59523 18.4993 4.71697 17.2433L4.7885 16.5052C4.8666 15.6992 4.87147 15.5069 4.81971 15.3404C4.76894 15.1772 4.66094 15.0292 4.14393 14.4247L3.66945 13.8698C2.8656 12.9299 2.20753 12.1604 1.79553 11.5059C1.37149 10.8323 1.09714 10.1101 1.34127 9.32502C1.58794 8.5318 2.22867 8.10651 2.96086 7.81796C3.66622 7.53999 4.63474 7.32088 5.81038 7.05492L5.87404 7.04052L6.51039 6.89654C7.27382 6.72381 7.43023 6.67247 7.55148 6.58044C7.67743 6.48482 7.77785 6.33523 8.17039 5.63106L8.52899 4.98775C9.13601 3.89876 9.63268 3.00773 10.1011 2.3961Z"/> </g></svg></span><span>已藏</span>' : '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M11.292 3.30809C10.8982 3.82224 10.4538 4.61551 9.80827 5.77355L9.48057 6.36141C9.46082 6.39684 9.44132 6.43194 9.42201 6.4667C9.12127 7.0079 8.86745 7.46469 8.45844 7.77518C8.04503 8.08901 7.54106 8.20227 6.95535 8.3339C6.91771 8.34235 6.87973 8.35089 6.84141 8.35956L6.20506 8.50354C4.94974 8.78757 4.09576 8.98299 3.51082 9.21351C2.94002 9.43845 2.81953 9.62275 2.77361 9.77044C2.72514 9.9263 2.7237 10.1647 3.06494 10.7068C3.41129 11.257 3.99558 11.9432 4.85011 12.9425L5.28393 13.4498C5.30914 13.4793 5.33413 13.5084 5.35886 13.5373C5.76188 14.0074 6.09791 14.3993 6.25205 14.895C6.40526 15.3877 6.35448 15.9054 6.29291 16.5331C6.28913 16.5716 6.28532 16.6105 6.2815 16.6499L6.21591 17.3267C6.08682 18.6589 5.99978 19.5762 6.02922 20.2369C6.05859 20.8965 6.1979 21.0788 6.30865 21.1628C6.40716 21.2376 6.58925 21.3204 7.18248 21.1504C7.78535 20.9777 8.58659 20.6111 9.76202 20.0699L10.3578 19.7956C10.3945 19.7787 10.4309 19.7619 10.4669 19.7452C11.0117 19.4934 11.4843 19.2748 12 19.2748C12.5157 19.2748 12.9883 19.4934 13.5331 19.7452C13.5692 19.7619 13.6055 19.7787 13.6422 19.7956L14.238 20.0699C15.4134 20.6111 16.2147 20.9777 16.8176 21.1504C17.4108 21.3204 17.5929 21.2376 17.6914 21.1628C17.8021 21.0788 17.9414 20.8965 17.9708 20.2369C18.0002 19.5762 17.9132 18.6589 17.7841 17.3267L17.7185 16.6499C17.7147 16.6105 17.7109 16.5716 17.7071 16.5331C17.6456 15.9054 17.5948 15.3877 17.748 14.895C17.9021 14.3993 18.2382 14.0074 18.6412 13.5372C18.6659 13.5084 18.6909 13.4793 18.7161 13.4498L19.1499 12.9425C20.0044 11.9432 20.5887 11.257 20.9351 10.7068C21.2763 10.1647 21.2749 9.9263 21.2264 9.77044C21.1805 9.62275 21.06 9.43845 20.4892 9.21351C19.9043 8.98299 19.0503 8.78757 17.795 8.50354L17.1586 8.35956C17.1203 8.35089 17.0823 8.34235 17.0447 8.33389C16.459 8.20227 15.955 8.08901 15.5416 7.77518C15.1326 7.46469 14.8788 7.0079 14.578 6.4667C14.5587 6.43194 14.5392 6.39684 14.5195 6.36141L14.1918 5.77355C13.5462 4.61551 13.1018 3.82224 12.7081 3.30809C12.3147 2.79443 12.1138 2.75 12 2.75C11.8863 2.75 11.6853 2.79443 11.292 3.30809ZM10.1011 2.3961C10.5777 1.77363 11.1669 1.25 12 1.25C12.8331 1.25 13.4223 1.77363 13.899 2.3961C14.3674 3.00773 14.864 3.89876 15.471 4.98776L15.8296 5.63106C16.2222 6.33523 16.3226 6.48482 16.4486 6.58044C16.5698 6.67247 16.7262 6.7238 17.4896 6.89654L18.1897 7.05492C19.3653 7.32088 20.3338 7.53999 21.0392 7.81796C21.7714 8.10651 22.4121 8.5318 22.6588 9.32502C22.9029 10.1101 22.6285 10.8323 22.2045 11.5059C21.7925 12.1604 21.1344 12.9298 20.3306 13.8698L19.8561 14.4247C19.3391 15.0292 19.2311 15.1772 19.1803 15.3404C19.1286 15.5069 19.1334 15.6992 19.2115 16.5052L19.2831 17.2433C19.4048 18.4994 19.5041 19.5236 19.4693 20.3037C19.434 21.0977 19.2536 21.8601 18.5984 22.3576C17.9308 22.8643 17.1542 22.8072 16.4044 22.5924C15.6774 22.3841 14.7711 21.9667 13.6705 21.46L13.0149 21.1581C12.2975 20.8278 12.1439 20.7748 12 20.7748C11.8561 20.7748 11.7025 20.8278 10.9852 21.1581L10.3295 21.46C9.22898 21.9667 8.32265 22.3841 7.59565 22.5924C6.84587 22.8072 6.0692 22.8643 5.40168 22.3576C4.7464 21.8601 4.56607 21.0977 4.5307 20.3037C4.49595 19.5236 4.59523 18.4993 4.71697 17.2433L4.7885 16.5052C4.8666 15.6992 4.87147 15.5069 4.81971 15.3404C4.76894 15.1772 4.66094 15.0292 4.14393 14.4247L3.66945 13.8698C2.8656 12.9299 2.20753 12.1604 1.79553 11.5059C1.37149 10.8323 1.09714 10.1101 1.34127 9.32502C1.58794 8.5318 2.22867 8.10651 2.96086 7.81796C3.66622 7.53999 4.63474 7.32088 5.81038 7.05492L5.87404 7.04052L6.51039 6.89654C7.27382 6.72381 7.43023 6.67247 7.55148 6.58044C7.67743 6.48482 7.77785 6.33523 8.17039 5.63106L8.52899 4.98775C9.13601 3.89876 9.63268 3.00773 10.1011 2.3961Z"/> </g></svg></span><span>收藏</span>';
      }
      if (noteBtn) {
        const hasNote = Boolean(cur.note);
        noteBtn.classList.toggle('active', hasNote);
        noteBtn.innerHTML = hasNote ? '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"> <path d="M11 2H9C4 2 2 4 2 9V15C2 20 4 22 9 22H15C20 22 22 20 22 15V13"/> <path d="M16.04 3.02001L8.16 10.9C7.86 11.2 7.56 11.79 7.5 12.22L7.07 15.23C6.91 16.32 7.68 17.08 8.77 16.93L11.78 16.5C12.2 16.44 12.79 16.14 13.1 15.84L20.98 7.96001C22.34 6.60001 22.98 5.02001 20.98 3.02001C18.98 1.02001 17.4 1.66001 16.04 3.02001Z" stroke-miterlimit="10"/> <path d="M14.91 4.1499C15.58 6.5399 17.45 8.4099 19.85 9.0899" stroke-miterlimit="10"/> </g></svg></span><span>笔记</span>' : '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"> <path d="M11 2H9C4 2 2 4 2 9V15C2 20 4 22 9 22H15C20 22 22 20 22 15V13"/> <path d="M16.04 3.02001L8.16 10.9C7.86 11.2 7.56 11.79 7.5 12.22L7.07 15.23C6.91 16.32 7.68 17.08 8.77 16.93L11.78 16.5C12.2 16.44 12.79 16.14 13.1 15.84L20.98 7.96001C22.34 6.60001 22.98 5.02001 20.98 3.02001C18.98 1.02001 17.4 1.66001 16.04 3.02001Z" stroke-miterlimit="10"/> <path d="M14.91 4.1499C15.58 6.5399 17.45 8.4099 19.85 9.0899" stroke-miterlimit="10"/> </g></svg></span><span>随手记</span>';
      }
    };

    if (toolsEl && manageDoneBtn && !toolsEl.querySelector('#btn-done, [data-tm-done]')) {
      doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'reader-btn';
      doneBtn.dataset.tmDone = '1';
      doneBtn.title = '标记本文阅读完成';
      doneBtn.onclick = () => {
        const next = toggleDone(id, meta);
        syncControlStates();
        if (onDoneChange) onDoneChange(next);
      };
      toolsEl.insertBefore(doneBtn, toolsEl.firstChild);
    }

    const ensureNoteBox = (openEditor = false) => {
      const cur = itemsMap[id] || {};
      if (!state.isOwner) return;
      if (!noteBox) {
        noteBox = document.createElement('div');
        noteBox.className = 'tm-note-box';
        noteBox.hidden = true;
        proseEl.parentNode.insertBefore(noteBox, proseEl);
      }
      if (!openEditor && !cur.note) {
        noteBox.hidden = true;
        return;
      }
      noteBox.hidden = false;
      noteBox.innerHTML = `
        <div class="tm-note-head">
          <span>个人笔记</span>
          <span id="tm-note-status">${cur.note ? 'saved in nas-5600h' : 'draft'}</span>
        </div>
        <textarea class="tm-note-area" placeholder="记录这篇内容的个人思考、待办或批注（自动同步到 NAS SQLite）…">${esc(cur.note || '')}</textarea>
        <div class="tm-note-actions">
          <button type="button" class="reader-btn" data-note-close>收起</button>
          <button type="button" class="reader-btn active" data-note-save>保存笔记</button>
        </div>
      `;
      const area = noteBox.querySelector('.tm-note-area');
      const stEl = noteBox.querySelector('#tm-note-status');
      noteBox.querySelector('[data-note-save]').onclick = () => {
        saveNote(id, area.value, meta);
        if (stEl) stEl.textContent = 'saved';
        syncControlStates();
        if (!area.value.trim()) noteBox.hidden = true;
      };
      noteBox.querySelector('[data-note-close]').onclick = () => {
        if (!area.value.trim()) {
          saveNote(id, '', meta);
          noteBox.hidden = true;
          syncControlStates();
        } else {
          noteBox.hidden = true;
        }
      };
      if (openEditor) area.focus();
    };

    const mountOwnerControls = () => {
      if (!state.isOwner || unmounted || !toolsEl) return;
      if (!starBtn && !toolsEl.querySelector('[data-tm-star]')) {
        starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'reader-btn';
        starBtn.dataset.tmStar = '1';
        starBtn.title = '收藏到 NAS 个人记忆库';
        starBtn.onclick = () => {
          toggleStar(id, meta);
          syncControlStates();
        };
        toolsEl.insertBefore(starBtn, doneBtn ? doneBtn.nextSibling : toolsEl.firstChild);
      }
      if (!noteBtn && !toolsEl.querySelector('[data-tm-note]')) {
        noteBtn = document.createElement('button');
        noteBtn.type = 'button';
        noteBtn.className = 'reader-btn';
        noteBtn.dataset.tmNote = '1';
        noteBtn.title = '添加仅自己可见的私人随手记';
        noteBtn.onclick = () => {
          if (noteBox && !noteBox.hidden) {
            noteBox.hidden = true;
          } else {
            ensureNoteBox(true);
          }
        };
        toolsEl.insertBefore(noteBtn, starBtn ? starBtn.nextSibling : toolsEl.firstChild);
      }
      syncControlStates();
      if (itemsMap[id]?.note) ensureNoteBox(false);
    };

    syncControlStates();
    mountOwnerControls();

    const unsubOwner = onUpdate(() => {
      if (unmounted) return;
      mountOwnerControls();
      syncControlStates();
    });

    // Resume reading pill (supports cross-device paragraph anchor)
    let pillEl = null;
    let pillShown = false;
    const maybeShowResumePill = candidate => {
      if (!manageResumePill || unmounted || pillShown || !candidate) return;
      if (window.scrollY > 200) return;
      const pct = Number(candidate.pct || 0);
      const y = Number(candidate.y || 0);
      if (pct < 4 || pct > 95 || (y <= 160 && !candidate.anchor)) return;

      pillShown = true;
      document.querySelectorAll('.resume-scroll-pill').forEach(el => el.remove());
      pillEl = document.createElement('div');
      pillEl.className = 'resume-scroll-pill';
      const fromOtherDev =
        state.isOwner &&
        candidate.dev &&
        state.device &&
        candidate.dev !== state.device;
      const label = fromOtherDev
        ? `上次在 ${candidate.dev} 读到 ${Math.round(pct)}%`
        : `上次读到 ${Math.round(pct)}%`;

      pillEl.innerHTML = `<span>${esc(label)}</span><button type="button" class="resume-go">继续阅读</button><button type="button" class="resume-x" aria-label="忽略"><span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path d="M18.4697 19.5303C18.7626 19.8232 19.2374 19.8232 19.5303 19.5303C19.8232 19.2374 19.8232 18.7626 19.5303 18.4697L13.0607 12L19.5303 5.53033C19.8232 5.23744 19.8232 4.76256 19.5303 4.46967C19.2374 4.17678 18.7626 4.17678 18.4697 4.46967L12 10.9393L5.53033 4.46967C5.23744 4.17678 4.76256 4.17678 4.46967 4.46967C4.17678 4.76256 4.17678 5.23744 4.46967 5.53033L10.9393 12L4.46967 18.4697C4.17678 18.7626 4.17678 19.2374 4.46967 19.5303C4.76256 19.8232 5.23744 19.8232 5.53033 19.5303L12 13.0607L18.4697 19.5303Z"/> </g></svg></span></button>`;
      (document.getElementById('main') || document.body).appendChild(pillEl);

      const dismiss = () => {
        if (pillEl) {
          pillEl.remove();
          pillEl = null;
        }
      };
      pillEl.querySelector('.resume-go').onclick = () => {
        scrollToSavedAnchor(proseEl, candidate, true);
        dismiss();
      };
      pillEl.querySelector('.resume-x').onclick = dismiss;
      setTimeout(() => {
        if (pillEl && pillEl.isConnected) dismiss();
      }, 10000);
    };

    if (preOpenSaved) {
      requestAnimationFrame(() => maybeShowResumePill(preOpenSaved));
    }
    // Check NAS for fresher progress from another device
    const checkRemoteResume = async () => {
      const fresh = await fetchLatestItem(id);
      if (unmounted || !fresh) return;
      syncControlStates();
      if (fresh.note) ensureNoteBox(false);
      if (!pillShown && (!preOpenSaved || (fresh.scrollTs || 0) > (preOpenSaved.scrollTs || 0))) {
        maybeShowResumePill(fresh);
      }
    };
    if (state.isOwner) {
      checkRemoteResume();
    } else {
      const unsubBoot = onUpdate(ev => {
        if (ev.reason === 'bootstrap') {
          unsubBoot();
          checkRemoteResume();
        }
      });
    }

    // Scroll tracking + active reading duration counter
    let scrollRaf = 0;
    let lastActiveTs = Date.now();
    let pendingSec = 0;

    const markActivity = () => {
      lastActiveTs = Date.now();
    };

    const onScroll = () => {
      markActivity();
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        if (unmounted) return;
        const docEl = document.documentElement;
        const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
        const curY = window.scrollY;
        const pct = Math.min(100, Math.max(0, (curY / maxScroll) * 100));
        const { anchor, ratio } = computeProseAnchor(proseEl);
        saveScroll(id, { y: curY, pct, anchor, ratio }, meta);

        if (autoDonePct > 0 && pct >= autoDonePct && maxScroll > 240) {
          if (markDone(id, meta)) {
            syncControlStates();
            if (onDoneChange) onDoneChange(true);
          }
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerdown', markActivity, { passive: true });
    window.addEventListener('keydown', markActivity, { passive: true });

    const flushSecNow = () => {
      if (pendingSec >= 3) {
        const delta = pendingSec;
        pendingSec = 0;
        addReadSec(id, delta, meta);
      }
    };

    const secTimer = setInterval(() => {
      if (document.hidden || unmounted) return;
      if (Date.now() - lastActiveTs <= 90_000) {
        pendingSec += 5;
        if (pendingSec >= 30) flushSecNow();
      }
    }, 5000);

    const onVisChange = () => {
      if (document.hidden) {
        flushSecNow();
        flushQueue(true);
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    const cleanup = () => {
      if (unmounted) return;
      unmounted = true;
      unsubOwner();
      clearInterval(secTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', markActivity);
      window.removeEventListener('keydown', markActivity);
      document.removeEventListener('visibilitychange', onVisChange);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      if (pillEl) pillEl.remove();
      flushSecNow();
    };

    activeReaderCleanup = cleanup;
    return cleanup;
  };

  const onUpdate = fn => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  window.addEventListener('pagehide', () => {
    flushQueue(true);
  });

  const api = {
    get space() { return SPACE; },
    get isOwner() { return state.isOwner; },
    get device() { return state.device || state.clientDevice; },
    get stats() { return state.stats; },
    bootstrap,
    fetchLatestItem,
    onUpdate,
    getItem: id => itemsMap[id] || null,
    isVisited: id => Boolean(itemsMap[id]?.visited || itemsMap[id]?.done || itemsMap[id]?.pct > 2),
    isDone: id => Boolean(itemsMap[id]?.done),
    isStarred: id => Boolean(itemsMap[id]?.star),
    renderBadgeHtml: id => {
      const it = itemsMap[id];
      if (!it || (!it.visited && !it.done && !(it.pct > 2))) return '';
      const star = it.star ? '★ ' : '';
      if (it.done) return `<span class="read-mark is-done">${star}✓ 已读</span>`;
      if (it.pct >= 5) return `<span class="read-mark">${star}读至 ${Math.round(it.pct)}%</span>`;
      return `<span class="read-mark">${star}read</span>`;
    },
    getRecentIds: (limit = 24) =>
      Object.values(itemsMap)
        .filter(x => x && x.visited)
        .sort((a, b) => (b.ts || 0) - (a.ts || 0))
        .slice(0, limit)
        .map(x => x.id),
    getRecentItems: (limit = 12) =>
      Object.values(itemsMap)
        .filter(x => x && x.visited)
        .sort((a, b) => (b.ts || 0) - (a.ts || 0))
        .slice(0, limit),
    getGlobalRecent: (limit = 10) => state.recentGlobal.slice(0, limit),
    touch,
    saveScroll,
    markDone,
    toggleDone,
    toggleStar,
    saveNote,
    addReadSec,
    computeProseAnchor,
    scrollToSavedAnchor,
    bindReader,
  };

  window.TailMemory = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      injectStyles();
      bootstrap(false);
    });
  } else {
    injectStyles();
    bootstrap(false);
  }
})();
