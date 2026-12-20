/* قوائم اختيار أنيقة بدل نافذة النظام: تحافظ على <select> الأصلي (القيمة والأحداث) */
(function () {
  var regs = [], panel = null, backdrop = null, openFor = null;
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function label(sel) { var o = sel.options[sel.selectedIndex]; return o ? o.textContent.trim() : ''; }
  function isPlaceholder(sel) { var o = sel.options[sel.selectedIndex]; return !o || o.value === ''; }
  function paint(r) {
    var t = label(r.sel);
    r.txt.textContent = t || 'اختر…';
    r.btn.classList.toggle('is-empty', isPlaceholder(r.sel));
    r.btn.disabled = r.sel.disabled;
  }
  function enhance(sel) {
    if (sel.__cs || sel.multiple || sel.size > 1 || sel.hasAttribute('data-native') || sel.closest('[hidden]') && false) return;
    sel.__cs = 1;
    var btn = el('button', 'cs-btn');
    btn.type = 'button'; btn.setAttribute('aria-haspopup', 'listbox');
    var txt = el('span', 'cs-txt');
    btn.appendChild(txt);
    btn.insertAdjacentHTML('beforeend', '<svg class="cs-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
    var lab = sel.id && document.querySelector('label[for="' + sel.id + '"]');
    if (lab) btn.setAttribute('aria-label', lab.textContent.trim());
    sel.classList.add('cs-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    sel.parentNode.insertBefore(btn, sel);
    var r = { sel: sel, btn: btn, txt: txt };
    regs.push(r); paint(r);
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openPanel(r); });
    sel.addEventListener('change', function () { paint(r); });
    sel.addEventListener('focus', function () { btn.focus(); });
  }
  function ensurePanel() {
    if (panel) return;
    backdrop = el('div', 'cs-backdrop'); panel = el('div', 'cs-panel'); panel.setAttribute('role', 'listbox');
    document.body.appendChild(backdrop); document.body.appendChild(panel);
    backdrop.addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
    window.addEventListener('resize', function () { if (openFor) place(openFor); });
    document.addEventListener('scroll', function (e) { if (openFor && window.innerWidth >= 700 && !panel.contains(e.target)) closePanel(); }, true);
  }
  function openPanel(r) {
    ensurePanel(); if (r.sel.disabled) return;
    openFor = r;
    var sel = r.sel, html = '', n = sel.options.length;
    var head = '<div class="cs-head"><b>' + esc((r.btn.getAttribute('aria-label') || '').slice(0, 60) || 'اختر') + '</b><button type="button" class="cs-x" aria-label="إغلاق">✕</button></div>';
    var search = n > 12 ? '<div class="cs-search"><input type="search" placeholder="ابحث…" autocomplete="off"></div>' : '';
    var group = null;
    for (var i = 0; i < n; i++) {
      var o = sel.options[i], g = o.parentNode && o.parentNode.tagName === 'OPTGROUP' ? o.parentNode.label : null;
      if (g !== group) { group = g; if (g) html += '<div class="cs-grp">' + esc(g) + '</div>'; }
      html += '<button type="button" role="option" class="cs-opt' + (i === sel.selectedIndex ? ' is-on' : '') + (o.disabled ? ' is-dis' : '') + '" data-i="' + i + '"' + (o.disabled ? ' disabled' : '') + '><span class="cs-radio"></span><span class="cs-lbl">' + esc(o.textContent.trim() || '—') + '</span></button>';
    }
    panel.innerHTML = head + search + '<div class="cs-list">' + html + '</div>';
    panel.classList.add('is-open'); backdrop.classList.add('is-open');
    document.documentElement.classList.add('cs-lock');
    place(r);
    var on = panel.querySelector('.cs-opt.is-on'); if (on) on.scrollIntoView({ block: 'center' });
    panel.querySelector('.cs-x').onclick = closePanel;
    var inp = panel.querySelector('.cs-search input');
    if (inp) inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase();
      panel.querySelectorAll('.cs-opt').forEach(function (b) { b.style.display = b.textContent.toLowerCase().indexOf(q) === -1 ? 'none' : ''; });
    });
    panel.querySelector('.cs-list').onclick = function (e) {
      var b = e.target.closest('.cs-opt'); if (!b || b.disabled) return;
      sel.selectedIndex = +b.getAttribute('data-i');
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      paint(r); closePanel(); r.btn.focus();
    };
  }
  function place(r) {
    if (window.innerWidth < 700) { panel.style.cssText = ''; panel.classList.add('is-sheet'); return; }
    panel.classList.remove('is-sheet');
    var b = r.btn.getBoundingClientRect(), vh = window.innerHeight;
    var w = Math.max(b.width, 260), below = vh - b.bottom, h = Math.min(panel.scrollHeight, 380);
    var top = below > h + 16 ? b.bottom + 6 : Math.max(8, b.top - h - 6);
    panel.style.cssText = 'top:' + top + 'px;left:' + Math.min(Math.max(8, b.left), window.innerWidth - w - 8) + 'px;width:' + w + 'px';
  }
  function closePanel() {
    if (!panel) return; panel.classList.remove('is-open'); backdrop.classList.remove('is-open');
    document.documentElement.classList.remove('cs-lock'); openFor = null;
  }
  var raf = 0;
  function scan() { document.querySelectorAll('select').forEach(enhance); regs.forEach(function (r) { if (!document.contains(r.sel)) return; if (r.txt.textContent !== (label(r.sel) || 'اختر…') || r.btn.disabled !== r.sel.disabled) paint(r); }); }
  function schedule() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; scan(); }); }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(scan, 1200);
  scan();
})();
