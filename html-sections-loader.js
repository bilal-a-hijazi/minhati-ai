/* Loads nested HTML fragments before initializing Minhati modules. */
(async function () {
  async function loadFragments(root) {
    while (true) {
      const placeholders = Array.from(root.querySelectorAll('[data-html-fragment]'));
      if (!placeholders.length) return;
      await Promise.all(placeholders.map(async (placeholder) => {
        const path = placeholder.getAttribute('data-html-fragment');
        if (!/^sections\/[a-z-]+\.html$/.test(path || '')) {
          throw new Error('Invalid HTML fragment path');
        }
        const response = await fetch(path, { credentials: 'same-origin', cache: 'no-cache' });
        if (!response.ok) throw new Error('Could not load ' + path + ' (' + response.status + ')');
        const template = document.createElement('template');
        template.innerHTML = await response.text();
        placeholder.replaceWith(template.content);
      }));
    }
  }

  await loadFragments(document);
  const scripts = [
    'countries-data.js?v=1',
    'app.js?v=41',
    'app-experience.js?v=3',
    'app-extended.js?v=7',
    'europass-studio.js?v=1',
    'startup-recovery.js?v=3',
    'pg-builder.js?v=3',
    'pipeline-board.js?v=1',
    'pg-steps.js?v=2',
    'pg-studio.js?v=5',
    'pg-apply.js?v=3',
    'pg-select.js?v=2','pg-assistant.js?v=4','pg-cv.js?v=13','pg-stage.js?v=3'
  ];
  // download in parallel, execute in order (async=false keeps dependency order)
  await Promise.all(scripts.map((src) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Could not load ' + src));
    document.body.appendChild(script);
  })));
  // visible build stamp + one-tap refresh, so it is easy to confirm which version is loaded
  try {
    const stamp = document.createElement('div');
    stamp.className = 'pg-build-stamp';
    stamp.innerHTML = '<span>إصدار الموقع: 2026-12-22 · 38</span> <a href="?refresh=' + Date.now() + '">تحديث النسخة</a>';
    stamp.style.cssText = 'text-align:center;font:11px/1.6 system-ui,sans-serif;color:#94a3b8;padding:14px 10px 90px';
    stamp.querySelector('a').style.cssText = 'color:#D97706;font-weight:700;margin-inline-start:8px';
    (document.querySelector('main.main') || document.body).appendChild(stamp);
  } catch (e) { /* ignore */ }
  // reveal the page once the layout enhancers have had a moment to run (avoids the old-layout flash)
  setTimeout(() => document.documentElement.classList.remove('pg-boot'), 120);
})().catch((error) => {
  document.documentElement.classList.remove('pg-boot');
  console.error('[Minhati] Startup failed:', error);
  const notice = document.createElement('div');
  notice.setAttribute('role', 'alert');
  notice.style.cssText = 'position:fixed;inset:12px 12px auto;z-index:999999;padding:14px;border-radius:12px;background:#7f1d1d;color:#fff;font:14px/1.6 sans-serif';
  notice.textContent = 'تعذر تحميل بعض أجزاء المنصة. حدّث الصفحة أو حاول لاحقاً.';
  document.body.appendChild(notice);
});
