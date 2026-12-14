(() => {
  const root = document.documentElement;
  let theme = 'dark';
  try {
    const pref = localStorage.getItem('terminal-theme');
    if (pref === 'light' || pref === 'dark') theme = pref;
    const font = localStorage.getItem('terminal-font');
    if (font === 'large') root.dataset.font = 'large';
    const tier = localStorage.getItem('terminal-font-tier');
    if (tier === 'sm' || tier === 'md' || tier === 'lg' || tier === 'xl' || tier === 'xxl') root.dataset.fontTier = tier;
    const serif = localStorage.getItem('terminal-serif');
    if (serif === '1' || serif === 'on') root.dataset.serif = '1';
    const wide = localStorage.getItem('terminal-wide');
    const width = localStorage.getItem('terminal-width');
    if (wide === '1' || (wide == null && width === 'wide')) {
      root.dataset.wide = '1';
      root.dataset.width = 'wide';
    }
  } catch {}
  root.dataset.theme = theme;
})();
