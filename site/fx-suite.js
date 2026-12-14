(() => {
  const reducedMql = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedMql.matches;
  reducedMql.addEventListener?.('change', e => { reduced = e.matches; });

  // 0. Independent Curated Dark (NASA/NatGeo) & Light (Wikimedia/Unsplash) Ambient Backdrops
  const DARK_BACKDROPS = [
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

  const LIGHT_BACKDROPS = [
    {
      src: '/img/backdrops-light/light-01-bottomless-blue-pool-54453584411.webp',
      label: 'Wikimedia · 晶莹冰原纯净蓝池',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Bottomless_Blue_Pool_(54453584411).jpg',
    },
    {
      src: '/img/backdrops-light/light-02-frozen-lake-shinko-la-lahaul-jun24-a7cr-.webp',
      label: 'Wikimedia · 拉胡尔冰湖雪峰留白',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Frozen_Lake_Shinko_La_Lahaul_Jun24_A7CR_00315.jpg',
    },
    {
      src: '/img/backdrops-light/light-03-borkum-hauptstrand-2020-2691-bw.webp',
      label: 'Wikimedia · 北海博尔库姆静谧海岸',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Borkum,_Hauptstrand_--_2020_--_2691_(bw).jpg',
    },
    {
      src: '/img/backdrops-light/light-04-daylight-coastline.webp',
      label: 'Unsplash · 日光白沙浅海海岸线',
      kind: 'earth',
      href: 'https://unsplash.com/photos/KMn4VEeEPR8',
    },
    {
      src: '/img/backdrops-light/light-05-cavalos-nas-dunas-de-jericoacora-edited.webp',
      label: 'Wikimedia · 巴西杰里科科拉沙海晨光',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Cavalos_nas_dunas_de_Jericoacora_(edited).jpg',
    },
    {
      src: '/img/backdrops-light/light-06-d-lmen-kirchspiel-bauerschaft-b-rnste-20.webp',
      label: 'Wikimedia · 冬日雪原林间素描小径',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:D%C3%BClmen,_Kirchspiel,_Bauerschaft_B%C3%B6rnste_--_2021_--_4406_(bw).jpg',
    },
    {
      src: '/img/backdrops-light/light-07-d-lmen-hausd-lmen-distel-2021-5079.webp',
      label: 'Wikimedia · 晴雪冰晶微距散景',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:D%C3%BClmen,_Hausd%C3%BClmen,_Distel_--_2021_--_5079.jpg',
    },
    {
      src: '/img/backdrops-light/light-08-careening-of-a-pirogue-on-a-sandy-beach-.webp',
      label: 'Wikimedia · 湄公河晨雾静水浅滩',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Careening_of_a_pirogue_on_a_sandy_beach_of_a_tiny_island_in_the_Mekong_near_Don_Det_in_Laos.jpg',
    },
    {
      src: '/img/backdrops-light/light-09-bergtocht-van-gimillan-1805m-naar-colle-.webp',
      label: 'Wikimedia · 阿尔卑斯高空云海群峰',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Bergtocht_van_Gimillan_(1805m.)_naar_Colle_Tsa_S%C3%A8tse_in_Cogne_Valley_(Itali%C3%AB)._Zicht_op_de_omringende_alpentoppen_van_Gran_Paradiso_09.jpg',
    },
    {
      src: '/img/backdrops-light/light-10-de-zon-probeert-door-de-mist-te-breken-l.webp',
      label: 'Wikimedia · 霜原微光破雾小径',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:De_zon_probeert_door_de_mist_te_breken._Locatie,_Langweerderwielen_(Langwarder_Wielen)_en_omgeving_01.jpg',
    },
    {
      src: '/img/backdrops-light/light-11-knik-glacier-teeth-55573228595.webp',
      label: 'Wikimedia · 阿拉斯加冰川蓝冰裂隙',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Knik_Glacier_Teeth_(55573228595).jpg',
    },
    {
      src: '/img/backdrops-light/light-12-20250708-teide-03.webp',
      label: 'Wikimedia · 特德峰晴空高云天际',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:20250708_Teide_03.jpg',
    },
    {
      src: '/img/backdrops-light/light-13-bergtocht-van-alp-farur-1940-meter-via-s.webp',
      label: 'Wikimedia · 瑞士山地留白雾霭',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Bergtocht_van_Alp_Farur_(1940_meter)_via_Stelli_(2383_meter)_naar_G%C3%BCrgaletsch_(2560_meter)_010.jpg',
    },
    {
      src: '/img/backdrops-light/light-14-a-foggy-winter-morning.webp',
      label: 'Wikimedia · 晨雾朝阳田野剪影',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:A_foggy_winter_morning.jpg',
    },
    {
      src: '/img/backdrops-light/light-15-dike-in-frontignan.webp',
      label: 'Wikimedia · 地中海微澜静水海堤',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Dike_in_Frontignan.jpg',
    },
    {
      src: '/img/backdrops-light/light-16-bright-sand-dunes.webp',
      label: 'Unsplash · 晨雾林海极简天际',
      kind: 'earth',
      href: 'https://unsplash.com/photos/N_Y88TWmGwA',
    },
    {
      src: '/img/backdrops-light/light-17-breil-brigels-actm-02.webp',
      label: 'Wikimedia · 布赖尔斯高山碧湖云影',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Breil-Brigels._(actm)_02.jpg',
    },
    {
      src: '/img/backdrops-light/light-18-forest-road-slavne-2017-g8.webp',
      label: 'Wikimedia · 银装林道纯净飞雪',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Forest_road_Slavne_2017_G8.jpg',
    },
    {
      src: '/img/backdrops-light/light-19-angelus-hut-in-the-winter-nelson-lakes-n.webp',
      label: 'Wikimedia · 新西兰雪岭小屋曙光',
      kind: 'earth',
      href: 'https://commons.wikimedia.org/wiki/File:Angelus_Hut_in_the_winter,_Nelson_Lakes_National_Park,_New_Zealand.jpg',
    },
    {
      src: '/img/backdrops-light/light-20-minimal-snow-mist.webp',
      label: 'Unsplash · 静谧雪原极简雾凇',
      kind: 'earth',
      href: 'https://unsplash.com/photos/1920',
    },
  ];

  const getThemeMode = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  const getBackdropList = (mode = getThemeMode()) => (mode === 'light' ? LIGHT_BACKDROPS : DARK_BACKDROPS);
  let backdropStateApi = null;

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

    const loadIdx = (mode, list) => {
      try {
        const key = mode === 'light' ? 'fx-bg-idx-light' : 'fx-bg-idx-dark';
        const legacy = mode === 'dark' ? (localStorage.getItem('fx-bg-idx') || sessionStorage.getItem('fx-bg-idx')) : '';
        const raw = localStorage.getItem(key) || sessionStorage.getItem(key) || legacy || '';
        const saved = parseInt(raw, 10);
        if (!Number.isNaN(saved) && saved >= 0) return saved % list.length;
        return Math.floor(Math.random() * list.length);
      } catch {
        return 0;
      }
    };

    const idxByTheme = {
      dark: loadIdx('dark', DARK_BACKDROPS),
      light: loadIdx('light', LIGHT_BACKDROPS),
    };

    let activeSlide = slideA;
    let standbySlide = slideB;
    let stepSeq = 0;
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

    const updateCredits = (item, mode = getThemeMode()) => {
      ambient.dataset.sceneKind = mode === 'light' ? 'earth' : item.kind;
      ambient.dataset.backdropTheme = mode;
      document.querySelectorAll('[data-bg-credit]').forEach(a => {
        a.textContent = item.label;
        a.href = item.href;
      });
      const topBtn = document.getElementById('fx-bg-top-btn');
      if (topBtn) {
        const prefix = mode === 'light' ? '切换浅色背景影像' : '切换深色背景影像';
        const tip = `${prefix}（当前：${item.label}）`;
        topBtn.title = tip;
        topBtn.setAttribute('aria-label', tip);
      }
    };

    const advanceActive = () => {
      const mode = getThemeMode();
      const list = getBackdropList(mode);
      stepTo((idxByTheme[mode] + 1) % list.length, true, true, mode);
    };

    // Subtle topbar icon button right before #theme-toggle across all spaces
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle && themeToggle.parentNode && !document.getElementById('fx-bg-top-btn')) {
      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.id = 'fx-bg-top-btn';
      topBtn.className = 'icon-button';
      topBtn.innerHTML = '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M7.5 6.75C6.25736 6.75 5.25 7.75736 5.25 9C5.25 10.2426 6.25736 11.25 7.5 11.25C8.74264 11.25 9.75 10.2426 9.75 9C9.75 7.75736 8.74264 6.75 7.5 6.75ZM6.75 9C6.75 8.58579 7.08579 8.25 7.5 8.25C7.91421 8.25 8.25 8.58579 8.25 9C8.25 9.41421 7.91421 9.75 7.5 9.75C7.08579 9.75 6.75 9.41421 6.75 9Z"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M7.06739 2.75H16.9326C17.8851 2.74999 18.6456 2.74999 19.2599 2.80018C19.8899 2.85165 20.4318 2.95963 20.9295 3.21322C21.7291 3.62068 22.3793 4.27085 22.7868 5.07054C23.0404 5.56824 23.1483 6.11012 23.1998 6.74013C23.25 7.35438 23.25 8.1149 23.25 9.0673V14.9642L23.2502 14.9805C23.2501 15.9226 23.2494 16.6761 23.1978 17.2861C23.1455 17.9049 23.0371 18.4386 22.787 18.9296C22.3795 19.7293 21.7293 20.3794 20.9296 20.7869C20.4319 21.0405 19.8901 21.1485 19.26 21.1999C18.6458 21.2501 17.8853 21.2501 16.9329 21.2501H7.06755C6.11514 21.2501 5.35456 21.2501 4.74031 21.1999C4.1103 21.1485 3.56842 21.0405 3.07072 20.7869L3.03315 20.7675C2.9462 20.7221 2.86106 20.6738 2.77785 20.6228C2.1121 20.2144 1.56975 19.6292 1.21322 18.9295C0.959634 18.4318 0.85165 17.8899 0.800176 17.2599C0.749989 16.6456 0.749994 15.8851 0.75 14.9326V9.06739C0.749994 8.11495 0.749989 7.35439 0.800176 6.74013C0.85165 6.11012 0.959634 5.56824 1.21322 5.07054C1.62068 4.27085 2.27085 3.62068 3.07054 3.21322C3.56824 2.95963 4.11012 2.85165 4.74013 2.80018C5.35439 2.74999 6.11495 2.74999 7.06739 2.75ZM21.75 9.1V13.1697L17.7374 9.15709C17.054 8.47369 15.946 8.47368 15.2626 9.15707L9.49929 14.9201L8.25665 13.6772C7.57322 12.9936 6.46498 12.9935 5.78152 13.6771L2.29721 17.162L2.29519 17.1377C2.25058 16.5917 2.25 15.8925 2.25 14.9V9.1C2.25 8.10753 2.25058 7.40829 2.29519 6.86228C2.33909 6.32503 2.42184 6.00252 2.54973 5.75153C2.81338 5.23408 3.23408 4.81338 3.75153 4.54973C4.00252 4.42184 4.32503 4.33909 4.86228 4.29519C5.40829 4.25058 6.10753 4.25 7.1 4.25H16.9C17.8925 4.25 18.5917 4.25058 19.1377 4.29519C19.675 4.33909 19.9975 4.42184 20.2485 4.54973C20.7659 4.81338 21.1866 5.23408 21.4503 5.75153C21.5782 6.00252 21.6609 6.32503 21.7048 6.86228C21.7494 7.40829 21.75 8.10753 21.75 9.1ZM3.65565 19.399C3.57282 19.3526 3.49269 19.3021 3.41553 19.2477C3.20564 19.0997 3.01773 18.9231 2.85714 18.7234L6.84227 14.7377C6.93991 14.64 7.09822 14.64 7.19586 14.7377L8.96882 16.5111C9.10947 16.6518 9.30024 16.7308 9.49916 16.7308C9.69809 16.7308 9.88887 16.6518 10.0295 16.5112L16.3232 10.2178C16.4209 10.1201 16.5791 10.1201 16.6768 10.2178L21.7499 15.2908C21.749 16.0807 21.7433 16.6663 21.7048 17.1377C21.6609 17.675 21.5782 17.9975 21.4503 18.2485C21.1866 18.7659 20.7659 19.1866 20.2485 19.4503C19.9975 19.5782 19.675 19.6609 19.1377 19.7048C18.5917 19.7494 17.8925 19.75 16.9 19.75H7.1C6.10753 19.75 5.40829 19.7494 4.86228 19.7048C4.32503 19.6609 4.00252 19.5782 3.75153 19.4503C3.71919 19.4338 3.68722 19.4167 3.65565 19.399Z"/> </g></svg></span>';
      topBtn.addEventListener('click', advanceActive);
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
      nextBtn.title = '切换下一幅背景影像';
      nextBtn.setAttribute('aria-label', '切换下一幅背景影像');
      nextBtn.innerHTML = '<span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M2.93077 11.2003C3.00244 6.23968 7.07619 2.25 12.0789 2.25C15.3873 2.25 18.287 3.99427 19.8934 6.60721C20.1103 6.96007 20.0001 7.42199 19.6473 7.63892C19.2944 7.85585 18.8325 7.74565 18.6156 7.39279C17.2727 5.20845 14.8484 3.75 12.0789 3.75C7.8945 3.75 4.50372 7.0777 4.431 11.1982L4.83138 10.8009C5.12542 10.5092 5.60029 10.511 5.89203 10.8051C6.18377 11.0991 6.18191 11.574 5.88787 11.8657L4.20805 13.5324C3.91565 13.8225 3.44398 13.8225 3.15157 13.5324L1.47176 11.8657C1.17772 11.574 1.17585 11.0991 1.46759 10.8051C1.75933 10.5111 2.2342 10.5092 2.52824 10.8009L2.93077 11.2003ZM19.7864 10.4666C20.0786 10.1778 20.5487 10.1778 20.8409 10.4666L22.5271 12.1333C22.8217 12.4244 22.8245 12.8993 22.5333 13.1939C22.2421 13.4885 21.7673 13.4913 21.4727 13.2001L21.0628 12.7949C20.9934 17.7604 16.9017 21.75 11.8825 21.75C8.56379 21.75 5.65381 20.007 4.0412 17.3939C3.82366 17.0414 3.93307 16.5793 4.28557 16.3618C4.63806 16.1442 5.10016 16.2536 5.31769 16.6061C6.6656 18.7903 9.09999 20.25 11.8825 20.25C16.0887 20.25 19.4922 16.9171 19.5625 12.7969L19.1546 13.2001C18.86 13.4913 18.3852 13.4885 18.094 13.1939C17.8028 12.8993 17.8056 12.4244 18.1002 12.1333L19.7864 10.4666Z"/> </g></svg></span>';
      nextBtn.addEventListener('click', advanceActive);
      wrap.appendChild(nextBtn);
    }

    const footer = document.querySelector('.site-footer');
    if (footer && !footer.querySelector('.fx-bg-switcher')) {
      const wrap = document.createElement('span');
      wrap.className = 'fx-bg-switcher';
      wrap.innerHTML = '<a data-bg-credit="1" target="_blank" rel="noopener noreferrer"></a><button type="button" class="fx-bg-next-btn" title="切换下一幅背景影像" aria-label="切换下一幅背景影像"><span class="reicon-wrap" aria-hidden="true"><svg class="reicon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g fill="currentColor"> <path fill-rule="evenodd" clip-rule="evenodd" d="M2.93077 11.2003C3.00244 6.23968 7.07619 2.25 12.0789 2.25C15.3873 2.25 18.287 3.99427 19.8934 6.60721C20.1103 6.96007 20.0001 7.42199 19.6473 7.63892C19.2944 7.85585 18.8325 7.74565 18.6156 7.39279C17.2727 5.20845 14.8484 3.75 12.0789 3.75C7.8945 3.75 4.50372 7.0777 4.431 11.1982L4.83138 10.8009C5.12542 10.5092 5.60029 10.511 5.89203 10.8051C6.18377 11.0991 6.18191 11.574 5.88787 11.8657L4.20805 13.5324C3.91565 13.8225 3.44398 13.8225 3.15157 13.5324L1.47176 11.8657C1.17772 11.574 1.17585 11.0991 1.46759 10.8051C1.75933 10.5111 2.2342 10.5092 2.52824 10.8009L2.93077 11.2003ZM19.7864 10.4666C20.0786 10.1778 20.5487 10.1778 20.8409 10.4666L22.5271 12.1333C22.8217 12.4244 22.8245 12.8993 22.5333 13.1939C22.2421 13.4885 21.7673 13.4913 21.4727 13.2001L21.0628 12.7949C20.9934 17.7604 16.9017 21.75 11.8825 21.75C8.56379 21.75 5.65381 20.007 4.0412 17.3939C3.82366 17.0414 3.93307 16.5793 4.28557 16.3618C4.63806 16.1442 5.10016 16.2536 5.31769 16.6061C6.6656 18.7903 9.09999 20.25 11.8825 20.25C16.0887 20.25 19.4922 16.9171 19.5625 12.7969L19.1546 13.2001C18.86 13.4913 18.3852 13.4885 18.094 13.1939C17.8028 12.8993 17.8056 12.4244 18.1002 12.1333L19.7864 10.4666Z"/> </g></svg></span></button>';
      wrap.querySelector('button').addEventListener('click', advanceActive);
      footer.appendChild(wrap);
    }

    const saveIdx = (mode, v) => {
      try {
        const key = mode === 'light' ? 'fx-bg-idx-light' : 'fx-bg-idx-dark';
        localStorage.setItem(key, String(v));
        sessionStorage.setItem(key, String(v));
        if (mode === 'dark') localStorage.setItem('fx-bg-idx', String(v));
      } catch {}
    };

    const showInitial = async () => {
      const mode = getThemeMode();
      const list = getBackdropList(mode);
      const curIdx = idxByTheme[mode];
      const cur = list[curIdx];
      updateCredits(cur, mode);
      const resolvedUrl = await preload(cur.src);
      if (resolvedUrl) {
        activeSlide.style.backgroundImage = `url('${resolvedUrl}')`;
        requestAnimationFrame(() => activeSlide.classList.add('is-active'));
      }
      saveIdx(mode, curIdx);
      setTimeout(() => preload(list[(curIdx + 1) % list.length].src), 2500);
    };

    const stepTo = async (nextIdx, manual = false, broadcast = true, explicitMode = null) => {
      const mode = explicitMode || getThemeMode();
      const list = getBackdropList(mode);
      const normIdx = ((nextIdx % list.length) + list.length) % list.length;
      const mySeq = ++stepSeq;
      const target = list[normIdx];
      const resolvedUrl = await preload(target.src);
      if (!resolvedUrl || mySeq !== stepSeq) return;
      if (getThemeMode() !== mode) return;

      idxByTheme[mode] = normIdx;
      if (broadcast) saveIdx(mode, normIdx);
      updateCredits(target, mode);

      standbySlide.classList.remove('is-active');
      standbySlide.style.transition = 'none';
      standbySlide.style.transform = 'scale(1.015)';
      standbySlide.style.backgroundImage = `url('${resolvedUrl}')`;
      void standbySlide.offsetWidth;
      standbySlide.style.transition = '';

      requestAnimationFrame(() => {
        if (mySeq !== stepSeq) return;
        standbySlide.classList.add('is-active');
        activeSlide.classList.remove('is-active');
        const prev = activeSlide;
        activeSlide = standbySlide;
        standbySlide = prev;
      });

      if (manual) scheduleNext();
      const upcoming = list[(normIdx + 1) % list.length].src;
      setTimeout(() => preload(upcoming), 3000);
    };

    let lastObservedTheme = getThemeMode();
    if ('MutationObserver' in window) {
      new MutationObserver(() => {
        const nextMode = getThemeMode();
        if (nextMode !== lastObservedTheme) {
          lastObservedTheme = nextMode;
          stepTo(idxByTheme[nextMode], true, false, nextMode);
        }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    window.addEventListener('storage', e => {
      if (e.key === 'fx-bg-idx-light' && e.newValue != null) {
        const extIdx = parseInt(e.newValue, 10);
        if (!Number.isNaN(extIdx) && extIdx >= 0) {
          const norm = extIdx % LIGHT_BACKDROPS.length;
          if (norm !== idxByTheme.light) {
            idxByTheme.light = norm;
            if (getThemeMode() === 'light') stepTo(norm, true, false, 'light');
          }
        }
      } else if ((e.key === 'fx-bg-idx-dark' || e.key === 'fx-bg-idx') && e.newValue != null) {
        const extIdx = parseInt(e.newValue, 10);
        if (!Number.isNaN(extIdx) && extIdx >= 0) {
          const norm = extIdx % DARK_BACKDROPS.length;
          if (norm !== idxByTheme.dark) {
            idxByTheme.dark = norm;
            if (getThemeMode() === 'dark') stepTo(norm, true, false, 'dark');
          }
        }
      }
    });

    const scheduleNext = () => {
      clearInterval(timerId);
      if (reduced) return;
      timerId = setInterval(() => {
        if (!document.hidden) {
          const mode = getThemeMode();
          const list = getBackdropList(mode);
          stepTo((idxByTheme[mode] + 1) % list.length, false, true, mode);
        }
      }, INTERVAL_MS);
    };

    backdropStateApi = () => {
      const mode = getThemeMode();
      const list = getBackdropList(mode);
      return {
        theme: mode,
        darkCount: DARK_BACKDROPS.length,
        lightCount: LIGHT_BACKDROPS.length,
        idx: idxByTheme[mode],
        idxDark: idxByTheme.dark,
        idxLight: idxByTheme.light,
        src: list[idxByTheme[mode]]?.src || '',
      };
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
      if (getThemeMode() === 'light') return;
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
        if (!document.hidden && !reduced && getThemeMode() !== 'light' && !document.body.classList.contains('is-reader-page') && now - lastDraw >= 90) {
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
  const TIERS = ['sm', 'md', 'lg', 'xl', 'xxl'];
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
    } else if (e.key === 'terminal-font-tier') {
      if (e.newValue && TIERS.includes(e.newValue)) {
        document.documentElement.dataset.fontTier = e.newValue;
        document.querySelectorAll('.reader-tools, .reader-controls').forEach(tools => {
          const i = getTierIdx();
          const dec = tools.querySelector('.fx-tool-btn[title="缩小字号"]');
          const inc = tools.querySelector('.fx-tool-btn[title="放大字号"]');
          if (dec) dec.disabled = i === 0;
          if (inc) inc.disabled = i === TIERS.length - 1;
        });
      }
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
      if (nextOpen) {
        pop.hidden = false;
        openBtn.setAttribute('aria-expanded', 'true');
        if (window.ZjfMotion) {
          window.ZjfMotion.animatePopoverOpen(pop, openBtn, '.fx-pomo-modes, .fx-pomo-actions, .fx-pomo-sound-row');
        }
      } else {
        pop.hidden = true;
        openBtn.setAttribute('aria-expanded', 'false');
      }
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

  // 9. ZjfMotion: Unified Continuity Animation Engine + Sliding Indicators
  const EASE_IO = 'cubic-bezier(.32, .72, 0, 1)';
  const EASE_REORDER = 'ease-in-out';
  const activeAnims = new WeakMap();
  const prevIndicatorRects = new Map();
  let lastInputKeyboard = false;
  let lastKeyTime = 0;

  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape' || e.key === 'k' || e.key === 'K' || e.key === '/' || e.key?.startsWith('Arrow') || e.key === 'Tab') {
      lastInputKeyboard = true;
      lastKeyTime = performance.now();
    }
  }, { capture: true, passive: true });
  document.addEventListener('pointerdown', () => { lastInputKeyboard = false; }, { capture: true, passive: true });

  const isMob = () => window.matchMedia('(max-width: 1023px)').matches;
  const isRed = () => reducedMql.matches;
  const isKb = () => lastInputKeyboard && (performance.now() - lastKeyTime < 600);

  function getDur(kind, kbOverride = null) {
    if (isRed()) return 150;
    const m = isMob();
    const kb = kbOverride === null ? isKb() : Boolean(kbOverride);
    let base = 350;
    if (kind === 'fullscreen') base = m ? 520 : 350;
    else if (kind === 'drawer') base = m ? 400 : 270;
    else if (kind === 'pill') base = m ? 420 : 280;
    else if (kind === 'reorder') base = m ? 340 : 230;
    return kb ? Math.max(180, Math.round(base * 0.72)) : base;
  }

  function runAnim(el, keyframes, opts) {
    if (!el || typeof el.animate !== 'function') return null;
    const prev = activeAnims.get(el);
    if (prev) {
      try {
        if (typeof prev.commitStyles === 'function') prev.commitStyles();
      } catch {}
      try { prev.cancel(); } catch {}
    }
    try {
      const a = el.animate(keyframes, { fill: 'none', ...opts });
      activeAnims.set(el, a);
      a.finished.then(() => {
        if (activeAnims.get(el) === a) activeAnims.delete(el);
      }).catch(() => {
        if (activeAnims.get(el) === a) activeAnims.delete(el);
      });
      return a;
    } catch {
      return null;
    }
  }

  function staggerRevealChildren(container, itemSelector, delayBase = 0) {
    if (!container || !itemSelector) return;
    const items = [...container.querySelectorAll(itemSelector)].slice(0, 12);
    if (!items.length) return;
    if (isRed()) {
      items.forEach(it => runAnim(it, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' }));
      return;
    }
    items.forEach((it, idx) => {
      it.style.opacity = '0';
      const anim = runAnim(it, [
        { opacity: 0, transform: 'translate3d(0, 6px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ], {
        duration: 210,
        delay: delayBase + Math.min(idx, 10) * 25,
        easing: EASE_IO,
        fill: 'backwards',
      });
      if (anim) {
        anim.finished.finally(() => { it.style.opacity = ''; });
      } else {
        it.style.opacity = '';
      }
    });
  }

  function animatePopoverOpen(popEl, triggerEl, childSelector = null) {
    if (!popEl) return;
    if (isRed()) {
      runAnim(popEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      return;
    }
    const trig = triggerEl?.getBoundingClientRect?.();
    const end = popEl.getBoundingClientRect();
    let dx = 0, dy = 12, sx = 0.88, sy = 0.84;
    if (trig && end.width > 0 && end.height > 0) {
      dx = (trig.left + trig.width / 2) - (end.left + end.width / 2);
      dy = (trig.top + trig.height / 2) - (end.top + end.height / 2);
      sx = Math.max(0.28, Math.min(0.95, trig.width / end.width));
      sy = Math.max(0.22, Math.min(0.95, trig.height / end.height));
    }
    const d = getDur('drawer');
    runAnim(popEl, [
      { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.72 },
      { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 },
    ], { duration: d, easing: EASE_IO });
    if (childSelector) {
      staggerRevealChildren(popEl, childSelector, Math.round(d * 0.48));
    }
  }

  // Mode d: Command / Search Palette
  let cmdCloseToken = 0;
  function openCmdPalette(modalEl, dialogEl, triggerEl, opts = {}) {
    if (!modalEl || !dialogEl) return;
    cmdCloseToken += 1;
    const kb = opts.isKeyboard ?? isKb();
    const trig = (triggerEl && triggerEl.getBoundingClientRect && triggerEl.offsetWidth > 0)
      ? triggerEl.getBoundingClientRect()
      : null;

    modalEl.hidden = false;
    modalEl.classList.remove('is-closing');
    modalEl.classList.add('is-open');

    if (isRed()) {
      runAnim(modalEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      runAnim(dialogEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      return;
    }

    const end = dialogEl.getBoundingClientRect();
    const d = getDur('drawer', kb);
    runAnim(modalEl, [{ opacity: 0 }, { opacity: 1 }], { duration: Math.round(d * 0.8), easing: EASE_IO });

    if (trig && end.width > 0 && end.height > 0) {
      const dx = (trig.left + trig.width / 2) - (end.left + end.width / 2);
      const dy = (trig.top + trig.height / 2) - (end.top + end.height / 2);
      const sx = Math.max(0.26, Math.min(0.92, trig.width / end.width));
      const sy = Math.max(0.14, Math.min(0.92, trig.height / end.height));
      runAnim(dialogEl, [
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.78 },
        { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 },
      ], { duration: d, easing: EASE_IO });
    } else {
      runAnim(dialogEl, [
        { transform: 'translate3d(0, -18px, 0) scale(0.96)', opacity: 0.5 },
        { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
      ], { duration: d, easing: EASE_IO });
    }

    const listEl = dialogEl.querySelector('.cmd-list');
    const footEl = dialogEl.querySelector('.cmd-foot, .cmd-footer');
    const delay = Math.round(d * 0.48);
    if (listEl) staggerRevealChildren(listEl, '.cmd-item', delay);
    if (footEl) {
      runAnim(footEl, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: 0.48 },
        { opacity: 1, offset: 1 },
      ], { duration: d, easing: EASE_IO });
    }
  }

  function closeCmdPalette(modalEl, dialogEl, triggerEl, onDone) {
    if (!modalEl || modalEl.hidden) return;
    const token = ++cmdCloseToken;
    modalEl.classList.remove('is-open');
    modalEl.classList.add('is-closing');

    const finish = () => {
      if (token !== cmdCloseToken) return;
      modalEl.hidden = true;
      modalEl.classList.remove('is-closing');
      if (typeof onDone === 'function') onDone();
      if (triggerEl && triggerEl.isConnected && typeof triggerEl.focus === 'function') {
        triggerEl.focus({ preventScroll: true });
      }
    };

    if (isRed()) {
      const a = runAnim(modalEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease' });
      if (a) a.finished.then(finish).catch(finish);
      else finish();
      return;
    }

    const d = Math.round(getDur('drawer') * 0.85);
    const trig = (triggerEl && triggerEl.getBoundingClientRect && triggerEl.offsetWidth > 0)
      ? triggerEl.getBoundingClientRect()
      : null;
    const cur = dialogEl?.getBoundingClientRect?.();

    runAnim(modalEl, [{ opacity: 1 }, { opacity: 0 }], { duration: d, easing: EASE_IO });
    let anim = null;
    if (dialogEl && trig && cur && cur.width > 0 && cur.height > 0) {
      const dx = (trig.left + trig.width / 2) - (cur.left + cur.width / 2);
      const dy = (trig.top + trig.height / 2) - (cur.top + cur.height / 2);
      const sx = Math.max(0.26, Math.min(0.92, trig.width / cur.width));
      const sy = Math.max(0.14, Math.min(0.92, trig.height / cur.height));
      anim = runAnim(dialogEl, [
        { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.2 },
      ], { duration: d, easing: EASE_IO });
    } else if (dialogEl) {
      anim = runAnim(dialogEl, [
        { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
        { transform: 'translate3d(0, -14px, 0) scale(0.96)', opacity: 0 },
      ], { duration: d, easing: EASE_IO });
    }
    if (anim) anim.finished.then(finish).catch(finish);
    else finish();
  }

  function flipFilterList(listEl, renderFn, keyFn) {
    if (!listEl) { renderFn(); return; }
    const oldRects = new Map();
    if (!isRed()) {
      [...listEl.children].forEach((el, i) => {
        const k = keyFn ? keyFn(el, i) : (el.dataset.cmdKey || el.getAttribute('href') || el.textContent?.slice(0, 40) || String(i));
        if (k) oldRects.set(k, el.getBoundingClientRect());
      });
    }
    renderFn();
    if (isRed()) {
      runAnim(listEl, [{ opacity: 0.45 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      return;
    }
    let newCount = 0;
    const d = getDur('reorder');
    [...listEl.children].forEach((el, i) => {
      const k = keyFn ? keyFn(el, i) : (el.dataset.cmdKey || el.getAttribute('href') || el.textContent?.slice(0, 40) || String(i));
      const prev = k ? oldRects.get(k) : null;
      if (prev) {
        const next = el.getBoundingClientRect();
        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          runAnim(el, [
            { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ], { duration: d, easing: EASE_REORDER });
        }
      } else {
        const delay = Math.min(newCount++, 8) * 25;
        runAnim(el, [
          { opacity: 0, transform: 'translate3d(0, 6px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: 190, delay, easing: EASE_IO, fill: 'backwards' });
      }
    });
  }

  // Modes a & b: Card / Row Navigation Shared-Element FLIP
  let pendingNavSource = null;
  function captureNavSource(cardOrRowEl, titleEl, targetId, extra = {}) {
    if (!cardOrRowEl || !cardOrRowEl.getBoundingClientRect) return;
    const tEl = titleEl || cardOrRowEl.querySelector('h2, h3, .card-title, .seg-title');
    const rect = cardOrRowEl.getBoundingClientRect();
    const tRect = tEl ? tEl.getBoundingClientRect() : null;
    const tFs = tEl ? parseFloat(getComputedStyle(tEl).fontSize) || 18 : 18;
    const metaEl = extra.metaEl || cardOrRowEl.querySelector('.badge, .chip, .chapter-number, time, .seg-ticker');
    const mRect = metaEl ? metaEl.getBoundingClientRect() : null;
    const sparkEl = extra.sparkEl || cardOrRowEl.querySelector('.jf-spark');
    const sRect = sparkEl ? sparkEl.getBoundingClientRect() : null;
    pendingNavSource = {
      targetId: String(targetId || ''),
      rect,
      titleRect: tRect,
      titleFontSize: tFs,
      metaRect: mRect,
      sparkRect: sRect,
      ts: performance.now(),
    };
  }

  function consumeNavSource(targetId = '') {
    if (!pendingNavSource) return null;
    const age = performance.now() - pendingNavSource.ts;
    const src = pendingNavSource;
    pendingNavSource = null;
    if (age > 1500) return null;
    if (targetId && src.targetId && !String(targetId).includes(src.targetId) && !String(src.targetId).includes(targetId)) {
      return src;
    }
    return src;
  }

  function animateNavTarget(opts = {}) {
    const { containerEl, headerEl, titleEl, bodyEl, targetId = '', metaEl = null, sparkEl = null } = opts;
    const src = consumeNavSource(targetId);
    if (isRed()) {
      if (containerEl) runAnim(containerEl, [{ opacity: 0.35 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      return false;
    }
    if (!src) return false;
    const d = getDur('fullscreen');

    if (headerEl && src.rect && headerEl.getBoundingClientRect) {
      const dst = headerEl.getBoundingClientRect();
      if (dst.width > 0 && dst.height > 0) {
        const dx = (src.rect.left + src.rect.width / 2) - (dst.left + dst.width / 2);
        const dy = (src.rect.top + src.rect.height / 2) - (dst.top + dst.height / 2);
        const sx = Math.max(0.45, Math.min(1.4, src.rect.width / dst.width));
        const sy = Math.max(0.4, Math.min(1.4, src.rect.height / dst.height));
        headerEl.style.zIndex = '5';
        const ha = runAnim(headerEl, [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.85 },
          { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 },
        ], { duration: d, easing: EASE_IO });
        if (ha) ha.finished.finally(() => { headerEl.style.zIndex = ''; });
      }
    }

    if (titleEl && src.titleRect && titleEl.getBoundingClientRect) {
      const dstT = titleEl.getBoundingClientRect();
      const dstFs = parseFloat(getComputedStyle(titleEl).fontSize) || 24;
      const scale = Math.max(0.55, Math.min(1.2, src.titleFontSize / Math.max(12, dstFs)));
      const dx = src.titleRect.left - dstT.left;
      const dy = src.titleRect.top - dstT.top;
      titleEl.style.transformOrigin = 'left top';
      runAnim(titleEl, [
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})` },
        { transform: 'translate3d(0, 0, 0) scale(1)' },
      ], { duration: d, easing: EASE_IO });
    }

    if (metaEl && src.metaRect && metaEl.getBoundingClientRect) {
      const dstM = metaEl.getBoundingClientRect();
      const dx = src.metaRect.left - dstM.left;
      const dy = src.metaRect.top - dstM.top;
      runAnim(metaEl, [
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ], { duration: d, easing: EASE_IO });
    }

    if (sparkEl && src.sparkRect && sparkEl.getBoundingClientRect) {
      const dstS = sparkEl.getBoundingClientRect();
      if (dstS.width > 0 && dstS.height > 0) {
        const dx = (src.sparkRect.left + src.sparkRect.width / 2) - (dstS.left + dstS.width / 2);
        const dy = (src.sparkRect.top + src.sparkRect.height / 2) - (dstS.top + dstS.height / 2);
        const sx = Math.max(0.15, Math.min(1.2, src.sparkRect.width / dstS.width));
        const sy = Math.max(0.15, Math.min(1.2, src.sparkRect.height / dstS.height));
        runAnim(sparkEl, [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})` },
          { transform: 'translate3d(0, 0, 0) scale(1, 1)' },
        ], { duration: d, easing: EASE_IO });
      }
    }

    if (bodyEl) {
      runAnim(bodyEl, [
        { opacity: 0, offset: 0 },
        { opacity: 0, transform: 'translate3d(0, 10px, 0)', offset: 0.48 },
        { opacity: 1, transform: 'translate3d(0, 0, 0)', offset: 1 },
      ], { duration: d, easing: EASE_IO });
    }
    return true;
  }

  // Mode a: Scroll Header Title into Centered Topbar
  function bindScrollHeaderTitle(headingEl) {
    const topbar = document.getElementById('topbar');
    if (!topbar || !headingEl) return () => {};
    const host = topbar.querySelector('.topbar-left') || topbar;
    let titlePill = topbar.querySelector('.zjf-topbar-title');
    if (!titlePill) {
      titlePill = document.createElement('div');
      titlePill.className = 'zjf-topbar-title';
      titlePill.setAttribute('aria-hidden', 'true');
      host.appendChild(titlePill);
    } else if (titlePill.parentNode !== host) {
      host.appendChild(titlePill);
    }
    titlePill.textContent = (headingEl.textContent || '').trim();
    titlePill.classList.remove('is-shown');
    topbar.classList.remove('has-collapsed-title');

    const update = () => {
      if (!headingEl.isConnected) {
        titlePill.classList.remove('is-shown');
        topbar.classList.remove('has-collapsed-title');
        return;
      }
      const r = headingEl.getBoundingClientRect();
      const topH = topbar.getBoundingClientRect().height || 56;
      const collapsed = r.bottom <= topH + 4;
      titlePill.classList.toggle('is-shown', collapsed);
      topbar.classList.toggle('has-collapsed-title', collapsed);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', update);
      titlePill.classList.remove('is-shown');
      topbar.classList.remove('has-collapsed-title');
    };
  }

  // Mode g: Sliding Pill with Leading-Edge Stretch & 15% Midpoint Compression
  function syncPillIndicator(bar, opts = {}, instant = false) {
    const { isUnderline = false } = opts;
    let ind = bar.querySelector(':scope > .zjf-pill-indicator');
    if (!ind) {
      ind = document.createElement('span');
      ind.className = 'zjf-pill-indicator';
      ind.setAttribute('aria-hidden', 'true');
      bar.prepend(ind);
    }
    const activeEl = bar.querySelector('.active, .is-active, [aria-selected="true"]');
    const key = bar.dataset.fxIndKey;
    if (!activeEl || activeEl.offsetWidth === 0 || activeEl.offsetHeight === 0) {
      ind.style.opacity = '0';
      return;
    }

    const x = activeEl.offsetLeft;
    const y = isUnderline ? (bar.clientHeight - 2) : activeEl.offsetTop;
    const w = activeEl.offsetWidth;
    const h = isUnderline ? 2 : activeEl.offsetHeight;
    const target = { x, y, w, h };

    const setStaticRect = r => {
      ind.style.width = `${r.w}px`;
      ind.style.height = `${r.h}px`;
      ind.style.transform = `translate3d(${r.x}px, ${r.y}px, 0)`;
      ind.style.opacity = '1';
    };

    const prev = key ? prevIndicatorRects.get(key) : null;
    if (key) prevIndicatorRects.set(key, target);

    if (instant || !prev || (Math.abs(prev.x - target.x) < 1 && Math.abs(prev.y - target.y) < 1 && Math.abs(prev.w - target.w) < 1)) {
      setStaticRect(target);
      return;
    }

    if (isRed()) {
      setStaticRect(target);
      runAnim(ind, [{ opacity: 0.35 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      return;
    }

    const d = getDur('pill');
    const movingRight = target.x >= prev.x;
    const prevRight = prev.x + prev.w;
    const targetRight = target.x + target.w;
    const spanX = Math.abs(target.x - prev.x);
    const stretchW = Math.max(prev.w, target.w, Math.min(Math.max(prevRight, targetRight) - Math.min(prev.x, target.x), Math.max(prev.w, target.w) + spanX * 0.45));
    const midX = movingRight
      ? prev.x + (target.x - prev.x) * 0.58
      : target.x + (prev.x - target.x) * 0.16;
    const midScaleX = stretchW / Math.max(1, target.w);
    const prevScaleX = prev.w / Math.max(1, target.w);
    const prevScaleY = prev.h / Math.max(1, target.h);

    setStaticRect(target);
    runAnim(ind, [
      { transform: `translate3d(${prev.x}px, ${prev.y}px, 0) scale(${prevScaleX.toFixed(3)}, ${prevScaleY.toFixed(3)})`, offset: 0 },
      { transform: `translate3d(${midX.toFixed(1)}px, ${((prev.y + target.y) / 2).toFixed(1)}px, 0) scale(${midScaleX.toFixed(3)}, ${isUnderline ? 1 : 0.85})`, offset: 0.45 },
      { transform: `translate3d(${target.x}px, ${target.y}px, 0) scale(1, 1)`, offset: 1 },
    ], { duration: d, easing: EASE_IO });
  }

  function attachSlidingPill(bar, opts = {}, idx = 0) {
    if (!bar) return;
    if (!bar.dataset.fxIndKey) {
      const base = bar.className.split(/\s+/).filter(c => !c.startsWith('has-fx-') && !c.startsWith('zjf-')).join('.');
      const label = bar.id || bar.getAttribute('aria-label') || String(idx);
      bar.dataset.fxIndKey = `${base}|${label}`;
    }
    bar.classList.add('zjf-pill-host');
    if (opts.isUnderline) bar.classList.add('is-underline');
    if (opts.isRound) bar.classList.add('is-round');
    if (opts.isNav) bar.classList.add('is-nav');
    bar._zjfPillOpts = opts;

    if (!bar.dataset.fxIndObs && 'MutationObserver' in window) {
      bar.dataset.fxIndObs = '1';
      const barMo = new MutationObserver(() => {
        requestAnimationFrame(() => syncPillIndicator(bar, bar._zjfPillOpts || opts, false));
      });
      barMo.observe(bar, { attributes: true, subtree: true, attributeFilter: ['class', 'aria-selected'] });
    }
    requestAnimationFrame(() => syncPillIndicator(bar, opts, true));
  }

  function refreshAllPills(instant = false) {
    document.querySelectorAll('.zjf-pill-host').forEach(b => {
      syncPillIndicator(b, b._zjfPillOpts || {}, instant);
    });
  }

  // Modes b & f: Gesture-Enabled Opaque Drawers (Mobile 1:1 Drag + Scale 0.82 + Velocity, Desktop Origin)
  function bindGestureDrawer(opts) {
    const { drawerEl, backdropEl, edge = 'left', isOpenFn, closeFn, staggerSelector = null } = opts || {};
    if (!drawerEl || drawerEl.dataset.zjfGestureBound === '1') return null;
    drawerEl.dataset.zjfGestureBound = '1';

    let startX = 0, startY = 0, lastX = 0, lastY = 0, lastT = 0, vx = 0, vy = 0;
    let dragging = false, axisLocked = null;

    drawerEl.addEventListener('pointerdown', e => {
      if (!isMob() || (isOpenFn && !isOpenFn())) return;
      if (e.target?.closest?.('input, textarea, select, [role="slider"]')) return;
      if (edge === 'bottom' && drawerEl.scrollTop > 4) return;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      lastT = performance.now();
      vx = 0; vy = 0;
      dragging = true;
      axisLocked = null;
    }, { passive: true });

    drawerEl.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!axisLocked) {
        if (Math.hypot(dx, dy) < 8) return;
        if (edge === 'bottom') axisLocked = Math.abs(dy) > Math.abs(dx) && dy > 0 ? 'y' : 'cancel';
        else if (edge === 'left') axisLocked = Math.abs(dx) > Math.abs(dy) && dx < 0 ? 'x' : 'cancel';
        else if (edge === 'right') axisLocked = Math.abs(dx) > Math.abs(dy) && dx > 0 ? 'x' : 'cancel';
        if (axisLocked === 'cancel') { dragging = false; return; }
      }
      const now = performance.now();
      const dt = Math.max(8, now - lastT);
      vx = (e.clientX - lastX) / dt;
      vy = (e.clientY - lastY) / dt;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = now;

      let progress = 0;
      let tx = 0, ty = 0;
      if (edge === 'left') {
        tx = Math.min(0, dx);
        progress = Math.min(1, Math.abs(tx) / Math.max(120, drawerEl.offsetWidth));
      } else if (edge === 'right') {
        tx = Math.max(0, dx);
        progress = Math.min(1, tx / Math.max(120, drawerEl.offsetWidth));
      } else {
        ty = Math.max(0, dy);
        progress = Math.min(1, ty / Math.max(180, drawerEl.offsetHeight * 0.6));
      }
      const scale = 1 - 0.18 * progress;
      drawerEl.style.transition = 'none';
      drawerEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      if (backdropEl) backdropEl.style.opacity = String(Math.max(0, 1 - progress));
    }, { passive: true });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (!axisLocked || axisLocked === 'cancel') return;
      const dx = lastX - startX;
      const dy = lastY - startY;
      const shouldClose =
        (edge === 'left' && (dx < -drawerEl.offsetWidth * 0.34 || vx < -0.45)) ||
        (edge === 'right' && (dx > drawerEl.offsetWidth * 0.34 || vx > 0.45)) ||
        (edge === 'bottom' && (dy > 110 || vy > 0.45));

      const prevT = drawerEl.style.transform;
      drawerEl.style.transition = '';
      drawerEl.style.transform = '';
      if (backdropEl) backdropEl.style.opacity = '';
      if (shouldClose && typeof closeFn === 'function') {
        closeFn();
      } else if (!isRed()) {
        runAnim(drawerEl, [
          { transform: prevT || 'scale(0.95)' },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ], { duration: getDur('drawer'), easing: EASE_IO });
      }
    };
    drawerEl.addEventListener('pointerup', endDrag, { passive: true });
    drawerEl.addEventListener('pointercancel', endDrag, { passive: true });

    return {
      onAfterOpen: triggerEl => {
        if (staggerSelector) {
          staggerRevealChildren(drawerEl, staggerSelector, Math.round(getDur('drawer') * 0.48));
        }
        if (triggerEl && !isMob() && !isRed() && edge !== 'left') {
          const trig = triggerEl.getBoundingClientRect?.();
          const end = drawerEl.getBoundingClientRect?.();
          if (trig && end && end.width > 0) {
            const dx = (trig.left + trig.width / 2) - (end.left + end.width / 2);
            const dy = (trig.top + trig.height / 2) - (end.top + end.height / 2);
            runAnim(drawerEl, [
              { transform: `translate3d(${Math.min(180, Math.max(-180, dx * 0.35)).toFixed(1)}px, ${Math.min(120, Math.max(-120, dy * 0.25)).toFixed(1)}px, 0) scale(0.92)`, opacity: 0.7 },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
            ], { duration: getDur('drawer'), easing: EASE_IO });
          }
        }
      },
    };
  }

  // Mode h: Grid / List FLIP Reorder (never cuts diagonally across rows)
  function flipGridReorder(containerEl, renderFn, keyFn = null) {
    if (!containerEl) { renderFn(); return; }
    const oldRects = new Map();
    const getKey = (el, idx) => (keyFn ? keyFn(el, idx) : null) || el.dataset?.flipKey || el.getAttribute?.('href') || el.querySelector?.('h3, h2, .card-title')?.textContent?.trim() || String(idx);
    if (!isRed()) {
      [...containerEl.children].forEach((el, idx) => {
        if (el.nodeType === 1) oldRects.set(getKey(el, idx), el.getBoundingClientRect());
      });
    }
    renderFn();
    if (isRed()) {
      runAnim(containerEl, [{ opacity: 0.45 }, { opacity: 1 }], { duration: 150, easing: 'ease' });
      return;
    }
    const d = getDur('reorder');
    const cRect = containerEl.getBoundingClientRect();
    let newIdx = 0;
    [...containerEl.children].forEach((el, idx) => {
      if (el.nodeType !== 1) return;
      const prev = oldRects.get(getKey(el, idx));
      const next = el.getBoundingClientRect();
      if (!prev) {
        const delay = Math.min(newIdx++, 8) * 25;
        runAnim(el, [
          { opacity: 0, transform: 'translate3d(0, 8px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: d, delay, easing: EASE_IO, fill: 'backwards' });
        return;
      }
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      const isCrossRow = Math.abs(dy) > 16 && Math.abs(dx) > 24;
      if (isCrossRow) {
        const exitShift = Math.max(24, Math.min(72, cRect.right - prev.right + 28));
        const enterShift = Math.max(24, Math.min(72, next.left - cRect.left + 28));
        runAnim(el, [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`, opacity: 1, offset: 0 },
          { transform: `translate3d(${(dx + exitShift).toFixed(1)}px, ${dy.toFixed(1)}px, 0)`, opacity: 0.2, offset: 0.42 },
          { transform: `translate3d(${(-enterShift).toFixed(1)}px, 0, 0)`, opacity: 0.2, offset: 0.56 },
          { transform: 'translate3d(0, 0, 0)', opacity: 1, offset: 1 },
        ], { duration: Math.round(d * 1.15), easing: EASE_REORDER });
      } else {
        runAnim(el, [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ], { duration: d, easing: EASE_REORDER });
      }
    });
  }

  window.ZjfMotion = {
    EASE_IO,
    EASE_REORDER,
    isMobile: isMob,
    isReduced: isRed,
    dur: getDur,
    animateElement: runAnim,
    animatePopoverOpen,
    staggerRevealChildren,
    openCmdPalette,
    closeCmdPalette,
    flipFilterList,
    captureNavSource,
    animateNavTarget,
    bindScrollHeaderTitle,
    attachSlidingPill,
    refreshAllPills,
    bindGestureDrawer,
    flipGridReorder,
    getBackdropState: () => (backdropStateApi ? backdropStateApi() : null),
  };
  window.dispatchEvent(new Event('zjf:motion-ready'));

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

  let resizeTimer = 0;
  let indResizeBound = false;

  function enhanceSlidingIndicators(root = document) {
    const specs = [
      { sel: '.library-filters, .track-tabs, .tabs, .ex-reader-tabs, .studio-tabs', isUnderline: true, isRound: false, isNav: false },
      { sel: '.br-cat-bar, .br-lang-group, .filter-pills, .tag-bar, .fc-mode-bar, .edition-switch, .split-view-seg, .ex-filter-tabs, .ex-seg', isUnderline: false, isRound: false, isNav: false },
      { sel: '.side-nav', isUnderline: false, isRound: false, isNav: true },
    ];
    specs.forEach(({ sel, isUnderline, isRound, isNav }) => {
      root.querySelectorAll(sel).forEach((bar, idx) => {
        const round = isRound || bar.classList.contains('fc-mode-bar');
        attachSlidingPill(bar, { isUnderline, isRound: round, isNav }, idx);
      });
    });

    if (!indResizeBound) {
      indResizeBound = true;
      window.addEventListener('resize', () => {
        document.documentElement.classList.add('zjf-no-anim');
        refreshAllPills(true);
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          document.documentElement.classList.remove('zjf-no-anim');
        }, 160);
      }, { passive: true });
    }
  }

  let swapBound = false;
  function bindSwapTransition() {
    if (swapBound || isRed()) return;
    swapBound = true;
    const TRIGGER_SEL = '.shelf-filter, .track-tab, .tab, .filter-pill, .br-cat-bar .tag-chip, .br-lang-pill, .tag-bar .tag-chip, .date-pill-btn, .ex-reader-tab, .split-view-btn, .ex-filter-tab, .ex-seg-btn, .studio-tab';
    document.addEventListener('click', e => {
      const btn = e.target?.closest?.(TRIGGER_SEL);
      if (!btn) return;
      const bar = btn.parentElement;
      const siblings = bar ? [...bar.children].filter(el => el.matches?.(TRIGGER_SEL)) : [];
      const activePrev = siblings.find(el => el.classList.contains('active') || el.classList.contains('is-active') || el.getAttribute('aria-selected') === 'true');
      const prevIdx = activePrev ? siblings.indexOf(activePrev) : -1;
      const nextIdx = siblings.indexOf(btn);
      const dir = (prevIdx >= 0 && nextIdx >= 0 && nextIdx !== prevIdx) ? (nextIdx > prevIdx ? 1 : -1) : 0;

      requestAnimationFrame(() => {
        const container = document.querySelector('#catalog-body, #cards, #stocks-tree, #br-grid, .archive-list, #ex-deck-mount');
        if (!container || isRed()) return;
        const shift = dir * 16;
        runAnim(container, [
          { opacity: 0.4, transform: `translate3d(${shift}px, 0, 0)` },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: getDur('pill'), easing: EASE_IO });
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
