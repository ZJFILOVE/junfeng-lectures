// Interactive Pan & Zoom Lightbox for SVG Mind Maps, Diagrams & ASCII Mind Maps
export function createLightboxController($) {
  const lightbox = $('#lightbox');
  const stage = $('#lightbox-stage');
  const img = $('#lightbox-img');
  const textView = $('#lightbox-text');
  const cap = $('#lightbox-cap');
  const prevBtn = $('#lightbox-prev');
  const nextBtn = $('#lightbox-next');
  const closeBtn = $('#lightbox-close');
  const zoomOutBtn = $('#lightbox-zoom-out');
  const zoomInBtn = $('#lightbox-zoom-in');
  const zoomResetBtn = $('#lightbox-zoom-reset');
  const zoomLabel = $('#lightbox-zoom-val');
  const rawLink = $('#lightbox-raw');

  let items = [];
  let idx = 0;
  let scale = 1;
  let panX = 0;
  let panY = 0;
  let returnFocusEl = null;

  const pointers = new Map();
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let dragLastX = 0;
  let dragLastY = 0;
  let swipeStartX = 0;
  let moved = false;

  const clampScale = s => Math.max(0.5, Math.min(4.5, Math.round(s * 100) / 100));

  function applyTransform() {
    const target = !img.hidden ? img : textView;
    if (target) {
      target.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${scale})`;
      target.classList.toggle('is-zoomed', scale > 1.02);
    }
    if (zoomLabel) zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  }

  function resetTransform() {
    scale = 1;
    panX = 0;
    panY = 0;
    applyTransform();
  }

  function zoomBy(factor, cx = null, cy = null) {
    const next = clampScale(scale * factor);
    if (next === scale) return;
    if (cx !== null && cy !== null && stage) {
      const rect = stage.getBoundingClientRect();
      const ox = cx - (rect.left + rect.width / 2);
      const oy = cy - (rect.top + rect.height / 2);
      const ratio = next / scale;
      panX = ox - (ox - panX) * ratio;
      panY = oy - (oy - panY) * ratio;
    }
    scale = next;
    if (scale <= 1.01 && Math.abs(scale - 1) < 0.05) {
      scale = 1;
      panX = 0;
      panY = 0;
    }
    applyTransform();
  }

  function showAt(newIdx) {
    if (!items.length || !lightbox) return;
    idx = (newIdx + items.length) % items.length;
    const item = items[idx];
    resetTransform();

    if (item.kind === 'text') {
      img.hidden = true;
      img.src = '';
      if (textView) {
        textView.hidden = false;
        textView.innerHTML = item.html || '';
      }
      if (rawLink) rawLink.hidden = true;
    } else {
      if (textView) {
        textView.hidden = true;
        textView.innerHTML = '';
      }
      img.hidden = false;
      img.src = item.src;
      img.alt = item.alt || '';
      if (rawLink) {
        rawLink.hidden = !item.src;
        rawLink.href = item.src;
      }
    }

    if (cap) {
      cap.textContent = `${item.alt || ''}${items.length > 1 ? ` (${idx + 1} / ${items.length})` : ''}`.trim();
    }
    if (prevBtn) prevBtn.hidden = items.length <= 1;
    if (nextBtn) nextBtn.hidden = items.length <= 1;

    if (lightbox.hidden) {
      returnFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      closeBtn?.focus({ preventScroll: true });
    }
  }

  function close() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    img.src = '';
    if (textView) textView.innerHTML = '';
    pointers.clear();
    document.body.style.overflow = '';
    if (returnFocusEl && returnFocusEl.isConnected) {
      returnFocusEl.focus({ preventScroll: true });
    }
    returnFocusEl = null;
  }

  function openGallery(newItems, startIdx = 0) {
    items = Array.isArray(newItems) ? newItems : [];
    if (!items.length) return;
    showAt(startIdx);
  }

  function openTextMindmap(html, title = '思维导图') {
    openGallery([{ kind: 'text', html, alt: title }], 0);
  }

  closeBtn?.addEventListener('click', close);
  prevBtn?.addEventListener('click', () => showAt(idx - 1));
  nextBtn?.addEventListener('click', () => showAt(idx + 1));
  zoomInBtn?.addEventListener('click', () => zoomBy(1.25));
  zoomOutBtn?.addEventListener('click', () => zoomBy(0.8));
  zoomResetBtn?.addEventListener('click', resetTransform);

  lightbox?.addEventListener('click', e => {
    if (e.target === lightbox || (e.target === stage && !moved)) close();
  });

  stage?.addEventListener('dblclick', e => {
    e.preventDefault();
    if (scale > 1.1) resetTransform();
    else zoomBy(2.0, e.clientX, e.clientY);
  });

  stage?.addEventListener('wheel', e => {
    if (lightbox.hidden) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    zoomBy(factor, e.clientX, e.clientY);
  }, { passive: false });

  stage?.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    if (pointers.size === 1) {
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      swipeStartX = e.clientX;
    } else if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      pinchStartDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      pinchStartScale = scale;
    }
    try { stage.setPointerCapture(e.pointerId); } catch {}
  });

  stage?.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      scale = clampScale(pinchStartScale * (dist / pinchStartDist));
      moved = true;
      applyTransform();
    } else if (pointers.size === 1 && scale > 1.02) {
      const dx = e.clientX - dragLastX;
      const dy = e.clientY - dragLastY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moved = true;
      panX += dx;
      panY += dy;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      applyTransform();
    }
  });

  const endPointer = e => {
    if (!pointers.has(e.pointerId)) return;
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (wasSingle && scale <= 1.02 && items.length > 1) {
      const dx = e.clientX - swipeStartX;
      if (Math.abs(dx) > 56) {
        showAt(idx + (dx < 0 ? 1 : -1));
      }
    }
    setTimeout(() => { moved = false; }, 0);
  };
  stage?.addEventListener('pointerup', endPointer);
  stage?.addEventListener('pointercancel', endPointer);

  document.addEventListener('keydown', e => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      showAt(idx - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      showAt(idx + 1);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomBy(1.2);
    } else if (e.key === '-') {
      e.preventDefault();
      zoomBy(0.84);
    } else if (e.key === '0') {
      e.preventDefault();
      resetTransform();
    }
  }, true);

  return { openGallery, openTextMindmap, close, isOpen: () => Boolean(lightbox && !lightbox.hidden) };
}
