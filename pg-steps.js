/* خطوات نموذج الفرصة (بدل نموذج طويل بصفحة واحدة) */
(function () {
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
  var n = 0, iv = setInterval(function () { steps(document.querySelector('#oppFormFold .opp-form-body')); if (++n > 200) clearInterval(iv); }, 120);
})();
