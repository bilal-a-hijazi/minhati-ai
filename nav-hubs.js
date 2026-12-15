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
  function refresh(id) {
    document.body.setAttribute('data-page', id);
    if (!render(id)) return;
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
