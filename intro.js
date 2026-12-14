/* First-visit intro screen. Loaded right after its markup so it starts without waiting for the app. */
(function () {
  const splash = document.getElementById('minhatiSplash');
  if (!splash) return;
  const SEEN_KEY = 'minhati_splash_seen_v1';
  const DURATION_MS = 5600;
  const TEXT = {
    ar: { dir: 'rtl', label: 'مرحباً بك في منحتي AI', brand: 'منحتي', title: 'قبولك يبدأ من هنا', tag: 'منح · مستندات · مقابلات',
          docs: ['السيرة الذاتية', 'خطاب الدافع', 'التوصية'], enter: 'ابدأ رحلتك' },
    en: { dir: 'ltr', label: 'Welcome to Minhati AI', brand: 'Minhati', title: 'Your acceptance starts here', tag: 'Scholarships · Documents · Interviews',
          docs: ['CV', 'Motivation', 'Reference'], enter: 'Start your journey' }
  };
  let timers = [];

  function applyLang(lang) {
    const t = TEXT[lang === 'en' ? 'en' : 'ar'];
    splash.dir = t.dir;
    splash.setAttribute('aria-label', t.label);
    splash.querySelector('[data-intro="brand"]').textContent = t.brand;
    splash.querySelector('[data-intro="title"]').textContent = t.title;
    splash.querySelector('[data-intro="tag"]').textContent = t.tag;
    splash.querySelector('[data-intro="enter"]').textContent = t.enter;
    splash.querySelectorAll('[data-intro="doc"]').forEach((el, i) => { el.textContent = t.docs[i]; });
  }

  // Gold sparks that fly out of the envelope when the letter appears.
  const stars = splash.querySelector('.env-stars');
  for (let i = 0; i < 24; i++) {
    const star = document.createElement('i');
    const angle = (i / 24) * Math.PI * 2;
    const reach = 26 + ((i * 7) % 5) * 7;
    star.style.setProperty('--x', `${(Math.cos(angle) * reach).toFixed(1)}vmin`);
    star.style.setProperty('--y', `${(Math.sin(angle) * reach).toFixed(1)}vmin`);
    star.style.setProperty('--d', `${2.9 + (i % 4) * 0.08}s`);
    stars.appendChild(star);
  }

  // Background ornaments: [shape, left %, top %, size px, delay s]
  const SHAPES = {
    cap: '<path d="M32 12 62 25 32 38 2 25Z" fill="#FBBF24"/><path d="M15 33v12c0 4 8 8 17 8s17-4 17-8V33L32 40Z" fill="#D97706"/><path d="M56 28v17" stroke="#FDE68A" stroke-width="2.5"/><circle cx="56" cy="48" r="4" fill="#FDE68A"/>',
    spark: '<path d="M32 2C35 22 42 29 62 32 42 35 35 42 32 62 29 42 22 35 2 32 22 29 29 22 32 2Z" fill="#FDE68A"/>',
    plane: '<path d="M4 30 60 6 44 56 30 40Z" fill="#F8FAFC"/><path d="M30 40 60 6 24 36 26 54Z" fill="#94A3B8"/>',
    globe: '<g fill="none" stroke="#7DD3FC" stroke-width="2.5"><circle cx="32" cy="32" r="28"/><ellipse cx="32" cy="32" rx="12" ry="28"/><path d="M5 32h54M10 17h44M10 47h44"/></g>',
    scroll: '<rect x="8" y="22" width="48" height="20" rx="4" fill="#FEF3C7"/><ellipse cx="8" cy="32" rx="5" ry="10" fill="#D6B36A"/><ellipse cx="56" cy="32" rx="5" ry="10" fill="#D6B36A"/><path d="M28 20h8v24h-8zM28 44l-4 14 8-5 8 5-4-14" fill="#B91C1C"/>'
  };
  const DECOR = [
    ['cap', 9, 9, 64, 0.2], ['cap', 80, 15, 46, 1.1], ['globe', 84, 76, 52, 0.7], ['scroll', 6, 79, 58, 1.5],
    ['plane', 14, 27, 38, 0.9], ['plane', 82, 46, 30, 1.8],
    ['spark', 30, 6, 16, 0], ['spark', 68, 7, 22, 0.6], ['spark', 5, 48, 14, 1.2], ['spark', 93, 32, 18, 0.3],
    ['spark', 90, 62, 12, 1.6], ['spark', 18, 66, 20, 0.8], ['spark', 22, 92, 14, 1.4], ['spark', 74, 93, 18, 0.1]
  ];
  const svg = (name) => `<svg viewBox="0 0 64 64">${SHAPES[name]}</svg>`;
  const deco = splash.querySelector('.env-deco');
  deco.innerHTML = DECOR.map(([name, x, y, size, delay]) =>
    `<span class="deco-${name}" style="left:${x}%;top:${y}%;--s:${size}px;--delay:${delay}s">${svg(name)}</span>`).join('');
  // Gold confetti that falls once the seal is stamped.
  for (let i = 0; i < 30; i++) {
    const bit = document.createElement('b');
    bit.style.left = `${(i * 37) % 100}%`;
    bit.style.setProperty('--delay', `${3.5 + (i % 10) * 0.12}s`);
    deco.appendChild(bit);
  }
  // Laurel wreath: leaves placed along two arcs around the seal.
  let leaves = '';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = (25 + i * 17) * Math.PI / 180;
      const x = side * Math.sin(a) * 56;
      const y = Math.cos(a) * 54;
      const turn = side * (90 - (25 + i * 17));
      leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="11" ry="4.6" transform="rotate(${turn - side * 24} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
  }
  splash.querySelector('.env-laurel').innerHTML = leaves;

  function remember() {
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (err) { console.debug('[Minhati]', err); }
  }

  function dismiss(immediate) {
    timers.forEach(clearTimeout);
    timers = [];
    remember();
    document.body.classList.remove('splash-is-open');
    if (splash.classList.contains('is-hidden')) return;
    if (immediate) {
      splash.classList.add('is-hidden');
      return;
    }
    splash.classList.add('is-leaving');
    document.body.classList.add('splash-revealing-app');
    timers.push(setTimeout(() => {
      splash.classList.add('is-hidden');
      splash.classList.remove('is-leaving');
      document.body.classList.remove('splash-revealing-app');
    }, 600));
  }

  function play() {
    timers.forEach(clearTimeout);
    timers = [];
    applyLang(window.getMinhatiPreferredLang ? window.getMinhatiPreferredLang() : 'ar');
    splash.classList.remove('is-hidden', 'is-leaving', 'is-playing');
    void splash.offsetWidth; // restart the CSS animations on replay
    splash.classList.add('is-playing');
    document.body.classList.add('splash-is-open');
    timers.push(setTimeout(() => dismiss(false), DURATION_MS));
  }

  window.syncMinhatiSplashLang = applyLang;
  window.dismissMinhatiSplash = dismiss;
  window.replayMinhatiSplash = function () {
    window.scrollTo(0, 0);
    play();
  };

  splash.querySelector('#splashEnterBtn').addEventListener('click', () => dismiss(false));
  window.addEventListener('keydown', (event) => {
    if (!splash.classList.contains('is-hidden') && (event.key === 'Escape' || event.key === 'Enter')) dismiss(true);
  });

  let seen = false;
  try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (err) { console.debug('[Minhati]', err); }
  if (seen) splash.classList.add('is-hidden');
  else play();
})();
