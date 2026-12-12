/* Loads extracted HTML sections before initializing Minhati modules. */
(async function () {
  const placeholders = Array.from(document.querySelectorAll('[data-html-fragment]'));
  await Promise.all(placeholders.map(async (placeholder) => {
    const path = placeholder.getAttribute('data-html-fragment');
    if (!/^sections\/[a-z-]+\.html$/.test(path || '')) throw new Error('Invalid HTML fragment path');
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-cache' });
    if (!response.ok) throw new Error('Could not load ' + path + ' (' + response.status + ')');
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    placeholder.replaceWith(template.content);
  }));
  const scripts = [
    'app.js?v=32',
    'app-experience.js?v=1',
    'app-extended.js?v=2',
    'europass-studio.js?v=1',
    'startup-recovery.js?v=1'
  ];
  for (const src of scripts) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Could not load ' + src));
      document.body.appendChild(script);
    });
  }
})().catch((error) => {
  console.error('[Minhati] Startup failed:', error);
  const notice = document.createElement('div');
  notice.setAttribute('role', 'alert');
  notice.style.cssText = 'position:fixed;inset:12px 12px auto;z-index:999999;padding:14px;border-radius:12px;background:#7f1d1d;color:#fff;font:14px/1.6 sans-serif';
  notice.textContent = 'تعذر تحميل بعض أجزاء المنصة. حدّث الصفحة أو حاول لاحقاً.';
  document.body.appendChild(notice);
});
