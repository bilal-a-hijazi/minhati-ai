/* Minhati AI — شريط التنقل داخل الأقسام (المنح / طلباتي / أوراقي / استعد / حسابي)
   يضيف تبويبات أعلى كل صفحة فرعية بحيث يتنقل المستخدم بين أدوات القسم الواحد دون العودة للقائمة. */
(function minhatiHubTabs() {
  'use strict';
  var HUBS = {
    grants:   { label: 'المنح',   pages: ['search', 'matches', 'sources'] },
    requests: { label: 'طلباتي',  pages: ['opportunities', 'command'] },
    papers:   { label: 'أوراقي',  pages: ['documents', 'cv', 'motivation', 'recommendation', 'presentation'] },
    prepare:  { label: 'استعد',   pages: ['interview', 'quality'] },
    account:  { label: 'حسابي',   pages: ['profile', 'account'] }
  };
  var PAGES = {
    search: ['البحث العالمي', 'search'], matches: ['تحليل الأهلية', 'check-circle'], sources: ['مصادري الرسمية', 'globe'],
    opportunities: ['متابعة الفرص', 'calendar'], command: ['التقديم والمهام', 'list-checks'],
    documents: ['مستنداتي', 'folder-check'], cv: ['السيرة الذاتية', 'file-text'], motivation: ['الرسائل والإيميل', 'pen'],
    recommendation: ['رسالة التوصية', 'mail'], presentation: ['استوديو العروض', 'presentation'],
    interview: ['مختبر المقابلات', 'mic'], quality: ['دليل الجودة', 'award'],
    profile: ['ملفي الأكاديمي', 'user'], account: ['الحساب والمزامنة', 'cloud']
  };
  function hubOf(id) {
    for (var k in HUBS) if (HUBS[k].pages.indexOf(id) !== -1) return k;
    return null;
  }
  function render(id) {
    var section = document.getElementById(id);
    var hubKey = hubOf(id);
    if (!section || !hubKey) return false;
    var bar = section.querySelector(':scope > .hub-tabs');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'hub-tabs';
      bar.setAttribute('role', 'tablist');
      bar.setAttribute('aria-label', HUBS[hubKey].label);
      bar.style.setProperty('--hub-accent', ({ grants: '#0891B2', requests: '#0E9F6E', papers: '#7C3AED', prepare: '#D97706', account: '#475569' })[hubKey]);
      bar.innerHTML = HUBS[hubKey].pages.map(function (p) {
        return '<button type="button" role="tab" data-nav="' + p + '" data-hubpage="' + p + '"><svg aria-hidden="true" class="icon icon-sm"><use href="#ico-' + PAGES[p][1] + '"></use></svg><span>' + PAGES[p][0] + '</span></button>';
      }).join('');
      section.insertBefore(bar, section.firstChild);
    }
    bar.querySelectorAll('[data-hubpage]').forEach(function (b) {
      var on = b.getAttribute('data-hubpage') === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    return true;
  }
  var HERO = {
    search: ['ابحث عن منحتك', 'محرك بحث بالمصادر الرسمية: اختر نمط البحث واكتب بلغتك.'],
    matches: ['هل أنا مؤهل؟', 'قارن شروط أي منحة بملفك وشوف النواقص فوراً.'],
    sources: ['مصادرك الرسمية', 'مواقع المنح اللي بتتابعها، منظمة في مكان واحد.'],
    opportunities: ['متابعة الفرص', 'سجّل كل منحة وتابع مواعيدها بخطة عكسية.'],
    command: ['التقديم والمهام', 'ملف مستقل لكل طلب: مرحلته ومهامه وقائمة تجهيزه.'],
    documents: ['مستنداتي', 'قائمة التجهيز: شو جاهز وشو ناقص لكل مرحلة.'],
    cv: ['السيرة الذاتية', 'سيرة ATS أو Europass مخصصة لهدفك.'],
    motivation: ['الرسائل والإيميل', 'خطاب الدافع وبيان الغرض وإيميلات مهنية جاهزة.'],
    recommendation: ['رسالة التوصية', 'جهّز مسودة توصية قوية لأستاذك أو مديرك.'],
    presentation: ['استوديو العروض', 'عرض تقديمي منظم للمقابلات والقبول.'],
    interview: ['مختبر المقابلات', 'تدرّب على الأسئلة المتوقعة وحلّل إجابتك الصوتية.'],
    quality: ['دليل الجودة', 'معايير ومراجعات قبل ما ترسل أي مستند.'],
    profile: ['ملفي الأكاديمي', 'معلوماتك الأساسية اللي بتبني عليها كل الأدوات.'],
    account: ['الحساب والمزامنة', 'سجّل دخولك لحفظ بياناتك ومزامنتها بأمان.'],
    assistant: ['المساعد الذكي', 'اسأل عن الشروط والنواقص وترتيب الأولويات.']
  };
  var ICON = { assistant: 'bot' };
  function hero(id) {
    var section = document.getElementById(id);
    if (!section || id === 'dashboard' || !HERO[id]) return;
    var hubKey = hubOf(id) || 'assistant';
    var dupTitle = section.querySelector('.card > h2');
    if (dupTitle) dupTitle.classList.add('hero-dup');
    var el = section.querySelector(':scope > .page-hero');
    if (!el) {
      el = document.createElement('div');
      var icon = (PAGES[id] || [0, ICON[id]])[1];
      el.className = 'page-hero hub-' + hubKey;
      el.innerHTML = '<span class="page-hero-ico"><svg aria-hidden="true" class="icon"><use href="#ico-' + icon + '"></use></svg></span><div><h1>' + HERO[id][0] + '</h1><p>' + HERO[id][1] + '</p></div>';
      var bar = section.querySelector(':scope > .hub-tabs');
      if (bar) bar.insertAdjacentElement('afterend', el); else section.insertBefore(el, section.firstChild);
    }
  }
  function steps(container) {
    if (!container || container.dataset.wz) return;
    var kids = Array.prototype.slice.call(container.children);
    if (kids.length < 6) return;
    var groups = [{ title: 'المعلومات الأساسية', nodes: [] }], final = [];
    kids.forEach(function (k) {
      if (k.tagName === 'H3') { k.remove(); groups.push({ title: k.textContent.replace(/^\s*المرحلة\s*\d+\s*[—–-]\s*/, '').trim(), nodes: [] }); }
      else if (k.classList.contains('toolbar')) final.push(k);
      else groups[groups.length - 1].nodes.push(k);
    });
    groups = groups.filter(function (g) { return g.nodes.length; });
    if (groups.length < 2) return;
    container.dataset.wz = '1';
    var wrap = document.createElement('div'); wrap.className = 'wz';
    var head = document.createElement('div'); head.className = 'wz-steps';
    var panels = groups.map(function (g, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'wz-step'; b.innerHTML = '<b>' + (i + 1) + '</b><span>' + g.title + '</span>';
      head.appendChild(b);
      var p = document.createElement('div'); p.className = 'wz-panel';
      var t = document.createElement('h3'); t.className = 'wz-title'; t.textContent = g.title; p.appendChild(t);
      g.nodes.forEach(function (n) { p.appendChild(n); });
      return p;
    });
    var fin = document.createElement('div'); fin.className = 'wz-final'; final.forEach(function (n) { fin.appendChild(n); });
    var nav = document.createElement('div'); nav.className = 'wz-nav';
    nav.innerHTML = '<button type="button" class="light wz-prev">السابق</button><span class="wz-count"></span><button type="button" class="primary wz-next">التالي</button>';
    wrap.appendChild(head); panels.forEach(function (p) { wrap.appendChild(p); }); wrap.appendChild(fin); wrap.appendChild(nav);
    container.appendChild(wrap);
    var cur = 0;
    function go(n) {
      cur = Math.max(0, Math.min(panels.length - 1, n));
      panels.forEach(function (p, i) { p.classList.toggle('is-on', i === cur); });
      Array.prototype.forEach.call(head.children, function (b, i) { b.classList.toggle('is-on', i === cur); b.classList.toggle('is-done', i < cur); });
      fin.classList.toggle('is-on', cur === panels.length - 1);
      nav.querySelector('.wz-prev').style.visibility = cur === 0 ? 'hidden' : 'visible';
      nav.querySelector('.wz-next').style.display = cur === panels.length - 1 ? 'none' : '';
      nav.querySelector('.wz-count').textContent = 'الخطوة ' + (cur + 1) + ' من ' + panels.length;
    }
    Array.prototype.forEach.call(head.children, function (b, i) { b.addEventListener('click', function () { go(i); }); });
    nav.querySelector('.wz-prev').addEventListener('click', function () { go(cur - 1); });
    nav.querySelector('.wz-next').addEventListener('click', function () { go(cur + 1); wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    var dd = container.closest && container.closest('details'); if (dd) dd.__wzGo = go;
    go(0);
  }
  function refresh(id) {
    document.body.setAttribute('data-current-page', id);
    render(id);
    hero(id);
    steps(document.querySelector('#oppFormFold .opp-form-body'));
    if (typeof window.minhatiOnPage === 'function') { try { window.minhatiOnPage(id); } catch (e) { console.debug('[Minhati]', e); } }
  }
  function install() {
    if (typeof window.showPage !== 'function' || window.showPage.__hubs) return;
    var original = window.showPage;
    var wrapped = function (id, opts) {
      var out = original.apply(this, arguments);
      var target = document.querySelector('.section.active');
      var activeId = target ? target.id : id;
      refresh(activeId);
      setTimeout(function () { refresh(activeId); }, 400);
      return out;
    };
    wrapped.__hubs = true;
    window.showPage = wrapped;
  }
  install();
  document.addEventListener('DOMContentLoaded', install);
  window.addEventListener('load', function () {
    install();
    var a = document.querySelector('.section.active');
    if (a) refresh(a.id);
  });
})();
