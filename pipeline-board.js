/* Minhati AI — لوحة متابعة الطلبات (طلباتي)
   تبني واجهة جديدة (مؤشرات + لوحة كانبان + جدول زمني + درج النموذج) فوق بيانات الفرص الموجودة.
   لا تغيّر نموذج البيانات: تقرأ getOpportunities() وتستدعي الدوال القديمة (advanceOpportunity, editOpportunity...). */
(function minhatiPipeline() {
  'use strict';
  var COLUMNS = [
    { key: 'found', title: 'اكتشفت', hint: 'تم العثور عليها / التحقق', icon: 'search', stages: ['Found', 'Verified'] },
    { key: 'prep', title: 'أجهّز', hint: 'قيد التجهيز أو بانتظار الآخرين', icon: 'pen', stages: ['In Progress', 'Waiting for Others'] },
    { key: 'sent', title: 'قدّمت', hint: 'تم إرسال الطلب', icon: 'send', stages: ['Submitted'] },
    { key: 'result', title: 'النتيجة', hint: 'ظهرت النتيجة', icon: 'award', stages: ['Result Out'] }
  ];
  var STAGE_AR = { Found: 'تم العثور عليها', Verified: 'تم التحقق', 'In Progress': 'قيد التجهيز', 'Waiting for Others': 'بانتظار الآخرين', Submitted: 'تم التقديم', 'Result Out': 'ظهرت النتيجة' };
  var KIND_AR = { scholarship: 'منحة', job: 'وظيفة', internship: 'تدريب' };
  var NEXT_AR = { Found: 'تم التحقق', Verified: 'ابدأ التجهيز', 'In Progress': 'بانتظار الآخرين', 'Waiting for Others': 'سجّل التقديم', Submitted: 'سجّل النتيجة' };
  var view = 'board';

  function $(id) { return document.getElementById(id); }
  function safeEsc(s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function arg(id) { return typeof jsArg === 'function' ? jsArg(id) : JSON.stringify(id).replace(/"/g, '&quot;'); }
  function ico(n, cls) { return '<svg aria-hidden="true" class="icon ' + (cls || 'icon-sm') + '"><use href="#ico-' + n + '"></use></svg>'; }
  function opps() { try { return typeof getOpportunities === 'function' ? getOpportunities() : []; } catch (e) { return []; } }
  function dates(o) { try { return calcOppDates(o); } catch (e) { return { days: null }; } }
  function isSent(o) { return o.status === 'Submitted' || o.status === 'Result Out'; }
  function prio(o) { var n = parseInt(o.priority, 10); return n >= 1 && n <= 5 ? n : 3; }
  function ts(o) { try { return opportunityDeadlineTimestamp(o); } catch (e) { return Infinity; } }

  function filtered() {
    var q = (($('oppSearch') || {}).value || '').trim().toLowerCase();
    var f = ($('oppFilter') || {}).value || 'all';
    var s = ($('oppSort') || {}).value || 'deadline';
    var a = opps().filter(function (o) {
      if (q && (o.name + ' ' + (o.provider || '') + ' ' + (o.notes || '')).toLowerCase().indexOf(q) === -1) return false;
      var d = dates(o), sent = isSent(o);
      if (f === 'urgent') return !sent && o.eligible !== 'no' && d.days !== null && d.days <= 7;
      if (f === 'active') return !sent && o.eligible !== 'no';
      if (f === 'submitted') return sent;
      if (f === 'ineligible') return o.eligible === 'no';
      return true;
    });
    a.sort(function (x, y) {
      if (s === 'priority') return (prio(x) - prio(y)) || (ts(x) - ts(y));
      if (s === 'newest') return (Date.parse(y.foundDate || '') - Date.parse(x.foundDate || '')) || (ts(x) - ts(y));
      return ts(x) - ts(y);
    });
    return a;
  }

  function dayChip(o) {
    var d = dates(o);
    if (isSent(o)) return '<span class="pl-chip ok">' + ico('check') + 'تم التقديم</span>';
    if (d.days === null) return '<span class="pl-chip mute">' + ico('clock') + 'بدون موعد</span>';
    if (d.days < 0) return '<span class="pl-chip bad">' + ico('alert') + 'انتهى منذ ' + Math.abs(d.days) + ' يوم</span>';
    if (d.days === 0) return '<span class="pl-chip bad">' + ico('alert') + 'آخر يوم اليوم</span>';
    var cls = d.days <= 7 ? 'bad' : d.days <= 21 ? 'warn' : 'ok';
    return '<span class="pl-chip ' + cls + '">' + ico('clock') + 'بعد ' + d.days + ' يوم</span>';
  }
  function taskProgress(o) {
    var all = (o.others || []).concat(o.mine || []);
    if (!all.length) return '';
    var done = all.filter(function (t) { return t.done; }).length, pct = Math.round(done * 100 / all.length);
    return '<div class="pl-prog" title="المهام المنجزة"><i><u style="width:' + pct + '%"></u></i><span>' + done + '/' + all.length + ' مهام</span></div>';
  }
  function dateLabel(o) {
    if (!o.deadline) return 'الموعد غير محدد';
    try { return new Date(o.deadline + 'T12:00:00').toLocaleDateString('ar', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return o.deadline; }
  }

  function card(o) {
    var no = o.eligible === 'no', last = o.status === 'Result Out';
    var id = arg(o.id);
    var outcome = ({ interview: 'مقابلة', accepted: 'قبول', rejected: 'رفض' })[o.outcome] || '';
    return '<article class="pl-card p' + prio(o) + (no ? ' is-no' : '') + '">' +
      '<div class="pl-card-top"><span class="pl-kind k-' + safeEsc(o.kind || 'scholarship') + '">' + (KIND_AR[o.kind] || 'منحة') + '</span>' + (no ? '<span class="pl-chip bad">غير مؤهل</span>' : dayChip(o)) + '</div>' +
      '<h3 class="pl-card-title">' + safeEsc(o.name) + '</h3>' +
      (o.provider ? '<p class="pl-card-sub">' + safeEsc(o.provider) + '</p>' : '') +
      '<div class="pl-card-date">' + ico('calendar') + '<span>' + safeEsc(dateLabel(o)) + '</span></div>' +
      taskProgress(o) +
      '<div class="pl-card-meta"><span class="pl-stage">' + (STAGE_AR[o.status] || safeEsc(o.status)) + '</span>' + (outcome ? '<span class="pl-chip ' + (o.outcome === 'rejected' ? 'bad' : 'ok') + '">' + outcome + '</span>' : '') + '<span class="pl-prio" title="الأولوية">P' + prio(o) + '</span></div>' +
      '<div class="pl-card-actions">' +
        (last || no ? '' : '<button type="button" class="pl-next" onclick="advanceOpportunity(' + id + ')">' + safeEsc(NEXT_AR[o.status] || 'المرحلة التالية') + ico('arrow-left') + '</button>') +
        '<button type="button" class="pl-ic" title="تعديل" aria-label="تعديل" onclick="editOpportunity(' + id + ')">' + ico('pen') + '</button>' +
        '<button type="button" class="pl-ic" title="تحليل الأهلية" aria-label="تحليل الأهلية" onclick="analyzeOpportunity(' + id + ')">' + ico('check-circle') + '</button>' +
        '<details class="pl-more"><summary class="pl-ic" title="المزيد" aria-label="المزيد">' + '<svg aria-hidden="true" class="icon icon-sm" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/></svg>' + '</summary><div class="pl-menu">' +
          '<button type="button" onclick="createMotivationForOpportunity(' + id + ')">' + ico('pen') + 'رسالة دافع</button>' +
          '<button type="button" onclick="createCVForOpportunity(' + id + ')">' + ico('file-text') + 'سيرة مخصصة</button>' +
          '<button type="button" onclick="ilabOpenForOpportunity(' + id + ')">' + ico('mic') + 'مختبر المقابلات</button>' +
          (o.url && typeof safeUrl === 'function' && safeUrl(o.url) ? '<a href="' + safeEsc(safeUrl(o.url)) + '" target="_blank" rel="noopener noreferrer">' + ico('external') + 'الإعلان الرسمي</a>' : '') +
          '<button type="button" class="danger" onclick="deleteOpportunity(' + id + ')">' + ico('x') + 'حذف</button>' +
        '</div></details>' +
      '</div></article>';
  }

  function renderKpis(all) {
    var el = $('plKpis'); if (!el) return;
    var active = all.filter(function (o) { return !isSent(o) && o.eligible !== 'no'; });
    var urgent = active.filter(function (o) { var d = dates(o); return d.days !== null && d.days <= 7; }).length;
    var prep = all.filter(function (o) { return o.status === 'In Progress' || o.status === 'Waiting for Others'; }).length;
    var sent = all.filter(isSent).length;
    var wins = all.filter(function (o) { return o.outcome === 'interview' || o.outcome === 'accepted'; }).length;
    var items = [
      ['blue', 'layers', all.length, 'إجمالي الفرص'],
      ['red', 'alert', urgent, 'عاجلة (≤ 7 أيام)'],
      ['amber', 'pen', prep, 'قيد التجهيز'],
      ['green', 'send', sent, 'تم تقديمها'],
      ['violet', 'star', wins, 'مقابلات / قبولات']
    ];
    el.innerHTML = items.map(function (k) {
      return '<div class="pl-kpi ' + k[0] + '"><span class="pl-kpi-ico">' + ico(k[1], '') + '</span><b>' + k[2] + '</b><span>' + k[3] + '</span></div>';
    }).join('');
  }

  function renderBoard(list) {
    var el = $('plBoard'); if (!el) return;
    if (!opps().length) {
      el.innerHTML = '<div class="pl-empty"><span class="pl-empty-ico">' + ico('target', '') + '</span><h3>ابدأ بأول فرصة</h3><p>سجّل منحة أو وظيفة، وسنحسب لك موعد البدء ونرتّب مهامك ونذكّرك قبل الموعد.</p><button type="button" class="primary" data-click="openOppDrawer">' + ico('plus') + 'أضف أول فرصة</button></div>';
      return;
    }
    var noList = list.filter(function (o) { return o.eligible === 'no'; });
    var cols = COLUMNS.map(function (c) {
      var items = list.filter(function (o) { return o.eligible !== 'no' && c.stages.indexOf(o.status) !== -1; });
      return '<section class="pl-col c-' + c.key + '"><header><span class="pl-col-ico">' + ico(c.icon) + '</span><div><b>' + c.title + '</b><small>' + c.hint + '</small></div><em>' + items.length + '</em></header><div class="pl-col-body">' +
        (items.length ? items.map(card).join('') : '<div class="pl-col-empty">لا يوجد شيء هنا</div>') + '</div></section>';
    });
    if (noList.length) cols.push('<section class="pl-col c-no"><header><span class="pl-col-ico">' + ico('shield') + '</span><div><b>خارج المسار</b><small>غير مؤهل حالياً</small></div><em>' + noList.length + '</em></header><div class="pl-col-body">' + noList.map(card).join('') + '</div></section>');
    el.innerHTML = cols.join('');
  }

  function renderTimeline(list) {
    var el = $('plTimeline'); if (!el) return;
    var withDate = list.filter(function (o) { return o.deadline && isFinite(ts(o)); }).sort(function (a, b) { return ts(a) - ts(b); });
    var nodate = list.filter(function (o) { return !(o.deadline && isFinite(ts(o))); });
    if (!withDate.length && !nodate.length) { el.innerHTML = '<div class="pl-empty"><span class="pl-empty-ico">' + ico('route', '') + '</span><h3>لا توجد مواعيد بعد</h3><p>أضف فرصة مع موعدها النهائي لتظهر هنا على خط زمني.</p></div>'; return; }
    var html = '', month = '';
    withDate.forEach(function (o) {
      var dt = new Date(o.deadline + 'T12:00:00'), m = dt.toLocaleDateString('ar', { month: 'long', year: 'numeric' });
      if (m !== month) { month = m; html += '<div class="pl-tl-month">' + safeEsc(m) + '</div>'; }
      var d = dates(o), cls = isSent(o) ? 'done' : d.days !== null && d.days <= 7 ? 'hot' : d.days !== null && d.days <= 21 ? 'warm' : 'cool';
      html += '<div class="pl-tl-item ' + cls + '"><div class="pl-tl-date"><b>' + dt.getDate() + '</b><span>' + dt.toLocaleDateString('ar', { weekday: 'short' }) + '</span></div><span class="pl-tl-dot"></span><div class="pl-tl-card"><div><b>' + safeEsc(o.name) + '</b><small>' + safeEsc(o.provider || KIND_AR[o.kind] || '') + ' · ' + (STAGE_AR[o.status] || '') + '</small></div>' + (o.eligible === 'no' ? '<span class="pl-chip bad">غير مؤهل</span>' : dayChip(o)) + '<button type="button" class="pl-ic" aria-label="تعديل" onclick="editOpportunity(' + arg(o.id) + ')">' + ico('pen') + '</button></div></div>';
    });
    if (nodate.length) html += '<div class="pl-tl-month">بدون موعد محدد</div>' + nodate.map(function (o) { return '<div class="pl-tl-item cool"><div class="pl-tl-date"><b>—</b></div><span class="pl-tl-dot"></span><div class="pl-tl-card"><div><b>' + safeEsc(o.name) + '</b><small>' + safeEsc(o.provider || '') + '</small></div><button type="button" class="pl-ic" aria-label="تعديل" onclick="editOpportunity(' + arg(o.id) + ')">' + ico('pen') + '</button></div></div>'; }).join('');
    el.innerHTML = html;
  }

  function renderAll() {
    if (!$('plBoard')) return;
    var all = opps(), list = filtered();
    renderKpis(all); renderBoard(list); renderTimeline(list);
  }

  function setView(v) {
    view = v;
    document.querySelectorAll('#opportunities .pl-view').forEach(function (p) { p.classList.toggle('is-on', p.getAttribute('data-view') === v); });
    document.querySelectorAll('#opportunities [data-plview]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-plview') === v); });
  }

  /* ----- الدرج الجانبي ----- */
  function fold() { return $('oppFormFold'); }
  window.openOppDrawer = function () {
    try { if (typeof resetOpportunityForm === 'function') resetOpportunityForm(); } catch (e) { /* ignore */ }
    var f = fold(); if (!f) return;
    f.open = true;
    if (f.__wzGo) f.__wzGo(0);
    var t = f.querySelector('.opp-drawer-head h2'); if (t) t.textContent = 'فرصة جديدة';
    var n = $('oppName'); if (n) setTimeout(function () { n.focus(); }, 120);
  };
  window.closeOppDrawer = function () { var f = fold(); if (f) f.open = false; };

  function wire() {
    var df = fold(); if (df && df.parentElement !== document.body) document.body.appendChild(df); // الدرج خارج أي عنصر فيه transform
    if (typeof window.renderOpportunityTracker === 'function' && !window.renderOpportunityTracker.__pl) {
      var orig = window.renderOpportunityTracker;
      var w = function () { var r = orig.apply(this, arguments); try { renderAll(); } catch (e) { console.debug('[Minhati]', e); } return r; };
      w.__pl = true; window.renderOpportunityTracker = w;
    }
    if (typeof window.addOpportunity === 'function' && !window.addOpportunity.__pl) {
      var add = window.addOpportunity;
      var wa = async function () {
        var r = await add.apply(this, arguments);
        var n = $('oppName'); if (n && !n.value) window.closeOppDrawer();   // نجح الحفظ (تم تفريغ النموذج)
        return r;
      };
      wa.__pl = true; window.addOpportunity = wa;
    }
    if (typeof window.editOpportunity === 'function' && !window.editOpportunity.__pl) {
      var ed = window.editOpportunity;
      var we = function (id) {
        var r = ed.apply(this, arguments);
        var f = fold(); if (f) { f.open = true; if (f.__wzGo) f.__wzGo(0); var t = f.querySelector('.opp-drawer-head h2'); if (t) t.textContent = 'تعديل الفرصة'; }
        return r;
      };
      we.__pl = true; window.editOpportunity = we;
    }
    window.syncOppFormFold = function () { /* الدرج يُفتح يدوياً فقط */ };
  }

  document.addEventListener('click', function (e) {
    var vb = e.target.closest && e.target.closest('[data-plview]');
    if (vb) { setView(vb.getAttribute('data-plview')); return; }
    var f = fold();
    if (f && f.open && e.target === f) window.closeOppDrawer();
    var more = e.target.closest && e.target.closest('.pl-more');
    document.querySelectorAll('.pl-more[open]').forEach(function (d) { if (d !== more) d.open = false; });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var f = fold(); if (f && f.open) window.closeOppDrawer(); } });

  var prevHook = window.minhatiOnPage;
  window.minhatiOnPage = function (id) {
    if (typeof prevHook === 'function') prevHook(id);
    if (id === 'opportunities') { wire(); renderAll(); }
  };
  wire();
  window.addEventListener('load', function () { wire(); setTimeout(renderAll, 600); });
})();
