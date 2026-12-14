// Per-chapter reading scroll position & completion tracking (backed by TailMemory + localStorage)
const SCROLL_KEY = 'junfeng-scroll-pos-v1';
const DONE_KEY = 'junfeng-read-done-v1';
const MAX_SCROLL_ENTRIES = 200;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) || fallback) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

let saveTimer = 0;
export function saveScrollProgress(docId, y, pct, meta = {}) {
  if (!docId) return;
  const tm = window.TailMemory;
  if (tm) {
    const proseEl = document.getElementById('prose');
    const { anchor, ratio } = tm.computeProseAnchor ? tm.computeProseAnchor(proseEl) : { anchor: '', ratio: 0 };
    tm.saveScroll(docId, { y, pct, anchor, ratio }, { href: `/lectures/#read/${docId}`, ...meta });
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const map = readJson(SCROLL_KEY, {});
    map[docId] = { y: Math.round(y), pct: Math.round(pct * 10) / 10, ts: Date.now() };
    const entries = Object.entries(map);
    if (entries.length > MAX_SCROLL_ENTRIES) {
      entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
      writeJson(SCROLL_KEY, Object.fromEntries(entries.slice(0, MAX_SCROLL_ENTRIES)));
    } else {
      writeJson(SCROLL_KEY, map);
    }
  }, 350);
}

export function getSavedScrollProgress(docId) {
  if (!docId) return null;
  const tmItem = window.TailMemory?.getItem?.(docId);
  const map = readJson(SCROLL_KEY, {});
  const localItem = map[docId] || null;
  if (tmItem && (tmItem.pct > 0 || tmItem.y > 0 || tmItem.anchor)) {
    if (!localItem || (tmItem.scrollTs || tmItem.ts || 0) >= (localItem.ts || 0)) {
      return tmItem;
    }
  }
  return localItem;
}

export function isDocDone(docId) {
  if (!docId) return false;
  if (window.TailMemory?.isDone?.(docId)) return true;
  const map = readJson(DONE_KEY, {});
  return Boolean(map[docId]);
}

export function markDocDone(docId, meta = {}) {
  if (!docId) return false;
  if (isDocDone(docId)) return false;
  const map = readJson(DONE_KEY, {});
  map[docId] = Date.now();
  writeJson(DONE_KEY, map);
  window.TailMemory?.markDone?.(docId, { href: `/lectures/#read/${docId}`, ...meta });
  return true;
}

export function toggleDocDone(docId, meta = {}) {
  if (!docId) return false;
  if (window.TailMemory) {
    const next = window.TailMemory.toggleDone(docId, { href: `/lectures/#read/${docId}`, ...meta });
    const map = readJson(DONE_KEY, {});
    if (next) map[docId] = Date.now();
    else delete map[docId];
    writeJson(DONE_KEY, map);
    return next;
  }
  const map = readJson(DONE_KEY, {});
  const next = !map[docId];
  if (next) map[docId] = Date.now();
  else delete map[docId];
  writeJson(DONE_KEY, map);
  return next;
}

export function getCourseCompletion(course) {
  if (!course || !Array.isArray(course.tracks)) return { done: 0, total: 0, pct: 0 };
  const map = readJson(DONE_KEY, {});
  const tm = window.TailMemory;
  let total = 0;
  let done = 0;
  for (const t of course.tracks) {
    for (const d of (t.docs || [])) {
      if (d.isAux || d.isOverview) continue;
      total += 1;
      if (map[d.id] || tm?.isDone?.(d.id)) done += 1;
    }
  }
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}
