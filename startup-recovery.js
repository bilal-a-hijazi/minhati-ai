/* Post-handler navigation recovery: only intervene if the app's own click
   handler did not activate the requested section. Never block normal actions. */
(function () {
  document.addEventListener('click', function (event) {
    var button = event.target && event.target.closest
      ? event.target.closest('[data-page], [data-nav], [data-mnav]') : null;
    if (!button) return;
    var page = button.getAttribute('data-page') || button.getAttribute('data-nav') || button.getAttribute('data-mnav');
    if (!page) return;
    window.setTimeout(function () {
      var section = document.getElementById(page);
      if (!section || !section.classList.contains('section') || section.classList.contains('active')) return;
      if (typeof window.showPage === 'function') {
        try { window.showPage(page, { instantScroll: true }); } catch (error) { console.error('Navigation recovery:', error); }
      }
      if (!section.classList.contains('active')) {
        document.querySelectorAll('.section').forEach(function (item) {
          item.classList.toggle('active', item === section);
        });
        document.querySelectorAll('[data-page], [data-nav], [data-mnav]').forEach(function (item) {
          var id = item.getAttribute('data-page') || item.getAttribute('data-nav') || item.getAttribute('data-mnav');
          item.classList.toggle('active', id === page);
        });
      }
    }, 80);
  }, false);
})();

/* Reliable entry recovery: bind directly after the entry button exists. */
(function () {
  function openWorkspace() {
    var splash = document.getElementById('minhatiSplash');
    if (!splash) return;
    splash.classList.add('is-hidden');
    splash.classList.remove('is-leaving', 'is-ready');
    document.body.classList.remove('splash-is-open', 'splash-revealing-app');
    try { localStorage.setItem('minhati_splash_seen_v1', '1'); } catch (err) { console.debug('[Minhati]', err); }
    try {
      if (typeof window.dismissMinhatiSplash === 'function') {
        window.dismissMinhatiSplash(true);
      }
    } catch (err) { console.debug('[Minhati]', err); }
  }
  var enter = document.getElementById('splashEnterBtn');
  if (enter) {
    enter.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openWorkspace();
    }, true);
  }
  window.setTimeout(function () {
    var splash = document.getElementById('minhatiSplash');
    if (splash && !splash.classList.contains('is-hidden')) openWorkspace();
  }, 9500);
})();

/* Minhati AI splash recovery: keep the entry screen from trapping visitors
   if the main application bundle fails or its startup animation is interrupted. */
(function () {
  var splashTimer = window.setTimeout(recoverSplashIfStuck, 10000);
  function recoverSplashIfStuck() {
    var splash = document.getElementById('minhatiSplash');
    if (!splash || splash.classList.contains('is-hidden')) return;
    try {
      if (typeof window.dismissMinhatiSplash === 'function') {
        window.dismissMinhatiSplash(true);
      }
    } catch (error) {
      console.warn('Splash recovery fallback:', error);
    }
    window.setTimeout(function () {
      var current = document.getElementById('minhatiSplash');
      if (current && !current.classList.contains('is-hidden')) {
        current.classList.add('is-hidden');
        current.classList.remove('is-leaving');
        document.body.classList.remove('splash-is-open', 'splash-revealing-app');
        try { localStorage.setItem('minhati_splash_seen_v1', '1'); } catch (err) { console.debug('[Minhati]', err); }
      }
    }, 450);
  }
  document.addEventListener('click', function (event) {
    var button = event.target && event.target.closest
      ? event.target.closest('#splashEnterBtn') : null;
    if (!button) return;
    window.clearTimeout(splashTimer);
    try {
      if (typeof window.dismissMinhatiSplash === 'function') {
        window.dismissMinhatiSplash(true);
      }
    } catch (error) {
      console.warn('Splash button recovery:', error);
    }
    window.setTimeout(function () {
      var current = document.getElementById('minhatiSplash');
      if (current && !current.classList.contains('is-hidden')) {
        current.classList.add('is-hidden');
        document.body.classList.remove('splash-is-open', 'splash-revealing-app');
        try { localStorage.setItem('minhati_splash_seen_v1', '1'); } catch (err) { console.debug('[Minhati]', err); }
      }
    }, 450);
  }, true);
})();

/* Google Sign-In recovery bootstrap: runs independently if the main app initializer fails. */
(function () {
  var started = Date.now();
  var timer = setInterval(function () {
    var mount = document.getElementById('googleSignInBtn');
    if (!mount) { if (Date.now() - started > 20000) clearInterval(timer); return; }
    if (mount.querySelector('iframe') || mount.dataset.googleReady === '1') {
      clearInterval(timer);
      return;
    }
    var gis = window.google && window.google.accounts && window.google.accounts.id;
    var callback = window.handleGoogleCredentialResponse;
    if (!gis || typeof callback !== 'function') {
      if (Date.now() - started > 25000) {
        clearInterval(timer);
        mount.textContent = 'تعذر تحميل تسجيل الدخول من Google. أعد تحميل الصفحة أو استخدم البريد الإلكتروني مؤقتًا.';
      }
      return;
    }
    try {
      clearInterval(timer);
      if (!window.__minhatiGoogleRecoveryInitialized) {
        gis.initialize({
          client_id: '189604080337-lp2t0nc9n5ogu28da2ikqedlfv04bm5h.apps.googleusercontent.com',
          callback: function (response) {
            if (typeof window.handleGoogleCredentialResponse === 'function') {
              window.handleGoogleCredentialResponse(response);
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
          itp_support: true
        });
        window.__minhatiGoogleRecoveryInitialized = true;
      }
      mount.innerHTML = '';
      gis.renderButton(mount, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        logo_alignment: 'left',
        width: Math.max(220, Math.min(400, Math.floor((mount.parentElement && mount.parentElement.getBoundingClientRect().width) || mount.getBoundingClientRect().width || 400)))
      });
      mount.dataset.googleReady = '1';
      mount.setAttribute('aria-label', 'المتابعة باستخدام حساب Google');
    } catch (error) {
      mount.textContent = 'تعذر تجهيز زر Google: ' + (error && error.message ? error.message : 'خطأ غير معروف');
    }
  }, 150);
})();
