/* Visible stage blueprint under the stage picker (CV / motivation / recommendation) */
(function () {
  var D = {
    cv: {
      bachelor: { t: 'هيكل سيرة البكالوريوس والمنح', meta: ['صفحة واحدة', 'ATS أو Europass'], steps: ['ملخص من 2–3 جمل: المعدل + أقوى مشروع + التخصص المطلوب', 'التعليم أولاً: الشهادة والمعدل والمواد القوية ذات الصلة', 'المشاريع: ما بنيته وبأي أدوات وما النتيجة', 'القيادة والأنشطة الطلابية والتطوع بدور وأثر حقيقيين', 'الدورات والتدريب', 'المهارات (تصنيف: أدوات)', 'اللغات ونتائج الاختبارات'], tip: 'لا يظهر قسم «خبرة مهنية» فارغ؛ المشاريع والأنشطة تقوم مقامه.' },
      master: { t: 'هيكل سيرة الماجستير', meta: ['صفحة إلى صفحتين', 'التركيز: البحث'], steps: ['ملخص: التخصص + أقوى دليل أكاديمي + الاهتمام البحثي', 'التعليم بتفصيل: المعدل والترتيب ومشروع التخرج/الأطروحة وأهم المقررات', 'البحث والمشاريع: المشكلة ← المنهج ← الأدوات ← النتيجة', 'الخبرة: تدريب أو مساعدة بحثية أو تدريسية', 'المنشورات والمؤتمرات إن وُجدت', 'المهارات والأدوات البحثية', 'الجوائز والدورات واللغات مع نتيجة الاختبار'], tip: 'لجنة القبول تبحث عن الاستعداد البحثي والتطابق مع البرنامج.' },
      job: { t: 'هيكل سيرة الوظائف', meta: ['صفحة إلى صفحتين', 'التركيز: الخبرة والنتائج'], steps: ['ملخص من 3 أسطر: المسمى + الخبرة + كفاءات مطابقة للإعلان', 'المهارات مبكراً بكلمات الإعلان التي تملكها فعلاً', 'الخبرة أولاً: فعل + ماذا + أداة + نتيجة بأرقام حقيقية', 'المشاريع المرتبطة بالوظيفة', 'التعليم مختصراً', 'الشهادات والتدريب', 'اللغات'], tip: 'بدون معدل مدرسي ولا أنشطة مدرسية؛ كل سطر لازم يخدم الوظيفة.' }
    },
    mot: {
      bachelor: { t: 'هيكل رسالة دافع البكالوريوس', meta: ['400–600 كلمة', '4–5 فقرات متصلة'], steps: ['الخطاف: لحظة أو مشروع حقيقي يكشف اهتمامك + إعلان التخصص والمنحة', 'القصة والدليل: التحدي ← ما فعلته ← ما تعلمته (والظروف الصعبة بكرامة)', 'لماذا هذه المنحة/الجامعة تحديداً (أمران محددان)', 'الخطة بعد التخرج والأثر على مجتمعك', 'خاتمة من جملتين + شكر'], tip: 'ممنوع «منذ صغري» و«أنا طالب مجتهد»؛ الدليل بدل الصفات.', pdf: 'قالب PDF: الدفء الأكاديمي (برتقالي)' },
      master: { t: 'هيكل بيان الغرض للماجستير', meta: ['600–1000 كلمة', '5–6 فقرات'], steps: ['الخطاف: سؤال بحثي أو لحظة حقيقية + البرنامج', 'الأساس الأكاديمي: مشروع/مقرر/بحث بتفصيل', 'الخبرة التطبيقية الداعمة للبحث', 'لماذا هذا البرنامج وهذه الجامعة (مقررات/مختبر/أستاذ)', 'الاهتمام البحثي والأهداف والأثر', 'خاتمة موجزة'], tip: 'لا تبدأ بـ «أكتب لأتقدم»، ولا تستخدم تحية Dear Sir.', pdf: 'قالب PDF: بيان الغرض الأكاديمي (كحلي، خط Times)' },
      job: { t: 'هيكل خطاب التغطية الوظيفي', meta: ['200–300 كلمة', '3–4 فقرات قصيرة'], steps: ['تحية باسم حقيقي أو Dear Hiring Manager', 'من أنت + أقوى إنجاز مرتبط بالوظيفة', 'مطابقة 2–3 متطلبات من الإعلان بقصص حقيقية ونتائج', 'لماذا هذه الشركة تحديداً (جملتان)', 'خاتمة بطلب مقابلة + السيرة المرفقة'], tip: 'لا تعيد كتابة السيرة؛ أكمل ما فيها.', pdf: 'قالب PDF: خطاب التغطية العصري (أخضر مزرق)' }
    },
    rec: {
      scholarship: { t: 'هيكل توصية المنحة', meta: ['350–450 كلمة', 'صفحة واحدة'], steps: ['الافتتاح: من أنا ومنذ متى أعرفه وفي أي سياق + توصية واضحة', 'الجدارة الأكاديمية بأمثلة وأرقام من البيانات', 'قصة محورية واحدة تُظهر مبادرته أو صموده', 'الشخصية والأثر في الآخرين (سمتان بدليل)', 'خاتمة قوية + بيانات التواصل'], tip: 'التوصية بصوت الموصي، وكل ادعاء مدعوم بمثال.', pdf: 'قالب PDF: توصية المنحة (أزرق)' },
      academic: { t: 'هيكل التوصية الأكاديمية', meta: ['450–650 كلمة', 'دراسات عليا'], steps: ['الافتتاح: صفة الموصي وعلاقته بالطالب + توصية بالبرنامج', 'الأساس الأكاديمي في مقرر أو مشروع محدد', 'قصة بحثية محورية: التحدي ← ما فعله ← النتيجة', 'الشخصية والتعاون بدليل', 'ملاءمته للبرنامج وخاتمة وبيانات التواصل'], tip: 'لا تذكر ترتيباً مقارناً (مثل أعلى 5%) إن لم يرد في البيانات.', pdf: 'قالب PDF: التوصية الأكاديمية الرسمي (عنابي، خط Times)' },
      professional: { t: 'هيكل التوصية المهنية', meta: ['300–400 كلمة', 'لجهة توظيف'], steps: ['العلاقة والمدة والدور + جملة توصية مباشرة', 'إنجازان: المهمة ← ما فعله ← النتيجة', '2–3 كفاءات مرتبطة بالوظيفة بمثال لكل منها', 'سمة تميّزه من تجربة حقيقية', 'خاتمة صريحة + استعداد للتواصل'], tip: 'أرقام ونتائج حقيقية بدل الأوصاف العامة.', pdf: 'قالب PDF: التوصية المهنية (رمادي أزرق)' }
    }
  };
  var CFG = [
    { key: 'cv', input: 'cvType', btn: '.cv-type-btn[data-cv-type]' },
    { key: 'mot', input: 'motType', btn: '[data-letter-type]' },
    { key: 'rec', input: 'recType', btn: '.cv-type-btn[data-rec-type]' }
  ];
  function render(c) {
    var inp = document.getElementById(c.input), first = document.querySelector(c.btn);
    if (!inp || !first) return false;
    var d = (D[c.key] || {})[inp.value]; if (!d) return false;
    var id = 'stageCard-' + c.key, box = document.getElementById(id);
    if (!box) { box = document.createElement('div'); box.id = id; box.className = 'stage-card'; var host = first.parentElement; host.parentNode.insertBefore(box, host.nextSibling); }
    box.innerHTML = '<div class="stage-card-head"><strong>' + d.t + '</strong><span>' + d.meta.map(function (m) { return '<i>' + m + '</i>'; }).join('') + '</span></div>' +
      '<ol>' + d.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol><p class="stage-card-tip">' + d.tip + '</p>';
    return true;
  }
  function all() { return CFG.map(render).some(Boolean); }
  document.addEventListener('click', function (e) { if (e.target.closest('.cv-type-btn,[data-letter-type]')) setTimeout(all, 30); });
  var n = 0, iv = setInterval(function () { all(); if (++n > 200) clearInterval(iv); }, 150);
  setInterval(all, 5000);
  var st = document.createElement('style');
  st.textContent = '.stage-card{margin:12px 0;padding:14px 16px;border:1px solid var(--gold-soft,#fde7b6);background:linear-gradient(180deg,var(--gold-soft,#fff7e6),var(--surface,#fff));border-radius:16px}' +
    '.stage-card-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:8px}.stage-card-head strong{font-size:14px}.stage-card-head span{display:flex;gap:6px;flex-wrap:wrap}.stage-card-head i{font-style:normal;font-size:11.5px;font-weight:700;background:var(--surface,#fff);border:1px solid var(--line-strong);border-radius:999px;padding:2px 10px;color:var(--accent,#D97706)}' +
    '.stage-card ol{margin:0;padding-inline-start:20px;display:grid;gap:4px;font-size:13px;line-height:1.7}.stage-card-pdf{margin:6px 0 0;font-size:12.5px;font-weight:700;color:var(--accent,#D97706)}.stage-card-tip{margin:8px 0 0;font-size:12.5px;color:var(--muted);border-top:1px dashed var(--line-strong);padding-top:8px}';
  document.head.appendChild(st);
})();
