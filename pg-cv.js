/* Unified CV renderer: one template for live preview AND PDF (Europass layout + clean ATS layout)
   + tolerant section parser so AI wording variations never scramble the sections. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- section aliases -> kind ---------- */
  var ALIASES = {
    summary: ['personal information', 'about me', 'summary', 'professional summary', 'academic summary', 'profile', 'personal statement', 'objective', 'career objective',
      'البيانات الشخصية', 'نبذة عني', 'نبذة', 'المعلومات الشخصية', 'الملخص المهني', 'الملخص الأكاديمي', 'الملخص', 'الهدف المهني'],
    education: ['education', 'education & training', 'education and training', 'academic background', 'qualifications', 'education & qualifications',
      'التعليم', 'التعليم والتدريب', 'المؤهلات العلمية', 'المؤهلات', 'الخلفية الأكاديمية'],
    experience: ['experience', 'work experience', 'professional experience', 'employment history', 'employment', 'work history', 'internships', 'internship',
      'volunteering', 'volunteering & leadership', 'volunteering & activities', 'volunteering and activities', 'volunteer experience', 'leadership & activities', 'activities', 'extracurricular activities',
      'work experience / volunteering & activities', 'work experience or volunteering & activities',
      'الخبرات المهنية', 'الخبرة العملية', 'الخبرات', 'الخبرة', 'التطوع والقيادة', 'العمل التطوعي', 'التطوع', 'الأنشطة', 'التدريب العملي'],
    projects: ['projects', 'academic projects', 'selected projects', 'research', 'research experience', 'المشاريع', 'المشاريع الأكاديمية', 'الأبحاث'],
    list: ['skills', 'technical skills', 'personal skills', 'languages', 'language skills', 'digital skills', 'communication skills', 'organisational skills', 'organizational skills',
      'job-related skills', 'soft skills', 'key skills', 'core skills', 'mother tongue', 'other languages', 'other language(s)', 'mother tongue(s)', 'interests', 'hobbies',
      'awards', 'honours and awards', 'honors and awards', 'honours & awards', 'honors & awards', 'achievements', 'awards & achievements', 'awards and achievements',
      'honours and awards / certifications', 'honours and awards/certifications', 'driving licence', 'driving license', 'references',
      'المهارات', 'المهارات الرقمية', 'المهارات اللغوية', 'مهارات التواصل', 'المهارات التنظيمية', 'المهارات الشخصية', 'المهارات التقنية', 'اللغات', 'الجوائز والإنجازات', 'الجوائز', 'الإنجازات', 'الاهتمامات', 'الهوايات'],
    entries: ['certifications', 'certifications & training', 'certificates', 'courses', 'courses & training', 'training', 'training & certifications', 'publications', 'conferences and seminars',
      'conferences & seminars', 'additional information', 'الدورات والتدريب', 'الدورات', 'الشهادات', 'معلومات إضافية', 'المنشورات', 'المؤتمرات']
  };
  var KIND = {};
  Object.keys(ALIASES).forEach(function (k) { ALIASES[k].forEach(function (a) { KIND[a] = k; }); });

  function normHeading(line) {
    var t = String(line || '').trim();
    t = t.replace(/^#{1,6}\s*/, '').replace(/^\s*\d+[.)]\s+/, '').replace(/^[*_]{1,3}/, '').replace(/[*_]{1,3}$/, '').replace(/[:：]\s*$/, '').trim();
    return t;
  }
  function headingKind(line) {
    var t = normHeading(line), l = t.toLowerCase();
    if (!t || t.length > 70) return null;
    if (KIND[l]) return KIND[l];
    var custom = (window.__MINHATI_EUROPASS_CUSTOM_HEADINGS || []).map(function (x) { return String(x).toLowerCase(); });
    if (custom.indexOf(l) > -1) return 'entries';
    // unknown but clearly a heading: markdown "## X" or ALL-CAPS latin phrase without digits/symbols
    var guess = /skills|مهارات|languages|لغات|interests|hobbies|اهتمامات|هوايات|awards|جوائز/i.test(t) ? 'list' : (/summary|profile|about|ملخص|نبذة/i.test(t) ? 'summary' : 'entries');
    if (/^#{1,6}\s+\S/.test(String(line).trim())) return guess;
    if (/^[A-Z][A-Z &/,'-]{3,60}$/.test(t) && t.split(/\s+/).length <= 7) return guess;
    return null;
  }

  function inline(text) {
    return esc(String(text || '').trim())
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,;:])/g, '$1<em>$2</em>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
      .replace(/\*{2,}/g, '');
  }
  function strip(x) { return String(x || '').replace(/^[*_]{1,3}/, '').replace(/[*_]{1,3}$/, '').trim(); }
  var BULLET = /^\s*(?:[-*•▪●◦–—]|\d+[.)])\s+/;
  var DATE_RE = /((?:0?[1-9]|1[0-2])[\/.\-](?:19|20)\d{2}|(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+(?:19|20)\d{2})/i;

  /* ---------- parse ---------- */
  function parse(raw) {
    raw = String(raw || '').replace(/^\uFEFF/, '').replace(/```[a-z]*\n?/gi, '').replace(/```/g, '');
    var lines = raw.split(/\r?\n/).map(function (l) { return l.replace(/\uFEFF/g, '').trimEnd(); }).filter(function (l) { return l.trim() && !/^\s*(?:\*{3,}|_{3,}|-{3,})\s*$/.test(l); });
    var header = [], sections = [], cur = null;
    lines.forEach(function (line) {
      var k = headingKind(line);
      if (k && !BULLET.test(line)) { cur = { title: normHeading(line), kind: k, items: [] }; sections.push(cur); return; }
      (cur ? cur.items : header).push(line.trim());
    });
    var name = strip(header[0] || 'Curriculum Vitae').replace(/^#+\s*/, '');
    var rest = header.slice(1).map(strip);
    var isContact = function (x) { return /@|https?:|www\.|linkedin|github|\+?\d[\d ()\-]{6,}/i.test(x); };
    var target = rest.length && !isContact(rest[0]) && rest[0].length < 120 ? rest.shift() : '';
    var contact = [];
    rest.forEach(function (x) { x.split(/\s+[|•·]\s+|\s+\|\s+|\s*;\s+/).forEach(function (p) { p = p.trim(); if (p) contact.push(p); }); });
    return { name: name, target: target, contact: contact, sections: sections };
  }

  function buildEntries(items) {
    var out = [], cur = null;
    function push() { if (cur) out.push(cur); cur = null; }
    items.forEach(function (line) {
      var isB = BULLET.test(line), body = line.replace(BULLET, '');
      if (isB) { if (!cur) cur = { title: '', date: '', meta: [], bullets: [] }; cur.bullets.push(body); return; }
      var bold = /^\*\*.+\*\*/.test(line);
      if (!cur || (bold && (cur.bullets.length || cur.title)) || (cur.bullets.length && !bold)) {
        if (cur && !bold && cur.bullets.length) { push(); }
        else if (cur && bold) push();
        if (!cur) cur = { title: '', date: '', meta: [], bullets: [] };
      }
      if (!cur.title) {
        var first = strip(body), bits = first.split(/\s+\|\s+/);
        var lastBit = bits[bits.length - 1];
        if (bits.length > 1 && lastBit.length < 40 && /(?:19|20)\d{2}|present|current|now|حتى الآن|الحالي|حاليا|حالياً/i.test(lastBit)) {
          cur.title = strip(bits.slice(0, -1).join(' – ')); cur.date = lastBit;
        }
        else if (bits.length > 1) { cur.title = strip(bits.join(' – ')); }
        else {
          var m = first.match(/^(.*?)\s*[(\[]\s*(.*?(?:19|20)\d{2}.*?)\s*[)\]]\s*$/);
          if (m) { cur.title = strip(m[1]); cur.date = m[2]; } else cur.title = first;
        }
      } else if (!cur.date && /^[\s\S]{0,40}?(?:19|20)\d{2}/.test(body) && body.length < 45 && DATE_RE.test(body)) cur.date = strip(body);
      else cur.meta.push(strip(body));
    });
    push();
    return out;
  }

  /* ---------- render ---------- */
  function renderSection(sec) {
    var inner = '';
    if (sec.kind === 'summary') {
      inner = sec.items.map(function (x) { return '<p>' + inline(x.replace(BULLET, '')) + '</p>'; }).join('');
    } else if (sec.kind === 'list') {
      inner = '<ul class="cvx-list">' + sec.items.map(function (x) { return '<li>' + inline(x.replace(BULLET, '')) + '</li>'; }).join('') + '</ul>';
    } else {
      inner = buildEntries(sec.items).map(function (e) {
        var meta = e.meta.map(function (m) { return '<p class="cv-entry-meta">' + inline(m) + '</p>'; }).join('');
        var bl = e.bullets.length ? '<ul>' + e.bullets.map(function (b) { return '<li>' + inline(b) + '</li>'; }).join('') + '</ul>' : '';
        var plain = !e.title && !e.date;
        return '<div class="cv-entry' + (plain ? ' cv-entry-plain' : '') + '"><div class="cv-entry-date">' + (e.date ? inline(e.date) : '') + '</div><div class="cv-entry-body">' + (e.title ? '<p class="cv-entry-title">' + inline(e.title) + '</p>' : '') + meta + bl + '</div></div>';
      }).join('');
    }
    return inner ? '<section class="cv-section cvx-' + sec.kind + '"><h2>' + esc(sec.title.toUpperCase()) + '</h2><div class="cvx-secbody">' + inner + '</div></section>' : '';
  }

  function fontStack() {
    var n = ($('cvFont') && $('cvFont').value) || 'Arial';
    n = String(n).replace(/[^a-zA-Z0-9 -]/g, '');
    return '"' + n + '", "Segoe UI", Tahoma, Arial, sans-serif';
  }

  function build(text, lang) {
    var d = parse(text), raw = String(text || '');
    lang = lang || ($('cvLanguage') && $('cvLanguage').value) || 'auto';
    var rtl = lang === 'ar' || (lang === 'auto' && /[\u0600-\u06FF]/.test(raw));
    var euro = (($('cvTemplate') && $('cvTemplate').value) || 'standard') === 'europass';
    var contact = d.contact.map(function (c) { return '<span>' + inline(c) + '</span>'; }).join('');
    var head = '<header class="cv-head">' + (euro ? '<div class="cvx-badge">Curriculum Vitae</div>' : '') + '<h1>' + inline(d.name) + '</h1>' +
      (d.target ? '<p class="cv-target">' + inline(d.target) + '</p>' : '') + (contact ? '<div class="cv-contact">' + contact + '</div>' : '') + '</header>';
    var onePage = $('cvLength') && $('cvLength').value === '1';
    return '<article class="cv-paper cvx ' + (euro ? 'cvx-euro cv-paper-europass' : 'cvx-ats cv-paper-ats') + (onePage ? ' cvx-compact' : '') + (rtl ? ' cvx-rtl' : '') +
      '" dir="' + (rtl ? 'rtl' : 'ltr') + '" style="font-family:' + esc(fontStack()) + '">' + head + d.sections.map(renderSection).join('') + '</article>';
  }

  /* ---------- styles (shared by preview + print) ---------- */
  var CSS = [
    '.cv-paper.cvx{box-sizing:border-box;max-width:820px;min-width:0;margin:0 auto;padding:36px 42px;background:#fff;color:#1b2433;border:1px solid #d5dce8;border-radius:6px;font-size:10pt;line-height:1.45;text-align:start;box-shadow:0 6px 24px rgba(15,23,42,.08)}',
    '.cvx *{box-sizing:border-box}',
    '.cvx .cv-head{text-align:start;margin:0 0 14pt;padding:0 0 10pt;border-bottom:1px solid #cfd7e4}',
    '.cvx h1{font-size:22pt;line-height:1.15;margin:0 0 4pt;font-weight:800;color:#0f172a;overflow-wrap:anywhere}',
    '.cvx .cv-target{font-size:11pt;font-weight:600;margin:0 0 6pt;color:#334155}',
    '.cvx .cv-contact{display:flex;flex-wrap:wrap;gap:3pt 14pt;font-size:9pt;color:#334155;margin:0}',
    '.cvx .cv-contact span{overflow-wrap:anywhere}',
    '.cvx .cv-section{margin:14pt 0 0;padding:0}',
    '.cvx .cv-section h2{font-size:10.5pt;font-weight:800;letter-spacing:.06em;margin:0 0 6pt;padding:0 0 3pt;color:#0f172a;border-bottom:1.2px solid #475569;break-after:avoid;page-break-after:avoid;text-transform:uppercase}',
    '.cvx .cv-entry{display:grid;grid-template-columns:minmax(0,1fr);margin:0 0 8pt;break-inside:avoid;page-break-inside:avoid}',
    '.cvx .cv-entry-date{font-size:8.8pt;color:#475569;font-weight:600;white-space:nowrap}',
    '.cvx .cv-entry-date:empty{display:none}',
    '.cvx .cv-entry-title{margin:0 0 1pt;font-weight:700;color:#0f172a}',
    '.cvx .cv-entry-meta{margin:0 0 2pt;color:#475569;font-size:9.3pt}',
    '.cvx p{margin:0 0 4pt;overflow-wrap:anywhere}',
    '.cvx ul{margin:3pt 0 2pt;padding-inline-start:16pt}.cvx li{margin:0 0 2pt;padding-inline-start:2pt;overflow-wrap:anywhere}',
    '.cvx a{color:inherit;text-decoration:none}',
    /* ATS (modelled on the supplied template): centred header, ruled section titles, date right-aligned on the title line */
    '.cvx-ats{font-family:Calibri,Carlito,Arial,sans-serif}',
    '.cvx-ats .cv-head{text-align:center;border:0;padding:0;margin:0 0 8pt}',
    '.cvx-ats h1{font-size:20pt;color:#000;letter-spacing:.2pt}.cvx-ats .cv-target{font-size:10.5pt;font-weight:400;color:#111;margin:0 0 3pt}',
    '.cvx-ats .cv-contact{justify-content:center;gap:0;font-size:9.5pt;color:#111}',
    '.cvx-ats .cv-contact span+span::before{content:"|";margin:0 7pt;color:#555}',
    '.cvx-ats .cv-section{margin-top:11pt}.cvx-ats .cv-section h2{font-size:10.5pt;color:#000;border-bottom:1px solid #000;letter-spacing:.04em;padding-bottom:2pt;margin-bottom:5pt}',
    '.cvx-ats .cv-entry{grid-template-columns:minmax(0,1fr) minmax(0,max-content);column-gap:14pt;margin-bottom:6pt}.cvx-ats .cv-entry-date{white-space:nowrap;text-align:end}',
    '.cvx-ats .cv-entry-date{grid-column:2;grid-row:1;padding-top:1pt;color:#111;font-weight:700;font-size:9.5pt}.cvx-ats .cv-entry-body{grid-column:1;grid-row:1}',
    '.cvx-ats .cv-entry-meta{font-style:italic;color:#222}',
    '.cvx-ats .cvx-list{list-style:none;padding:0;margin:0}.cvx-ats .cvx-list li{padding:0;margin:0 0 2pt}',
    '.cvx .cv-entry-plain{grid-template-columns:minmax(0,1fr)!important}.cvx .cv-entry-plain .cv-entry-date{display:none}.cvx .cv-entry-plain .cv-entry-body{grid-column:1!important}',
    /* Europass: official-style label column (section title left, content right), blue identity */
    '.cv-paper.cvx-euro{border-top:8px solid #0e4194;padding-top:28px;font-family:"Open Sans",Arial,sans-serif}',
    '.cvx-euro .cvx-badge{display:inline-block;font-size:8pt;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#fff;background:#0e4194;padding:2pt 8pt;border-radius:2pt;margin:0 0 7pt}',
    '.cvx-euro .cv-head{border-bottom:0;padding-bottom:8pt;margin-bottom:6pt}',
    '.cvx-euro h1{color:#0e4194;font-size:24pt}.cvx-euro .cv-target{color:#244b82;font-size:11.5pt}',
    '.cvx-euro .cv-contact{padding-top:6pt;border-top:2px solid #0e4194}',
    '.cvx-euro .cv-section{display:grid;grid-template-columns:108pt minmax(0,1fr);column-gap:16pt;margin:0;padding:9pt 0;border-top:1px solid #c9d6ec}',
    '.cvx-euro .cv-section h2{grid-column:1;margin:0;padding:0;border:0;background:none;color:#0e4194;font-size:9.5pt;letter-spacing:.05em;line-height:1.35}',
    '.cvx-euro .cvx-secbody{grid-column:2;min-width:0}',
    '.cvx-euro .cv-entry{grid-template-columns:minmax(0,1fr);margin-bottom:8pt}',
    '.cvx-euro .cv-entry-date{grid-column:1;grid-row:1;color:#0e4194;font-weight:700;font-size:9pt;white-space:normal;margin-bottom:1pt}.cvx-euro .cv-entry-body{grid-column:1;grid-row:2}',
    '.cvx-euro .cv-entry-title{font-size:10.5pt}',
    '.cvx-euro .cvx-list{list-style:none;padding:0;margin:0}.cvx-euro .cvx-list li{padding-inline-start:10pt;position:relative}',
    '.cvx-euro .cvx-list li::before{content:"";position:absolute;inset-inline-start:0;top:.62em;width:4pt;height:4pt;border-radius:50%;background:#0e4194}',
    '.cvx-compact{font-size:9pt!important;line-height:1.3!important}.cvx-compact .cv-section{margin-top:8pt}.cvx-compact .cv-entry{margin-bottom:5pt}.cvx-compact h1{font-size:19pt}',
    '@media (max-width:640px){.cv-paper.cvx{padding:20px 16px}.cvx-euro .cv-section{grid-template-columns:minmax(0,1fr)}.cvx-euro .cv-section h2,.cvx-euro .cvx-secbody{grid-column:1}.cvx-euro .cv-section h2{margin-bottom:5pt}.cvx-ats .cv-entry{grid-template-columns:minmax(0,1fr)}.cvx-ats .cv-entry-date,.cvx-ats .cv-entry-body{grid-column:1}.cvx-ats .cv-entry-date{grid-row:2}.cvx-ats .cv-entry-body{grid-row:1}}'
  ].join('\n');

  var st = document.createElement('style'); st.id = 'cvx-style'; st.textContent = CSS; document.head.appendChild(st);

  /* ---------- print / PDF ---------- */
  function printCVUnified() {
    var text = ($('cvOutput') && $('cvOutput').value.trim()) || '';
    if (!text) { if (typeof toast === 'function') toast('أنشئ السيرة أولاً'); return; }
    var lang = ($('cvLanguage') && $('cvLanguage').value) || 'auto';
    var markup = build(text, lang);
    var rtl = /dir="rtl"/.test(markup.slice(0, 160));
    var one = $('cvLength') && $('cvLength').value === '1';
    var w = window.open('', '_blank');
    if (!w) { if (typeof toast === 'function') toast('اسمح بالنوافذ المنبثقة لتجهيز PDF.'); return; }
    var fnt = (($('cvFont') && $('cvFont').value) || 'Arial');
    var gf = fnt === 'Cairo' ? '<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">' : '';
    var pageCss = '@page{size:A4 portrait;margin:' + (one ? '9mm 11mm' : '13mm 14mm') + '}' +
      '*{-webkit-print-color-adjust:exact;print-color-adjust:exact}html,body{margin:0;padding:0;background:#fff}' +
      '.cv-paper.cvx{max-width:none;width:100%;border:0!important;border-radius:0;box-shadow:none;padding:0!important}' +
      '.cv-paper.cvx-euro{border-top:0!important}' +
      '.cvx-euro .cv-head{border-top:8px solid #0e4194;padding-top:9pt}' +
      '@media screen{body{background:#eef2f7;padding:20px}.cv-paper.cvx{max-width:210mm;min-height:297mm;background:#fff;padding:14mm!important;box-shadow:0 5px 28px rgba(15,23,42,.14)}}';
    w.document.open();
    w.document.write('<!doctype html><html lang="' + (rtl ? 'ar' : 'en') + '" dir="' + (rtl ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Curriculum Vitae</title>' + gf +
      '<style>' + CSS + pageCss + '</style></head><body>' + markup + '<script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>');
    w.document.close();
    if (typeof toast === 'function') toast('تم تجهيز نسخة الطباعة؛ اختر «حفظ كملف PDF» من نافذة الطباعة.');
  }

  window.buildCVTemplate = build;
  try { buildCVTemplate = build; } catch (e) { /* global binding */ }
  window.printCV = printCVUnified;
  try { printCV = printCVUnified; } catch (e) { /* global binding */ }
  window.__cvx = { parse: parse, build: build };
  if (typeof renderLiveCVPreview === 'function' && $('cvLivePreview') && $('cvLivePreview').classList.contains('open')) renderLiveCVPreview();
})();

/* ---------- page-length notes + "what to emphasise" box next to the length selector ---------- */
(function () {
  var NOTES = {
    '1': ['صفحة واحدة', ['كل بياناتك في صفحة واحدة: خط وهوامش أصغر وصياغة مختصرة.', 'يُقدَّم الأقوى والأحدث، ويُختصر الباقي دون حذف معلومة مهمة.', 'الأنسب لخريج ثانوية أو طالب بخبرة قليلة أو وظيفة مبتدئة.']],
    '2': ['صفحتان', ['مساحة لتفصيل المشاريع والخبرات والأبحاث والدورات.', 'تبدأ الصفحة الثانية بقسم كامل لا بنصف سجل.', 'الأنسب للماجستير ولمن لديه خبرات ومشاريع متعددة.']]
  };
  function ensure() {
    var sel = document.getElementById('cvLength'), help = document.getElementById('cvLengthHelp');
    if (!sel || !help) return false;
    if (document.getElementById('cvLenNote')) { paint(); return true; }
    var box = document.createElement('div'); box.id = 'cvLenNote'; box.className = 'cv-len-note';
    box.innerHTML = '<div class="cv-len-note-body" id="cvLenNoteBody"></div>' +
      '<label class="cv-len-emph" for="cvEmphasis">ما الذي تريد إبرازه في هذا الطول؟ <span>(اختياري)</span></label>' +
      '<input id="cvEmphasis" type="text" maxlength="160" placeholder="مثال: مشاريع الذكاء الاصطناعي، أو المعدل، أو العمل التطوعي"/>';
    help.parentNode.insertBefore(box, help.nextSibling);
    sel.addEventListener('change', paint);
    var t = document.getElementById('cvType'); if (t) t.addEventListener('change', paint);
    paint(); return true;
  }
  function paint() {
    var sel = document.getElementById('cvLength'), body = document.getElementById('cvLenNoteBody'); if (!sel || !body) return;
    var n = NOTES[sel.value] || NOTES['2'], type = (document.getElementById('cvType') || {}).value;
    var tip = type === 'master' ? 'للماجستير: يُبرَز البحث والمعدل ومشروع التخرج.' : type === 'job' ? 'للوظائف: تُبرَز الخبرة والمهارات المطابقة للإعلان.' : 'للبكالوريوس: يُبرَز المعدل والمشاريع والأنشطة.';
    body.innerHTML = '<strong>' + n[0] + '</strong><ul>' + n[1].concat([tip]).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  }
  var o = window.aiCall;
  function hook() {
    if (typeof window.aiCall !== 'function' || window.aiCall.__emph) return;
    var base = window.aiCall;
    var f = function (messages, temp, history) {
      try {
        var e = (document.getElementById('cvEmphasis') || {}).value;
        var one = (document.getElementById('cvLength') || {}).value;
        if (messages && messages[0] && String(messages[0].content).indexOf('معايير ATS') > -1 && messages[1]) {
          var extra = '\nالطول المختار: ' + (one === '1' ? 'صفحة واحدة (اجعل كل شيء يتسع فيها بصياغة مختصرة دون حذف مهم)' : 'صفحتان') + '.' + (e && e.trim() ? '\nالمستخدم يريد إبراز: ' + e.trim() + ' — أعطه موضعاً ومساحة أكبر دون اختلاق.' : '');
          messages = messages.slice(); messages[1] = { role: messages[1].role, content: messages[1].content + extra };
        }
      } catch (err) { /* ignore */ }
      return base.call(this, messages, temp, history);
    };
    f.__emph = true; window.aiCall = f;
  }
  var tries = 0, w = setInterval(function () { var a = ensure(); hook(); if ((a && window.aiCall && window.aiCall.__emph) || ++tries > 60) clearInterval(w); }, 800);
  var st = document.createElement('style');
  st.textContent = '.cv-len-note{margin:8px 0 12px;padding:12px 14px;border:1px solid var(--gold-soft,#fde7b6);background:var(--gold-soft,#fff7e6);border-radius:14px;font-size:13px}.cv-len-note ul{margin:6px 0 10px;padding-inline-start:18px}.cv-len-note li{margin:2px 0}.cv-len-emph{display:block;font-weight:700;font-size:12.5px;margin:4px 0}.cv-len-emph span{font-weight:400;color:var(--muted)}.cv-len-note input{width:100%}';
  document.head.appendChild(st);
})();

/* ---------- Letters (motivation / recommendation): one professional PDF template per stage ---------- */
(function () {
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var SUBJ = /^(subject|re|الموضوع|بخصوص)\s*[:：]/i;
  var SAL = /^(dear|to the|to whom|السيد|السادة|حضرة|الأستاذ|الدكتور|عزيزي|عزيزتي|سعادة|إلى|الى)(?=[\s,،:]|$)/i;
  var CLOSE = /^(sincerely|best regards|kind regards|regards|respectfully|yours|with appreciation|thank you|مع خالص|وتفضلوا|مع التقدير|بكل الاحترام|مع الشكر|وتقبلوا|شاكراً|شاكرا)/i;
  var DATE = /^(?:\d{1,2}[\/.\- ]\d{1,2}[\/.\- ]\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{1,2}\s+\S+\s+\d{4})$/i;
  function strip(t) { return String(t).replace(/^\*+|\*+$/g, '').replace(/\*\*/g, '').trim(); }

  /* One design per stage. head: bar | center | band | split */
  var THEMES = {
    'mot:bachelor':     { name: 'قالب الدفء الأكاديمي', head: 'bar',    accent: '#d97706', soft: '#fff4e0', ink: '#1f2937', font: 'Calibri', serif: false, label: ['Motivation Letter', 'رسالة دافع'] },
    'mot:master':       { name: 'قالب بيان الغرض الأكاديمي', head: 'center', accent: '#1e3a5f', soft: '#eef2f8', ink: '#111827', font: 'Times New Roman', serif: true, label: ['Statement of Purpose', 'بيان غرض'] },
    'mot:job':          { name: 'قالب خطاب التغطية العصري', head: 'band',   accent: '#0f766e', soft: '#e6f4f2', ink: '#111827', font: 'Calibri', serif: false, label: ['Cover Letter', 'خطاب تغطية'] },
    'rec:scholarship':  { name: 'قالب توصية المنحة', head: 'split',  accent: '#1d4ed8', soft: '#eaf1ff', ink: '#111827', font: 'Calibri', serif: false, label: ['Letter of Recommendation', 'رسالة توصية'] },
    'rec:academic':     { name: 'قالب التوصية الأكاديمية الرسمي', head: 'center', accent: '#7f1d1d', soft: '#fbeeee', ink: '#111827', font: 'Times New Roman', serif: true, label: ['Letter of Recommendation', 'رسالة توصية'] },
    'rec:professional': { name: 'قالب التوصية المهنية', head: 'bar',    accent: '#334155', soft: '#eef1f5', ink: '#0f172a', font: 'Calibri', serif: false, label: ['Professional Reference', 'توصية مهنية'] }
  };
  window.__letterThemes = THEMES;

  function build(text, theme, rtl) {
    var blocks = String(text).replace(/\r/g, '').replace(/```[a-z]*/gi, '').split(/\n\s*\n/).map(function (b) { return b.split('\n').map(strip).filter(Boolean); }).filter(function (b) { return b.length; });
    var html = '', i = 0, head = blocks[0], label = theme.label[rtl ? 1 : 0];
    if (head && !SAL.test(head[0]) && !SUBJ.test(head[0]) && !(head.length === 1 && DATE.test(head[0])) && head.length <= 6 && head.join(' ').length < 400) {
      var contact = head.slice(1).filter(function (l) { return !DATE.test(l); });
      var dateLine = head.slice(1).filter(function (l) { return DATE.test(l); })[0];
      html += '<header class="lt-head"><div class="lt-label">' + e(label) + '</div><div class="lt-id"><h1>' + e(head[0]) + '</h1></div>' + (contact.length ? '<div class="lt-contact">' + contact.map(function (l) { return '<span>' + e(l) + '</span>'; }).join('') + '</div>' : '') + '</header>';
      if (dateLine) html += '<p class="lt-date">' + e(dateLine) + '</p>';
      i = 1;
    } else {
      html += '<header class="lt-head lt-head-min"><div class="lt-label">' + e(label) + '</div></header>';
    }
    var closed = false;
    for (; i < blocks.length; i++) {
      var b = blocks[i], first = b[0];
      if (b.length === 1 && DATE.test(first) && !closed) { html += '<p class="lt-date">' + e(first) + '</p>'; continue; }
      if (SUBJ.test(first)) { html += '<p class="lt-subject">' + e(b.join(' ')) + '</p>'; continue; }
      if (b.length <= 3 && SAL.test(first) && !CLOSE.test(first) && i < 4) { html += '<p class="lt-sal">' + e(b.join(' ')) + '</p>'; continue; }
      if (closed && b.length <= 5) {
        html += '<div class="lt-close lt-close2"><div class="lt-sign">' + b.map(function (l, k) { return k === 0 ? '<strong>' + e(l) + '</strong>' : '<span>' + e(l) + '</span>'; }).join('') + '</div></div>'; continue;
      }
      if (CLOSE.test(first)) {
        closed = true;
        html += '<div class="lt-close"><p>' + e(first) + '</p>' + (b.length > 1 ? '<div class="lt-sign">' + b.slice(1).map(function (l, k) { return k === 0 ? '<strong>' + e(l) + '</strong>' : '<span>' + e(l) + '</span>'; }).join('') + '</div>' : '') + '</div>';
        continue;
      }
      if (i === blocks.length - 1 && b.length <= 4 && b.join(' ').length < 140 && !/[.!؟?]$/.test(b[0]) && i > 1) {
        html += '<div class="lt-close"><div class="lt-sign">' + b.map(function (l, k) { return k === 0 ? '<strong>' + e(l) + '</strong>' : '<span>' + e(l) + '</span>'; }).join('') + '</div></div>'; continue;
      }
      html += '<p class="lt-body">' + e(b.join(' ')) + '</p>';
    }
    return html;
  }

  function css(t, rtl, tight, size) {
    var A = t.accent, S = t.soft, side = rtl ? 'right' : 'left', other = rtl ? 'left' : 'right';
    var fam = '"' + t.font + '",' + (t.serif ? 'Georgia,"Times New Roman",serif' : 'Carlito,"Segoe UI",Tahoma,Arial,sans-serif');
    var base = '@page{size:A4 portrait;margin:' + (tight ? '15mm 19mm 13mm' : '20mm 21mm 18mm') + '}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      'html,body{margin:0;padding:0;background:#fff}body{font-family:' + fam + ';color:' + t.ink + ';font-size:' + size + ';line-height:' + (tight ? 1.4 : 1.5) + ';direction:' + (rtl ? 'rtl' : 'ltr') + ';text-align:' + side + '}' +
      '.lt-label{font-size:8pt;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:' + A + ';margin:0 0 3pt}' +
      '.lt-head h1{margin:0;font-size:' + (t.serif ? '20pt' : '21pt') + ';line-height:1.15;font-weight:800;letter-spacing:.2pt;color:' + (t.head === 'band' ? '#fff' : t.ink) + '}' +
      '.lt-contact{display:flex;flex-wrap:wrap;gap:1pt 0;font-size:9.4pt;color:#475569;margin-top:3pt}.lt-contact span+span::before{content:"|";margin:0 7pt;color:#9aa5b5}' +
      '.lt-date{margin:0 0 11pt;text-align:' + other + ';color:#475569;font-size:10pt}' +
      '.lt-subject{margin:0 0 11pt;font-weight:700;color:' + A + ';padding:0 0 3pt;border-bottom:.8pt solid ' + A + '}' +
      '.lt-sal{margin:0 0 9pt;font-weight:700}' +
      '.lt-body{margin:0 0 ' + (tight ? '6.5pt' : '8.5pt') + ';text-align:justify;text-justify:inter-word;hyphens:manual;orphans:3;widows:3;overflow-wrap:anywhere}' +
      '.lt-body:has(+ .lt-close),.lt-close:has(+ .lt-close2){break-after:avoid;page-break-after:avoid}' +
      '.lt-close{margin-top:12pt;break-inside:avoid;page-break-inside:avoid}.lt-close2{margin-top:0}.lt-close p{margin:0 0 14pt}.lt-sign{display:flex;flex-direction:column;gap:1pt}.lt-sign strong{font-size:11.5pt;color:' + A + '}.lt-sign span{font-size:9.6pt;color:#475569}' +
      '@media screen{body{background:#eef2f7;padding:20px}.lt-page{max-width:210mm;min-height:297mm;margin:0 auto;background:#fff;padding:20mm 21mm;box-shadow:0 5px 28px rgba(15,23,42,.14)}}';
    var heads = {
      bar: '.lt-head{padding:3pt 0 3pt 11pt;margin:0 0 14pt;border-' + side + ':5pt solid ' + A + ';background:linear-gradient(90deg,' + S + ',transparent)}',
      center: '.lt-head{text-align:center;padding:9pt 0 8pt;margin:0 0 14pt;border-top:2.4pt solid ' + A + ';border-bottom:.8pt solid ' + A + '}.lt-head .lt-contact{justify-content:center}.lt-head h1{font-variant:small-caps;letter-spacing:.8pt}',
      band: '.lt-head{background:' + A + ';color:#fff;padding:13pt 16pt;margin:0 0 15pt;border-radius:4pt}.lt-head .lt-label{color:#bff0e9;opacity:.95}.lt-head .lt-contact{color:#e6f4f2}.lt-head .lt-contact span+span::before{color:#7fd1c6}',
      split: '.lt-head{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16pt;align-items:end;padding:0 0 9pt;margin:0 0 14pt;border-bottom:2.4pt solid ' + A + '}.lt-head .lt-label{grid-column:1/-1}.lt-head .lt-contact{grid-column:2;grid-row:2;flex-direction:column;align-items:flex-' + (rtl ? 'start' : 'end') + ';text-align:' + other + ';margin:0}.lt-head .lt-contact span+span::before{content:none}'
    };
    return base + (heads[t.head] || heads.bar) + '.lt-head-min{padding:0 0 4pt;margin:0 0 10pt;border:0;background:none}.lt-head-min .lt-label{border-bottom:.8pt solid ' + A + ';padding-bottom:3pt}';
  }

  function printLetterPro(outputId, fileTitle, languageId) {
    var el = document.getElementById(outputId), text = (el && el.value || '').trim();
    if (!text) { if (typeof toast === 'function') toast('أنشئ الرسالة أولاً'); return; }
    var lang = (document.getElementById(languageId) || {}).value || 'en', rtl = lang === 'ar' || /[\u0600-\u06FF]/.test(text);
    // never print reviewer notes; fill empty date placeholders with today's date
    text = text.replace(/\n\s*(?:#{1,6}\s*)?\**\s*REVIEW_NOTES[\s\S]*$/i, '').replace(/\n\s*(?:#{1,6}\s*)?\**\s*FINAL_DOCUMENT\s*\**\s*:?\s*/i, '\n').trim();
    var today = new Date().toLocaleDateString(rtl ? 'ar' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    text = text.replace(/^\s*\[?\s*(?:date|التاريخ)\s*\]?\s*$/gim, today);
    var words = text.split(/\s+/).length, rec = outputId === 'recOutput';
    var type = (document.getElementById(rec ? 'recType' : 'motType') || {}).value || (rec ? 'scholarship' : 'bachelor');
    var theme = THEMES[(rec ? 'rec:' : 'mot:') + type] || THEMES['mot:bachelor'];
    var tight = words > (theme.serif ? 360 : 430), size = words > 520 ? '10pt' : tight ? '10.5pt' : (theme.serif ? '11pt' : '11pt');
    var w = window.open('', '_blank');
    if (!w) { if (typeof toast === 'function') toast('اسمح بالنوافذ المنبثقة للطباعة وحفظ PDF.'); return; }
    w.document.open();
    w.document.write('<!doctype html><html lang="' + e(lang) + '" dir="' + (rtl ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + e(fileTitle) + '</title><style>' + css(theme, rtl, tight, size) + '</style></head><body><div class="lt-page">' + build(text, theme, rtl) + '</div><script>window.onload=function(){setTimeout(function(){window.print()},500)}<\/script></body></html>');
    w.document.close();
    if (typeof toast === 'function') toast('قالب PDF: ' + theme.name + ' — اختر «حفظ كملف PDF» من نافذة الطباعة.');
  }
  window.printLetter = printLetterPro;
  try { printLetter = printLetterPro; } catch (err) { /* global binding */ }
})();
