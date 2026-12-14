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

  let bgRotatorMounted = false;
  function syncReaderPageFlag() {
    document.body.classList.toggle('is-reader-page', Boolean(document.querySelector('#prose, .prose')));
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
      const preferRemote = location.hostname !== 'zhujunfeng.top' && location.hostname !== 'www.zhujunfeng.top' && !location.port;
      tryLoad(preferRemote ? `https://zhujunfeng.top${relPath}` : relPath, true);
    });

    const updateCredits = item => {
      ambient.dataset.sceneKind = item.kind;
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
      topBtn.innerHTML = '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M7.5 6.75C6.25736 6.75 5.25 7.75736 5.25 9C5.25 10.2426 6.25736 11.25 7.5 11.25C8.74264 11.25 9.75 10.2426 9.75 9C9.75 7.75736 8.74264 6.75 7.5 6.75ZM6.75 9C6.75 8.58579 7.08579 8.25 7.5 8.25C7.91421 8.25 8.25 8.58579 8.25 9C8.25 9.41421 7.91421 9.75 7.5 9.75C7.08579 9.75 6.75 9.41421 6.75 9Z"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M7.06739 2.75H16.9326C17.8851 2.74999 18.6456 2.74999 19.2599 2.80018C19.8899 2.85165 20.4318 2.95963 20.9295 3.21322C21.7291 3.62068 22.3793 4.27085 22.7868 5.07054C23.0404 5.56824 23.1483 6.11012 23.1998 6.74013C23.25 7.35438 23.25 8.1149 23.25 9.0673V14.9642L23.2502 14.9805C23.2501 15.9226 23.2494 16.6761 23.1978 17.2861C23.1455 17.9049 23.0371 18.4386 22.787 18.9296C22.3795 19.7293 21.7293 20.3794 20.9296 20.7869C20.4319 21.0405 19.8901 21.1485 19.26 21.1999C18.6458 21.2501 17.8853 21.2501 16.9329 21.2501H7.06755C6.11514 21.2501 5.35456 21.2501 4.74031 21.1999C4.1103 21.1485 3.56842 21.0405 3.07072 20.7869L3.03315 20.7675C2.9462 20.7221 2.86106 20.6738 2.77785 20.6228C2.1121 20.2144 1.56975 19.6292 1.21322 18.9295C0.959634 18.4318 0.85165 17.8899 0.800176 17.2599C0.749989 16.6456 0.749994 15.8851 0.75 14.9326V9.06739C0.749994 8.11495 0.749989 7.35439 0.800176 6.74013C0.85165 6.11012 0.959634 5.56824 1.21322 5.07054C1.62068 4.27085 2.27085 3.62068 3.07054 3.21322C3.56824 2.95963 4.11012 2.85165 4.74013 2.80018C5.35439 2.74999 6.11495 2.74999 7.06739 2.75ZM21.75 9.1V13.1697L17.7374 9.15709C17.054 8.47369 15.946 8.47368 15.2626 9.15707L9.49929 14.9201L8.25665 13.6772C7.57322 12.9936 6.46498 12.9935 5.78152 13.6771L2.29721 17.162L2.29519 17.1377C2.25058 16.5917 2.25 15.8925 2.25 14.9V9.1C2.25 8.10753 2.25058 7.40829 2.29519 6.86228C2.33909 6.32503 2.42184 6.00252 2.54973 5.75153C2.81338 5.23408 3.23408 4.81338 3.75153 4.54973C4.00252 4.42184 4.32503 4.33909 4.86228 4.29519C5.40829 4.25058 6.10753 4.25 7.1 4.25H16.9C17.8925 4.25 18.5917 4.25058 19.1377 4.29519C19.675 4.33909 19.9975 4.42184 20.2485 4.54973C20.7659 4.81338 21.1866 5.23408 21.4503 5.75153C21.5782 6.00252 21.6609 6.32503 21.7048 6.86228C21.7494 7.40829 21.75 8.10753 21.75 9.1ZM3.65565 19.399C3.57282 19.3526 3.49269 19.3021 3.41553 19.2477C3.20564 19.0997 3.01773 18.9231 2.85714 18.7234L6.84227 14.7377C6.93991 14.64 7.09822 14.64 7.19586 14.7377L8.96882 16.5111C9.10947 16.6518 9.30024 16.7308 9.49916 16.7308C9.69809 16.7308 9.88887 16.6518 10.0295 16.5112L16.3232 10.2178C16.4209 10.1201 16.5791 10.1201 16.6768 10.2178L21.7499 15.2908C21.749 16.0807 21.7433 16.6663 21.7048 17.1377C21.6609 17.675 21.5782 17.9975 21.4503 18.2485C21.1866 18.7659 20.7659 19.1866 20.2485 19.4503C19.9975 19.5782 19.675 19.6609 19.1377 19.7048C18.5917 19.7494 17.8925 19.75 16.9 19.75H7.1C6.10753 19.75 5.40829 19.7494 4.86228 19.7048C4.32503 19.6609 4.00252 19.5782 3.75153 19.4503C3.71919 19.4338 3.68722 19.4167 3.65565 19.399Z"/> </g></svg></span>';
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
      nextBtn.innerHTML = '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M2.93077 11.2003C3.00244 6.23968 7.07619 2.25 12.0789 2.25C15.3873 2.25 18.287 3.99427 19.8934 6.60721C20.1103 6.96007 20.0001 7.42199 19.6473 7.63892C19.2944 7.85585 18.8325 7.74565 18.6156 7.39279C17.2727 5.20845 14.8484 3.75 12.0789 3.75C7.8945 3.75 4.50372 7.0777 4.431 11.1982L4.83138 10.8009C5.12542 10.5092 5.60029 10.511 5.89203 10.8051C6.18377 11.0991 6.18191 11.574 5.88787 11.8657L4.20805 13.5324C3.91565 13.8225 3.44398 13.8225 3.15157 13.5324L1.47176 11.8657C1.17772 11.574 1.17585 11.0991 1.46759 10.8051C1.75933 10.5111 2.2342 10.5092 2.52824 10.8009L2.93077 11.2003ZM19.7864 10.4666C20.0786 10.1778 20.5487 10.1778 20.8409 10.4666L22.5271 12.1333C22.8217 12.4244 22.8245 12.8993 22.5333 13.1939C22.2421 13.4885 21.7673 13.4913 21.4727 13.2001L21.0628 12.7949C20.9934 17.7604 16.9017 21.75 11.8825 21.75C8.56379 21.75 5.65381 20.007 4.0412 17.3939C3.82366 17.0414 3.93307 16.5793 4.28557 16.3618C4.63806 16.1442 5.10016 16.2536 5.31769 16.6061C6.6656 18.7903 9.09999 20.25 11.8825 20.25C16.0887 20.25 19.4922 16.9171 19.5625 12.7969L19.1546 13.2001C18.86 13.4913 18.3852 13.4885 18.094 13.1939C17.8028 12.8993 17.8056 12.4244 18.1002 12.1333L19.7864 10.4666Z"/> </g></svg></span>';
      nextBtn.addEventListener('click', () => stepTo((idx + 1) % BACKDROPS.length, true));
      wrap.appendChild(nextBtn);
    }

    const footer = document.querySelector('.site-footer');
    if (footer && !footer.querySelector('.fx-bg-switcher')) {
      const wrap = document.createElement('span');
      wrap.className = 'fx-bg-switcher';
      wrap.innerHTML = '<a data-bg-credit="1" target="_blank" rel="noopener noreferrer"></a><button type="button" class="fx-bg-next-btn" title="切换下一幅 NASA / 国家地理背景" aria-label="切换下一幅背景影像"><span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M2.93077 11.2003C3.00244 6.23968 7.07619 2.25 12.0789 2.25C15.3873 2.25 18.287 3.99427 19.8934 6.60721C20.1103 6.96007 20.0001 7.42199 19.6473 7.63892C19.2944 7.85585 18.8325 7.74565 18.6156 7.39279C17.2727 5.20845 14.8484 3.75 12.0789 3.75C7.8945 3.75 4.50372 7.0777 4.431 11.1982L4.83138 10.8009C5.12542 10.5092 5.60029 10.511 5.89203 10.8051C6.18377 11.0991 6.18191 11.574 5.88787 11.8657L4.20805 13.5324C3.91565 13.8225 3.44398 13.8225 3.15157 13.5324L1.47176 11.8657C1.17772 11.574 1.17585 11.0991 1.46759 10.8051C1.75933 10.5111 2.2342 10.5092 2.52824 10.8009L2.93077 11.2003ZM19.7864 10.4666C20.0786 10.1778 20.5487 10.1778 20.8409 10.4666L22.5271 12.1333C22.8217 12.4244 22.8245 12.8993 22.5333 13.1939C22.2421 13.4885 21.7673 13.4913 21.4727 13.2001L21.0628 12.7949C20.9934 17.7604 16.9017 21.75 11.8825 21.75C8.56379 21.75 5.65381 20.007 4.0412 17.3939C3.82366 17.0414 3.93307 16.5793 4.28557 16.3618C4.63806 16.1442 5.10016 16.2536 5.31769 16.6061C6.6656 18.7903 9.09999 20.25 11.8825 20.25C16.0887 20.25 19.4922 16.9171 19.5625 12.7969L19.1546 13.2001C18.86 13.4913 18.3852 13.4885 18.094 13.1939C17.8028 12.8993 17.8056 12.4244 18.1002 12.1333L19.7864 10.4666Z"/> </g></svg></span></button>';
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
        if (!document.hidden) stepTo((idx + 1) % BACKDROPS.length, false);
      }, INTERVAL_MS);
    };

    showInitial();
    scheduleNext();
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

    window.addEventListener('resize', resize, { passive: true });
    resize();

    if (!reduced) {
      let lastDraw = 0;
      const loop = now => {
        if (!document.hidden && !reduced && !document.body.classList.contains('is-reader-page') && now - lastDraw >= 90) {
          lastDraw = now;
          draw(now * 0.001);
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }

  // 2. Mouse Spotlight Glow across all cards & rows
  const SPOT_SEL = '.card, .course-card, .archive-row, .pager-card';
  document.addEventListener('pointermove', e => {
    if (reduced || e.pointerType === 'touch') return;
    const el = e.target?.closest?.(SPOT_SEL);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
    el.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
  }, { passive: true });

  // 3. Subtle JWST Deep-Field Mouse Parallax (desktop only)
  if (!reduced && matchMedia('(pointer: fine)').matches) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      const bg = document.querySelector('.deep-field-bg');
      if (bg) {
        bg.style.animation = 'none';
        bg.style.transform = `scale(1.06) translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
      }
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) raf = requestAnimationFrame(tick);
      else raf = 0;
    };
    window.addEventListener('pointermove', e => {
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

      summary.addEventListener('click', e => {
        if (reduced) return;
        e.preventDefault();
        if (!det.open) {
          det.open = true;
          requestAnimationFrame(() => grid.classList.add('is-open'));
        } else {
          grid.classList.remove('is-open');
          setTimeout(() => { det.open = false; }, 200);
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
      btn.innerHTML = '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path d="M0.75 3.5C0.75 3.08579 1.08579 2.75 1.5 2.75H7.5C7.91421 2.75 8.25 3.08579 8.25 3.5C8.25 3.91421 7.91421 4.25 7.5 4.25H2.25V9.5C2.25 9.91421 1.91421 10.25 1.5 10.25C1.08579 10.25 0.75 9.91421 0.75 9.5V3.5Z"/> <path d="M15.75 3.5C15.75 3.08579 16.0858 2.75 16.5 2.75H22.5C22.9142 2.75 23.25 3.08579 23.25 3.5V9.5C23.25 9.91421 22.9142 10.25 22.5 10.25C22.0858 10.25 21.75 9.91421 21.75 9.5V4.25H16.5C16.0858 4.25 15.75 3.91421 15.75 3.5Z"/> <path d="M1.5 13.75C1.91421 13.75 2.25 14.0858 2.25 14.5V19.75H7.5C7.91421 19.75 8.25 20.0858 8.25 20.5C8.25 20.9142 7.91421 21.25 7.5 21.25H1.5C1.08579 21.25 0.75 20.9142 0.75 20.5V14.5C0.75 14.0858 1.08579 13.75 1.5 13.75Z"/> <path d="M22.5 13.75C22.9142 13.75 23.25 14.0858 23.25 14.5V20.5C23.25 20.9142 22.9142 21.25 22.5 21.25H16.5C16.0858 21.25 15.75 20.9142 15.75 20.5C15.75 20.0858 16.0858 19.75 16.5 19.75H21.75V14.5C21.75 14.0858 22.0858 13.75 22.5 13.75Z"/> </g></svg></span>';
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

    if (!document.getElementById('reading-timer')) {
      const timerBadge = document.createElement('span');
      timerBadge.className = 'fx-meta-timer';
      timerBadge.title = '当前阅读计时';
      timerBadge.innerHTML = '<span class="fx-dot" aria-hidden="true"></span><span class="fx-meta-clock">00:00</span>';
      meta.insertBefore(timerBadge, tools);
    }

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
        btnLink.textContent = 'copied';
        copyTimer = setTimeout(() => {
          btnLink.classList.remove('active');
          btnLink.textContent = 'link';
        }, 1600);
      } catch {}
    };

    const toInsert = [btnDec, btnInc];

    const existingSerif = tools.querySelector('#btn-serif');
    if (existingSerif) {
      existingSerif.className = 'fx-tool-btn';
      existingSerif.dataset.fxSerifBtn = '1';
      existingSerif.onclick = () => setSerifMode(!isSerifMode(), true);
    } else {
      const btnSerif = document.createElement('button');
      btnSerif.type = 'button';
      btnSerif.className = 'fx-tool-btn';
      btnSerif.dataset.fxSerifBtn = '1';
      btnSerif.textContent = '衬线';
      btnSerif.title = '切换衬线字体';
      btnSerif.onclick = () => setSerifMode(!isSerifMode(), true);
      toInsert.push(btnSerif);
    }

    const existingWide = tools.querySelector('#btn-width');
    if (existingWide) {
      existingWide.className = 'fx-tool-btn';
      existingWide.dataset.fxWideBtn = '1';
      existingWide.onclick = () => setWideMode(!isWideMode(), true);
    } else {
      const btnWide = document.createElement('button');
      btnWide.type = 'button';
      btnWide.className = 'fx-tool-btn';
      btnWide.dataset.fxWideBtn = '1';
      btnWide.textContent = '宽栏';
      btnWide.title = '切换宽窄版面';
      btnWide.onclick = () => setWideMode(!isWideMode(), true);
      toInsert.push(btnWide);
    }

    toInsert.push(btnFocus, btnLink);
    tools.prepend(...toInsert);
    syncLayoutButtons();
  }

  setInterval(() => {
    const mainClock = document.getElementById('timer-clock');
    const inlineClock = document.querySelector('.fx-meta-clock');
    if (mainClock && inlineClock) {
      inlineClock.textContent = mainClock.textContent;
    }
  }, 500);

  // 7. Auto-Scrolling Marquee on Home/Overview pages (disabled for calm content-first opening)
  function enhanceMarquee() {
    return;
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
      if (!st.on || st.vol <= 0) {
        if (nodes[id] && audioCtx) nodes[id].gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
        return;
      }
      const ctx = ensureAudio();
      if (!ctx) return;
      if (!nodes[id]) {
        const g = ctx.createGain();
        g.gain.value = 0;
        g.connect(ctx.destination);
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
        }
        nodes[id] = g;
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
          <span>番茄钟</span>
          <a href="/focus/" style="display:inline-flex;align-items:center;gap:4px">完整专注台 <span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path d="M19 4.25C19.4142 4.25 19.75 4.58579 19.75 5V13C19.75 13.4142 19.4142 13.75 19 13.75C18.5858 13.75 18.25 13.4142 18.25 13V6.81066L5.53033 19.5303C5.23744 19.8232 4.76256 19.8232 4.46967 19.5303C4.17678 19.2374 4.17678 18.7626 4.46967 18.4697L17.1893 5.75H11C10.5858 5.75 10.25 5.41421 10.25 5C10.25 4.58579 10.5858 4.25 11 4.25H19Z"/> </g></svg></span></a>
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
            <circle cx="9" cy="9" r="6.2" fill="none" stroke="var(--line)" stroke-width="1.5"></circle>
            <circle id="fx-pm-arc" cx="9" cy="9" r="6.2" fill="none" stroke="var(--amber)" stroke-width="1.5" stroke-linecap="round"></circle>
          </svg>
          <span id="fx-pm-clock">25:00</span>
        </button>
        <button type="button" class="fx-pomo-mini-btn" id="fx-pm-quick" title="快速开始/暂停番茄钟" aria-label="开始或暂停番茄钟"><span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M7.23832 3.04445C5.65196 2.1818 3.75 3.31957 3.75 5.03299L3.75 18.9672C3.75 20.6806 5.65196 21.8184 7.23832 20.9557L20.0503 13.9886C21.6499 13.1188 21.6499 10.8814 20.0503 10.0116L7.23832 3.04445ZM2.25 5.03299C2.25 2.12798 5.41674 0.346438 7.95491 1.72669L20.7669 8.6938C23.411 10.1317 23.411 13.8685 20.7669 15.3064L7.95491 22.2735C5.41674 23.6537 2.25 21.8722 2.25 18.9672L2.25 5.03299Z"/> </g></svg></span></button>
      </div>
    `;
    document.body.appendChild(dock);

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
      quickBtn.innerHTML = pState.running ? '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M5.948 1.25H6.052C6.95048 1.24997 7.6997 1.24995 8.29448 1.32991C8.92228 1.41432 9.48908 1.59999 9.94455 2.05546C10.4 2.51093 10.5857 3.07773 10.6701 3.70552C10.7501 4.30031 10.75 5.04953 10.75 5.94801V18.052C10.75 18.9505 10.7501 19.6997 10.6701 20.2945C10.5857 20.9223 10.4 21.4891 9.94455 21.9445C9.48908 22.4 8.92228 22.5857 8.29448 22.6701C7.6997 22.7501 6.95048 22.75 6.052 22.75H5.94801C5.04953 22.75 4.30031 22.7501 3.70552 22.6701C3.07773 22.5857 2.51093 22.4 2.05546 21.9445C1.59999 21.4891 1.41432 20.9223 1.32991 20.2945C1.24995 19.6997 1.24997 18.9505 1.25 18.052V5.948C1.24997 5.04952 1.24995 4.3003 1.32991 3.70552C1.41432 3.07773 1.59999 2.51093 2.05546 2.05546C2.51093 1.59999 3.07773 1.41432 3.70552 1.32991C4.3003 1.24995 5.04952 1.24997 5.948 1.25ZM3.90539 2.81654C3.44393 2.87858 3.24644 2.9858 3.11612 3.11612C2.9858 3.24644 2.87858 3.44393 2.81654 3.90539C2.7516 4.38843 2.75 5.03599 2.75 6V18C2.75 18.964 2.7516 19.6116 2.81654 20.0946C2.87858 20.5561 2.9858 20.7536 3.11612 20.8839C3.24644 21.0142 3.44393 21.1214 3.90539 21.1835C4.38843 21.2484 5.03599 21.25 6 21.25C6.96401 21.25 7.61157 21.2484 8.09461 21.1835C8.55607 21.1214 8.75357 21.0142 8.88389 20.8839C9.0142 20.7536 9.12143 20.5561 9.18347 20.0946C9.24841 19.6116 9.25 18.964 9.25 18V6C9.25 5.03599 9.24841 4.38843 9.18347 3.90539C9.12143 3.44393 9.0142 3.24644 8.88389 3.11612C8.75357 2.9858 8.55607 2.87858 8.09461 2.81654C7.61157 2.7516 6.96401 2.75 6 2.75C5.03599 2.75 4.38843 2.7516 3.90539 2.81654ZM17.948 1.25H18.052C18.9505 1.24997 19.6997 1.24995 20.2945 1.32991C20.9223 1.41432 21.4891 1.59999 21.9445 2.05546C22.4 2.51093 22.5857 3.07773 22.6701 3.70552C22.7501 4.30031 22.75 5.04953 22.75 5.94801V18.052C22.75 18.9505 22.7501 19.6997 22.6701 20.2945C22.5857 20.9223 22.4 21.4891 21.9445 21.9445C21.4891 22.4 20.9223 22.5857 20.2945 22.6701C19.6997 22.7501 18.9505 22.75 18.052 22.75H17.948C17.0495 22.75 16.3003 22.7501 15.7055 22.6701C15.0777 22.5857 14.5109 22.4 14.0555 21.9445C13.6 21.4891 13.4143 20.9223 13.3299 20.2945C13.2499 19.6997 13.25 18.9505 13.25 18.052V5.94801C13.25 5.04953 13.2499 4.3003 13.3299 3.70552C13.4143 3.07773 13.6 2.51093 14.0555 2.05546C14.5109 1.59999 15.0777 1.41432 15.7055 1.32991C16.3003 1.24995 17.0495 1.24997 17.948 1.25ZM15.9054 2.81654C15.4439 2.87858 15.2464 2.9858 15.1161 3.11612C14.9858 3.24644 14.8786 3.44393 14.8165 3.90539C14.7516 4.38843 14.75 5.03599 14.75 6V18C14.75 18.964 14.7516 19.6116 14.8165 20.0946C14.8786 20.5561 14.9858 20.7536 15.1161 20.8839C15.2464 21.0142 15.4439 21.1214 15.9054 21.1835C16.3884 21.2484 17.036 21.25 18 21.25C18.964 21.25 19.6116 21.2484 20.0946 21.1835C20.5561 21.1214 20.7536 21.0142 20.8839 20.8839C21.0142 20.7536 21.1214 20.5561 21.1835 20.0946C21.2484 19.6116 21.25 18.964 21.25 18V6C21.25 5.03599 21.2484 4.38843 21.1835 3.90539C21.1214 3.44393 21.0142 3.24644 20.8839 3.11612C20.7536 2.9858 20.5561 2.87858 20.0946 2.81654C19.6116 2.7516 18.964 2.75 18 2.75C17.036 2.75 16.3884 2.7516 15.9054 2.81654Z"/> </g></svg></span>' : '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M7.23832 3.04445C5.65196 2.1818 3.75 3.31957 3.75 5.03299L3.75 18.9672C3.75 20.6806 5.65196 21.8184 7.23832 20.9557L20.0503 13.9886C21.6499 13.1188 21.6499 10.8814 20.0503 10.0116L7.23832 3.04445ZM2.25 5.03299C2.25 2.12798 5.41674 0.346438 7.95491 1.72669L20.7669 8.6938C23.411 10.1317 23.411 13.8685 20.7669 15.3064L7.95491 22.2735C5.41674 23.6537 2.25 21.8722 2.25 18.9672L2.25 5.03299Z"/> </g></svg></span>';
      toggleBtn.textContent = pState.running ? '暂停计时' : '开始计时';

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
    };

    openBtn.onclick = () => {
      const nextOpen = pop.hidden;
      pop.hidden = !nextOpen;
      openBtn.setAttribute('aria-expanded', String(nextOpen));
    };
    quickBtn.onclick = toggleRun;
    toggleBtn.onclick = toggleRun;
    resetBtn.onclick = () => {
      pState = readStore();
      pState.running = false;
      pState.endTimeMs = null;
      pState.remainingSec = totalSec();
      writeStore(pState);
      renderDock();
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
      if (!pop.hidden && !dock.contains(e.target)) {
        pop.hidden = true;
        openBtn.setAttribute('aria-expanded', 'false');
      }
    });

    setInterval(() => {
      if (!pState.running || !pState.endTimeMs) return;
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
      } else if (left !== pState.remainingSec) {
        pState.remainingSec = left;
        renderDock();
      }
    }, 500);

    window.addEventListener('storage', e => {
      if (e.key === STORAGE_KEY) {
        pState = readStore();
        renderDock();
      }
    });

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
      window.addEventListener('resize', () => {
        document.querySelectorAll('.has-fx-tab-ind').forEach(b => syncBarIndicator(b, false));
        document.querySelectorAll('.has-fx-pill-ind').forEach(b => syncBarIndicator(b, true));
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
    enhanceMarquee();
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
