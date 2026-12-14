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
  let activeSourceEl = null;
  let closingToken = 0;

  const pointers = new Map();
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let dragLastX = 0;
  let dragLastY = 0;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeLastY = 0;
  let swipeLastT = 0;
  let swipeVy = 0;
  let dragDismissY = 0;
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

  function animateFlipOpen(targetEl, sourceRect) {
    const M = window.ZjfMotion;
    if (!M || !targetEl || !lightbox) return;
    if (M.isReduced()) {
      M.animateElement(lightbox, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      return;
    }
    const d = M.dur('fullscreen');
    M.animateElement(lightbox, [{ opacity: 0 }, { opacity: 1 }], { duration: Math.round(d * 0.75), easing: M.EASE_IO });
    if (sourceRect && sourceRect.width > 8 && sourceRect.height > 8) {
      const dst = targetEl.getBoundingClientRect();
      if (dst.width > 8 && dst.height > 8) {
        const dx = (sourceRect.left + sourceRect.width / 2) - (dst.left + dst.width / 2);
        const dy = (sourceRect.top + sourceRect.height / 2) - (dst.top + dst.height / 2);
        const sx = Math.max(0.15, Math.min(1.4, sourceRect.width / dst.width));
        const sy = Math.max(0.15, Math.min(1.4, sourceRect.height / dst.height));
        M.animateElement(targetEl, [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.75 },
          { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 },
        ], { duration: d, easing: M.EASE_IO });
      }
    } else {
      M.animateElement(targetEl, [
        { transform: 'scale(0.92)', opacity: 0.5 },
        { transform: 'scale(1)', opacity: 1 },
      ], { duration: d, easing: M.EASE_IO });
    }
  }

  function showAt(newIdx) {
    if (!items.length || !lightbox) return;
    closingToken += 1;
    idx = (newIdx + items.length) % items.length;
    const item = items[idx];
    const wasHidden = lightbox.hidden;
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

    if (wasHidden) {
      returnFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      activeSourceEl = (item.sourceEl instanceof HTMLElement ? item.sourceEl : null) || returnFocusEl;
      const srcRect = activeSourceEl?.getBoundingClientRect?.() || null;
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      const targetEl = !img.hidden ? img : textView;
      requestAnimationFrame(() => animateFlipOpen(targetEl, srcRect));
      closeBtn?.focus({ preventScroll: true });
    }
  }

  function close() {
    if (!lightbox || lightbox.hidden) return;
    const token = ++closingToken;
    const ret = returnFocusEl;
    const srcEl = activeSourceEl;
    returnFocusEl = null;
    activeSourceEl = null;

    const finish = () => {
      if (token !== closingToken) return;
      lightbox.hidden = true;
      img.src = '';
      if (textView) textView.innerHTML = '';
      pointers.clear();
      dragDismissY = 0;
      document.body.style.overflow = '';
      if (ret && ret.isConnected) ret.focus({ preventScroll: true });
    };

    const M = window.ZjfMotion;
    const targetEl = !img.hidden ? img : textView;
    if (!M || !targetEl) { finish(); return; }
    if (M.isReduced()) {
      const a = M.animateElement(lightbox, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease' });
      if (a) a.finished.then(finish).catch(finish);
      else finish();
      return;
    }
    const d = Math.round(M.dur('fullscreen') * 0.85);
    M.animateElement(lightbox, [{ opacity: 1 }, { opacity: 0 }], { duration: d, easing: M.EASE_IO });
    const srcRect = srcEl?.isConnected ? srcEl.getBoundingClientRect() : null;
    const curRect = targetEl.getBoundingClientRect();
    let anim = null;
    if (srcRect && srcRect.width > 8 && curRect.width > 8) {
      const dx = (srcRect.left + srcRect.width / 2) - (curRect.left + curRect.width / 2);
      const dy = (srcRect.top + srcRect.height / 2) - (curRect.top + curRect.height / 2);
      const sx = Math.max(0.15, Math.min(1.4, srcRect.width / curRect.width));
      const sy = Math.max(0.15, Math.min(1.4, srcRect.height / curRect.height));
      anim = M.animateElement(targetEl, [
        { transform: targetEl.style.transform || 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.2 },
      ], { duration: d, easing: M.EASE_IO });
    } else {
      anim = M.animateElement(targetEl, [
        { transform: targetEl.style.transform || 'scale(1)', opacity: 1 },
        { transform: 'scale(0.9)', opacity: 0 },
      ], { duration: d, easing: M.EASE_IO });
    }
    if (anim) anim.finished.then(finish).catch(finish);
    else finish();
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
      swipeStartY = e.clientY;
      swipeLastY = e.clientY;
      swipeLastT = performance.now();
      swipeVy = 0;
      dragDismissY = 0;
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
    } else if (pointers.size === 1 && scale <= 1.02) {
      const dy = e.clientY - swipeStartY;
      const dx = e.clientX - swipeStartX;
      if (dy > 10 && Math.abs(dy) > Math.abs(dx) * 1.15) {
        moved = true;
        const now = performance.now();
        const dt = Math.max(8, now - swipeLastT);
        swipeVy = (e.clientY - swipeLastY) / dt;
        swipeLastY = e.clientY;
        swipeLastT = now;
        dragDismissY = dy;
        const p = Math.min(1, dy / 220);
        const s = 1 - 0.18 * p;
        const target = !img.hidden ? img : textView;
        if (target) {
          target.style.transform = `translate3d(${(dx * 0.35).toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
        }
        lightbox.style.backgroundColor = `rgba(11, 11, 12, ${(0.94 * (1 - 0.5 * p)).toFixed(3)})`;
      }
    }
  });

  const endPointer = e => {
    if (!pointers.has(e.pointerId)) return;
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (wasSingle && scale <= 1.02) {
      if (dragDismissY > 0) {
        const shouldClose = dragDismissY > 110 || swipeVy > 0.45;
        lightbox.style.backgroundColor = '';
        if (shouldClose) {
          dragDismissY = 0;
          close();
          setTimeout(() => { moved = false; }, 0);
          return;
        }
        const target = !img.hidden ? img : textView;
        const prevT = target?.style.transform || '';
        dragDismissY = 0;
        resetTransform();
        if (target && window.ZjfMotion && !window.ZjfMotion.isReduced()) {
          window.ZjfMotion.animateElement(target, [
            { transform: prevT || 'scale(0.9)' },
            { transform: 'translate3d(0, 0, 0) scale(1)' },
          ], { duration: window.ZjfMotion.dur('drawer'), easing: window.ZjfMotion.EASE_IO });
        }
      } else if (items.length > 1) {
        const dx = e.clientX - swipeStartX;
        if (Math.abs(dx) > 56) {
          showAt(idx + (dx < 0 ? 1 : -1));
        }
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
