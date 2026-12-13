/* First-visit intro screen. Loaded right after its markup so it starts without waiting for the app. */
(function () {
  const splash = document.getElementById('minhatiSplash');
  if (!splash) return;
  const SEEN_KEY = 'minhati_splash_seen_v1';
  const DURATION_MS = 4000;
  const TEXT = {
    ar: { dir: 'rtl', label: 'مرحباً بك في منحتي AI', brand: 'منحتي', tag: 'طريقك من أول مستند حتى المنحة',
          steps: ['السيرة الذاتية', 'خطاب الدافع', 'التوصية', 'المنحة'], enter: 'ابدأ الآن' },
    en: { dir: 'ltr', label: 'Welcome to Minhati AI', brand: 'Minhati', tag: 'From your first document to your scholarship',
          steps: ['CV', 'Motivation', 'Reference', 'Scholarship'], enter: 'Get started' }
  };
  let timers = [];

  function applyLang(lang) {
    const t = TEXT[lang === 'en' ? 'en' : 'ar'];
    splash.dir = t.dir;
    splash.setAttribute('aria-label', t.label);
    splash.querySelector('[data-intro="brand"]').textContent = t.brand;
    splash.querySelector('[data-intro="tag"]').textContent = t.tag;
    splash.querySelector('[data-intro="enter"]').textContent = t.enter;
    splash.querySelectorAll('[data-intro="step"]').forEach((el, i) => { el.textContent = t.steps[i]; });
  }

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
