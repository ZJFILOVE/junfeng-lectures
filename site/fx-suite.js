(() => {
  const reducedMql = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedMql.matches;
  reducedMql.addEventListener?.('change', e => { reduced = e.matches; });

  // 0. Curated NASA & National Geographic Ambient Backdrop Rotator
  const BACKDROPS = [
    {
      src: '/img/backdrops/nasa-carina-cliffs.webp',
      label: 'NASA · 船底座星云宇宙悬崖',
      kind: 'space',
      href: 'https://science.nasa.gov/mission/webb/',
    },
    {
      src: '/img/backdrops/natgeo-kilauea-lava.webp',
      label: 'NatGeo · 基拉韦厄熔岩入海',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/environment/article/volcano-general',
    },
    {
      src: '/img/backdrops/nasa-sombrero-galaxy.webp',
      label: 'NASA · 草帽星系边缘尘埃环',
      kind: 'space',
      href: 'https://images.nasa.gov/details-0700064',
    },
    {
      src: '/img/backdrops/natgeo-svalbard-icewall.webp',
      label: 'NatGeo · 斯瓦尔巴冰壁悬瀑入海',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/environment/article/glaciers',
    },
    {
      src: '/img/backdrops/nasa-saturn-shadow.webp',
      label: 'NASA · 卡西尼号土星日食之影',
      kind: 'space',
      href: 'https://photojournal.jpl.nasa.gov/catalog/PIA08329',
    },
    {
      src: '/img/backdrops/natgeo-bromo-mist.webp',
      label: 'NatGeo · 婆罗摩火山晨雾云海',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/environment/article/volcano-general',
    },
    {
      src: '/img/backdrops/nasa-orion-emerald.webp',
      label: 'NASA · 猎户座星云红外尘云',
      kind: 'space',
      href: 'https://photojournal.jpl.nasa.gov/catalog/PIA18905',
    },
    {
      src: '/img/backdrops/natgeo-iceland-seljalandsfoss.webp',
      label: 'NatGeo · 冰岛塞里雅兰瀑布暮光',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/travel/article/nature-photography',
    },
    {
      src: '/img/backdrops/nasa-iss-aurora.webp',
      label: 'NASA · 空间站俯瞰南极光弧',
      kind: 'space',
      href: 'https://images.nasa.gov/details-iss030e119777',
    },
    {
      src: '/img/backdrops/natgeo-utah-milkyway.webp',
      label: 'NatGeo · 犹他天然石桥与银河',
      kind: 'space',
      href: 'https://www.nationalgeographic.com/travel/article/nature-photography',
    },
    {
      src: '/img/backdrops/nasa-rho-ophiuchi.webp',
      label: 'NASA · 蛇夫座星云幼星尘幔',
      kind: 'space',
      href: 'https://photojournal.jpl.nasa.gov/catalog/PIA10181',
    },
    {
      src: '/img/backdrops/natgeo-skye-pinnacles.webp',
      label: 'NatGeo · 苏格兰天空岛玄武岩尖峰',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/travel/article/nature-photography',
    },
    {
      src: '/img/backdrops/nasa-pillars.webp',
      label: 'NASA · 鹰状星云创世之柱',
      kind: 'space',
      href: 'https://images.nasa.gov/details-GSFC_20171208_Archive_e000842',
    },
    {
      src: '/img/backdrops/natgeo-death-valley.webp',
      label: 'NatGeo · 死亡谷暮色盐晶荒原',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/travel/article/nature-photography',
    },
    {
      src: '/img/backdrops/nasa-lagoon-nebula.webp',
      label: 'NASA · 礁湖星云金色炽热核心',
      kind: 'space',
      href: 'https://images.nasa.gov/details-GSFC_20171208_Archive_e001955',
    },
    {
      src: '/img/backdrops/natgeo-alaska-tundra.webp',
      label: 'NatGeo · 阿拉斯加北极之门秋原河曲',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/travel/article/nature-photography',
    },
    {
      src: '/img/backdrops/nasa-iss-night-horizon.webp',
      label: 'NASA · 空间站俯瞰夜城与极光弧',
      kind: 'space',
      href: 'https://images.nasa.gov/details-iss035e008716',
    },
    {
      src: '/img/backdrops/natgeo-boreal-aurora.webp',
      label: 'NatGeo · 北极针叶林上空的绿光星夜',
      kind: 'space',
      href: 'https://www.nationalgeographic.com/photography/article/patterns-aurorae',
    },
    {
      src: '/img/backdrops/nasa-iss-bahamas-reefs.webp',
      label: 'NASA · 轨道俯瞰巴哈马碧海浅滩',
      kind: 'earth',
      href: 'https://images.nasa.gov/details-iss039e012272',
    },
    {
      src: '/img/backdrops/natgeo-patagonia.webp',
      label: 'NatGeo · 巴塔哥尼亚百内群峰',
      kind: 'earth',
      href: 'https://www.nationalgeographic.com/travel/article/nature-photography',
    },
  ];

  function isStarfieldActive() {
    const ambient = document.querySelector('.hero-ambient');
    return (
      !document.hidden &&
      !reduced &&
      !document.body.classList.contains('is-reader-page') &&
      !document.body.classList.contains('is-split-mode') &&
      document.documentElement.dataset.theme !== 'light' &&
      ambient?.dataset.sceneKind !== 'earth'
    );
  }

  let bgRotatorMounted = false;
  let syncStarfieldState = null;
  function syncReaderPageFlag() {
    document.body.classList.toggle('is-reader-page', Boolean(document.querySelector('#prose, .prose')));
    syncStarfieldState?.();
  }

  function mountBackdropRotator() {
    syncReaderPageFlag();
    if (bgRotatorMounted) return;
    const ambient = document.querySelector('.hero-ambient');
    const stage = document.querySelector('.deep-field-bg');
    if (!ambient || !stage) return;
    bgRotatorMounted = true;

    stage.classList.add('has-rotator');
    const slideA = document.createElement('div');
    slideA.className = 'fx-bg-slide';
    const slideB = document.createElement('div');
    slideB.className = 'fx-bg-slide';
    const scrim = document.createElement('div');
    scrim.className = 'fx-bg-scrim';
    stage.append(slideA, slideB, scrim);

    let idx = 0;
    try {
      const saved = parseInt(localStorage.getItem('fx-bg-idx') || sessionStorage.getItem('fx-bg-idx') || '', 10);
      if (!Number.isNaN(saved) && saved >= 0) idx = saved % BACKDROPS.length;
      else idx = Math.floor(Math.random() * BACKDROPS.length);
    } catch {}

    let activeSlide = slideA;
    let standbySlide = slideB;
    let transitioning = false;
    let timerId = 0;
    const INTERVAL_MS = 22000;

    const preload = relPath => new Promise(resolve => {
      const tryLoad = (url, allowFallback) => {
        const img = new Image();
        img.onload = () => {
          if (img.decode) img.decode().catch(() => {}).finally(() => resolve(url));
          else resolve(url);
        };
        img.onerror = () => {
          if (allowFallback && !url.startsWith('https://zhujunfeng.top')) {
            tryLoad(`https://zhujunfeng.top${relPath}`, false);
          } else {
            resolve('');
          }
        };
        img.src = url;
      };
      const isProdOrigin = location.hostname === 'zhujunfeng.top' || location.hostname === 'www.zhujunfeng.top';
      tryLoad(isProdOrigin ? relPath : `https://zhujunfeng.top${relPath}`, isProdOrigin);
    });

    const updateCredits = item => {
      ambient.dataset.sceneKind = item.kind;
      syncStarfieldState?.();
      document.querySelectorAll('[data-bg-credit]').forEach(a => {
        a.textContent = item.label;
        a.href = item.href;
      });
      const topBtn = document.getElementById('fx-bg-top-btn');
      if (topBtn) {
        const tip = `切换背景影像（当前：${item.label}）`;
        topBtn.title = tip;
        topBtn.setAttribute('aria-label', tip);
      }
    };

    // Subtle topbar icon button right before #theme-toggle across all spaces
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle && themeToggle.parentNode && !document.getElementById('fx-bg-top-btn')) {
      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.id = 'fx-bg-top-btn';
      topBtn.className = 'icon-button';
      topBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/></svg>';
      topBtn.addEventListener('click', () => stepTo((idx + 1) % BACKDROPS.length, true));
      themeToggle.parentNode.insertBefore(topBtn, themeToggle);
    }

    // Upgrade homepage credit link + sidebar meta with subtle next-backdrop button
    const homeCredit = document.querySelector('.status-strip .jwst-credit[href*="nasa.gov"]');
    if (homeCredit && !homeCredit.dataset.bgEnhanced) {
      homeCredit.dataset.bgEnhanced = '1';
      homeCredit.setAttribute('data-bg-credit', '1');
      const wrap = document.createElement('span');
      wrap.className = 'fx-bg-switcher';
      homeCredit.parentNode.insertBefore(wrap, homeCredit);
      wrap.appendChild(homeCredit);
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'fx-bg-next-btn';
      nextBtn.title = '切换下一幅 NASA / 国家地理背景';
      nextBtn.setAttribute('aria-label', '切换下一幅背景影像');
      nextBtn.textContent = '↻';
      nextBtn.addEventListener('click', () => stepTo((idx + 1) % BACKDROPS.length, true));
      wrap.appendChild(nextBtn);
    }

    const footer = document.querySelector('.site-footer');
    if (footer && !footer.querySelector('.fx-bg-switcher')) {
      const wrap = document.createElement('span');
      wrap.className = 'fx-bg-switcher';
      wrap.innerHTML = '<a data-bg-credit="1" target="_blank" rel="noopener noreferrer"></a><button type="button" class="fx-bg-next-btn" title="切换下一幅 NASA / 国家地理背景" aria-label="切换下一幅背景影像">↻</button>';
      wrap.querySelector('button').addEventListener('click', () => stepTo((idx + 1) % BACKDROPS.length, true));
      footer.appendChild(wrap);
    }

    const saveIdx = v => {
      try {
        localStorage.setItem('fx-bg-idx', String(v));
        sessionStorage.setItem('fx-bg-idx', String(v));
      } catch {}
    };

    const showInitial = async () => {
      const cur = BACKDROPS[idx];
      updateCredits(cur);
      const resolvedUrl = await preload(cur.src);
      if (resolvedUrl) {
        activeSlide.style.backgroundImage = `url('${resolvedUrl}')`;
        requestAnimationFrame(() => activeSlide.classList.add('is-active'));
      }
      saveIdx(idx);
      const nextUrl = BACKDROPS[(idx + 1) % BACKDROPS.length].src;
      setTimeout(() => preload(nextUrl), 2500);
    };

    const stepTo = async (nextIdx, manual = false, broadcast = true) => {
      if (transitioning) return;
      transitioning = true;
      const target = BACKDROPS[nextIdx];
      const resolvedUrl = await preload(target.src);
      if (!resolvedUrl) {
        transitioning = false;
        return;
      }
      idx = nextIdx;
      if (broadcast) saveIdx(idx);
      updateCredits(target);

      standbySlide.classList.remove('is-active');
      standbySlide.style.transition = 'none';
      standbySlide.style.transform = 'scale(1.015)';
      standbySlide.style.backgroundImage = `url('${resolvedUrl}')`;
      void standbySlide.offsetWidth;
      standbySlide.style.transition = '';

      requestAnimationFrame(() => {
        standbySlide.classList.add('is-active');
        activeSlide.classList.remove('is-active');
        const prev = activeSlide;
        activeSlide = standbySlide;
        standbySlide = prev;
        setTimeout(() => { transitioning = false; }, reduced ? 60 : 900);
      });

      if (manual) scheduleNext();
      const upcoming = BACKDROPS[(idx + 1) % BACKDROPS.length].src;
      setTimeout(() => preload(upcoming), 3000);
    };

    window.addEventListener('storage', e => {
      if (e.key === 'fx-bg-idx' && e.newValue != null) {
        const extIdx = parseInt(e.newValue, 10);
        if (!Number.isNaN(extIdx) && extIdx >= 0 && extIdx % BACKDROPS.length !== idx) {
          stepTo(extIdx % BACKDROPS.length, true, false);
        }
      }
    });

    const scheduleNext = () => {
      clearInterval(timerId);
      if (reduced) return;
      timerId = setInterval(() => {
        if (!document.hidden && !document.body.classList.contains('is-reader-page')) {
          stepTo((idx + 1) % BACKDROPS.length, false);
        }
      }, INTERVAL_MS);
    };

    const startInitial = () => {
      showInitial();
      scheduleNext();
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(startInitial, { timeout: 1200 });
    } else {
      setTimeout(startInitial, 800);
    }
  }

  // 1. 360-Star Procedural Night-Sky Layer inside .hero-ambient
  function mountStarfield() {
    const ambient = document.querySelector('.hero-ambient');
    if (!ambient || ambient.querySelector('.fx-starfield-canvas')) return;
    const cvs = document.createElement('canvas');
    cvs.className = 'fx-starfield-canvas';
    cvs.setAttribute('aria-hidden', 'true');
    ambient.appendChild(cvs);
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const stars = [];
    let seed = 4201;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 360; i++) {
      const tintPick = rnd();
      const color = tintPick > 0.94 ? '#E7A04A' : tintPick > 0.88 ? '#7EE0E6' : '#E7E4DC';
      stars.push({
        x: rnd(),
        y: rnd(),
        r: rnd() < 0.14 ? 1.35 : 0.78,
        baseAlpha: 0.22 + rnd() * 0.58,
        phase: rnd() * Math.PI * 2,
        speed: 0.4 + rnd() * 1.1,
        color,
      });
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cvs.width = Math.max(1, Math.round(window.innerWidth * dpr));
      cvs.height = Math.max(1, Math.round(window.innerHeight * dpr));
      draw(0);
    };

    const draw = tSec => {
      const w = cvs.width;
      const h = cvs.height;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = reduced ? 1 : 0.72 + 0.28 * Math.sin(tSec * s.speed + s.phase);
        ctx.globalAlpha = s.baseAlpha * twinkle;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    let resizeRaf = 0;
    window.addEventListener('resize', () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resize();
      });
    }, { passive: true });
    resize();

    let starRaf = 0;
    let lastDraw = 0;
    const loop = now => {
      starRaf = 0;
      if (!isStarfieldActive()) return;
      if (now - lastDraw >= 90) {
        lastDraw = now;
        draw(now * 0.001);
      }
      starRaf = requestAnimationFrame(loop);
    };
    syncStarfieldState = () => {
      const active = isStarfieldActive();
      if (active && !starRaf) {
        starRaf = requestAnimationFrame(loop);
      } else if (!active && starRaf) {
        cancelAnimationFrame(starRaf);
        starRaf = 0;
      }
    };
    document.addEventListener('visibilitychange', syncStarfieldState);
    if ('MutationObserver' in window) {
      const themeMo = new MutationObserver(() => syncStarfieldState?.());
      themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      themeMo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    syncStarfieldState();
  }

  // 2. Mouse Spotlight Glow across all cards & rows
  const SPOT_SEL = '.card, .course-card, .archive-row, .pager-card';
  let spotRaf = 0;
  let lastSpotEvt = null;
  document.addEventListener('pointermove', e => {
    if (reduced || e.pointerType === 'touch') return;
    lastSpotEvt = e;
    if (spotRaf) return;
    spotRaf = requestAnimationFrame(() => {
      spotRaf = 0;
      const evt = lastSpotEvt;
      if (!evt) return;
      const el = evt.target?.closest?.(SPOT_SEL);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${(evt.clientX - rect.left).toFixed(1)}px`);
      el.style.setProperty('--my', `${(evt.clientY - rect.top).toFixed(1)}px`);
    });
  }, { passive: true });

  // 3. Subtle JWST Deep-Field Mouse Parallax (desktop only)
  if (!reduced && matchMedia('(pointer: fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const bgEl = document.querySelector('.deep-field-bg');
    const tick = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      const bg = bgEl || document.querySelector('.deep-field-bg');
      if (bg) {
        bg.style.animation = 'none';
        bg.style.transform = `scale(1.06) translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
      }
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) raf = requestAnimationFrame(tick);
      else raf = 0;
    };
    window.addEventListener('pointermove', e => {
      if (document.body.classList.contains('is-reader-page') || document.body.classList.contains('is-split-mode')) return;
      tx = ((e.clientX / window.innerWidth) - 0.5) * -22;
      ty = ((e.clientY / window.innerHeight) - 0.5) * -16;
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
  }

  // 4. Crisp Scroll Reveal + Animated Stat Counters (index cards stay immediate)
  let io = null;
  function ensureIO() {
    if (io || reduced || !('IntersectionObserver' in window)) return io;
    io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('fx-in');
          io.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -8px 0px', threshold: 0.02 });
    return io;
  }

  function applyReveals(root = document) {
    const targets = root.querySelectorAll('.archive-month, .archive-year, .prose h2, .prose blockquote, .prose .code-wrap, .prose details.callout, .article-pager');
    let idx = 0;
    const observer = ensureIO();
    targets.forEach(el => {
      if (el.dataset.fxRevealBound) return;
      el.dataset.fxRevealBound = '1';
      if (reduced || !observer) return;
      const rect = el.getBoundingClientRect();
      el.classList.add('fx-reveal');
      el.style.setProperty('--fx-delay', `${Math.min(idx++, 4) * 32}ms`);
      if (rect.top < window.innerHeight * 0.96) {
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('fx-in')));
      } else {
        observer.observe(el);
      }
    });

    // Smooth count-up on pure numeric stats
    if (!reduced) {
      root.querySelectorAll('.hero-stat dd, .collection-numbers strong').forEach(el => {
        if (el.dataset.fxCounted) return;
        const raw = (el.textContent || '').trim();
        if (!/^\d+$/.test(raw)) return;
        const target = parseInt(raw, 10);
        if (!target || target > 999999) return;
        el.dataset.fxCounted = '1';
        const padLen = raw.startsWith('0') && raw.length > 1 ? raw.length : 0;
        const t0 = performance.now();
        const dur = 520;
        const step = now => {
          const u = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - u, 3);
          const cur = Math.round(target * eased);
          el.textContent = padLen ? String(cur).padStart(padLen, '0') : String(cur);
          if (u < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }
  }

  // 5. Smooth 200ms 0fr -> 1fr Accordion Animation on <details.callout> & <details.mobile-toc>
  function enhanceAccordions(root = document) {
    root.querySelectorAll('details.callout, details.mobile-toc').forEach(det => {
      if (det.dataset.fxAccBound) return;
      const summary = det.querySelector(':scope > summary');
      if (!summary) return;
      const bodyNodes = [...det.childNodes].filter(n => n !== summary);
      if (!bodyNodes.length) return;
      det.dataset.fxAccBound = '1';

      const grid = document.createElement('div');
      grid.className = 'fx-acc-grid';
      if (det.open) grid.classList.add('is-open');
      const inner = document.createElement('div');
      inner.className = 'fx-acc-inner';
      bodyNodes.forEach(n => inner.appendChild(n));
      grid.appendChild(inner);
      det.appendChild(grid);

      let closeTimer = 0;
      summary.addEventListener('click', e => {
        if (reduced) return;
        e.preventDefault();
        clearTimeout(closeTimer);
        if (!det.open) {
          det.open = true;
          requestAnimationFrame(() => grid.classList.add('is-open'));
        } else {
          grid.classList.remove('is-open');
          closeTimer = setTimeout(() => { det.open = false; }, 200);
        }
      });
    });
  }

  // 6. Enhanced Reader Toolbar + Global Wide/Serif State Sync
  const TIERS = ['sm', 'md', 'lg', 'xl'];
  function getTierIdx() {
    const cur = document.documentElement.dataset.fontTier;
    const i = TIERS.indexOf(cur);
    if (i >= 0) return i;
    return document.documentElement.dataset.font === 'large' ? 2 : 1;
  }
  function setTier(idx) {
    const clamped = Math.max(0, Math.min(TIERS.length - 1, idx));
    const tier = TIERS[clamped];
    document.documentElement.dataset.fontTier = tier;
    try { localStorage.setItem('terminal-font-tier', tier); } catch {}
    return clamped;
  }

  function isWideMode() {
    return document.documentElement.dataset.wide === '1' || document.documentElement.dataset.width === 'wide';
  }
  function isSerifMode() {
    return document.documentElement.dataset.serif === '1' || document.documentElement.dataset.serif === 'on';
  }
  function syncLayoutButtons() {
    const wide = isWideMode();
    const serif = isSerifMode();
    document.querySelectorAll('[data-fx-wide-btn], #btn-width').forEach(btn => {
      btn.classList.toggle('active', wide);
      btn.setAttribute('aria-pressed', String(wide));
    });
    const topWide = document.getElementById('fx-wide-top-btn');
    if (topWide) {
      topWide.classList.toggle('active', wide);
      topWide.setAttribute('aria-pressed', String(wide));
      const tip = wide ? '当前：宽栏模式（点击恢复标准栏宽）' : '切换宽栏版面';
      topWide.title = tip;
      topWide.setAttribute('aria-label', tip);
    }
    document.querySelectorAll('[data-fx-serif-btn], #btn-serif').forEach(btn => {
      btn.classList.toggle('active', serif);
      btn.setAttribute('aria-pressed', String(serif));
    });
  }
  function setWideMode(on, persist = true) {
    const root = document.documentElement;
    if (on) {
      root.dataset.wide = '1';
      root.dataset.width = 'wide';
    } else {
      delete root.dataset.wide;
      delete root.dataset.width;
    }
    if (persist) {
      try {
        localStorage.setItem('terminal-wide', on ? '1' : '0');
        localStorage.setItem('terminal-width', on ? 'wide' : '');
      } catch {}
    }
    syncLayoutButtons();
  }
  function setSerifMode(on, persist = true) {
    const root = document.documentElement;
    if (on) root.dataset.serif = '1';
    else delete root.dataset.serif;
    if (persist) {
      try { localStorage.setItem('terminal-serif', on ? '1' : '0'); } catch {}
    }
    syncLayoutButtons();
  }

  try {
    const savedTier = localStorage.getItem('terminal-font-tier');
    if (savedTier && TIERS.includes(savedTier)) document.documentElement.dataset.fontTier = savedTier;
    const savedSerif = localStorage.getItem('terminal-serif');
    if (savedSerif === '1' || savedSerif === 'on') setSerifMode(true, false);
    const savedWide = localStorage.getItem('terminal-wide');
    const savedWidth = localStorage.getItem('terminal-width');
    if (savedWide === '1' || (savedWide == null && savedWidth === 'wide')) {
      setWideMode(true, false);
    } else if (savedWide === '0') {
      setWideMode(false, false);
    }
  } catch {}

  window.addEventListener('storage', e => {
    if (e.key === 'terminal-wide' || e.key === 'terminal-width') {
      const nextWide = localStorage.getItem('terminal-wide') === '1' ||
        (localStorage.getItem('terminal-wide') == null && localStorage.getItem('terminal-width') === 'wide');
      if (nextWide !== isWideMode()) setWideMode(nextWide, false);
    } else if (e.key === 'terminal-serif') {
      const nextSerif = e.newValue === '1' || e.newValue === 'on';
      if (nextSerif !== isSerifMode()) setSerifMode(nextSerif, false);
    }
  });

  function mountTopbarWideToggle() {
    const anchor = document.getElementById('fx-bg-top-btn') || document.getElementById('theme-toggle');
    if (anchor && anchor.parentNode && !document.getElementById('fx-wide-top-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'fx-wide-top-btn';
      btn.className = 'icon-button';
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M4 12h16"/></svg>';
      btn.addEventListener('click', () => setWideMode(!isWideMode(), true));
      anchor.parentNode.insertBefore(btn, anchor);
    }
    syncLayoutButtons();
  }

  function enhanceReaderToolbar() {
    const meta = document.querySelector('.article-meta');
    const prose = document.querySelector('#prose, .prose');
    if (!meta || !prose) return;
    if (meta.dataset.fxEnhanced) {
      syncLayoutButtons();
      return;
    }
    meta.dataset.fxEnhanced = '1';

    let tools = meta.querySelector('.reader-tools, .reader-controls');
    if (!tools) {
      tools = document.createElement('div');
      tools.className = 'reader-tools';
      meta.appendChild(tools);
    }

    const timerBadge = document.createElement('span');
    timerBadge.className = 'fx-meta-timer';
    timerBadge.title = '当前阅读计时';
    timerBadge.innerHTML = '<span class="fx-dot" aria-hidden="true"></span><span class="fx-meta-clock">00:00</span>';
    meta.insertBefore(timerBadge, tools);

    const oldFontBtn = tools.querySelector('#btn-font');
    if (oldFontBtn) oldFontBtn.style.display = 'none';

    const btnDec = document.createElement('button');
    btnDec.type = 'button';
    btnDec.className = 'fx-tool-btn';
    btnDec.textContent = 'A-';
    btnDec.title = '缩小字号';

    const btnInc = document.createElement('button');
    btnInc.type = 'button';
    btnInc.className = 'fx-tool-btn';
    btnInc.textContent = 'A+';
    btnInc.title = '放大字号';

    const btnFocus = document.createElement('button');
    btnFocus.type = 'button';
    btnFocus.className = 'fx-tool-btn';
    btnFocus.textContent = document.body.classList.contains('is-focus-mode') ? 'exit focus' : 'focus';
    btnFocus.title = '专注阅读模式（隐藏侧边栏）';
    btnFocus.classList.toggle('active', document.body.classList.contains('is-focus-mode'));

    const btnLink = document.createElement('button');
    btnLink.type = 'button';
    btnLink.className = 'fx-tool-btn';
    btnLink.textContent = 'link';
    btnLink.title = '复制文章链接';

    const syncFontBtns = () => {
      const i = getTierIdx();
      btnDec.disabled = i === 0;
      btnInc.disabled = i === TIERS.length - 1;
    };
    syncFontBtns();
    btnDec.onclick = () => { setTier(getTierIdx() - 1); syncFontBtns(); };
    btnInc.onclick = () => { setTier(getTierIdx() + 1); syncFontBtns(); };
    btnFocus.onclick = () => {
      const on = document.body.classList.toggle('is-focus-mode');
      btnFocus.classList.toggle('active', on);
      btnFocus.textContent = on ? 'exit focus' : 'focus';
    };
    let copyTimer = null;
    btnLink.onclick = async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        clearTimeout(copyTimer);
        btnLink.classList.add('active');
        btnLink.textContent = 'copied ✓';
        copyTimer = setTimeout(() => {
          btnLink.classList.remove('active');
          btnLink.textContent = 'link';
        }, 1600);
      } catch {}
    };

    const toInsert = [btnDec, btnInc];

    const existingSerif = tools.querySelector('#btn-serif');
    if (existingSerif) {
      existingSerif.classList.add('fx-tool-btn');
      existingSerif.dataset.fxSerifBtn = '1';
      if (!existingSerif.dataset.fxSerifBound) {
        existingSerif.dataset.fxSerifBound = '1';
        existingSerif.dataset.fxHandled = '1';
        existingSerif.addEventListener('click', () => setSerifMode(!isSerifMode(), true));
      }
    } else {
      const btnSerif = document.createElement('button');
      btnSerif.type = 'button';
      btnSerif.className = 'fx-tool-btn';
      btnSerif.dataset.fxSerifBtn = '1';
      btnSerif.textContent = '衬线';
      btnSerif.title = '切换衬线字体';
      btnSerif.addEventListener('click', () => setSerifMode(!isSerifMode(), true));
      toInsert.push(btnSerif);
    }

    const existingWide = tools.querySelector('#btn-width');
    if (existingWide) {
      existingWide.classList.add('fx-tool-btn');
      existingWide.dataset.fxWideBtn = '1';
      if (!existingWide.dataset.fxWideBound) {
        existingWide.dataset.fxWideBound = '1';
        existingWide.dataset.fxHandled = '1';
        existingWide.addEventListener('click', () => setWideMode(!isWideMode(), true));
      }
    } else {
      const btnWide = document.createElement('button');
      btnWide.type = 'button';
      btnWide.className = 'fx-tool-btn';
      btnWide.dataset.fxWideBtn = '1';
      btnWide.textContent = '宽栏';
      btnWide.title = '切换宽窄版面';
      btnWide.addEventListener('click', () => setWideMode(!isWideMode(), true));
      toInsert.push(btnWide);
    }

    toInsert.push(btnFocus, btnLink);
    tools.prepend(...toInsert);
    syncLayoutButtons();
    syncInlineClockObserver();
  }

  let clockObserver = null;
  function syncInlineClockObserver() {
    const mainClock = document.getElementById('timer-clock');
    const inlineClock = document.querySelector('.fx-meta-clock');
    if (mainClock && inlineClock) {
      inlineClock.textContent = mainClock.textContent;
      if (!clockObserver && 'MutationObserver' in window) {
        clockObserver = new MutationObserver(() => {
          const curInline = document.querySelector('.fx-meta-clock');
          const curMain = document.getElementById('timer-clock');
          if (curInline && curMain) curInline.textContent = curMain.textContent;
        });
        clockObserver.observe(mainClock, { childList: true, characterData: true, subtree: true });
      }
    }
  }

  // 8. Global Floating Pomodoro & Web Audio Soundscape Dock (shared across /, /daily/, /lectures/, /stocks/)
  function mountGlobalPomodoroDock() {
    if (document.body.classList.contains('is-focus-workspace')) return;
    if (document.getElementById('fx-pomo-dock')) return;

    const STORAGE_KEY = 'zjf-focus-companion-v1';
    const CIRC = 2 * Math.PI * 6.2;

    // Lightweight shared Web Audio synth
    let audioCtx = null;
    const nodes = {};
    const soundState = {
      rain: { on: false, vol: 40 },
      brown: { on: false, vol: 35 },
      cafe: { on: false, vol: 28 },
    };

    const ensureAudio = () => {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    };

    const makeBuffer = brown => {
      const len = audioCtx.sampleRate * 3;
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0, b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) {
          last = (last + 0.022 * w) / 1.022;
          d[i] = last * 3.1;
        } else {
          b0 = 0.99765 * b0 + w * 0.099046;
          b1 = 0.96300 * b1 + w * 0.2965164;
          b2 = 0.57000 * b2 + w * 1.0526913;
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
        }
      }
      return buf;
    };

    const syncSound = id => {
      const st = soundState[id];
      const entry = nodes[id];
      if (!st.on || st.vol <= 0) {
        if (entry && audioCtx) {
          clearTimeout(entry.stopTimer);
          entry.gain.setTargetAtTime(0, audioCtx.currentTime, 0.06);
          entry.stopTimer = setTimeout(() => {
            entry.stoppers.forEach(fn => { try { fn(); } catch {} });
            try { entry.gain.disconnect(); } catch {}
            delete nodes[id];
            const anyActive = Object.keys(nodes).length > 0;
            if (!anyActive && audioCtx && audioCtx.state === 'running') {
              audioCtx.suspend().catch(() => {});
            }
          }, 220);
        }
        return;
      }
      const ctx = ensureAudio();
      if (!ctx) return;
      if (!nodes[id]) {
        const g = ctx.createGain();
        g.gain.value = 0;
        g.connect(ctx.destination);
        const stoppers = [];
        if (id === 'rain') {
          const s = ctx.createBufferSource();
          s.buffer = makeBuffer(false);
          s.loop = true;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1250;
          s.connect(bp);
          bp.connect(g);
          s.start();
          stoppers.push(() => { s.stop(); s.disconnect(); bp.disconnect(); });
        } else if (id === 'brown') {
          const s = ctx.createBufferSource();
          s.buffer = makeBuffer(true);
          s.loop = true;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 340;
          s.connect(lp);
          lp.connect(g);
          s.start();
          stoppers.push(() => { s.stop(); s.disconnect(); lp.disconnect(); });
        } else {
          const o1 = ctx.createOscillator();
          o1.type = 'sine';
          o1.frequency.value = 110;
          const og = ctx.createGain();
          og.gain.value = 0.07;
          o1.connect(og);
          og.connect(g);
          const s = ctx.createBufferSource();
          s.buffer = makeBuffer(false);
          s.loop = true;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 450;
          s.connect(bp);
          bp.connect(g);
          o1.start();
          s.start();
          stoppers.push(() => {
            o1.stop(); o1.disconnect(); og.disconnect();
            s.stop(); s.disconnect(); bp.disconnect();
          });
        }
        nodes[id] = { gain: g, stoppers, stopTimer: 0 };
      } else {
        clearTimeout(nodes[id].stopTimer);
      }
      const maxG = id === 'rain' ? 0.32 : id === 'brown' ? 0.36 : 0.22;
      nodes[id].gain.setTargetAtTime((st.vol / 100) * maxG, ctx.currentTime, 0.1);
    };

    const playBell = () => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      [528, 1056, 1588].forEach((f, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.18 / (idx + 1), now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.0 - idx * 0.4);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 2.1);
      });
    };

    const readStore = () => {
      try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {}
      return {
        mode: 'focus',
        durations: { focus: 25, shortBreak: 5, longBreak: 15 },
        remainingSec: 25 * 60,
        running: false,
        endTimeMs: null,
        history: {},
      };
    };

    const writeStore = data => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
    };

    let pState = readStore();
    if (pState.mixer) {
      soundState.rain.vol = pState.mixer.rain ?? 40;
      soundState.brown.vol = pState.mixer.brown ?? 35;
      soundState.cafe.vol = pState.mixer.cafe ?? 28;
    }

    const dock = document.createElement('div');
    dock.id = 'fx-pomo-dock';
    dock.className = 'fx-pomo-dock';
    dock.innerHTML = `
      <div class="fx-pomo-popover" id="fx-pomo-pop" hidden role="dialog" aria-label="伴读番茄钟与白噪音">
        <div class="fx-pomo-head">
          <span>// POMODORO · 伴读专注</span>
          <a href="/focus/">完整专注台 ↗</a>
        </div>
        <div class="fx-pomo-modes">
          <button type="button" class="fx-pomo-mode-btn" data-pm-mode="focus">专注 25m</button>
          <button type="button" class="fx-pomo-mode-btn" data-pm-mode="shortBreak">短休 5m</button>
          <button type="button" class="fx-pomo-mode-btn" data-pm-mode="longBreak">长休 15m</button>
        </div>
        <div class="fx-pomo-actions">
          <button type="button" class="fx-pomo-btn" id="fx-pm-toggle">开始专注</button>
          <button type="button" class="fx-pomo-btn is-sec" id="fx-pm-reset">重置</button>
          <button type="button" class="fx-pomo-btn is-sec" id="fx-pm-bell" title="试听磬声">磬声</button>
        </div>
        <div class="fx-pomo-sounds">
          <div class="fx-pomo-sound-row">
            <button type="button" class="fx-pomo-sound-toggle" data-pm-snd="rain">细雨</button>
            <input type="range" class="fx-pomo-vol" min="0" max="100" value="${soundState.rain.vol}" data-pm-vol="rain" aria-label="细雨音量">
            <span class="fx-pomo-pct" data-pm-pct="rain">OFF</span>
          </div>
          <div class="fx-pomo-sound-row">
            <button type="button" class="fx-pomo-sound-toggle" data-pm-snd="brown">暖棕噪</button>
            <input type="range" class="fx-pomo-vol" min="0" max="100" value="${soundState.brown.vol}" data-pm-vol="brown" aria-label="暖棕噪音量">
            <span class="fx-pomo-pct" data-pm-pct="brown">OFF</span>
          </div>
          <div class="fx-pomo-sound-row">
            <button type="button" class="fx-pomo-sound-toggle" data-pm-snd="cafe">书房低鸣</button>
            <input type="range" class="fx-pomo-vol" min="0" max="100" value="${soundState.cafe.vol}" data-pm-vol="cafe" aria-label="书房低鸣音量">
            <span class="fx-pomo-pct" data-pm-pct="cafe">OFF</span>
          </div>
        </div>
      </div>
      <div class="fx-pomo-pill-row">
        <button type="button" class="fx-pomo-open-btn" id="fx-pm-open" title="展开伴读番茄钟与白噪音面板" aria-expanded="false">
          <svg class="fx-pomo-ring-mini" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="6.2" fill="none" stroke="var(--line)" stroke-width="2"></circle>
            <circle id="fx-pm-arc" cx="9" cy="9" r="6.2" fill="none" stroke="var(--amber)" stroke-width="2" stroke-linecap="round"></circle>
          </svg>
          <span id="fx-pm-clock">25:00</span>
        </button>
        <button type="button" class="fx-pomo-mini-btn" id="fx-pm-quick" title="快速开始/暂停番茄钟" aria-label="开始或暂停番茄钟">▶</button>
      </div>
    `;
    document.body.appendChild(dock);

    let topPomoBtn = null;
    const topbarRight = document.querySelector('.topbar-right');
    const themeToggleEl = document.getElementById('theme-toggle');
    if (topbarRight && !document.getElementById('fx-pomo-top-btn')) {
      topPomoBtn = document.createElement('button');
      topPomoBtn.type = 'button';
      topPomoBtn.id = 'fx-pomo-top-btn';
      topPomoBtn.className = 'icon-button fx-pomo-top-btn';
      topPomoBtn.setAttribute('aria-label', '伴读番茄钟与白噪音');
      topPomoBtn.setAttribute('aria-expanded', 'false');
      topPomoBtn.title = '伴读番茄钟与白噪音';
      topPomoBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/><path d="M12 2v3"/></svg>`;
      if (themeToggleEl && themeToggleEl.parentNode === topbarRight) {
        topbarRight.insertBefore(topPomoBtn, themeToggleEl);
      } else {
        topbarRight.appendChild(topPomoBtn);
      }
    }

    const pop = dock.querySelector('#fx-pomo-pop');
    const openBtn = dock.querySelector('#fx-pm-open');
    const quickBtn = dock.querySelector('#fx-pm-quick');
    const toggleBtn = dock.querySelector('#fx-pm-toggle');
    const resetBtn = dock.querySelector('#fx-pm-reset');
    const bellBtn = dock.querySelector('#fx-pm-bell');
    const clockEl = dock.querySelector('#fx-pm-clock');
    const arcEl = dock.querySelector('#fx-pm-arc');

    const totalSec = () => ((pState.durations && pState.durations[pState.mode]) || 25) * 60;
    const fmt = s => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

    const renderDock = () => {
      const tot = Math.max(1, totalSec());
      const rem = Math.max(0, pState.remainingSec ?? tot);
      clockEl.textContent = fmt(rem);
      dock.classList.toggle('is-running', Boolean(pState.running));
      quickBtn.textContent = pState.running ? '❚❚' : '▶';
      toggleBtn.textContent = pState.running ? '暂停计时' : '开始计时';
      if (topPomoBtn) {
        topPomoBtn.classList.toggle('active', Boolean(pState.running));
        topPomoBtn.title = pState.running ? `番茄钟运行中 (${fmt(rem)})` : `伴读番茄钟 (${fmt(rem)})`;
      }

      const off = CIRC * (1 - rem / tot);
      arcEl.setAttribute('stroke-dasharray', CIRC.toFixed(2));
      arcEl.setAttribute('stroke-dashoffset', off.toFixed(2));

      dock.querySelectorAll('[data-pm-mode]').forEach(b => {
        const m = b.dataset.pmMode;
        const mins = (pState.durations && pState.durations[m]) || (m === 'focus' ? 25 : m === 'shortBreak' ? 5 : 15);
        b.textContent = `${m === 'focus' ? '专注' : m === 'shortBreak' ? '短休' : '长休'} ${mins}m`;
        b.classList.toggle('active', m === (pState.mode || 'focus'));
      });

      ['rain', 'brown', 'cafe'].forEach(id => {
        const st = soundState[id];
        const tBtn = dock.querySelector(`[data-pm-snd="${id}"]`);
        const pct = dock.querySelector(`[data-pm-pct="${id}"]`);
        if (tBtn) tBtn.classList.toggle('is-on', st.on && st.vol > 0);
        if (pct) pct.textContent = st.on && st.vol > 0 ? `${st.vol}%` : 'OFF';
      });
    };

    const toggleRun = () => {
      pState = readStore();
      if (pState.running) {
        if (pState.endTimeMs) {
          pState.remainingSec = Math.max(0, Math.ceil((pState.endTimeMs - Date.now()) / 1000));
        }
        pState.running = false;
        pState.endTimeMs = null;
      } else {
        if (!pState.remainingSec || pState.remainingSec <= 0) pState.remainingSec = totalSec();
        pState.running = true;
        pState.endTimeMs = Date.now() + pState.remainingSec * 1000;
        ensureAudio();
      }
      writeStore(pState);
      renderDock();
      syncPomoTicker();
    };

    const closePopover = () => {
      if (pop.hidden) return;
      pop.hidden = true;
      openBtn.setAttribute('aria-expanded', 'false');
      if (topPomoBtn) topPomoBtn.setAttribute('aria-expanded', 'false');
      dock.classList.remove('is-pop-open');
    };

    const togglePopover = () => {
      const nextOpen = pop.hidden;
      pop.hidden = !nextOpen;
      openBtn.setAttribute('aria-expanded', String(nextOpen));
      if (topPomoBtn) topPomoBtn.setAttribute('aria-expanded', String(nextOpen));
      dock.classList.toggle('is-pop-open', nextOpen);
    };
    openBtn.onclick = togglePopover;
    if (topPomoBtn) topPomoBtn.onclick = togglePopover;
    quickBtn.onclick = toggleRun;
    toggleBtn.onclick = toggleRun;
    resetBtn.onclick = () => {
      pState = readStore();
      pState.running = false;
      pState.endTimeMs = null;
      pState.remainingSec = totalSec();
      writeStore(pState);
      renderDock();
      syncPomoTicker();
    };
    bellBtn.onclick = playBell;

    dock.querySelectorAll('[data-pm-mode]').forEach(btn => {
      btn.onclick = () => {
        pState = readStore();
        pState.mode = btn.dataset.pmMode;
        pState.running = false;
        pState.endTimeMs = null;
        if (!pState.durations) pState.durations = { focus: 25, shortBreak: 5, longBreak: 15 };
        pState.remainingSec = (pState.durations[pState.mode] || 25) * 60;
        writeStore(pState);
        renderDock();
        syncPomoTicker();
      };
    });

    dock.querySelectorAll('[data-pm-snd]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.pmSnd;
        soundState[id].on = !soundState[id].on;
        syncSound(id);
        renderDock();
      };
    });

    dock.querySelectorAll('[data-pm-vol]').forEach(inp => {
      inp.oninput = e => {
        const id = inp.dataset.pmVol;
        soundState[id].vol = Number(e.target.value) || 0;
        if (soundState[id].vol > 0) soundState[id].on = true;
        syncSound(id);
        pState = readStore();
        pState.mixer = { rain: soundState.rain.vol, brown: soundState.brown.vol, cafe: soundState.cafe.vol };
        writeStore(pState);
        renderDock();
      };
    });

    document.addEventListener('click', e => {
      if (!pop.hidden && !dock.contains(e.target) && (!topPomoBtn || !topPomoBtn.contains(e.target))) {
        closePopover();
      }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !pop.hidden) {
        e.preventDefault();
        closePopover();
        openBtn.focus();
      }
    });

    let pomoTickId = 0;
    function tickPomodoro() {
      if (!pState.running || !pState.endTimeMs) {
        syncPomoTicker();
        return;
      }
      const left = Math.ceil((pState.endTimeMs - Date.now()) / 1000);
      if (left <= 0) {
        pState = readStore();
        const mins = (pState.durations && pState.durations[pState.mode]) || 25;
        pState.running = false;
        pState.endTimeMs = null;
        pState.remainingSec = mins * 60;
        if ((pState.mode || 'focus') === 'focus') {
          const d = new Date();
          const dayIdx = String(Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000));
          if (!pState.history) pState.history = {};
          if (!pState.history[dayIdx]) pState.history[dayIdx] = { focusMin: 0, sprints: 0, habitsDone: 0 };
          pState.history[dayIdx].focusMin += mins;
          pState.history[dayIdx].sprints += 1;
        }
        writeStore(pState);
        playBell();
        renderDock();
        syncPomoTicker();
      } else if (left !== pState.remainingSec) {
        pState.remainingSec = left;
        renderDock();
      }
    }

    function syncPomoTicker() {
      const shouldRun = Boolean(pState.running && pState.endTimeMs);
      if (shouldRun && !pomoTickId) {
        pomoTickId = setInterval(tickPomodoro, 500);
      } else if (!shouldRun && pomoTickId) {
        clearInterval(pomoTickId);
        pomoTickId = 0;
      }
    }

    window.addEventListener('storage', e => {
      if (e.key === STORAGE_KEY) {
        pState = readStore();
        renderDock();
        syncPomoTicker();
      }
    });

    // Unlock Web Audio once on gesture if timer was already running across reload
    if (pState.running) {
      const unlockOnce = () => { ensureAudio(); };
      document.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
      document.addEventListener('keydown', unlockOnce, { once: true });
    }

    // Reconcile initial timer state
    if (pState.running && pState.endTimeMs) {
      const left = Math.ceil((pState.endTimeMs - Date.now()) / 1000);
      if (left > 0) pState.remainingSec = left;
      else {
        pState.running = false;
        pState.endTimeMs = null;
        pState.remainingSec = totalSec();
        writeStore(pState);
      }
    }
    renderDock();
    syncPomoTicker();
  }

  // 9. Micro-interactions: Cmd+K Caret Sync, Sliding Tab/Filter Indicators & View Swap
  function bindCmdModalCaret() {
    const modal = document.getElementById('cmd-modal');
    if (!modal || modal.dataset.fxCmdBound) return;
    modal.dataset.fxCmdBound = '1';
    const sync = () => document.body.classList.toggle('is-cmd-open', !modal.hidden);
    sync();
    if ('MutationObserver' in window) {
      new MutationObserver(sync).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
    }
  }

  const prevIndicatorRects = new Map();
  let indResizeBound = false;

  function syncBarIndicator(bar, isPill) {
    const indClass = isPill ? 'fx-pill-indicator' : 'fx-tab-indicator';
    let ind = bar.querySelector(`:scope > .${indClass}`);
    if (!ind) {
      ind = document.createElement('span');
      ind.className = indClass;
      ind.setAttribute('aria-hidden', 'true');
      bar.prepend(ind);
    }
    const activeEl = bar.querySelector('.active, .is-active');
    const key = bar.dataset.fxIndKey;
    if (!activeEl || activeEl.offsetWidth === 0) {
      ind.style.opacity = '0';
      return;
    }
    const target = isPill
      ? { x: activeEl.offsetLeft, y: activeEl.offsetTop, w: activeEl.offsetWidth, h: activeEl.offsetHeight }
      : { x: activeEl.offsetLeft, y: 0, w: activeEl.offsetWidth, h: 2 };

    const applyRect = rect => {
      if (isPill) {
        ind.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
        ind.style.width = `${rect.w}px`;
        ind.style.height = `${rect.h}px`;
      } else {
        ind.style.transform = `translate3d(${rect.x}px, 0, 0)`;
        ind.style.width = `${rect.w}px`;
      }
    };

    const prev = key ? prevIndicatorRects.get(key) : null;
    if (prev && !reduced && !ind.dataset.fxPositioned) {
      ind.style.transition = 'none';
      applyRect(prev);
      ind.style.opacity = '1';
      void ind.offsetWidth;
      ind.style.transition = '';
    }
    ind.dataset.fxPositioned = '1';
    applyRect(target);
    ind.style.opacity = '1';
    if (key) prevIndicatorRects.set(key, target);
  }

  function enhanceSlidingIndicators(root = document) {
    const specs = [
      { sel: '.library-filters, .track-tabs, .tabs', isPill: false },
      { sel: '.br-cat-bar, .br-lang-group, .filter-pills, .tag-bar, .fc-mode-bar', isPill: true },
    ];
    specs.forEach(({ sel, isPill }) => {
      root.querySelectorAll(sel).forEach((bar, idx) => {
        if (!bar.dataset.fxIndKey) {
          const base = bar.className.split(/\s+/).filter(c => !c.startsWith('has-fx-')).join('.');
          const label = bar.id || bar.getAttribute('aria-label') || String(idx);
          bar.dataset.fxIndKey = `${base}|${label}`;
        }
        bar.classList.add(isPill ? 'has-fx-pill-ind' : 'has-fx-tab-ind');
        if (isPill && bar.classList.contains('fc-mode-bar')) bar.classList.add('is-pill-round');
        if (!bar.dataset.fxIndObs && 'MutationObserver' in window) {
          bar.dataset.fxIndObs = '1';
          const barMo = new MutationObserver(() => {
            requestAnimationFrame(() => syncBarIndicator(bar, isPill));
          });
          barMo.observe(bar, { attributes: true, subtree: true, attributeFilter: ['class'] });
        }
        requestAnimationFrame(() => syncBarIndicator(bar, isPill));
      });
    });

    if (!indResizeBound) {
      indResizeBound = true;
      let indResizeRaf = 0;
      window.addEventListener('resize', () => {
        if (indResizeRaf) return;
        indResizeRaf = requestAnimationFrame(() => {
          indResizeRaf = 0;
          document.querySelectorAll('.has-fx-tab-ind').forEach(b => syncBarIndicator(b, false));
          document.querySelectorAll('.has-fx-pill-ind').forEach(b => syncBarIndicator(b, true));
        });
      }, { passive: true });
    }
  }

  let swapBound = false;
  function bindSwapTransition() {
    if (swapBound || reduced) return;
    swapBound = true;
    const TRIGGER_SEL = '.shelf-filter, .track-tab, .tab, .filter-pill, .br-cat-bar .tag-chip, .br-lang-pill, .tag-bar .tag-chip, .date-pill-btn';
    document.addEventListener('click', e => {
      const btn = e.target?.closest?.(TRIGGER_SEL);
      if (!btn) return;
      requestAnimationFrame(() => {
        const container = document.querySelector('#catalog-body, #cards, #stocks-tree, #br-grid, .archive-list');
        if (!container) return;
        container.classList.remove('fx-swap-in');
        void container.offsetWidth;
        container.classList.add('fx-swap-in');
      });
    }, { passive: true });
  }

  function runAll() {
    mountBackdropRotator();
    mountTopbarWideToggle();
    mountStarfield();
    applyReveals(document);
    enhanceAccordions(document);
    enhanceReaderToolbar();
    mountGlobalPomodoroDock();
    bindCmdModalCaret();
    enhanceSlidingIndicators(document);
    bindSwapTransition();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runAll);
  else runAll();

  const mainEl = document.getElementById('main');
  if (mainEl && 'MutationObserver' in window) {
    let scheduled = false;
    const mo = new MutationObserver(mutations => {
      const hasRelevantElChange = mutations.some(m => {
        if (m.type !== 'childList') return false;
        const targetEl = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;
        if (targetEl?.closest?.('#audio-studio-root, .vinyl-stage, #eng-mod-bar-mount, #eng-mod-nav-mount, #prose, .prose')) return false;
        return [...m.addedNodes, ...m.removedNodes].some(n => n.nodeType === 1);
      });
      if (!hasRelevantElChange || scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (!document.querySelector('#prose, .prose')) {
          document.body.classList.remove('is-focus-mode');
        }
        runAll();
      });
    });
    mo.observe(mainEl, { childList: true, subtree: true });
  }
})();
