/* ================= Interview Lab v2 — مختبر المقابلات ================= */
const ILAB_KEY = 'minhati_mock_sessions';
const ilab = { mode: 'real', session: null, day: 0, idx: 0, busy: false, saveTimer: null };
const ilabKey = () => ilab.day + '-' + ilab.idx;
function ilabSessions() { const a = get(ILAB_KEY, []); return Array.isArray(a) ? a : []; }
function ilabPersist() {
  const s = ilab.session; if (!s) return;
  try {
    const all = ilabSessions().filter(x => x.id !== s.id);
    all.unshift(s);
    put(ILAB_KEY, all.slice(0, 15));
  } catch (e) { toast(e.message); }
}
function ilabPersistSoon() { clearTimeout(ilab.saveTimer); ilab.saveTimer = setTimeout(() => { ilabPersist(); ilabRenderHistory(); }, 500); }

function ilabSetMode(m) {
  ilab.mode = m;
  $('ilabModeReal').classList.toggle('active', m === 'real');
  $('ilabModeMock').classList.toggle('active', m === 'mock');
  $('ilabModeReal').setAttribute('aria-pressed', String(m === 'real'));
  $('ilabModeMock').setAttribute('aria-pressed', String(m === 'mock'));
  $('ilabRealBox').style.display = m === 'real' ? '' : 'none';
  if (m === 'real') ilabFillOppList($('ilabOpp').value);
}
function ilabFillOppList(selectedId) {
  const rank = o => (['interview', 'accepted'].includes(o.outcome) ? 2 : ['Submitted', 'Result Out'].includes(o.status) ? 1 : 0);
  const opps = getOpportunities().slice().sort((a, b) => rank(b) - rank(a));
  const flag = o => o.outcome === 'accepted' ? ' — قبول' : o.outcome === 'interview' ? ' — مقابلة' : '';
  $('ilabOpp').innerHTML = '<option value="">— اختر فرصة مسجلة —</option>' +
    opps.map(o => `<option value="${esc(o.id)}">${esc(o.name)}${flag(o)}</option>`).join('');
  if (selectedId && opps.some(o => o.id === selectedId)) $('ilabOpp').value = selectedId;
}
function ilabPickOpp(id) {
  const o = getOpportunities().find(x => x.id === id); if (!o) return;
  $('ilabTarget').value = [o.name, o.provider].filter(Boolean).join(' — ');
  $('ilabReq').value = [oppSummaryText(o), o.eligibilityNote ? 'شروط الأهلية: ' + o.eligibilityNote : ''].filter(Boolean).join('\n');
  $('ilabType').value = o.kind === 'job' ? 'job' : o.kind === 'internship' ? 'internship' : 'scholarship';
  saveFormState();
}
function ilabOpenForOpportunity(id) {
  showPage('interview');
  ilabSetMode('real');
  ilabFillOppList(id);
  $('ilabOpp').value = id;
  ilabPickOpp(id);
  setTimeout(() => $('ilabCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  toast('جاهز: اضغط «ولّد الأسئلة» لبدء التدريب');
}

async function ilabSearchContext(target, lang) {
  const x = aiSettings(); if (!x.worker) return null;
  const q = lang === 'en' ? `${target} interview questions experience` : `${target} أسئلة المقابلة interview questions`;
  const r = await fetchWithTimeout(x.worker + '/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: q, country: '', scope: 'all', freshness: '', domains: [], language: 'auto', multilingual: true })
  }, 70000);
  const d = await readJsonResponse(r);
  if (!r.ok || d.ok === false) return null;
  const items = (Array.isArray(d.results) ? d.results : []).slice(0, 6)
    .map(i => [i.title, i.summary || i.description || i.snippet || ''].filter(Boolean).join(': '));
  const text = [d.summary || '', ...items].filter(Boolean).join('\n').slice(0, 3000);
  const sources = (Array.isArray(d.sources) ? d.sources : []).slice(0, 6)
    .map(s => ({ title: String(s.title || hostOf(s.url) || ''), url: safeUrl(s.url) })).filter(s => s.url);
  return text ? { text, sources } : null;
}

function ilabNormalize(d) {
  const days = Array.isArray(d?.days) ? d.days : [];
  const diff = v => ['سهل', 'متوسط', 'صعب'].includes(v) ? v : 'متوسط';
  const out = days.map((x, i) => ({
    day: i + 1,
    goal: String(x?.goal || '').slice(0, 220),
    questions: (Array.isArray(x?.questions) ? x.questions : []).map(q => ({
      q: String(q?.q || q?.question || '').slice(0, 500),
      category: String(q?.category || 'عام').slice(0, 40),
      difficulty: diff(q?.difficulty),
      source: q?.source === 'specific' ? 'specific' : 'general',
      measures: String(q?.measures || '').slice(0, 400),
      structure: String(q?.structure || '').slice(0, 600)
    })).filter(q => q.q)
  })).filter(x => x.questions.length);
  if (!out.length) throw new Error('لم يرجع الذكاء الاصطناعي أسئلة صالحة. أعد المحاولة.');
  return out;
}

async function ilabGenerate() {
  if (ilab.busy) return;
  if (typeof guardField === 'function') {
    if (!guardField('ilabTarget', { fieldAr: 'اسم المنحة / الجهة', fieldEn: 'Scholarship / Organization Name', minChars: 2, allowShortEntity: true })) return;
    const reqEl = $('ilabReq');
    const useSearchCheck = Boolean($('ilabUseSearch')?.checked);
    if ((reqEl && reqEl.value.trim()) || !useSearchCheck) {
      if (!guardField(reqEl, { fieldAr: 'شروط المنحة أو الأهلية', fieldEn: 'Scholarship Requirements', minChars: 20, minWords: 4 })) return;
    }
  }
  const target = $('ilabTarget').value.trim();
  const req = $('ilabReq').value.trim().slice(0, 4000);
  const type = $('ilabType').value, lang = $('ilabLang').value;
  const days = Math.max(1, parseInt($('ilabDays').value, 10) || 5);
  const useSearch = $('ilabUseSearch').checked;
  if (!target) { toast('أدخل اسم المنحة أو الجهة أولاً'); return; }
  if (!req && !useSearch) { toast('الصق شروط المنحة أو فعّل البحث في الويب'); return; }
  ilab.busy = true;
  const btn = $('ilabGen'); btn.disabled = true; btn.textContent = 'جارٍ التجهيز...';
  const status = $('ilabStatus');
  try {
    let ctx = null;
    if (useSearch) {
      status.textContent = 'أبحث في الويب عن أسئلة مقابلات هذه الجهة...';
      try { ctx = await ilabSearchContext(target, lang); } catch { ctx = null; }
      if (!ctx) status.textContent = 'لم أجد نتائج بحث مفيدة، سأعتمد على الشروط التي أدخلتها.';
    }
    status.textContent = 'أبني الأسئلة وخطة التدريب...';
    const perDay = Math.max(3, Math.min(8, Math.floor(48 / days)));
    const kind = type === 'scholarship' ? 'منحة / قبول جامعي' : type === 'job' ? 'وظيفة' : 'تدريب';
    const prompt = `أنت خبير مقابلات. جهّز أسئلة مقابلة ${kind} متوقعة للجهة: ${target}.
لغة الأسئلة وكل الحقول: ${lang === 'en' ? 'English' : 'العربية'}.
شروط/أهلية/وصف الفرصة كما أدخلها المستخدم:
${req || 'غير مرفق'}
${ctx ? 'نتائج بحث ويب (قد تكون ناقصة أو غير دقيقة):\n' + ctx.text : 'لا توجد نتائج بحث ويب.'}

المطلوب: خطة تدريب على ${days} يوم، وفي كل يوم ${perDay} أسئلة، بتدرج: الأيام الأولى للتعريف والدافع، الوسطى للأسئلة السلوكية والأكاديمية/التقنية والمرتبطة بالشروط، والأخيرة لمحاكاة كاملة وأصعب الأسئلة وأسئلة المتابعة.
قواعد صارمة:
- لا تخترع معلومات عن الجهة أو أسئلة حقيقية سُئلت فعلاً. اجعل source="specific" فقط للأسئلة المشتقة مباشرة من الشروط أو من نتائج البحث أعلاه، وغير ذلك source="general".
- لكل سؤال: category (تعريفي، دافع، سلوكي، أكاديمي/تقني، ظرفي، قيادة، أسئلة للجنة)، difficulty (سهل أو متوسط أو صعب)، measures (ماذا تقيس اللجنة بهذا السؤال، جملة واحدة)، structure (هيكل إجابة مقترح مختصر، بدون اختلاق تجارب للمستخدم).
أعد JSON صالحاً فقط دون أي نص قبله أو بعده وبهذا الشكل بالضبط:
{"days":[{"day":1,"goal":"هدف اليوم","questions":[{"q":"","category":"","difficulty":"","source":"general","measures":"","structure":""}]}]}`;
    const raw = await aiCall([
      { role: 'system', content: 'أنت مدرب مقابلات مهني دقيق، ترد بـ JSON صالح فقط ولا تخترع حقائق.' },
      { role: 'user', content: prompt }
    ], 0.3);
    const plan = ilabNormalize(extractJSON(raw));
    ilab.session = {
      id: 'ms_' + Date.now().toString(36), created: new Date().toISOString(),
      mode: ilab.mode, oppId: ilab.mode === 'real' ? $('ilabOpp').value : '',
      target, type, lang, searched: !!ctx, sources: ctx ? ctx.sources : [],
      days: plan, answers: {}, saved: {}
    };
    ilab.day = 0; ilab.idx = 0;
    ilabPersist(); ilabRender(); ilabRenderHistory();
    status.textContent = `جاهزة: ${plan.reduce((n, d) => n + d.questions.length, 0)} سؤالاً على ${plan.length} يوم. حُفظت الجلسة بنجاح.`;
  } catch (e) {
    status.textContent = 'تعذر التوليد: ' + e.message; toast(e.message);
  } finally { ilab.busy = false; btn.disabled = false; btn.textContent = 'ولّد الأسئلة وخطة التدريب'; }
}

function ilabCounts() {
  const s = ilab.session; if (!s) return { total: 0, done: 0, avg: null };
  let total = 0, done = 0, sum = 0, n = 0;
  s.days.forEach((d, di) => d.questions.forEach((q, qi) => {
    total++;
    const a = s.answers[di + '-' + qi];
    if (a && a.text && a.text.trim()) done++;
    if (a && typeof a.score === 'number') { sum += a.score; n++; }
  }));
  return { total, done, avg: n ? Math.round((sum / n) * 10) / 10 : null };
}
function ilabRender() {
  const box = $('ilabPlan'), s = ilab.session;
  if (!s) { box.innerHTML = ''; return; }
  const day = s.days[ilab.day] || s.days[0], q = day.questions[ilab.idx] || day.questions[0];
  const key = ilabKey(), a = s.answers[key] || {};
  const c = ilabCounts(), pct = c.total ? Math.round(c.done / c.total * 100) : 0;
  const diffCls = { 'سهل': 'good', 'متوسط': 'warn', 'صعب': 'bad' }[q.difficulty] || '';
  const savedCount = Object.keys(s.saved).filter(k => s.saved[k]).length;
  box.innerHTML = `
    <div style="margin-top:18px">
      <div class="result-head"><h3>${esc(s.target)} — ${s.mode === 'real' ? 'مقابلة حقيقية' : 'مقابلة تجريبية'}</h3>
        <span class="opp-pill">${c.done}/${c.total} مُجاب${c.avg !== null ? ' · المتوسط ' + c.avg + '/10' : ''}</span></div>
      <div class="ilab-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <div class="ilab-days">${s.days.map((d, i) => `<button type="button" class="${i === ilab.day ? 'active' : ''}" onclick="ilabGoDay(${i})">اليوم ${d.day}</button>`).join('')}</div>
      ${day.goal ? `<div class="hint"><b>هدف اليوم:</b> ${esc(day.goal)}</div>` : ''}
      <div class="ilab-q">
        <div class="ilab-pills">
          <span class="opp-pill">سؤال ${ilab.idx + 1} من ${day.questions.length}</span>
          <span class="opp-pill">${esc(q.category)}</span>
          <span class="opp-pill ${diffCls}">${esc(q.difficulty)}</span>
          <span class="opp-pill ${q.source === 'specific' ? 'good' : ''}">${q.source === 'specific' ? 'مبني على شروط/بحث هذه الجهة' : 'سؤال شائع عام'}</span>
          ${s.saved[key] ? `<span class="opp-pill warn">${svgIcon('star')} محفوظ للمراجعة</span>` : ''}
        </div>
        <div class="qtext">${esc(q.q)}</div>
        ${q.measures || q.structure ? `<details><summary>ماذا تقيس اللجنة وكيف أبني الإجابة؟</summary>
          ${q.measures ? `<p><b>يقيس:</b> ${esc(q.measures)}</p>` : ''}${q.structure ? `<p><b>هيكل مقترح:</b> ${esc(q.structure)}</p>` : ''}</details>` : ''}
        <label for="ilabAnswer">إجابتك (اكتبها أو أملِها صوتياً، ثم اضغط «قيّم إجابتي»)</label>
        <textarea id="ilabAnswer" rows="6" oninput="ilabAnswerInput(this.value)" placeholder="أجب كأنك أمام اللجنة...">${esc(a.text || '')}</textarea>
        <div class="toolbar">
          <button class="light" onclick="ilabStep(-1)">السابق</button>
          <button class="primary" id="ilabEvalBtn" onclick="ilabEvaluate()">قيّم إجابتي</button>
          <button class="light" onclick="ilabStep(1)">التالي</button>
          <button class="light" onclick="ilabToggleSave()">${s.saved[key] ? 'إزالة من المراجعة' : `${svgIcon('star')} احفظ للمراجعة`}</button>
        </div>
        <div id="ilabFb">${a.feedback ? ilabFeedbackHtml(a) : ''}</div>
      </div>
      ${savedCount ? `<div class="hint" style="margin-top:10px"><b>أسئلة للمراجعة (${savedCount}):</b> ${s.days.flatMap((d, di) => d.questions.map((qq, qi) => s.saved[di + '-' + qi] ? `<button class="light" style="margin:3px" onclick="ilabJump(${di},${qi})">ي${d.day}·س${qi + 1}</button>` : '')).join('')}</div>` : ''}
      ${s.sources && s.sources.length ? `<div class="hint" style="margin-top:10px"><b>مصادر البحث المستخدمة:</b> ${s.sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title || hostOf(x.url))}</a>`).join(' · ')}</div>` : ''}
      <div class="notice info" style="margin-top:10px">هذه أسئلة <b>متوقعة</b> وليست قائمة مؤكدة بما ستسأله اللجنة فعلاً. اعتمد على الأسئلة الشائعة والمبنية على الشروط، وتحقق من الموقع الرسمي للجهة.</div>
    </div>`;
}
function ilabFeedbackHtml(a) {
  const f = a.feedback || {};
  const list = arr => Array.isArray(arr) && arr.length ? '<ul>' + arr.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '';
  return `<div class="ilab-fb">
    <div class="ilab-score">${esc(a.score)}<small>/10</small></div>
    ${f.strengths?.length ? `<div><b>نقاط القوة</b>${list(f.strengths)}</div>` : ''}
    ${f.improve?.length ? `<div><b>ما يحتاج تحسين</b>${list(f.improve)}</div>` : ''}
    ${f.better ? `<div><b>صياغة محسّنة مقترحة</b><p style="white-space:pre-wrap">${esc(f.better)}</p></div>` : ''}
  </div>`;
}
function ilabGoDay(i) { ilab.day = i; ilab.idx = 0; ilabRender(); }
function ilabJump(d, i) { ilab.day = d; ilab.idx = i; ilabRender(); }
function ilabStep(dir) {
  const s = ilab.session; if (!s) return;
  let d = ilab.day, i = ilab.idx + dir;
  if (i < 0) { if (d === 0) return; d--; i = s.days[d].questions.length - 1; }
  else if (i >= s.days[d].questions.length) { if (d === s.days.length - 1) { toast('وصلت لآخر سؤال، أحسنت!'); return; } d++; i = 0; }
  ilab.day = d; ilab.idx = i; ilabRender();
}
function ilabAnswerInput(v) {
  const s = ilab.session; if (!s) return;
  const k = ilabKey(); s.answers[k] = { ...(s.answers[k] || {}), text: v };
  ilabPersistSoon();
}
function ilabToggleSave() {
  const s = ilab.session; if (!s) return;
  const k = ilabKey(); s.saved[k] = !s.saved[k];
  ilabPersist(); ilabRender();
}
async function ilabEvaluate() {
  const s = ilab.session; if (!s || ilab.busy) return;
  const k = ilabKey(), q = s.days[ilab.day].questions[ilab.idx];
  const text = ($('ilabAnswer').value || '').trim();
  if (text.length < 20) { toast('اكتب إجابة أطول قليلاً ليتم تقييمها'); return; }
  s.answers[k] = { ...(s.answers[k] || {}), text };
  ilab.busy = true;
  const btn = $('ilabEvalBtn'); btn.disabled = true; btn.textContent = 'جارٍ التقييم...';
  try {
    const prompt = `قيّم إجابة مرشح في مقابلة ${s.target}.
السؤال: ${q.q}
الفئة: ${q.category}
إجابة المرشح:
${text.slice(0, 3500)}

قيّم بصرامة عادلة من 10 حسب: الوضوح، الدليل والمثال المحدد، الصلة بالسؤال، البنية، الصدق وعدم المبالغة.
قواعد: لا تضف أي إنجاز أو رقم أو تجربة غير مذكورة في إجابة المرشح. في الصياغة المحسّنة استخدم فقط ما ذكره، وضع [اكتب رقمك/مثالك هنا] مكان أي معلومة ناقصة. اكتب بنفس لغة إجابة المرشح.
أعد JSON صالحاً فقط: {"score":0-10,"strengths":["..."],"improve":["..."],"better":"..."}`;
    const raw = await aiCall([
      { role: 'system', content: 'أنت مدرب مقابلات صارم وعادل، ترد بـ JSON صالح فقط ولا تخترع حقائق عن المرشح.' },
      { role: 'user', content: prompt }
    ], 0.2);
    const d = extractJSON(raw);
    const score = Math.max(0, Math.min(10, Math.round(Number(d.score) * 10) / 10));
    if (!Number.isFinite(score)) throw new Error('تقييم غير صالح، أعد المحاولة.');
    const arr = v => (Array.isArray(v) ? v : []).map(x => String(x).slice(0, 300)).slice(0, 5);
    s.answers[k] = { text, score, feedback: { strengths: arr(d.strengths), improve: arr(d.improve), better: String(d.better || '').slice(0, 2000) } };
    ilabPersist(); ilabRender(); ilabRenderHistory();
  } catch (e) { toast(e.message); }
  finally { ilab.busy = false; const b = $('ilabEvalBtn'); if (b) { b.disabled = false; b.textContent = 'قيّم إجابتي'; } }
}

function ilabRenderHistory() {
  const all = ilabSessions(), box = $('ilabHistory');
  if (!all.length) { box.innerHTML = ''; return; }
  const stat = s => {
    let total = 0, done = 0, sum = 0, n = 0;
    s.days.forEach((d, di) => d.questions.forEach((_, qi) => { total++; const a = s.answers[di + '-' + qi]; if (a?.text?.trim()) done++; if (typeof a?.score === 'number') { sum += a.score; n++; } }));
    return { total, done, avg: n ? (sum / n).toFixed(1) : '—' };
  };
  box.innerHTML = '<h3 style="margin-top:22px">جلسات التدريب السابقة</h3>' + all.map(s => {
    const t = stat(s);
    return `<div class="ilab-hist"><div><b>${esc(s.target)}</b> <span class="opp-pill">${s.mode === 'real' ? 'حقيقية' : 'تجريبية'}</span><div class="hint">${esc(new Date(s.created).toLocaleDateString())} · ${t.done}/${t.total} مُجاب · المتوسط ${esc(t.avg)}/10</div></div>
      <div class="toolbar" style="margin:0"><button class="light" onclick="ilabResume(${jsArg(s.id)})">متابعة</button><button class="danger-btn" onclick="ilabDelete(${jsArg(s.id)})">حذف</button></div></div>`;
  }).join('') + '<div class="hint">تحسّنك يظهر بارتفاع المتوسط بين الجلسات.</div>';
}
function ilabResume(id) {
  const s = ilabSessions().find(x => x.id === id); if (!s || !Array.isArray(s.days)) return;
  s.answers = s.answers || {}; s.saved = s.saved || {};
  ilab.session = s; ilab.day = 0; ilab.idx = 0; ilabRender();
  $('ilabPlan').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function ilabDelete(id) {
  if (!(await customConfirm('حذف جلسة التدريب هذه نهائياً؟'))) return;
  try { put(ILAB_KEY, ilabSessions().filter(x => x.id !== id)); } catch (e) { toast(e.message); }
  if (ilab.session?.id === id) { ilab.session = null; ilabRender(); }
  ilabRenderHistory();
}
function ilabInit() {
  ilabSetMode(getOpportunities().some(o => ['interview', 'accepted'].includes(o.outcome)) ? 'real' : 'mock');
  ilabRenderHistory();
}

try {
  bindDocumentFile('mot');
  bindDocumentFile('cv');
  bindDocumentFile('rec');
  initApp();
  ilabInit();

  document.querySelectorAll('input[id],textarea[id],select[id]').forEach(el => {
    if (FILE_FIELDS.has(el.id) || el.id === 'modalInput') return;
    const clearPrefix = /^(cv|mot|rec)(?!(Output|Research|Review)$)/.exec(el.id)?.[1];
    const handler = () => {
      if (PROFILE_FIELDS.has(el.id)) autoSaveProfile();
      else saveFormState();
      if (clearPrefix) clearGeneratedResult(clearPrefix);
    };
    el.addEventListener('input', handler);
    el.addEventListener('change', handler);
  });

  $('cvOutput')?.addEventListener('input', () => { updateCVStats(); saveFormState(); });
  $('motOutput')?.addEventListener('input', () => { updateMotivationGuide(); saveFormState(); });
  $('recOutput')?.addEventListener('input', () => { updateRecommendationStats(); saveFormState(); });
  $('recType')?.addEventListener('change', () => { updateRecommendationGuide(); updateRecommendationStats(); });
} catch (e) {
  console.error(e);
  toast('حدث خطأ أثناء تهيئة الصفحة: ' + e.message);
}

/* ---------- SaaS Workspace Shell Enhancements (Collapsible Sidebar & Smart Topbar) ---------- */
const PAGE_TITLES_AR = {
  dashboard: 'لوحة التحكم',
  opportunities: 'متابعة الفرص',
  journey: 'رحلتي نحو المنحة',
  command: 'مركز التطوير الذكي',
  search: 'البحث العالمي',
  cv: 'استوديو السيرة الذاتية',
  motivation: 'استوديو الرسائل',
  recommendation: 'رسالة التوصية',
  matches: 'تحليل الأهلية',
  assistant: 'المساعد الذكي',
  interview: 'مختبر المقابلات',
  presentation: 'استوديو العروض',
  profile: 'ملفي الأكاديمي',
  documents: 'مستنداتي',
  sources: 'مصادري الرسمية',
  quality: 'دليل الجودة التنفيذي',
  account: 'حسابي والحفظ السحابي'
};
function toggleSidebarCollapse() {
  const collapsed = document.body.classList.toggle('sidebar-collapsed');
  const btn = $('sidebarCollapseBtn');
  if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  try { localStorage.setItem('minhati_sidebar_collapsed_v1', collapsed ? '1' : '0'); } catch {}
}
(function initSaasShell() {
  try {
    if (localStorage.getItem('minhati_sidebar_collapsed_v1') === '1' && window.innerWidth > 1024) {
      document.body.classList.add('sidebar-collapsed');
      const btn = $('sidebarCollapseBtn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  } catch {}
})();

function toggleAccountPasswordVisibility() {
  const inp = $('accountPassword');
  const btn = $('accountPwToggle');
  if (!inp || !btn) return;
  const showing = inp.type === 'text';
  inp.type = showing ? 'password' : 'text';
  btn.innerHTML = showing
    ? '<svg aria-hidden="true" class="icon icon-sm"><use href="#ico-eye"></use></svg>'
    : '<svg aria-hidden="true" class="icon icon-sm"><use href="#ico-eye-off"></use></svg>';
}

/* ---------- Pure Automatic Live Translation Engine (v2.7.8 — Zero Static Dictionary) ---------- */
const PAGE_TITLES_EN = {
  dashboard: 'Dashboard',
  opportunities: 'Opportunities Tracker',
  journey: 'My Journey',
  command: 'Command Center',
  search: 'Global Search',
  cv: 'ATS CV Studio',
  motivation: 'Letters Studio',
  recommendation: 'Recommendation Letter',
  matches: 'Eligibility Analyzer',
  assistant: 'AI Assistant',
  interview: 'Interview Lab',
  presentation: 'Presentation Studio',
  profile: 'Academic Profile',
  documents: 'My Documents',
  sources: 'Trusted Sources',
  quality: 'Quality Playbook',
  account: 'Cloud Account'
};

// In-memory session map only (zero localStorage caching so updates never go stale)
const liveSessionEnMap = new Map();
const BRAND_GUARD_EN = {
  'منحتي': 'Minhati',
  'منحتي AI': 'Minhati AI',
  'منحتي AI | مساحة العمل الذكية للمنح والفرص العالمية': 'Minhati AI | Smart Global Scholarship Workspace'
};

let i18nObserver = null;
let i18nApplying = false;
let trSessionId = 0;
let mutBatchTimer = null;
const pendingMutNodes = new Set();

// Clean up any stale translation caches from older versions
try {
  localStorage.removeItem('minhati_live_en_cache_v1');
  localStorage.removeItem('minhati_live_en_cache_v2');
} catch {}

function normalizeTrKey(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function getSessionEn(arText) {
  const key = normalizeTrKey(arText);
  if (!key) return null;
  if (BRAND_GUARD_EN[key]) return BRAND_GUARD_EN[key];
  if (liveSessionEnMap.has(key)) return liveSessionEnMap.get(key);
  return null;
}

function postCleanEnTranslation(str) {
  return String(str || '')
    .replace(/\bMy grant\s+AI\b/gi, 'Minhati AI')
    .replace(/\bMy grant\b/gi, 'Minhati')
    .replace(/\bMy Scholarship\s+AI\b/gi, 'Minhati AI')
    .trim();
}

async function fetchLiveEnBatch(rawList, sessionToken) {
  const unique = [];
  const seen = new Set();
  for (const item of rawList) {
    const key = normalizeTrKey(item);
    if (!key || seen.has(key) || !/[\u0600-\u06FF]/.test(key)) continue;
    if (getSessionEn(key)) continue;
    seen.add(key);
    unique.push(key);
  }
  if (!unique.length) return;

  const SEP = '\n[[[M_SEP]]]\n';
  const chunks = [];
  let cur = [], curLen = 0;
  for (const s of unique) {
    if (cur.length && (curLen + s.length + SEP.length > 1000 || cur.length >= 16)) {
      chunks.push(cur);
      cur = [s];
      curLen = s.length;
    } else {
      cur.push(s);
      curLen += s.length + SEP.length;
    }
  }
  if (cur.length) chunks.push(cur);

  // Run 5 chunks concurrently for rapid whole-site translation
  for (let i = 0; i < chunks.length; i += 5) {
    if (sessionToken !== undefined && sessionToken !== trSessionId) return;
    const slice = chunks.slice(i, i + 5);
    await Promise.all(slice.map(async batch => {
      if (sessionToken !== undefined && sessionToken !== trSessionId) return;
      const joined = batch.join(SEP);
      try {
        const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=en&dt=t&q=' + encodeURIComponent(joined);
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        const full = Array.isArray(data?.[0]) ? data[0].map(seg => seg?.[0] || '').join('') : '';
        if (!full) return;
        const parts = full.split(/\s*\[\[\[\s*M_SEP\s*\]\]\]\s*/i);
        if (parts.length === batch.length) {
          batch.forEach((orig, idx) => {
            const val = postCleanEnTranslation(parts[idx]);
            if (val) liveSessionEnMap.set(orig, val);
          });
        } else {
          // Individual fallback if separator was modified by translator
          await Promise.all(batch.map(async orig => {
            if (sessionToken !== undefined && sessionToken !== trSessionId) return;
            try {
              const u2 = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=en&dt=t&q=' + encodeURIComponent(orig);
              const r2 = await fetch(u2);
              if (!r2.ok) return;
              const d2 = await r2.json();
              const t2 = postCleanEnTranslation(Array.isArray(d2?.[0]) ? d2[0].map(seg => seg?.[0] || '').join('') : '');
              if (t2) liveSessionEnMap.set(orig, t2);
            } catch {}
          }));
        }
      } catch {}
    }));
  }
}

function collectDomTargets(root) {
  const textNodes = [];
  const placeholders = [];
  const titles = [];
  if (!root) return { textNodes, placeholders, titles };

  const skipTags = new Set(['SCRIPT', 'STYLE', 'SVG', 'TEXTAREA', 'CODE']);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const p = node.parentElement;
      if (!p || skipTags.has(p.tagName) || p.closest('#langToggle') || p.closest('#minhatiSplash')) return NodeFilter.FILTER_REJECT;
      const val = node.nodeValue;
      if (!val || !val.trim()) return NodeFilter.FILTER_SKIP;
      if (node._arOriginal !== undefined || /[\u0600-\u06FF]/.test(val)) return NodeFilter.FILTER_ACCEPT;
      return NodeFilter.FILTER_SKIP;
    }
  });
  let n;
  while ((n = walker.nextNode())) textNodes.push(n);

  if (root.querySelectorAll) {
    root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(el => {
      if (el.closest('#minhatiSplash')) return;
      const ph = el.dataset.arPlaceholder || el.getAttribute('placeholder') || '';
      if (/[\u0600-\u06FF]/.test(ph)) placeholders.push(el);
    });
    root.querySelectorAll('[title]').forEach(el => {
      if (el.closest('#langToggle') || el.closest('#minhatiSplash')) return;
      const tt = el.dataset.arTitle || el.getAttribute('title') || '';
      if (/[\u0600-\u06FF]/.test(tt)) titles.push(el);
    });
  }
  return { textNodes, placeholders, titles };
}

function applyEnFromSessionMap(root) {
  const { textNodes, placeholders, titles } = collectDomTargets(root);
  const missing = [];

  textNodes.forEach(node => {
    if (node._arOriginal === undefined) node._arOriginal = node.nodeValue;
    const orig = node._arOriginal;
    const key = normalizeTrKey(orig);
    if (!/[\u0600-\u06FF]/.test(key)) return;
    const en = getSessionEn(key);
    if (en) {
      const lead = /^\s*/.exec(orig)[0];
      const trail = /\s*$/.exec(orig)[0];
      node.nodeValue = lead + en + trail;
    } else {
      missing.push(key);
    }
  });

  placeholders.forEach(el => {
    if (el.dataset.arPlaceholder === undefined) el.dataset.arPlaceholder = el.getAttribute('placeholder') || '';
    const key = normalizeTrKey(el.dataset.arPlaceholder);
    if (!/[\u0600-\u06FF]/.test(key)) return;
    const en = getSessionEn(key);
    if (en) el.setAttribute('placeholder', en);
    else missing.push(key);
  });

  titles.forEach(el => {
    if (el.dataset.arTitle === undefined) el.dataset.arTitle = el.getAttribute('title') || '';
    const key = normalizeTrKey(el.dataset.arTitle);
    if (!/[\u0600-\u06FF]/.test(key)) return;
    const en = getSessionEn(key);
    if (en) el.setAttribute('title', en);
    else missing.push(key);
  });

  return missing;
}

function restoreArabicDom(root) {
  const { textNodes, placeholders, titles } = collectDomTargets(root);
  textNodes.forEach(node => {
    if (node._arOriginal !== undefined) {
      node.nodeValue = node._arOriginal;
    }
  });
  placeholders.forEach(el => {
    if (el.dataset.arPlaceholder !== undefined) {
      el.setAttribute('placeholder', el.dataset.arPlaceholder);
    }
  });
  titles.forEach(el => {
    if (el.dataset.arTitle !== undefined) {
      el.setAttribute('title', el.dataset.arTitle);
    }
  });
}

async function translateSubtreeLive(root, sessionToken) {
  if (!root || currentUiLang !== 'en' || sessionToken !== trSessionId) return;
  let missing = [];
  i18nApplying = true;
  try {
    missing = applyEnFromSessionMap(root);
  } finally {
    i18nApplying = false;
  }
  if (!missing.length) return;
  await fetchLiveEnBatch(missing, sessionToken);
  if (currentUiLang !== 'en' || sessionToken !== trSessionId) return;
  i18nApplying = true;
  try {
    applyEnFromSessionMap(root);
  } finally {
    i18nApplying = false;
  }
}

function translateSubtree(root, toEn) {
  if (!root) return;
  if (!toEn) {
    i18nApplying = true;
    try { restoreArabicDom(root); } finally { i18nApplying = false; }
    return;
  }
  translateSubtreeLive(root, trSessionId);
}

function rerenderAllDynamicWidgets() {
  const safeCall = fn => { try { if (typeof fn === 'function') fn(); } catch {} };
  safeCall(() => { if (typeof renderProfile === 'function') renderProfile(); });
  safeCall(() => { if (typeof renderDocs === 'function') renderDocs(); });
  safeCall(() => { if (typeof renderSources === 'function') renderSources(); });
  safeCall(() => { if (typeof renderSaved === 'function') renderSaved(); });
  safeCall(() => { if (typeof renderOpportunityTracker === 'function') renderOpportunityTracker(); });
  safeCall(() => { if (typeof renderDashboardDeadlines === 'function') renderDashboardDeadlines(); });
  safeCall(() => { if (typeof renderStats === 'function') renderStats(); });
  safeCall(() => { if (typeof updateDashboardReadiness === 'function') updateDashboardReadiness(); });
  safeCall(() => { if (typeof setSearchMode === 'function' && typeof activeSearchMode !== 'undefined') setSearchMode(activeSearchMode); });
  safeCall(() => { if (typeof renderEligibilityProfileGate === 'function') renderEligibilityProfileGate(); });
  safeCall(() => { if (typeof updateCVTemplateGuide === 'function') updateCVTemplateGuide(); });
  safeCall(() => { if (typeof syncOppImportDropdowns === 'function') syncOppImportDropdowns(); });
  safeCall(() => { if (typeof syncRecGenerateLabel === 'function') syncRecGenerateLabel(); });
  safeCall(() => { if (typeof commandRefresh === 'function') commandRefresh(); });
  safeCall(() => { if (typeof journeyRefresh === 'function') journeyRefresh(); });
  safeCall(() => { if (typeof setCVType === 'function' && $('cvType')) setCVType($('cvType').value || 'bachelor'); });
  safeCall(() => { if (typeof setLetterType === 'function' && $('motType')) setLetterType($('motType').value || 'bachelor'); });
  safeCall(() => { if (typeof setRecType === 'function' && $('recType')) setRecType($('recType').value || 'scholarship'); });
  safeCall(() => { if (typeof updateVoiceLiveMetrics === 'function') updateVoiceLiveMetrics(); });
  // Sync theme toggle label cleanly
  safeCall(() => {
    const tBtn = $('themeToggle');
    if (tBtn) {
      const dark = document.body.getAttribute('data-theme') === 'dark';
      const label = currentUiLang === 'en' ? (dark ? 'Light' : 'Dark') : (dark ? 'نهاري' : 'ليلي');
      tBtn.innerHTML = `${svgIcon(dark ? 'sun' : 'moon')}<span>${label}</span>`;
    }
  });
}

async function applyAppLanguage(lang) {
  const isEn = lang === 'en';
  const mySession = ++trSessionId;
  currentUiLang = isEn ? 'en' : 'ar';

  i18nApplying = true;
  try {
    document.documentElement.dir = isEn ? 'ltr' : 'rtl';
    document.documentElement.lang = isEn ? 'en' : 'ar';
    document.title = isEn
      ? 'Minhati AI | Smart Global Scholarship Workspace'
      : 'منحتي AI | مساحة العمل الذكية للمنح والفرص العالمية';

    const btn = $('langToggle');
    if (btn) {
      btn.innerHTML = isEn
        ? `${svgIcon('globe')}<span>...</span>`
        : `${svgIcon('globe')}<span>EN</span>`;
    }

    // Sync form output language dropdowns cleanly
    ['searchLang', 'ilabLang', 'intLanguage'].forEach(id => {
      const el = $(id);
      if (el) el.value = isEn ? 'en' : 'ar';
    });
    if ($('voiceLang')) $('voiceLang').value = isEn ? 'en-US' : 'ar-PS';
    if (isEn) {
      ['cvLanguage', 'motLanguage', 'recLanguage'].forEach(id => {
        const el = $(id);
        if (el) el.value = 'en';
      });
    }

    // First restore exact original Arabic nodes across the entire DOM
    restoreArabicDom(document.body);

    // Re-render all dynamic JS widgets in the target language
    rerenderAllDynamicWidgets();

    // Update topbar page title
    const activeSec = document.querySelector('.section.active');
    if (activeSec && $('topbarPageTitle')) {
      const map = isEn ? PAGE_TITLES_EN : PAGE_TITLES_AR;
      if (map[activeSec.id]) $('topbarPageTitle').textContent = map[activeSec.id];
    }

    if (typeof window.syncMinhatiSplashLang === 'function') {
      try { window.syncMinhatiSplashLang(currentUiLang); } catch {}
    }
    try { localStorage.setItem('minhati_ui_lang_v1', currentUiLang); } catch {}
  } finally {
    i18nApplying = false;
  }

  if (!isEn) return;

  // Phase 1: Immediately live-translate visible UI chrome + active section
  const activeSec = document.querySelector('.section.active');
  const priorityRoots = [
    document.querySelector('.topbar'),
    document.querySelector('.sidebar'),
    activeSec,
    document.querySelector('.mobile-nav'),
    document.querySelector('#mobileSheet'),
    document.querySelector('.site-footer')
  ].filter(Boolean);

  await Promise.all(priorityRoots.map(r => translateSubtreeLive(r, mySession)));

  if (mySession !== trSessionId || currentUiLang !== 'en') return;
  const btn = $('langToggle');
  if (btn) btn.innerHTML = `${svgIcon('globe')}<span>عربي</span>`;

  // Phase 2: Immediately live-translate the ENTIRE rest of the site so every section is ready in English
  await translateSubtreeLive(document.body, mySession);
}

function toggleAppLanguage() {
  const next = currentUiLang === 'ar' ? 'en' : 'ar';
  try { localStorage.setItem('minhati_ui_lang_manual_v1', next); } catch {}
  applyAppLanguage(next);
  toast(next === 'en' ? 'Switching interface to English...' : 'تمت العودة إلى الواجهة العربية الأصلية');
}

(function initAppLanguageObserver() {
  // Observe dynamically added DOM nodes (search results, chat replies, eligibility analysis, etc.)
  i18nObserver = new MutationObserver(mutations => {
    if (i18nApplying || currentUiLang !== 'en') return;
    mutations.forEach(m => {
      m.addedNodes.forEach(node => {
        if (node.nodeType === 1) pendingMutNodes.add(node);
      });
    });
    if (pendingMutNodes.size) {
      clearTimeout(mutBatchTimer);
      const token = trSessionId;
      mutBatchTimer = setTimeout(() => {
        if (currentUiLang !== 'en' || token !== trSessionId) {
          pendingMutNodes.clear();
          return;
        }
        const batch = [...pendingMutNodes];
        pendingMutNodes.clear();
        batch.forEach(el => {
          if (document.body.contains(el)) translateSubtreeLive(el, token);
        });
      }, 60);
    }
  });
  i18nObserver.observe(document.body, { childList: true, subtree: true });
})();

/* ---------- CV Input Mode Switcher (Structured vs. Improve Existing) ---------- */
function setCVInputMode(mode) {
  const isStruct = mode !== 'upload';
  const hasTemplate = Boolean($('cvChooseATS')?.classList.contains('active') || $('cvChooseEuropass')?.classList.contains('active'));
  $('cvModeBtnStructured')?.classList.toggle('active', isStruct);
  $('cvModeBtnUpload')?.classList.toggle('active', !isStruct);
  $('cvModeBtnStructured')?.setAttribute('aria-selected', isStruct ? 'true' : 'false');
  $('cvModeBtnUpload')?.setAttribute('aria-selected', !isStruct ? 'true' : 'false');
  const structured = $('cvPanelStructured');
  const upload = $('cvPanelUpload');
  if (structured) {
    structured.classList.toggle('active', isStruct);
    structured.hidden = !hasTemplate || !isStruct;
  }
  if (upload) {
    upload.classList.toggle('active', !isStruct);
    upload.hidden = !hasTemplate || isStruct;
  }
  const tabs = document.querySelector('.cv-input-mode-tabs');
  if (tabs) tabs.hidden = !hasTemplate;
  const form = $('cvStructuredForm');
  if (form) form.hidden = !hasTemplate || !isStruct;
  const settings = $('cvStructuredSettings');
  if (settings) settings.hidden = !hasTemplate;
  const generate = $('cvGenerateBar');
  if (generate) generate.hidden = !hasTemplate;
  const output = document.querySelector('.document-output-pane');
  if (output) output.hidden = !hasTemplate;
  try { localStorage.setItem('minhati_cv_input_mode_v1', isStruct ? 'structured' : 'upload'); } catch {}
}
(function initCVInputMode() {
  try {
    const saved = localStorage.getItem('minhati_cv_input_mode_v1');
    if (saved === 'upload') setCVInputMode('upload');
  } catch {}
})();

/* Preserve the user's CV draft when switching between ATS and Europass.
   This is an in-memory UI snapshot only; it does not create guest-device storage. */
let cvDraftSnapshot = Object.create(null);
function captureCVDraft() {
  const roots = ['cvStructuredForm', 'cvStructuredSettings', 'cvPanelUpload'];
  const snapshot = Object.create(null);
  roots.forEach(id => {
    const root = $(id);
    if (!root) return;
    root.querySelectorAll('input[id], textarea[id], select[id]').forEach(el => {
      if (el.type === 'file' || /Output$/.test(el.id)) return;
      snapshot[el.id] = el.type === 'checkbox' || el.type === 'radio'
        ? { type: el.type, checked: el.checked, value: el.value }
        : { type: el.tagName, value: el.value };
    });
  });
  cvDraftSnapshot = snapshot;
  return snapshot;
}
function restoreCVDraft(snapshot = cvDraftSnapshot) {
  Object.entries(snapshot || {}).forEach(([id, saved]) => {
    const el = $(id);
    if (!el || !saved) return;
    if (saved.type === 'checkbox' || saved.type === 'radio') {
      el.checked = !!saved.checked;
    } else if (el.type !== 'file') {
      el.value = String(saved.value ?? '');
    }
  });
}
/* ---------- CV Template System Switcher (ATS vs. Europass CV) ---------- */

function setCVTemplateMode(mode) {
  const tpl = mode === 'europass' ? 'europass' : 'standard';
  // Snapshot before changing any template-dependent controls or visibility.
  const draft = captureCVDraft();
  const select = $('cvTemplate');
  if (select) select.value = tpl;
  const uploadSelect = $('cvTemplateUpload');
  if (uploadSelect) uploadSelect.value = tpl;

  setCVFontOptions();

  $('cvChooseATS')?.classList.toggle('active', tpl === 'standard');
  $('cvChooseEuropass')?.classList.toggle('active', tpl === 'europass');
  $('cvChooseATS')?.setAttribute('aria-pressed', tpl === 'standard' ? 'true' : 'false');
  $('cvChooseEuropass')?.setAttribute('aria-pressed', tpl === 'europass' ? 'true' : 'false');

  const title = $('cvStructuredFieldsTitle');
  if (title) title.textContent = tpl === 'europass'
    ? 'بيانات السيرة وفق أقسام Europass'
    : 'بيانات السيرة وفق نظام ATS';

  // The chosen template controls which complete workspace is visible.
  const activeMode = $('cvModeBtnUpload')?.classList.contains('active') ? 'upload' : 'structured';
  updateCVTemplateGuide();
  setCVInputMode(activeMode);
  applyCVTemplateFields();

  // Restore all typed values after the UI has switched; never clear the draft.
  restoreCVDraft(draft);
  if (typeof updateCVStats === 'function') updateCVStats();
  if (typeof saveFormState === 'function' && accountUser) saveFormState();
}
function applyCVTemplateFields() {
  const tpl = $('cvTemplate')?.value || 'standard';
  const type = $('cvType')?.value || 'bachelor';
  const container = $('cvDynamicFields');
  if (!container) return;
  const eu = tpl === 'europass';
  const order = eu
    ? ['summary','education','experience','volunteering','projects','languages','skills','certificates','research','awards','references']
    : (type === 'job'
      ? ['summary','experience','skills','projects','education','certificates','languages','volunteering','awards','research','references']
      : ['summary','education','projects','skills','certificates','languages','volunteering','experience','awards','research','references']);
  order.forEach((key,index) => {
    const block = container.querySelector('[data-cv-field="' + key + '"]');
    if (block) block.style.order = String(index);
  });
  const refs = container.querySelector('[data-cv-field="references"]');
  if (refs) refs.classList.toggle('is-hidden', !eu);
  const research = container.querySelector('[data-cv-field="research"]');
  if (research) research.classList.toggle('is-hidden', type !== 'master' && !$('cvResearchInterests')?.value.trim());
  const labels = {
    summary: eu ? 'ABOUT ME — نبذة عني' : 'الملخص الشخصي أو الأكاديمي',
    education: eu ? 'EDUCATION AND TRAINING — التعليم والتدريب' : 'التعليم',
    experience: eu ? 'WORK EXPERIENCE — الخبرة العملية (إن وجدت)' : 'الخبرات العملية أو التدريب',
    volunteering: eu ? 'VOLUNTEERING AND ACTIVITIES — التطوع والأنشطة' : 'التطوع والأنشطة والقيادة',
    projects: eu ? 'PROJECTS — المشاريع' : 'المشاريع',
    skills: eu ? 'DIGITAL AND OTHER SKILLS — المهارات الرقمية وغيرها' : 'المهارات',
    certificates: eu ? 'CERTIFICATIONS AND TRAINING — الشهادات والدورات' : 'الشهادات والدورات والتدريب',
    languages: eu ? 'LANGUAGE SKILLS — اللغات ومستوياتها الحقيقية' : 'اللغات ومستوياتها',
    awards: eu ? 'HONOURS AND AWARDS — الجوائز والإنجازات' : 'الجوائز والإنجازات (اختياري)',
    references: 'REFERENCES — المراجع (اختياري)',
    research: 'RESEARCH INTERESTS — الاهتمامات البحثية'
  };
  Object.entries(labels).forEach(([key,label]) => {
    const block = container.querySelector('[data-cv-field="' + key + '"]');
    const el = block?.querySelector('label');
    if (el) el.textContent = label;
  });
}
function updateCVTemplateGuide() {
  const tpl = $('cvTemplate')?.value || 'standard';
  const box = $('cvTemplateGuide');
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (box) {
    if (tpl === 'europass') {
      box.textContent = isEn
        ? 'Europass CV (EU Official Standard): Uses official EU sections (Personal Info, About Me, Education & Training, Experience/Volunteering, Projects, Language Skills with CEFR A1–C2, Digital Skills). Ideal for Erasmus Mundus, DAAD, Stipendium Hungaricum & European universities.'
        : 'نظام أوروبا الرسمي (Europass CV): يعتمد أقسام الاتحاد الأوروبي القياسية (البيانات الشخصية، نبذة عني، التعليم والتدريب بترتيب زمني عكسي، الخبرات والتطوع، المشاريع، اللغات وفق مقياس CEFR من A1 إلى C2، والمهارات الرقمية). مثالي لمنح Erasmus Mundus وDAAD وStipendium Hungaricum والجامعات الأوروبية.';
    } else {
      box.textContent = isEn
        ? 'International / US ATS Standard: Clean single-column layout, no photos or tables, focused on concise impact bullets and opportunity keywords.'
        : 'النظام الدولي (ATS): عمود واحد نظيف، بلا صور أو جداول، يركّز على الإنجازات المختصرة والكلمات المفتاحية للفرصة.';
    }
  }

  applyCVTemplateFields();
  const isEuro = tpl === 'europass';
  const hasTemplate = Boolean($('cvChooseATS')?.classList.contains('active') || $('cvChooseEuropass')?.classList.contains('active'));
  const structuredActive = $('cvModeBtnStructured')?.classList.contains('active') ?? true;
  const tabs = document.querySelector('.cv-input-mode-tabs');
  if (tabs) tabs.hidden = !hasTemplate;
  const structuredPanel = $('cvPanelStructured');
  const uploadPanel = $('cvPanelUpload');
  if (structuredPanel) {
    structuredPanel.classList.toggle('active', structuredActive);
    structuredPanel.hidden = !hasTemplate || !structuredActive;
  }
  if (uploadPanel) {
    uploadPanel.classList.toggle('active', !structuredActive);
    uploadPanel.hidden = !hasTemplate || structuredActive;
  }
  const outputPane = document.querySelector('.document-output-pane');
  if (outputPane) outputPane.hidden = !hasTemplate;
  const structuredForm = $('cvStructuredForm');
  if (structuredForm) structuredForm.hidden = !hasTemplate || !structuredActive;
  const structuredSettings = $('cvStructuredSettings');
  if (structuredSettings) structuredSettings.hidden = !hasTemplate;
  const generateBar = $('cvGenerateBar');
  if (generateBar) generateBar.hidden = !hasTemplate;
  const europassEditor = $('europassStudioV2');
  if (europassEditor) europassEditor.hidden = !isEuro;
  const atsPanel = $('atsAnalysisPanel');
  const euroPanel = $('europassAnalysisPanel');
  if (atsPanel) {
    atsPanel.hidden = isEuro;
    atsPanel.setAttribute('aria-hidden', isEuro ? 'true' : 'false');
  }
  if (euroPanel) {
    euroPanel.hidden = !isEuro;
    euroPanel.setAttribute('aria-hidden', isEuro ? 'false' : 'true');
  }
  const outputHeading = document.querySelector('.document-output-pane .output-pane-heading');
  if (outputHeading && hasTemplate) {
    const kicker = outputHeading.querySelector('.output-kicker');
    const title = outputHeading.querySelector('h3');
    const desc = outputHeading.querySelector('p');
    if (kicker) kicker.textContent = isEuro ? 'EUROPASS CV WORKSPACE' : 'LIVE ATS WORKSPACE';
    if (title) title.textContent = isEuro ? 'معاينة ومخرجات السيرة الأوروبية' : 'معاينة ومخرجات سيرة ATS';
    if (desc) desc.textContent = isEuro ? 'راجع بنية Europass والأقسام والبيانات قبل تصدير سيرتك.' : 'افحص بنية السيرة وقابليتها للقراءة الآلية قبل التصدير.';
  }
  const auditTitle = document.querySelector('.document-output-pane .audit-panel h3');
  if (auditTitle) auditTitle.textContent = isEuro ? 'مراجعة Europass قبل التصدير' : 'التدقيق الذكي قبل التصدير';
  const previewBox = $('cvLivePreview');
  const isOpen = Boolean(previewBox && previewBox.classList.contains('open'));
  const btn = $('cvPreviewBtn');
  if (btn && typeof getCVPreviewButtonLabel === 'function') btn.innerHTML = getCVPreviewButtonLabel(isOpen);
  if (isOpen && typeof renderLiveCVPreview === 'function') renderLiveCVPreview();
}

/* ---------- Motivation & Recommendation Input Mode Switchers ---------- */
function setMotInputMode(mode) {
  const isStruct = mode !== 'upload';
  $('motModeBtnStructured')?.classList.toggle('active', isStruct);
  $('motModeBtnUpload')?.classList.toggle('active', !isStruct);
  $('motModeBtnStructured')?.setAttribute('aria-selected', isStruct ? 'true' : 'false');
  $('motModeBtnUpload')?.setAttribute('aria-selected', !isStruct ? 'true' : 'false');
  $('motPanelStructured')?.classList.toggle('active', isStruct);
  $('motPanelUpload')?.classList.toggle('active', !isStruct);
  try { localStorage.setItem('minhati_mot_input_mode_v1', isStruct ? 'structured' : 'upload'); } catch {}
}
function setRecInputMode(mode) {
  const isStruct = mode !== 'upload';
  $('recModeBtnStructured')?.classList.toggle('active', isStruct);
  $('recModeBtnUpload')?.classList.toggle('active', !isStruct);
  $('recModeBtnStructured')?.setAttribute('aria-selected', isStruct ? 'true' : 'false');
  $('recModeBtnUpload')?.setAttribute('aria-selected', !isStruct ? 'true' : 'false');
  $('recPanelStructured')?.classList.toggle('active', isStruct);
  $('recPanelUpload')?.classList.toggle('active', !isStruct);
  try { localStorage.setItem('minhati_rec_input_mode_v1', isStruct ? 'structured' : 'upload'); } catch {}
}
(function initLetterInputModes() {
  try {
    if (localStorage.getItem('minhati_mot_input_mode_v1') === 'upload') setMotInputMode('upload');
    if (localStorage.getItem('minhati_rec_input_mode_v1') === 'upload') setRecInputMode('upload');
  } catch {}
})();

(function initCVScopeAndOrder() {
  try {
    const savedScope = localStorage.getItem('minhati_cv_scope_v1');
    setCVScope(savedScope === 'opportunity' ? 'opportunity' : 'general');
    reorderCVFieldsForType($('cvType')?.value || 'bachelor');
  } catch {}
})();

/* ---------- Recommendation Type Cards & Scope Switcher ---------- */
function updateRecGenerateLabel() {
  const t = $('recType')?.value || 'scholarship';
  const gen = $('recGenerate');
  if (!gen) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (t === 'academic') gen.textContent = isEn ? 'Generate Academic Recommendation' : 'أنشئ التوصية الأكاديمية للماجستير';
  else if (t === 'professional') gen.textContent = isEn ? 'Generate Professional Recommendation' : 'أنشئ التوصية المهنية للوظائف';
  else gen.textContent = isEn ? 'Generate Scholarship Recommendation' : 'أنشئ توصية البكالوريوس والمنح';
}
function setRecType(type) {
  if (!['scholarship', 'academic', 'professional'].includes(type)) return;
  if ($('recType')) $('recType').value = type;
  document.querySelectorAll('.cv-type-btn[data-rec-type]').forEach(btn => {
    const active = btn.dataset.recType === type;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const roleWrap = $('recApplicantRoleWrap');
  if (roleWrap) {
    const hasRoleText = Boolean($('recApplicantRole')?.value.trim());
    roleWrap.classList.toggle('is-hidden', type !== 'professional' && !hasRoleText);
  }
  const map = {
    scholarship: 'بكالوريوس / منح: 350–450 كلمة · صفحة واحدة. ركّز على الاستعداد الأكاديمي والشخصية والمبادرة مع مثال محدد.',
    academic: 'ماجستير / دراسات عليا: 450–650 كلمة · صفحة إلى 1.5 صفحة. ركّز على القدرة البحثية والتفكير المستقل.',
    professional: 'وظائف / تدريب: 300–400 كلمة · 0.75 إلى صفحة. ركّز على التنفيذ والاعتمادية والأثر المهني.'
  };
  if ($('recModeNote')) $('recModeNote').textContent = map[type];
  updateRecommendationGuide();
  updateRecommendationStats();
  updateRecGenerateLabel();
  saveFormState();
}
function setRecScope(scope) {
  const isOpp = scope === 'opportunity';
  if ($('recScope')) $('recScope').value = isOpp ? 'opportunity' : 'general';
  $('recScopeBtnGeneral')?.classList.toggle('active', !isOpp);
  $('recScopeBtnOpportunity')?.classList.toggle('active', isOpp);
  $('recScopeBtnGeneral')?.setAttribute('aria-selected', !isOpp ? 'true' : 'false');
  $('recScopeBtnOpportunity')?.setAttribute('aria-selected', isOpp ? 'true' : 'false');
  $('recOpportunityBox')?.classList.toggle('open', isOpp);
  try { localStorage.setItem('minhati_rec_scope_v1', isOpp ? 'opportunity' : 'general'); } catch {}
}
(function initRecUnifiedStudio() {
  try {
    const savedScope = localStorage.getItem('minhati_rec_scope_v1');
    setRecScope(savedScope === 'opportunity' ? 'opportunity' : 'general');
    const savedType = $('recType')?.value || 'scholarship';
    setRecType(['scholarship', 'academic', 'professional'].includes(savedType) ? savedType : 'scholarship');
  } catch {}
})();

/* ---------- Motivation Letter Scope Switcher (General vs. Specific) ---------- */
function setMotScope(scope) {
  const isOpp = scope !== 'general';
  if ($('motScope')) $('motScope').value = isOpp ? 'opportunity' : 'general';
  $('motScopeBtnGeneral')?.classList.toggle('active', !isOpp);
  $('motScopeBtnOpportunity')?.classList.toggle('active', isOpp);
  $('motScopeBtnGeneral')?.setAttribute('aria-selected', !isOpp ? 'true' : 'false');
  $('motScopeBtnOpportunity')?.setAttribute('aria-selected', isOpp ? 'true' : 'false');
  $('motOpportunityBox')?.classList.toggle('open', isOpp);
  try { localStorage.setItem('minhati_mot_scope_v1', isOpp ? 'opportunity' : 'general'); } catch {}
}
(function initMotScope() {
  try {
    const saved = localStorage.getItem('minhati_mot_scope_v1');
    setMotScope(saved === 'general' ? 'general' : 'opportunity');
  } catch {}
})();

/* ==========================================================================
   Minhati AI v2.0 — Readiness Bar, Opp Import, Skeletons & Ctrl+K Palette
   ========================================================================== */
function buildSkeletonHtml(label) {
  return `<div class="skeleton-box" aria-busy="true">
    <div class="skeleton-label">${svgIcon('sparkles')}<span>${esc(label)}</span></div>
    <div class="skeleton-line w-90"></div>
    <div class="skeleton-line w-75"></div>
    <div class="skeleton-line w-55"></div>
  </div>`;
}

/* 1. Readiness Progress Bar */
function renderReadinessBar() {
  const fill = $('readinessFill'), pctEl = $('readinessPct'), subEl = $('readinessNextText'), btn = $('readinessActionBtn'), bar = $('readinessBar');
  if (!fill || !pctEl) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const p = profile();
  const coreKeys = ['nationality', 'level', 'currentQualification', 'grade', 'major1', 'english', 'funding'];
  const filledCore = coreKeys.filter(k => String(p[k] || '').trim() !== '').length;
  const profileScore = Math.round((filledCore / coreKeys.length) * 45);
  const docsReady = get('minhati_docs', []).length;
  const docsScore = Math.round((docsReady / Math.max(1, docsList.length)) * 35);
  const oppsCount = getOpportunities().length;
  const oppScore = oppsCount > 0 ? 20 : 0;
  const total = Math.min(100, profileScore + docsScore + oppScore);

  fill.style.width = total + '%';
  pctEl.textContent = total + '%';
  if (bar) bar.setAttribute('aria-valuenow', String(total));

  if (filledCore < 4) {
    if (subEl) subEl.textContent = isEn ? 'Complete your Academic Profile first for accurate eligibility checks.' : 'أكمل خانات ملفك الأكاديمي الأساسية لتفعيل التحليل والبحث بدقة.';
    if (btn) { btn.textContent = isEn ? 'Complete Profile' : 'إكمال الملف الأكاديمي'; btn.onclick = () => showPage('profile'); }
  } else if (oppsCount === 0) {
    if (subEl) subEl.textContent = isEn ? 'Add your first target scholarship to unlock reverse deadline planning.' : 'أضف أول منحة مستهدفة لتفعيل التخطيط العكسي وتنبيهات المواعيد.';
    if (btn) { btn.textContent = isEn ? 'Add Opportunity' : 'إضافة أول فرصة'; btn.onclick = () => showPage('opportunities'); }
  } else if (docsReady < 4) {
    if (subEl) subEl.textContent = isEn ? `You have ${docsReady}/${docsList.length} core documents ready. Review your checklist.` : `جهّزت ${docsReady} من ${docsList.length} مستندات أساسية. راجع قائمة التجهيز.`;
    if (btn) { btn.textContent = isEn ? 'Documents Checklist' : 'تجهيز المستندات'; btn.onclick = () => showPage('documents'); }
  } else {
    if (subEl) subEl.textContent = isEn ? 'Great progress! Tailor your CV, letters, or practice in the Interview Lab.' : 'تقدّم ممتاز! يمكنك الآن تخصيص سيرتك الذاتية ورسائلك أو التدرب في مختبر المقابلات.';
    if (btn) { btn.textContent = isEn ? 'Open CV Studio' : 'استوديو السيرة الذاتية'; btn.onclick = () => showPage('cv'); }
  }
}

/* 2. Sync Tracked Opportunities into Studio Import Dropdowns */
function populateStudioOppImports() {
  const opps = getOpportunities();
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const placeholder = isEn ? '— Pick a tracked opportunity to auto-fill —' : '— اختر فرصة لتعبئة الحقول تلقائياً —';
  const emptyMsg = isEn ? '— No tracked opportunities yet —' : '— لا توجد فرص مسجلة بعد في متابعة الفرص —';
  ['cvOppImport', 'motOppImport', 'recOppImport'].forEach(selId => {
    const sel = $(selId);
    if (!sel) return;
    if (!opps.length) {
      sel.innerHTML = `<option value="">${emptyMsg}</option>`;
      return;
    }
    sel.innerHTML = `<option value="">${placeholder}</option>` + opps.map(o =>
      `<option value="${esc(o.id)}">${esc(o.name)}${o.provider ? ' — ' + esc(o.provider) : ''}</option>`
    ).join('');
  });
}

function importTrackedOppToStudio(prefix, oppId) {
  if (!oppId) return;
  const opp = getOpportunities().find(o => String(o.id) === String(oppId));
  if (!opp) return;
  const reqSummary = [
    opp.nationality ? 'الجنسية/الإقامة: ' + opp.nationality : '',
    opp.degree ? 'المؤهل والمعدل: ' + opp.degree : '',
    opp.language ? 'اللغة: ' + opp.language : '',
    opp.documents ? 'المستندات المطلوبة: ' + opp.documents : '',
    opp.notes ? 'ملاحظات: ' + opp.notes : ''
  ].filter(Boolean).join('\n');

  if (prefix === 'cv' || prefix === 'mot') {
    if ($(prefix + 'Scholarship')) $(prefix + 'Scholarship').value = opp.name || '';
    if ($(prefix + 'University')) $(prefix + 'University').value = opp.provider || '';
    if ($(prefix + 'OfficialUrl')) $(prefix + 'OfficialUrl').value = opp.url || '';
    if ($(prefix + 'Requirements') && reqSummary) $(prefix + 'Requirements').value = reqSummary;
  } else if (prefix === 'rec') {
    if ($('recTarget')) $('recTarget').value = [opp.name, opp.provider].filter(Boolean).join(' — ');
    if ($('recOfficialUrl')) $('recOfficialUrl').value = opp.url || '';
    if ($('recRequirements') && reqSummary) $('recRequirements').value = reqSummary;
  }
  saveFormState();
  toast(typeof currentUiLang !== 'undefined' && currentUiLang === 'en'
    ? 'Opportunity details imported successfully.'
    : 'تم استيراد بيانات الفرصة إلى الحقول تلقائياً.');
}

/* 3. Command Palette (Ctrl + K) */
const CMDK_TOOLS = [
  { id: 'dashboard', ar: 'لوحة التحكم', en: 'Dashboard', icon: 'home', cat: 'المتابعة' },
  { id: 'opportunities', ar: 'متابعة الفرص والتخطيط العكسي', en: 'Opportunity Tracker', icon: 'clock', cat: 'المتابعة' },
  { id: 'search', ar: 'محرك البحث العالمي', en: 'Global Search', icon: 'search', cat: 'المتابعة' },
  { id: 'journey', ar: 'رحلتي نحو المنحة', en: 'My Journey', icon: 'route', cat: 'المتابعة' },
  { id: 'command', ar: 'مركز التطوير الذكي', en: 'Command Center', icon: 'sparkles', cat: 'المتابعة' },
  { id: 'cv', ar: 'استوديو السيرة الذاتية (ATS & Europass)', en: 'CV Studio (ATS & Europass)', icon: 'file-text', cat: 'المستندات' },
  { id: 'motivation', ar: 'استوديو الرسائل (الدافع / SOP / التغطية)', en: 'Letters Studio', icon: 'pen', cat: 'المستندات' },
  { id: 'recommendation', ar: 'استوديو رسالة التوصية', en: 'Recommendation Letter', icon: 'mail', cat: 'المستندات' },
  { id: 'matches', ar: 'تحليل الأهلية', en: 'Eligibility Analyzer', icon: 'check-circle', cat: 'الذكاء' },
  { id: 'assistant', ar: 'المساعد الذكي', en: 'AI Assistant', icon: 'bot', cat: 'الذكاء' },
  { id: 'interview', ar: 'مختبر المقابلات ومحلل 90 ثانية', en: 'Interview Lab', icon: 'mic', cat: 'الذكاء' },
  { id: 'presentation', ar: 'استوديو العروض التقديمية', en: 'Presentation Studio', icon: 'presentation', cat: 'الذكاء' },
  { id: 'profile', ar: 'ملفي الأكاديمي', en: 'Academic Profile', icon: 'user', cat: 'الملف' },
  { id: 'documents', ar: 'قائمة تجهيز المستندات', en: 'Documents Checklist', icon: 'folder-check', cat: 'الملف' },
  { id: 'sources', ar: 'مصادري الرسمية', en: 'Trusted Sources', icon: 'globe', cat: 'المصادر' },
  { id: 'quality', ar: 'دليل الجودة التنفيذي', en: 'Quality Playbook', icon: 'award', cat: 'الملف' },
  { id: 'account', ar: 'حسابي السحابي', en: 'Cloud Account', icon: 'shield', cat: 'الملف' }
];

function openCommandPalette() {
  const modal = $('cmdkModal'), input = $('cmdkInput');
  if (!modal || !input) return;
  modal.classList.add('open');
  input.value = '';
  renderCommandPaletteList('');
  setTimeout(() => input.focus(), 40);
}
function closeCommandPalette() {
  $('cmdkModal')?.classList.remove('open');
}
function renderCommandPaletteList(q) {
  const list = $('cmdkList');
  if (!list) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const needle = String(q || '').trim().toLowerCase();
  const matchedTools = CMDK_TOOLS.filter(t => !needle || t.ar.toLowerCase().includes(needle) || t.en.toLowerCase().includes(needle) || t.id.includes(needle));
  const matchedOpps = getOpportunities().filter(o => !needle || String(o.name || '').toLowerCase().includes(needle) || String(o.provider || '').toLowerCase().includes(needle)).slice(0, 5);

  let out = '';
  if (matchedTools.length) {
    out += `<div class="cmdk-group-title">${isEn ? 'Tools & Workspaces' : 'الأدوات ومساحات العمل'}</div>`;
    out += matchedTools.map(t => `<button type="button" class="cmdk-item" onclick="closeCommandPalette(); showPage('${t.id}')">
      <span class="cmdk-item-left">${svgIcon(t.icon)}<span>${esc(isEn ? t.en : t.ar)}</span></span>
      <span class="cmdk-item-meta">${esc(t.cat)}</span>
    </button>`).join('');
  }
  if (matchedOpps.length) {
    out += `<div class="cmdk-group-title">${isEn ? 'Tracked Opportunities' : 'فرصك المسجلة'}</div>`;
    out += matchedOpps.map(o => `<button type="button" class="cmdk-item" onclick="closeCommandPalette(); showPage('opportunities')">
      <span class="cmdk-item-left">${svgIcon('clock')}<span>${esc(o.name)}</span></span>
      <span class="cmdk-item-meta">${esc(o.deadline || o.provider || '')}</span>
    </button>`).join('');
  }
  if (!out) {
    out = `<div class="empty" style="margin:8px">${isEn ? 'No matching tools or opportunities.' : 'لا توجد أدوات أو فرص مطابقة.'}</div>`;
  }
  list.innerHTML = out;
}

function openQuickSearchFocus() { openCommandPalette(); }
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if ($('cmdkModal')?.classList.contains('open')) closeCommandPalette();
    else openCommandPalette();
  } else if (e.key === 'Escape') {
    if ($('cmdkModal')?.classList.contains('open')) closeCommandPalette();
    else if ($('mobileSheet')?.classList.contains('open')) toggleMobileSheet(false);
  }
});

/* ==========================================================================
   Minhati AI v2.2 — Google Sign-In (GIS), Password Strength & Remember Email
   ========================================================================== */
// ضع هنا Google OAuth Client ID الخاص بك من Google Cloud Console لتفعيل الدخول الفوري بـ Google
const GOOGLE_CLIENT_ID = '189604080337-lp2t0nc9n5ogu28da2ikqedlfv04bm5h.apps.googleusercontent.com';

function updatePasswordStrength() {
  const wrap = $('pwStrengthWrap'), fill = $('pwStrengthFill'), scoreEl = $('pwStrengthScore');
  if (!wrap || !fill || !scoreEl) return;
  const pw = $('accountPassword')?.value || '';
  if (typeof accountMode === 'undefined' || accountMode !== 'register' || !pw) {
    wrap.classList.remove('open');
    return;
  }
  wrap.classList.add('open');
  let score = 0;
  if (pw.length >= 12) score += 2;
  else if (pw.length >= 8) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;

  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const levels = [
    { pct: '25%', color: '#DC2626', ar: 'ضعيفة', en: 'Weak' },
    { pct: '50%', color: '#D97706', ar: 'متوسطة', en: 'Fair' },
    { pct: '78%', color: '#2563EB', ar: 'قوية', en: 'Strong' },
    { pct: '100%', color: '#059669', ar: 'ممتازة', en: 'Excellent' }
  ];
  const idx = score <= 1 ? 0 : score === 2 ? 1 : score <= 4 ? 2 : 3;
  fill.style.width = levels[idx].pct;
  fill.style.backgroundColor = levels[idx].color;
  scoreEl.textContent = isEn ? levels[idx].en : levels[idx].ar;
  scoreEl.style.color = levels[idx].color;
}

async function handleGoogleCredentialResponse(response) {
  const idToken = response?.credential;
  const btn = $('googleSignInBtn');
  if (!idToken) {
    accountSetStatus('لم يتم استلام تأكيد الحساب من Google. حاول اختيار الحساب مرة أخرى.', true);
    return;
  }
  if (btn) { btn.setAttribute('aria-busy', 'true'); btn.classList.add('is-verifying'); }
  accountSetStatus('تم اختيار الحساب؛ جارٍ التحقق الآمن وإنشاء الجلسة...');
  try {
    const result = await accountApi('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken })
    });
    if (!result.token || !result.user?.email) throw new Error('استجابة خادم Google غير مكتملة.');
    accountSetToken(result.token);
    accountUser = result.user;
    accountCacheUser(accountUser);
    accountRender();
    accountSetStatus('تم تسجيل الدخول عبر Google بنجاح.');
    toast('مرحباً بك! تم تسجيل الدخول عبر Google');
    if (typeof accountSyncAfterLogin === 'function') await accountSyncAfterLogin();
    accountRestorePendingWorkspace();
  } catch (e) {
    accountSetStatus('تعذر تسجيل الدخول عبر Google: ' + e.message, true);
  } finally {
    if (btn) { btn.removeAttribute('aria-busy'); btn.classList.remove('is-verifying'); }
  }
}

let googleIdentityInitPromise = null;
let googleIdentityInitialized = false;
let googleButtonRendered = false;

function waitForGoogleIdentityServices(timeoutMs = 15000) {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (googleIdentityInitPromise) return googleIdentityInitPromise;
  googleIdentityInitPromise = new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (window.google?.accounts?.id) {
        clearInterval(timer);
        resolve(window.google.accounts.id);
      } else if (Date.now() - started >= timeoutMs) {
        clearInterval(timer);
        reject(new Error('تعذر تحميل خدمة Google. تحقق من اتصال الإنترنت أو إعدادات المتصفح، ثم أعد تحميل الصفحة.'));
      }
    }, 100);
  }).catch(error => {
    googleIdentityInitPromise = null;
    throw error;
  });
  return googleIdentityInitPromise;
}

async function initGoogleSignInButton() {
  const mount = $('googleSignInBtn');
  if (!mount || googleButtonRendered) return;
  try {
    if (!GOOGLE_CLIENT_ID) throw new Error('إعداد تسجيل الدخول باستخدام Google غير مكتمل.');
    const googleId = await waitForGoogleIdentityServices();
    if (!googleIdentityInitialized) {
      googleId.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
        itp_support: true
      });
      googleIdentityInitialized = true;
    }
    const availableWidth = mount.parentElement ? mount.parentElement.getBoundingClientRect().width : mount.getBoundingClientRect().width;
    const width = Math.max(220, Math.min(400, Math.floor(availableWidth || 400)));
    mount.innerHTML = '';
    googleId.renderButton(mount, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      logo_alignment: 'left',
      width
    });
    googleButtonRendered = true;
    mount.setAttribute('aria-label', 'المتابعة باستخدام حساب Google');
    accountSetStatus('اختر حساب Google للمتابعة.');
  } catch (error) {
    mount.innerHTML = '<span class="google-auth-loading">تعذر تجهيز زر Google. أعد تحميل الصفحة أو استخدم البريد الإلكتروني.</span>';
    accountSetStatus(error.message, true);
  }
}

function triggerGoogleSignIn() {
  // Kept as a compatibility entry point for older cached markup.
  return initGoogleSignInButton();
}

setTimeout(initGoogleSignInButton, 0);
window.addEventListener('pageshow', () => {
  if (!googleButtonRendered) initGoogleSignInButton();
});

(function initAuthV22() {
  try {
    const remembered = localStorage.getItem('minhati_remembered_email_v1');
    if (remembered && $('accountEmail') && !$('accountEmail').value) {
      $('accountEmail').value = remembered;
    }
  } catch {}
})();

/* ==========================================================================
   Minhati AI v2.5 — Dynamic CV Preview Label (ATS/Europass) & Letter Previews
   ========================================================================== */
function getCVPreviewButtonLabel(isOpen) {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (isOpen) return `${svgIcon('x')}${isEn ? 'Hide Preview' : 'إخفاء المعاينة'}`;
  const isEuro = ($('cvTemplate')?.value || 'standard') === 'europass';
  if (isEuro) return `${svgIcon('eye')}${isEn ? 'Preview Europass Layout' : 'معاينة قالب Europass'}`;
  return `${svgIcon('eye')}${isEn ? 'Preview ATS Layout' : 'معاينة القالب (ATS)'}`;
}

function getLetterPreviewButtonLabel(kind, isOpen) {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (isOpen) return `${svgIcon('x')}${isEn ? 'Hide Preview' : 'إخفاء المعاينة'}`;
  if (kind === 'rec') return `${svgIcon('eye')}${isEn ? 'Preview Recommendation' : 'معاينة رسالة التوصية'}`;
  const motType = $('motType')?.value || 'bachelor';
  if (motType === 'master') return `${svgIcon('eye')}${isEn ? 'Preview Statement (SOP)' : 'معاينة بيان الغرض (SOP)'}`;
  if (motType === 'job') return `${svgIcon('eye')}${isEn ? 'Preview Cover Letter' : 'معاينة خطاب التغطية'}`;
  return `${svgIcon('eye')}${isEn ? 'Preview Motivation Letter' : 'معاينة رسالة الدافع'}`;
}

function renderLiveLetterPreview(kind) {
  const isRec = kind === 'rec';
  const box = $(isRec ? 'recLivePreview' : 'motLivePreview');
  const out = $(isRec ? 'recOutput' : 'motOutput');
  if (!box || !out) return;
  const text = out.value.trim();
  const isEnUi = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (!text) {
    box.innerHTML = `<div class="empty">${isEnUi ? 'Generate or paste the letter first to preview its formal layout.' : 'أنشئ الرسالة أو الصق نصها أولاً لمعاينة تنسيقها الرسمي.'}</div>`;
    return;
  }
  const lang = $(isRec ? 'recLanguage' : 'motLanguage')?.value || 'en';
  const isRtl = lang === 'ar' || (/[\u0600-\u06FF]/.test(text) && !/[A-Za-z]{4,}/.test(text));
  let badge = '';
  if (isRec) {
    const rType = $('recType')?.value || 'scholarship';
    badge = isRtl
      ? (rType === 'academic' ? 'خطاب توصية أكاديمي' : rType === 'professional' ? 'خطاب توصية مهني' : 'خطاب توصية للمنح والقبول')
      : (rType === 'academic' ? 'ACADEMIC RECOMMENDATION LETTER' : rType === 'professional' ? 'PROFESSIONAL RECOMMENDATION LETTER' : 'SCHOLARSHIP RECOMMENDATION LETTER');
  } else {
    const mType = $('motType')?.value || 'bachelor';
    badge = isRtl
      ? (mType === 'master' ? 'بيان الغرض من الدراسة (SOP)' : mType === 'job' ? 'خطاب التغطية الوظيفي' : 'رسالة الدافع (Motivation Letter)')
      : (mType === 'master' ? 'STATEMENT OF PURPOSE (SOP)' : mType === 'job' ? 'COVER LETTER' : 'MOTIVATION LETTER');
  }
  const words = text.split(/\s+/).filter(Boolean).length;
  const metaText = isRtl ? `${words} كلمة · معاينة جاهزة للطباعة` : `${words} words · Print-Ready Preview`;
  const paragraphs = text.split(/\r?\n\s*\r?\n+/).map(p => `<p>${esc(p.trim())}</p>`).join('');
  box.innerHTML = `
    <div class="letter-paper ${isRtl ? 'is-rtl' : ''} ${isRec ? 'is-rec' : ''}">
      <div class="letter-paper-head">
        <span class="letter-paper-badge">${badge}</span>
        <span class="letter-paper-meta">${metaText}</span>
      </div>
      <div class="letter-paper-body">${paragraphs}</div>
    </div>`;
}

function toggleLetterPreview(kind) {
  const isRec = kind === 'rec';
  const box = $(isRec ? 'recLivePreview' : 'motLivePreview');
  const btn = $(isRec ? 'recPreviewBtn' : 'motPreviewBtn');
  if (!box) return;
  const open = !box.classList.contains('open');
  box.classList.toggle('open', open);
  if (btn) btn.innerHTML = getLetterPreviewButtonLabel(kind, open);
  if (open) renderLiveLetterPreview(kind);
}

/* ==========================================================================
   Minhati AI v2.5.3 — Search Quick Chips & Clear Filters Helpers
   ========================================================================== */
async function applySearchChip(text) {
  const inp = $('query');
  if (!inp) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (isEn && /[\u0600-\u06FF]/.test(text)) {
    let en = getSessionEn(text);
    if (!en) {
      await fetchLiveEnBatch([text], trSessionId);
      en = getSessionEn(text) || text;
    }
    inp.value = en;
  } else {
    inp.value = text;
  }
  inp.focus();
  toast(isEn ? 'Query filled — click Search' : 'تمت تعبئة العبارة — اضغط على زر البحث');
}

function clearSearchFilters() {
  if ($('query')) $('query').value = '';
  if ($('applicantNationality')) $('applicantNationality').value = '';
  if ($('country')) $('country').value = '';
  if ($('searchLang')) $('searchLang').value = 'ar';
  if ($('searchScope')) $('searchScope').value = 'all';
  if ($('freshness')) $('freshness').value = '';
  if ($('searchStage')) $('searchStage').value = '';
  if ($('searchCombineToggle')) { $('searchCombineToggle').checked = false; setSearchMode(activeSearchMode); }
  toast((typeof currentUiLang !== 'undefined' && currentUiLang === 'en') ? 'Search filters cleared' : 'تم مسح جميع فلاتر البحث');
}

/* ==========================================================================
   Minhati AI v2.5.5 — Auto-Collapse Opportunity Form & Auto-Open on Edit
   ========================================================================== */
function syncOppFormFold() {
  const fold = $('oppFormFold');
  if (!fold) return;
  const hasOpps = (typeof getOpportunities === 'function' ? getOpportunities().length : 0) > 0;
  if (!hasOpps) fold.open = true;
  else if (!editingOpportunityId) fold.open = false;
}

/* ==========================================================================
   Minhati AI v2.5.7 — Clean Duplicate Leading Numbering in Interview Plan Preview
   ========================================================================== */
function cleanInterviewPlanPreview() {
  const box = $('intOutputPreview');
  if (!box) return;
  box.querySelectorAll('.ai-rich h1, .ai-rich h2, .ai-rich h3, .ai-rich h4, .ai-rich li').forEach(el => {
    el.innerHTML = el.innerHTML.replace(/^(\s*(?:<[^>]+>)*)(\d+)\.\s+\2\.\s+/, '$1$2. ');
  });
}

/* ==========================================================================
   Minhati AI v2.6.0 — Presentation Checklist Progress Counter
   ========================================================================== */
function updatePresChecklistBadge() {
  const badge = $('presCheckBadge');
  if (!badge) return;
  const boxes = document.querySelectorAll('#presentationChecks input[type="checkbox"]');
  const total = boxes.length || 8;
  const checked = Array.from(boxes).filter(b => b.checked).length;
  badge.textContent = `${checked} / ${total}`;
  badge.className = checked === total ? 'tag good' : 'tag';
}

/* ==========================================================================
   Minhati AI v2.6.3 — Preserve Active Page Across Desktop/Mobile Mode Reloads
   ========================================================================== */

window.addEventListener('pageshow', () => {
  const savedPage = getPersistedPageId();
  if (savedPage) {
    showPage(savedPage, { instantScroll: true, skipHash: false });
  }
});

/* ==========================================================================
   Minhati AI v2.6.4 — Final Quality Checklist Progress Counter
   ========================================================================== */
function updateQualChecklistBadge() {
  const badge = $('qualCheckBadge');
  if (!badge) return;
  const boxes = document.querySelectorAll('#finalQualityChecks input[type="checkbox"]');
  const total = boxes.length || 6;
  const checked = Array.from(boxes).filter(b => b.checked).length;
  badge.textContent = `${checked} / ${total}`;
  badge.className = checked === total ? 'tag good' : 'tag';
}

/* ==========================================================================
   Minhati AI v2.6.6 — Sync Quality Playbook Active Tab Badge
   ========================================================================== */
function syncQualityActiveBadge() {
  const lbl = $('qualityActiveLabel');
  if (!lbl) return;
  const activeBtn = document.querySelector('#quality .q-tab.active');
  if (!activeBtn) return;
  const rawText = activeBtn.querySelector('div')?.firstChild?.textContent || activeBtn.textContent || '';
  lbl.textContent = rawText.trim();
}

/* ==========================================================================
   Minhati AI v2.6.7 — Quality Playbook Search & Expand/Collapse Logic
   ========================================================================== */
function filterQualityItems(suffix = '') {
  const activePanel = document.querySelector('#quality .q-panel.active') || document.getElementById('quality');
  const input = (suffix && $('qualitySearchInput_' + suffix)) || activePanel?.querySelector('input[type="search"]');
  const statusEl = (suffix && $('qualitySearchStatus_' + suffix)) || activePanel?.querySelector('[id^="qualitySearchStatus_"]');
  if (!input) return;
  const q = String(input.value || '').trim().toLowerCase();

  const stickers = document.querySelectorAll('#quality .sticker');
  const cards = document.querySelectorAll('#quality .prompt-card');

  if (!q) {
    stickers.forEach(s => s.classList.remove('q-hidden'));
    cards.forEach(c => c.classList.remove('q-hidden'));
    if (statusEl) {
      statusEl.style.display = 'none';
      statusEl.textContent = '';
    }
    return;
  }

  let matchedStickers = 0;
  let matchedCards = 0;

  stickers.forEach(s => {
    const txt = String(s.textContent || '').toLowerCase();
    const hit = txt.includes(q);
    s.classList.toggle('q-hidden', !hit);
    if (hit) matchedStickers++;
  });

  cards.forEach(c => {
    const txt = String(c.textContent || '').toLowerCase();
    const hit = txt.includes(q);
    c.classList.toggle('q-hidden', !hit);
    if (hit) matchedCards++;
  });

  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.textContent = `نتائج البحث عن «${input.value.trim()}»: ${matchedStickers} بطاقة قاعدة و ${matchedCards} برومبت في الدليل.`;
  }
}

function clearQualitySearch(suffix = '') {
  const activePanel = document.querySelector('#quality .q-panel.active') || document.getElementById('quality');
  const input = (suffix && $('qualitySearchInput_' + suffix)) || activePanel?.querySelector('input[type="search"]');
  if (input) input.value = '';
  filterQualityItems(suffix);
}

function toggleAllQualityPrompts(expand) {
  const activePanel = document.querySelector('#quality .q-panel.active') || document.getElementById('quality');
  if (!activePanel) return;
  const cards = activePanel.querySelectorAll('.prompt-card:not(.q-hidden)');
  cards.forEach(c => {
    c.open = !!expand;
  });
  toast(expand ? 'تم فتح برومبتات القسم الحالي' : 'تم طي برومبتات القسم الحالي');
}

/* ==========================================================================
   Minhati AI v2.7.3 — Full EN/AR Sync (UI + AI Outputs) & Eligibility Profile Gate
   ========================================================================== */
function hasAcademicProfileForAnalysis() {
  if (!accountUser) return false;
  const p = profile();
  // Eligibility analysis is specifically for scholarship applicants, not employment profiles.
  if (!['bachelor','master'].includes(p.studyStage)) return false;
  const coreFields = [p.nationality, p.level, p.major1 || p.majors, p.grade, p.currentQualification || p.currentQualificationMaster];
  const filledCount = coreFields.filter(v => String(v ?? '').trim() !== '').length;
  return filledCount >= 2;
}

function renderEligibilityProfileGate() {
  const box = $('analysisProfileGate');
  if (!box) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (!accountUser) {
    box.className = 'notice warning';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? '<b>Sign in required:</b> Sign in or create an account to use your saved Academic Profile for eligibility analysis.'
      : '<b>يلزم تسجيل الدخول:</b> سجّل الدخول أو أنشئ حساباً لاستخدام ملفك الأكاديمي في تحليل الأهلية.';
    return;
  }
  const selectedProfile = profile();
  if (selectedProfile.studyStage === 'job') {
    box.className = 'notice info';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? '<b>Employment profile selected:</b> This analyzer checks scholarship eligibility only. Your employment profile is used by the CV, cover-letter, professional-reference and job-document tools.'
      : '<b>مسار التوظيف محدد:</b> أداة تحليل الأهلية مخصصة لشروط المنح الدراسية فقط. ملف التوظيف مرتبط باستوديو السيرة الذاتية وخطاب التغطية والتوصية المهنية ومستندات العمل.';
    return;
  }
  const ready = hasAcademicProfileForAnalysis();
  if (ready) {
    box.className = 'notice info';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? `<b>Academic Profile Connected:</b> Eligibility analysis will compare the pasted requirements strictly against your saved Academic Profile.`
      : `<b>ملفك الأكاديمي جاهز للتحليل:</b> سيتم مقارنة شروط الإعلان الملصق بدقة مع بيانات ملفك الأكاديمي المحفوظة.`;
  } else {
    box.className = 'notice warning';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <span><b>Complete your Academic Profile first:</b> Eligibility analysis is locked until you enter at least 2 core details (such as Nationality, Target Degree, Major, or GPA) in «My Profile» so the AI can evaluate your actual eligibility accurately.</span>
          <button type="button" class="primary" onclick="showPage('profile')" style="min-height:34px;padding:6px 12px;font-size:12px">Complete My Profile</button>
        </div>`
      : `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <span><b>يجب إكمال ملفك الشخصي أولاً:</b> لا يعمل تحليل الأهلية قبل إدخال بياناتك الأساسية (مثل الجنسية، المرحلة المطلوبة، التخصص، أو المعدل) في «ملفي الشخصي» ليتمكن النظام من التحليل بدقة حسب ملفك.</span>
          <button type="button" class="primary" onclick="showPage('profile')" style="min-height:34px;padding:6px 12px;font-size:12px">إكمال ملفي الشخصي</button>
        </div>`;
  }
}

// Sync all Search Mode cards, notes, labels & context previews to English/Arabic
function syncSearchModeTranslations() {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const cards = {
    global:  isEn ? ['Open Global Search', 'By search query only'] : ['بحث عالمي مفتوح', 'بعبارة البحث فقط'],
    profile: isEn ? ['By My Profile', 'From your academic data'] : ['حسب ملفي الشخصي', 'من بياناتك الأكاديمية'],
    filters: isEn ? ['By Custom Filters', 'Country, nationality & level'] : ['حسب الاختيارات', 'الدولة والجنسية والمرحلة'],
    sources: isEn ? ['My Trusted Sources', 'Added domains only'] : ['ضمن مصادري', 'المواقع المضافة فقط']
  };
  document.querySelectorAll('.search-mode-btn').forEach(btn => {
    const m = btn.dataset.searchMode;
    if (cards[m]) {
      const b = btn.querySelector('b'), sm = btn.querySelector('small');
      if (b) b.textContent = cards[m][0];
      if (sm) sm.textContent = cards[m][1];
    }
  });

  const cfgEn = {
    global:  { note: 'Searches the open global web using your query only, without mixing your profile or other filters.', qLabel: 'Global Search Query', qPh: 'e.g., Fully funded undergraduate scholarships in Software Engineering', btnText: 'Search Globally', btnIcon: 'globe' },
    profile: { note: 'Automatically searches based on your saved Academic Profile (degree, major, nationality, funding, prep year).', qLabel: 'Extra keywords on top of your profile (optional)', qPh: 'Optional: add a year like 2027 or a country, or leave blank...', btnText: 'Search by My Profile', btnIcon: 'user' },
    filters: { note: 'Searches using your query combined with the filters you choose below (nationality, destination, stage, freshness).', qLabel: 'Search Query (optional with filters)', qPh: 'e.g., Fully funded scholarships, internship, or job...', btnText: 'Search by Filters', btnIcon: 'search' },
    sources: { note: 'Restricts search strictly to the official domains added in «My Sources».', qLabel: 'What are you looking for inside your sources?', qPh: 'e.g., Bachelor scholarships, prep year, Master...', btnText: 'Search My Sources', btnIcon: 'bookmark' }
  };

  if (isEn) {
    const combined = typeof isProfileSourcesCombined === 'function' && isProfileSourcesCombined();
    let c = cfgEn[activeSearchMode] || cfgEn.global;
    if (combined) {
      c = {
        note: 'Automatically searches using your Academic Profile (degree, major, nationality, funding, prep year) strictly inside your added «My Sources» domains.',
        qLabel: 'Extra keywords on top of your profile & sources (optional)',
        qPh: 'Optional: add a year like 2027 or a country, or leave blank to match your profile inside your sources...',
        btnText: 'Search My Sources by Profile',
        btnIcon: 'sparkles'
      };
    }
    if ($('searchModeNote')) $('searchModeNote').textContent = c.note;
    if ($('searchQueryLabel')) $('searchQueryLabel').textContent = c.qLabel;
    if ($('query')) $('query').placeholder = c.qPh;
    if ($('searchCombineTitle')) {
      $('searchCombineTitle').textContent = activeSearchMode === 'profile'
        ? 'Restrict profile search to «My Sources» only'
        : 'Match «My Sources» search with my Academic Profile';
    }
    if ($('searchCombineSub')) {
      $('searchCombineSub').textContent = activeSearchMode === 'profile'
        ? 'Searches using your academic profile strictly inside the domains added in My Sources.'
        : 'Finds opportunities inside your added sources that match your degree, major, nationality, and funding.';
    }
    if ($('searchCombineBadge')) $('searchCombineBadge').textContent = 'Active';
    const btn = $('searchBtn');
    if (btn && !btn.disabled) btn.innerHTML = `${svgIcon(c.btnIcon)}<span>${c.btnText}</span>`;
    const clr = $('searchClearBtn');
    if (clr) clr.innerHTML = `${svgIcon('refresh')}<span>Clear Fields</span>`;
    // Translate profile & sources preview headers if visible
    const profBox = $('searchProfilePreview');
    if (profBox) {
      const p = profile();
      const items = [
        ['Degree', p.level], ['Major', p.major1 || p.majors], ['Nationality', p.nationality],
        ['Funding', p.funding], ['Prep Year', p.prep], ['Intake', p.intake], ['GPA', p.grade ? `${p.grade}%` : '']
      ].filter(([, v]) => String(v || '').trim() !== '');
      if (items.length) {
        profBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('user')}Your Academic Profile Data Used for Search</b><button type="button" class="light" onclick="showPage('profile')" style="min-height:30px;padding:4px 10px;font-size:12px">Edit Profile</button></div><div class="search-context-pills">${items.map(([k, v]) => `<span class="tag">${esc(k)}: ${esc(v)}</span>`).join('')}</div>`;
      } else {
        profBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('alert')}Your Academic Profile is Empty</b><button type="button" class="teal-btn" onclick="showPage('profile')" style="min-height:30px;padding:4px 10px;font-size:12px">Complete Profile Now</button></div><div class="muted">Add your degree, major, and nationality in «My Profile» so the engine can search accurately for you.</div>`;
      }
    }
    const srcBox = $('searchSourcesPreview');
    if (srcBox) {
      const sources = get('minhati_sources', []);
      if (sources.length) {
        srcBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('bookmark')}Added Sources (${sources.length})</b><button type="button" class="light" onclick="showPage('sources')" style="min-height:30px;padding:4px 10px;font-size:12px">Manage Sources</button></div><div class="search-context-pills">${sources.map(s => `<span class="tag good">${esc(s.name || hostOf(s.url))}</span>`).join('')}</div>`;
      } else {
        srcBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('alert')}No Sources Added Yet</b><button type="button" class="teal-btn" onclick="showPage('sources')" style="min-height:30px;padding:4px 10px;font-size:12px">Add Sources Now</button></div><div class="muted">Add official university or scholarship domains in «My Sources» to restrict search to them.</div>`;
      }
    }
  } else {
    const clr = $('searchClearBtn');
    if (clr) clr.innerHTML = `${svgIcon('refresh')}<span>مسح الحقول</span>`;
  }
}

// Live-translate PDF exports when UI is set to English
(function initLivePdfTranslationHooks() {

  // Live-translate PDF Progress Summary (exportNotesReport) into clean LTR English when in English mode
  const _origExportNotes = window.exportNotesReport;
  if (typeof _origExportNotes === 'function') {
    window.exportNotesReport = async function() {
      if (!accountRequireWorkspaceAccess('profile')) return;
      if (currentUiLang !== 'en') return _origExportNotes.apply(this, arguments);

      const p = profile();
      const opportunities = getOpportunities();
      const saved = get('minhati_saved', []);
      const docSummary = (typeof getActiveDocsTrackSummary === 'function')
        ? getActiveDocsTrackSummary()
        : { items: (typeof docsList !== 'undefined' ? docsList : []).map((t, i) => ({ title: t, done: get('minhati_docs', []).includes(i) })), doneCount: get('minhati_docs', []).length, totalCount: (typeof docsList !== 'undefined' ? docsList.length : 8) };
      const analysis = String(get('minhati_analysis_text_v1', '') || '').trim();

      const profilePairsRaw = [
        ['Full Name', $('cvFullName')?.value.trim() || p.name || p.fullName],
        ['Nationality', p.nationality],
        ['Current Residence', p.residence],
        ['Origin / City', p.origin],
        ['Current Qualification', p.currentQualification],
        ['Academic Track', p.branch],
        ['GPA / Percentage', p.grade ? `${p.grade}%` : ''],
        ['High School Cohort', p.cohort],
        ['Certificate Issue Year', p.gradyear],
        ['Target Degree', p.level],
        ['Primary Major', p.major1],
        ['Alternative Majors', p.majors],
        ['English Level', p.english],
        ['Language Test', p.test],
        ['SAT', p.sat],
        ['Funding Needed', p.funding],
        ['Target Intake', p.intake],
        ['Prep Language Year', p.prep],
        ['Certificate Note', p.certificateNote],
        ['Additional Notes', p.extra]
      ].filter(([, val]) => String(val ?? '').trim() !== '');

      const hasAnyData = profilePairsRaw.length > 0 || opportunities.length > 0 || saved.length > 0 || docSummary.doneCount > 0 || analysis.length > 0;
      if (!hasAnyData) {
        toast('Enter your academic profile or add at least one opportunity before generating your PDF summary.');
        return;
      }

      const toTr = [];
      profilePairsRaw.forEach(([, v]) => { if (/[\u0600-\u06FF]/.test(String(v))) toTr.push(String(v)); });
      opportunities.forEach(o => {
        [o.name, o.provider, o.eligibilityNote, o.missing, o.notes].forEach(v => {
          if (v && /[\u0600-\u06FF]/.test(String(v))) toTr.push(String(v));
        });
      });
      saved.forEach(s => {
        [s.title, s.provider, s.country, s.funding, s.deadline].forEach(v => {
          if (v && /[\u0600-\u06FF]/.test(String(v))) toTr.push(String(v));
        });
      });
      docSummary.items.forEach(it => {
        if (it.title && /[\u0600-\u06FF]/.test(it.title)) toTr.push(it.title);
      });

      if (toTr.length) {
        toast('Preparing your English PDF summary...');
        await fetchLiveEnBatch(toTr, trSessionId);
      }
      const trVal = v => {
        const s = String(v ?? '').trim();
        if (!s || !/[\u0600-\u06FF]/.test(s)) return s;
        return getSessionEn(s) || s;
      };

      const now = new Date();
      const stamp = now.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
      const urgentCount = opportunities.filter(o => !['Submitted', 'Result Out'].includes(o.status) && o.eligible !== 'no' && (() => {
        const d = calcOppDates(o).days; return d !== null && d >= 0 && d <= 7;
      })()).length;

      const kpis = [];
      if (opportunities.length) kpis.push({ num: opportunities.length, label: 'Tracked Opportunities', tone: 'blue' });
      if (urgentCount) kpis.push({ num: urgentCount, label: 'Urgent (≤7d)', tone: 'danger' });
      if (docSummary.doneCount) kpis.push({ num: `${docSummary.doneCount}/${docSummary.totalCount}`, label: 'Ready Documents', tone: 'teal' });
      if (saved.length) kpis.push({ num: saved.length, label: 'Saved Listings', tone: 'gold' });

      let htmlBlocks = '';
      if (kpis.length) {
        htmlBlocks += `<div class="kpi-strip">${kpis.map(k => `<div class="kpi ${k.tone}"><b>${esc(k.num)}</b><span>${esc(k.label)}</span></div>`).join('')}</div>`;
      }
      if (profilePairsRaw.length) {
        htmlBlocks += `<section class="sec"><h2>Academic Profile Summary</h2><div class="kv-grid">${profilePairsRaw.map(([k, v]) => `<div class="kv-item"><span class="kv-k">${esc(k)}</span><span class="kv-v">${esc(trVal(v))}</span></div>`).join('')}</div></section>`;
      }
      if (opportunities.length) {
        const oppCards = opportunities.map((o, idx) => {
          const dates = calcOppDates(o);
          const badgeTone = o.eligible === 'yes' ? 'good' : o.eligible === 'no' ? 'bad' : 'warn';
          const eligLabel = o.eligible === 'yes' ? 'Eligible' : o.eligible === 'no' ? 'Not Eligible' : 'Needs Check';
          const url = safeUrl(o.url || '');
          const details = [
            ['Provider', trVal(o.provider)],
            ['Deadline', [o.deadline, o.deadlineTime].filter(Boolean).join(' · ')],
            ['Recommended Start', dates.startDate && dates.startDate !== 'غير محدد' ? dates.startDate : ''],
            ['Status', o.status],
            ['Eligibility Note', trVal(o.eligibilityNote)],
            ['Missing / Gaps', trVal(o.missing)],
            ['Notes', trVal(o.notes)]
          ].filter(([, v]) => String(v ?? '').trim() !== '');
          return `<div class="opp-item"><div class="opp-head"><div><b>${idx + 1}. ${esc(trVal(o.name))}</b>${url ? `<div class="opp-url">${esc(hostOf(url))}</div>` : ''}</div><span class="pill ${badgeTone}">${esc(eligLabel)}</span></div><div class="opp-details">${details.map(([k, v]) => `<div><strong>${esc(k)}:</strong> ${esc(v)}</div>`).join('')}</div></div>`;
        }).join('');
        htmlBlocks += `<section class="sec"><h2>Tracked Opportunities (${opportunities.length})</h2>${oppCards}</section>`;
      }
      if (docSummary.doneCount) {
        const doneItems = docSummary.items.filter(x => x.done);
        htmlBlocks += `<section class="sec"><h2>Ready Documents (${docSummary.doneCount}/${docSummary.totalCount})</h2><ul class="doc-list">${doneItems.map(it => `<li>✓ ${esc(trVal(it.title))}</li>`).join('')}</ul></section>`;
      }
      if (saved.length) {
        htmlBlocks += `<section class="sec"><h2>Saved Listings (${saved.length})</h2><ul class="doc-list">${saved.slice(0, 12).map(s => `<li><b>${esc(trVal(s.title))}</b>${s.country ? ` — ${esc(trVal(s.country))}` : ''}${s.deadline ? ` (Deadline: ${esc(trVal(s.deadline))})` : ''}</li>`).join('')}</ul></section>`;
      }

      const docHtml = `<!DOCTYPE html><html lang="en" dir="ltr"><head><meta charset="utf-8"><title>Minhati AI — Progress Summary</title><style>
        *{box-sizing:border-box} body{margin:0;padding:28px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0F172A;background:#fff;line-height:1.6}
        .hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0F172A;padding-bottom:14px;margin-bottom:20px}
        .hdr h1{margin:0;font-size:22px;color:#0F172A} .hdr small{color:#64748B;font-size:12px}
        .brand{font-weight:800;color:#D97706;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
        .kpi-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:20px}
        .kpi{border:1px solid #E2E8F0;border-radius:10px;padding:12px;background:#F8FAFC}
        .kpi b{display:block;font-size:20px;color:#0F172A} .kpi span{font-size:11.5px;color:#64748B}
        .kpi.danger b{color:#DC2626} .kpi.teal b{color:#059669} .kpi.gold b{color:#B45309}
        .sec{margin-bottom:22px;page-break-inside:avoid} .sec h2{font-size:15px;margin:0 0 10px;padding-bottom:6px;border-bottom:1px solid #E2E8F0;color:#0F172A}
        .kv-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 16px}
        .kv-item{padding:7px 10px;border:1px solid #E2E8F0;border-radius:8px;background:#F8FAFC}
        .kv-k{display:block;font-size:11px;color:#64748B;font-weight:700} .kv-v{font-size:13px;color:#0F172A;font-weight:600}
        .opp-item{border:1px solid #E2E8F0;border-radius:10px;padding:12px;margin-bottom:10px}
        .opp-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}
        .opp-url{font-size:11px;color:#2563EB}
        .pill{padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700}
        .pill.good{background:#ECFDF5;color:#059669} .pill.warn{background:#FFFBEB;color:#B45309} .pill.bad{background:#FEF2F2;color:#DC2626}
        .opp-details{font-size:12.5px;color:#334155;display:grid;gap:3px}
        .doc-list{margin:0;padding-left:18px;font-size:13px;color:#334155} .doc-list li{margin:4px 0}
        .ftr{margin-top:26px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;display:flex;justify-content:space-between}
        @media print{body{padding:0}}
      </style></head><body>
        <div class="hdr"><div><div class="brand">MINHATI AI · PERSONAL WORKSPACE</div><h1>Scholarship Progress Summary</h1></div><small>Generated: ${esc(stamp)}</small></div>
        ${htmlBlocks}
        <div class="ftr"><span>Minhati AI — Personal Scholarship Tracker</span><span>Always verify requirements on official portals</span></div>
        <script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script>
      </body></html>`;

      const win = window.open('', '_blank', 'width=920,height=780');
      if (win) { win.document.open(); win.document.write(docHtml); win.document.close(); }
      else toast('Please allow pop-ups to print or save your English PDF summary.');
    };
  }

  // Live-translate exportTextPDF headers/content if triggered in English mode
  const _origExportTextPDF = window.exportTextPDF;
  if (typeof _origExportTextPDF === 'function') {
    window.exportTextPDF = async function(outputId, title, subtitle) {
      if (currentUiLang === 'en') {
        const items = [title, subtitle].filter(s => s && /[\u0600-\u06FF]/.test(s));
        if (items.length) await fetchLiveEnBatch(items, trSessionId);
        title = getSessionEn(title) || title;
        subtitle = getSessionEn(subtitle) || subtitle;
      }
      return _origExportTextPDF.call(this, outputId, title, subtitle);
    };
  }

})();

/* ==========================================================================
   Minhati AI v2.8.0 — Smart Input Quality Guard & Token-Saving Protection
   (Zero-Token Client-Side Anti-Gibberish + Semantic AI Guard)
   ========================================================================== */
const KEYBOARD_SMASH_SEQS = [
  'ضصثق', 'صثقف', 'ثقفغ', 'قفغع', 'فغعه', 'غعهخ', 'عهخح', 'هخحج',
  'شسيب', 'سيبل', 'يبلا', 'بلات', 'لاتن', 'اتنم', 'تنمك', 'نمكط',
  'ئءؤر', 'ءؤرل', 'ؤرلا', 'رلاى', 'لاىة', 'اىةو', 'ىةوز', 'ةوزظ',
  'qwer', 'wert', 'erty', 'rtyu', 'tyui', 'yuio', 'uiop',
  'asdf', 'sdfg', 'dfgh', 'fghj', 'ghjk', 'hjkl',
  'zxcv', 'xcvb', 'cvbn', 'vbnm'
];

function flagInvalidField(el, msg) {
  if (el) {
    el.classList.remove('input-guard-error');
    void el.offsetWidth;
    el.classList.add('input-guard-error');
    try { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch {}
    setTimeout(() => { el.classList.remove('input-guard-error'); }, 3200);
  }
  toast(msg);
}

/**
 * Inspects user input for gibberish, repeated letters/words, keyboard mashing,
 * or insufficient detail before spending any AI / search tokens.
 * Returns { ok: true } or { ok: false, reasonAr: string, reasonEn: string }
 */
function checkSmartTextQuality(rawText, opts = {}) {
  const {
    fieldAr = 'هذا الحقل',
    fieldEn = 'this field',
    minChars = 3,
    minWords = 1,
    allowShortEntity = false
  } = opts;

  const text = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!text) {
    return {
      ok: false,
      reasonAr: `يرجى ملء خانة «${fieldAr}» بمعلومات حقيقية أولاً.`,
      reasonEn: `Please fill in «${fieldEn}» with real information first.`
    };
  }

  // Strip URLs before checking letter/word patterns
  const noUrls = text.replace(/https?:\/\/\S+/gi, ' ').replace(/\s+/g, ' ').trim();
  const lettersOnly = noUrls.replace(/[^\u0600-\u06FFa-zA-Z]/g, '');

  // Must contain actual letters (not just numbers or symbols)
  if (lettersOnly.length < Math.min(2, minChars)) {
    return {
      ok: false,
      reasonAr: `النص في «${fieldAr}» لا يحتوي على كلمات مفهومة — أدخل معلومات حقيقية.`,
      reasonEn: `Input in «${fieldEn}» does not contain meaningful words — please enter real details.`
    };
  }

  // Detect repeated single character spam (e.g. بببببب, aaaaaa, هههههه)
  if (/(.)\1{3,}/u.test(noUrls)) {
    return {
      ok: false,
      reasonAr: `تم رصد تكرار عشوائي للأحرف في «${fieldAr}». أدخل نصاً حقيقياً ومفهوماً لتجنّب إهدار التوكن.`,
      reasonEn: `Repeated character spam detected in «${fieldEn}». Please enter real, meaningful details.`
    };
  }

  // Detect keyboard smash sequences
  const lowerNoUrls = noUrls.toLowerCase();
  // Match complete tokens only; substring checks can reject legitimate words
  // that happen to contain a keyboard-row sequence.
  const keyboardTokens = lowerNoUrls.match(/[\u0600-\u06FFa-z]+/g) || [];
  const hasKeyboardMash = keyboardTokens.some(token => {
    if (/[\u0600-\u06FF]/.test(token)) {
      // Arabic sequences are rejected only as a whole token, never inside a word.
      return KEYBOARD_SMASH_SEQS.some(seq => token === seq);
    }
    // Latin keyboard-row runs are recognizable even when typed as a longer
    // uninterrupted run (e.g. qwertyuiop / asdfghjkl / zxcvbnm).
    return token.length >= 5 && token.length <= 14 &&
      /(?:qwertyuiop|asdfghjkl|zxcvbnm|qwerty|asdfgh|zxcvbn)/.test(token);
  });
  if (hasKeyboardMash) {
    return {
      ok: false,
      reasonAr: `النص في «${fieldAr}» يبدو كضغط عشوائي على لوحة المفاتيح. أدخل معلومات حقيقية واضحة.`,
      reasonEn: `Input in «${fieldEn}» looks like random keyboard mashing. Please enter real details.`
    };
  }

  // Detect single-letter dominance (e.g. "ب ب ب ب ب" or "با با با با")
  if (lettersOnly.length >= 6) {
    const freq = {};
    for (const ch of lettersOnly.toLowerCase()) freq[ch] = (freq[ch] || 0) + 1;
    const uniqueLetters = Object.keys(freq).length;
    const maxCount = Math.max(...Object.values(freq));
    if (uniqueLetters <= 2 || (maxCount / lettersOnly.length) > 0.58) {
      return {
        ok: false,
        reasonAr: `النص في «${fieldAr}» يحتوي على تكرار غير مفهوم للأحرف. اكتب تفاصيل حقيقية ليستطيع النظام مساعدتك بدقة.`,
        reasonEn: `Input in «${fieldEn}» contains repetitive nonsense characters. Please provide real details.`
      };
    }
  }

  // Tokenize words
  const words = noUrls.split(/\s+/).filter(w => /[\u0600-\u06FFa-zA-Z0-9]/.test(w));

  // Detect consecutive repeated word spam (e.g. "با با با", "تست تست تست", "bla bla bla")
  if (/(?:^|\s)([^\s]{1,15})(?:\s+\1){2,}(?=\s|$)/iu.test(noUrls)) {
    return {
      ok: false,
      reasonAr: `تم رصد تكرار عشوائي للكلمات في «${fieldAr}». أدخل وصفاً حقيقياً بدلاً من الكلمات المكررة.`,
      reasonEn: `Repeated word spam detected in «${fieldEn}». Please enter genuine details.`
    };
  }

  // Detect low unique-word diversity on multi-word inputs
  if (words.length >= 4) {
    const normWords = words.map(w => w.toLowerCase().replace(/[^\u0600-\u06FFa-z0-9]/g, '')).filter(Boolean);
    const uniqueWords = new Set(normWords).size;
    if (normWords.length >= 4 && (uniqueWords / normWords.length) < 0.42) {
      return {
        ok: false,
        reasonAr: `النص في «${fieldAr}» مكرر وغير مفيد للتحليل. اكتب معلومات حقيقية ومتنوعة.`,
        reasonEn: `Input in «${fieldEn}» is overly repetitive. Please write real, specific details.`
      };
    }
    // Detect noise made mostly of 1-2 character fragments (e.g. "با تا ثا جا حا")
    const shortTokens = normWords.filter(w => w.length <= 2).length;
    // Arabic naturally uses many short particles (في، من، على، مع، لا).
    // Only flag short-fragment noise when it dominates a sufficiently long,
    // highly fragmented input rather than ordinary connected prose.
    if (normWords.length >= 8 && shortTokens >= 6 && (shortTokens / normWords.length) > 0.78) {
      return {
        ok: false,
        reasonAr: `النص في «${fieldAr}» يبدو كمقاطع أو أحرف متفرقة غير مفهومة. اكتب جملاً واضحة.`,
        reasonEn: `Input in «${fieldEn}» looks like random short fragments. Please write clear sentences.`
      };
    }
  }

  // Detect only clearly abnormal, very long unspaced strings.
  // Arabic compounds and text extracted from documents can contain long words.
  if (words.some(w => w.replace(/[^\u0600-\u06FFa-zA-Z]/g, '').length >= 36)) {
    return {
      ok: false,
      reasonAr: `النص في «${fieldAr}» يحتوي على سلسلة أحرف متلاصقة غير مفهومة. اكتب كلمات واضحة.`,
      reasonEn: `Input in «${fieldEn}» contains an unreadable unspaced string. Please write clear words.`
    };
  }

  // Length & word-count checks (skip strict word count for short entity names like DAAD / MIT / كيا)
  if (!allowShortEntity) {
    if (text.length < minChars || words.length < minWords) {
      return {
        ok: false,
        reasonAr: `المعلومات في «${fieldAr}» قصيرة جداً (${words.length} كلمة). اكتب على الأقل ${minWords} كلمات حقيقية حتى يبني النظام مخرجاً دقيقاً دون هدر للتوكن.`,
        reasonEn: `Details in «${fieldEn}» are too brief (${words.length} words). Please provide at least ${minWords} meaningful words.`
      };
    }
  } else if (text.length < minChars) {
    return {
      ok: false,
      reasonAr: `أدخل اسماً واضحاً في خانة «${fieldAr}».`,
      reasonEn: `Please enter a clear name in «${fieldEn}».`
    };
  }

  return { ok: true };
}

function guardField(elOrId, opts) {
  const el = typeof elOrId === 'string' ? $(elOrId) : elOrId;
  const val = el ? el.value : '';
  const res = checkSmartTextQuality(val, opts);
  if (!res.ok) {
    const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
    flagInvalidField(el, isEn ? res.reasonEn : res.reasonAr);
    return false;
  }
  return true;
}

/* ==========================================================================
   Minhati AI v2.8.1 — Dynamic PWA Manifest & Full JSON Backup / Restore
   ========================================================================== */
(function initDynamicPwaManifest() {
  try {
    const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><path d="M256 104l36.8 107.2L400 248l-107.2 36.8L256 392l-36.8-107.2L112 248l107.2-36.8z" fill="#F59E0B"/><circle cx="384" cy="128" r="24" fill="#10B981"/></svg>`;
    const iconUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg);
    const startUrl = window.location.href.split('#')[0];
    const manifestObj = {
      name: 'منحتي AI | مساحة العمل الذكية للمنح',
      short_name: 'منحتي AI',
      description: 'مساحة عمل ذكية للبحث العالمي عن المنح الدراسية الممولة ومتابعة المواعيد وبناء السيرة الذاتية والرسائل.',
      start_url: startUrl,
      scope: './',
      display: 'standalone',
      orientation: 'any',
      background_color: '#0F172A',
      theme_color: '#0F172A',
      dir: 'rtl',
      lang: 'ar',
      icons: [
        { src: iconUrl, sizes: '192x192', type: 'image/svg+xml', purpose: 'any maskable' },
        { src: iconUrl, sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' }
      ]
    };
    const blob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
    const url = URL.createObjectURL(blob);
    const link = $('pwaManifestLink');
    if (link) link.setAttribute('href', url);
  } catch {}
})();

/* ==========================================================================
   Minhati AI v3.1 — Bilingual Device-Aware Cinema Engine + Bezier Comets
   ========================================================================== */
(function initMinhatiEntrySplashV31() {
  const splash = document.getElementById('minhatiSplash');
  if (!splash) return;

  const SPLASH_I18N = {
    ar: {
      dir: 'rtl',
      dialogLabel: 'مرحباً بك في منحتي AI',
      topBadge: 'منحتي AI · محرك المنح الذكي',
      cvTitle: 'السيرة الذاتية',
      cvSub: 'معايير ATS العالمية',
      motTitle: 'خطاب الدافع',
      motSub: 'رؤية وأهداف مقنعة',
      recTitle: 'رسالة التوصية',
      recSub: 'توثيق أكاديمي ومهني',
      hubTitle: 'المقابلة',
      hubSub: 'بوابة القبول',
      winBadge: 'الحصول على منحة',
      brandHtml: 'منحتي <span>AI</span>',
      pipCV: 'السيرة',
      pipMot: 'الدافع',
      pipRec: 'التوصية',
      pipWin: 'المنحة',
      headlineInit: 'كل مستند متقن يقودك نحو المقابلة… ومنها إلى منحتك',
      headlineBurst: 'ملفك متكامل… مرحباً بك في مساحة عمل منحتي AI',
      stepInit: 'تهيئة بوابة التقديم الذكية',
      stepCV: 'السيرة الذاتية تصنع الانطباع الأول',
      stepMot: 'خطاب الدافع يثبت أهليتك ورؤيتك',
      stepRec: 'رسالة التوصية توثّق جاهزيتك للمقابلة',
      stepCharge: 'دمج المسارات في ملف تقديم متكامل…',
      stepBurst: 'الحصول على منحة · أهلاً بك في منحتي AI',
      stepLaunch: 'انطلاق منصة منحتي AI',
      enterBtn: 'الدخول المباشر للمنصة',
      enterArrow: '←'
    },
    en: {
      dir: 'ltr',
      dialogLabel: 'Welcome to Minhati AI',
      topBadge: 'MINHATI AI · SCHOLARSHIP ENGINE',
      cvTitle: 'Resume / CV',
      cvSub: 'ATS & Europass Ready',
      motTitle: 'Motivation Letter',
      motSub: 'SOP & Vision',
      recTitle: 'Recommendation',
      recSub: 'Academic & Pro',
      hubTitle: 'Interview',
      hubSub: 'Acceptance Gate',
      winBadge: 'Scholarship Unlocked',
      brandHtml: 'Minhati <span>AI</span>',
      pipCV: 'CV',
      pipMot: 'Motivation',
      pipRec: 'Reference',
      pipWin: 'Scholarship',
      headlineInit: 'Every polished document leads to the interview… and your scholarship',
      headlineBurst: 'Your application is unified… Welcome to Minhati AI',
      stepInit: 'Initializing smart scholarship workspace',
      stepCV: 'Your CV builds a standout first impression',
      stepMot: 'Your motivation letter proves vision & fit',
      stepRec: 'Your recommendation validates interview readiness',
      stepCharge: 'Unifying your application streams…',
      stepBurst: 'Scholarship Unlocked · Welcome to Minhati AI',
      stepLaunch: 'Launching Minhati AI Workspace',
      enterBtn: 'Enter Workspace Directly',
      enterArrow: '→'
    }
  };

  function getActiveSplashLang() {
    if (typeof currentUiLang === 'string' && (currentUiLang === 'en' || currentUiLang === 'ar')) {
      return currentUiLang;
    }
    if (typeof window.getMinhatiPreferredLang === 'function') {
      return window.getMinhatiPreferredLang();
    }
    return document.documentElement.lang === 'en' ? 'en' : 'ar';
  }

  let splashLang = getActiveSplashLang();

  function applySplashLocale(lang) {
    splashLang = lang === 'en' ? 'en' : 'ar';
    const L = SPLASH_I18N[splashLang];
    splash.setAttribute('aria-label', L.dialogLabel);

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const setDir = (id, d) => { const el = document.getElementById(id); if (el) el.setAttribute('dir', d); };

    setDir('splashTopMark', L.dir);
    setDir('splashPillCV', L.dir);
    setDir('splashPillMot', L.dir);
    setDir('splashPillRec', L.dir);
    setDir('splashHub', L.dir);
    setDir('splashCinemaHud', L.dir);

    setText('splashTopBadgeText', L.topBadge);
    setText('splashNodeCVTitle', L.cvTitle);
    setText('splashNodeCVSub', L.cvSub);
    setText('splashNodeMotTitle', L.motTitle);
    setText('splashNodeMotSub', L.motSub);
    setText('splashNodeRecTitle', L.recTitle);
    setText('splashNodeRecSub', L.recSub);
    setText('splashHubTitle', L.hubTitle);
    setText('splashHubSub', L.hubSub);
    setText('splashHubBadge', L.winBadge);
    const brandEl = document.getElementById('splashHubBrand');
    if (brandEl) brandEl.innerHTML = L.brandHtml;

    setText('splashPipCV', L.pipCV);
    setText('splashPipMot', L.pipMot);
    setText('splashPipRec', L.pipRec);
    setText('splashPipWin', L.pipWin);
    setText('splashEnterText', L.enterBtn);
    setText('splashEnterArrow', L.enterArrow);
  }

  window.syncMinhatiSplashLang = function(lang) {
    applySplashLocale(lang || getActiveSplashLang());
    if (!dismissed) layoutSplashConduits();
  };

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fillEl = document.getElementById('splashProgressFill');
  const pctEl = document.getElementById('splashPctLabel');
  const stepEl = document.getElementById('splashStepLabel');
  const headlineEl = document.getElementById('splashHeadline');
  const hubEl = document.getElementById('splashHub');
  const canvas = document.getElementById('splashParticlesCanvas');

  let dismissed = false;
  let rafId = null;
  let lastTime = 0;
  let seqStartTs = 0;
  const seqTotalMs = 4750;
  let timers = [];
  let audioCtx = null;

  let ambientStars = [];
  let burstSparks = [];
  let glitterEmbers = [];
  let canvasRings = [];
  let comets = [];
  let flashAlpha = 0;
  let burstRaysAlpha = 0;
  let burstRaysAngle = 0;
  let ctx = null;
  let W = window.innerWidth;
  let H = window.innerHeight;
  let hubCenter = { x: W / 2, y: H * 0.44 };
  let conduitGeom = {};

  function ensureAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  ensureAudio();
  ['pointerdown', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => { ensureAudio(); }, { once: true, passive: true });
  });

  function playTone(freq, duration, type, vol) {
    try {
      const ac = ensureAudio();
      if (!ac || ac.state === 'suspended') return;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(0.0008, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(vol || 0.06, ac.currentTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + (duration || 0.28));
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + (duration || 0.28) + 0.02);
    } catch (_) {}
  }

  function playBurstChord() {
    playTone(523.25, 0.55, 'sine', 0.065);
    setTimeout(() => playTone(659.25, 0.55, 'sine', 0.055), 45);
    setTimeout(() => playTone(783.99, 0.65, 'triangle', 0.055), 90);
    setTimeout(() => playTone(1046.5, 0.78, 'sine', 0.045), 140);
  }

  function updateHubCenter() {
    const arena = document.getElementById('splashConstellation');
    if (arena) {
      const aRect = arena.getBoundingClientRect();
      if (aRect.width > 0 && aRect.height > 0) {
        hubCenter = { x: aRect.left + aRect.width / 2, y: aRect.top + aRect.height / 2 };
        return;
      }
    }
    hubCenter = { x: W / 2, y: H * 0.44 };
  }

  function layoutSplashConduits() {
    const arena = document.getElementById('splashConstellation');
    const svg = document.getElementById('splashConduitsSvg');
    const slotCV = document.getElementById('slotCV');
    const slotMot = document.getElementById('slotMot');
    const slotRec = document.getElementById('slotRec');
    if (!arena || !svg || !hubEl || !slotCV || !slotMot || !slotRec) return;

    const aw = arena.clientWidth;
    const ah = arena.clientHeight;
    if (!aw || !ah) return;

    svg.setAttribute('viewBox', `0 0 ${aw} ${ah}`);
    const aRect = arena.getBoundingClientRect();

    const cx = aw / 2;
    const cy = ah / 2;
    const ringPad = W < 680 ? 12 : 16;
    const r = (hubEl.offsetWidth / 2) + ringPad;

    const setPathSet = (key, d, tipAngleDeg, p0, cp, p2) => {
      ['rail', 'glow', 'beam', 'pulse'].forEach(prefix => {
        const el = document.getElementById(prefix + key);
        if (el) el.setAttribute('d', d);
      });
      const tip = document.getElementById('tip' + key);
      if (tip) tip.setAttribute('transform', `translate(${p2.x.toFixed(1)}, ${p2.y.toFixed(1)}) rotate(${tipAngleDeg.toFixed(1)})`);
      conduitGeom[key] = {
        p0: { x: aRect.left + p0.x, y: aRect.top + p0.y },
        cp: { x: aRect.left + cp.x, y: aRect.top + cp.y },
        p2: { x: aRect.left + p2.x, y: aRect.top + p2.y }
      };
    };

    // 1. Top-Center (CV) -> vertical beam
    const cvP0 = { x: cx, y: slotCV.offsetHeight + 6 };
    const cvP2 = { x: cx, y: cy - r };
    const cvCp = { x: cx, y: (cvP0.y + cvP2.y) / 2 };
    setPathSet('CV', `M ${cvP0.x.toFixed(1)} ${cvP0.y.toFixed(1)} L ${cvP2.x.toFixed(1)} ${cvP2.y.toFixed(1)}`, 90, cvP0, cvCp, cvP2);

    // 2. Bottom-Right (Motivation) -> sweeping inward Bezier curve
    const motP0 = { x: slotMot.offsetLeft + slotMot.offsetWidth * 0.5, y: slotMot.offsetTop - 6 };
    const motRad = 36 * Math.PI / 180;
    const motP2 = { x: cx + Math.cos(motRad) * r, y: cy + Math.sin(motRad) * r };
    const motCp = {
      x: motP0.x - (motP0.x - motP2.x) * 0.14,
      y: motP2.y + (motP0.y - motP2.y) * 0.22
    };
    const motAngle = Math.atan2(motP2.y - motCp.y, motP2.x - motCp.x) * 180 / Math.PI;
    setPathSet('Mot', `M ${motP0.x.toFixed(1)} ${motP0.y.toFixed(1)} Q ${motCp.x.toFixed(1)} ${motCp.y.toFixed(1)} ${motP2.x.toFixed(1)} ${motP2.y.toFixed(1)}`, motAngle, motP0, motCp, motP2);

    // 3. Bottom-Left (Recommendation) -> mirrored Bezier curve
    const recP0 = { x: slotRec.offsetLeft + slotRec.offsetWidth * 0.5, y: slotRec.offsetTop - 6 };
    const recRad = 144 * Math.PI / 180;
    const recP2 = { x: cx + Math.cos(recRad) * r, y: cy + Math.sin(recRad) * r };
    const recCp = {
      x: recP0.x + (recP2.x - recP0.x) * 0.14,
      y: recP2.y + (recP0.y - recP2.y) * 0.22
    };
    const recAngle = Math.atan2(recP2.y - recCp.y, recP2.x - recCp.x) * 180 / Math.PI;
    setPathSet('Rec', `M ${recP0.x.toFixed(1)} ${recP0.y.toFixed(1)} Q ${recCp.x.toFixed(1)} ${recCp.y.toFixed(1)} ${recP2.x.toFixed(1)} ${recP2.y.toFixed(1)}`, recAngle, recP0, recCp, recP2);
  }

  function spawnCometAlong(key, rgbStr, speed) {
    if (!canvas || reduced) return;
    const g = conduitGeom[key];
    if (!g) return;
    comets.push({
      p0: g.p0, cp: g.cp, p2: g.p2,
      t: 0,
      speed: speed || 0.042,
      color: rgbStr,
      trail: []
    });
  }

  function setStepText(label, headline, animateHeadline) {
    if (stepEl && label) stepEl.textContent = label;
    if (headlineEl && headline) {
      headlineEl.textContent = headline;
      if (animateHeadline) {
        headlineEl.classList.remove('is-burst-text');
        void headlineEl.offsetWidth;
        headlineEl.classList.add('is-burst-text');
      }
    }
  }

  function pulseHubImpact(rgbStr, freq, key) {
    if (reduced) return;
    updateHubCenter();
    if (hubEl) {
      hubEl.classList.remove('is-hit');
      void hubEl.offsetWidth;
      hubEl.classList.add('is-hit');
    }
    canvasRings.push({
      x: hubCenter.x,
      y: hubCenter.y,
      r: W < 680 ? 58 : 96,
      maxR: W < 680 ? 158 : 260,
      speed: W < 680 ? 4.4 : 6.2,
      alpha: 0.82,
      width: 2.2,
      color: rgbStr
    });
    const g = key && conduitGeom[key];
    const origin = g ? g.p2 : hubCenter;
    spawnSparksAt(origin.x, origin.y, 16, [rgbStr, '255,255,255'], 0.74, 2.0);
    if (freq) playTone(freq, 0.24, 'sine', 0.058);
  }

  function spawnSparksAt(ox, oy, count, palette, speedMul, trailLen) {
    if (!canvas || reduced) return;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = (2.1 + Math.random() * 5.6) * (speedMul || 1);
      burstSparks.push({
        x: ox, y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.3 + Math.random() * 2.2,
        alpha: 1,
        decay: 0.015 + Math.random() * 0.014,
        trail: trailLen || 2.1,
        color: palette[i % palette.length]
      });
    }
  }

  function spawnGlitterEmbers(count, palette) {
    if (!canvas || reduced) return;
    updateHubCenter();
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 4.4;
      glitterEmbers.push({
        x: hubCenter.x + (Math.random() - 0.5) * 16,
        y: hubCenter.y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.2 + Math.random() * 2.2,
        alpha: 1,
        decay: 0.009 + Math.random() * 0.008,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length]
      });
    }
  }

  function triggerSeamlessHandoff() {
    const hero = document.querySelector('#dashboard .hero-smart');
    if (!hero || reduced) return;
    hero.classList.remove('splash-handoff-glow');
    void hero.offsetWidth;
    hero.classList.add('splash-handoff-glow');
    setTimeout(() => hero.classList.remove('splash-handoff-glow'), 1200);
  }

  window.dismissMinhatiSplash = function(instantSkip) {
    try { localStorage.setItem(SPLASH_SEEN_KEY, '1'); } catch {}
    if (dismissed) return;
    dismissed = true;
    timers.forEach(id => clearTimeout(id));
    timers = [];

    const L = SPLASH_I18N[splashLang];
    if (fillEl) fillEl.style.width = '100%';
    if (pctEl) pctEl.textContent = '100%';
    setStepText(L.stepLaunch);

    document.body.classList.remove('splash-is-open');
    document.body.classList.add('splash-revealing-app');
    triggerSeamlessHandoff();

    if (instantSkip || reduced) {
      splash.classList.add('is-leaving');
      setTimeout(() => {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        splash.classList.add('is-hidden');
        splash.classList.remove('is-leaving');
        document.body.classList.remove('splash-revealing-app');
      }, 360);
      return;
    }

    splash.classList.add('is-leaving');
    setTimeout(() => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      splash.classList.add('is-hidden');
      splash.classList.remove('is-leaving');
      document.body.classList.remove('splash-revealing-app');
    }, 780);
  };

  function resizeCanvas() {
    if (!canvas) return;
    W = window.innerWidth;
    H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateHubCenter();
    layoutSplashConduits();
  }

  function seedAmbientStars() {
    ambientStars = [];
    const count = W < 700 ? 22 : 40;
    const starPalette = ['253,224,71', '52,211,153', '196,181,253', '255,255,255'];
    for (let i = 0; i < count; i++) {
      ambientStars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.9 + Math.random() * 1.6,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.14 - Math.random() * 0.3,
        color: starPalette[i % starPalette.length],
        alpha: 0.18 + Math.random() * 0.44,
        twinkle: Math.random() * Math.PI * 2
      });
    }
  }

  function evalQuadBezier(p0, cp, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * cp.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * cp.y + t * t * p2.y
    };
  }

  function animateScene(now) {
    const dt = lastTime ? Math.min((now - lastTime) / 16.667, 2.2) : 1;
    lastTime = now;

    if (!dismissed && seqStartTs) {
      const ratio = Math.min(1, (now - seqStartTs) / seqTotalMs);
      const pct = Math.round(ratio * 100);
      if (fillEl) fillEl.style.width = (ratio * 100).toFixed(1) + '%';
      if (pctEl) pctEl.textContent = pct + '%';
    }

    if (ctx && canvas) {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';

      for (let i = 0; i < ambientStars.length; i++) {
        const p = ambientStars[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.twinkle += 0.04 * dt;
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;
        const a = p.alpha * (0.65 + 0.35 * Math.sin(p.twinkle));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color},${a.toFixed(2)})`;
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'lighter';

      // Traveling optical plasma comets along curved Bezier paths
      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        c.t += c.speed * dt;
        if (c.t >= 1.04) {
          comets.splice(i, 1);
          continue;
        }
        const tc = Math.min(1, c.t);
        const pt = evalQuadBezier(c.p0, c.cp, c.p2, tc);
        c.trail.push(pt);
        if (c.trail.length > 9) c.trail.shift();

        for (let j = 1; j < c.trail.length; j++) {
          const frac = j / c.trail.length;
          ctx.beginPath();
          ctx.moveTo(c.trail[j - 1].x, c.trail[j - 1].y);
          ctx.lineTo(c.trail[j].x, c.trail[j].y);
          ctx.lineWidth = 1.5 + frac * 3.8;
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(${c.color},${(frac * 0.72).toFixed(2)})`;
          ctx.stroke();
        }
        // Bright comet head
        const cg = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, 11);
        cg.addColorStop(0, 'rgba(255,255,255,0.98)');
        cg.addColorStop(0.4, `rgba(${c.color},0.78)`);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft luxury golden rays (refined opacity so logo stays crisp)
      if (burstRaysAlpha > 0.01) {
        burstRaysAngle += 0.006 * dt;
        const rayLen = Math.max(W, H) * 0.54;
        ctx.save();
        ctx.translate(hubCenter.x, hubCenter.y);
        ctx.rotate(burstRaysAngle);
        const rayCount = 12;
        for (let r = 0; r < rayCount; r++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const rg = ctx.createLinearGradient(0, 0, rayLen, 0);
          rg.addColorStop(0, `rgba(254,240,138,${burstRaysAlpha.toFixed(2)})`);
          rg.addColorStop(0.45, `rgba(52,211,153,${(burstRaysAlpha * 0.3).toFixed(2)})`);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(rayLen, -15);
          ctx.lineTo(rayLen, 15);
          ctx.closePath();
          ctx.fillStyle = rg;
          ctx.fill();
        }
        ctx.restore();
        burstRaysAlpha *= Math.pow(0.986, dt);
      }

      if (flashAlpha > 0.01) {
        const grad = ctx.createRadialGradient(hubCenter.x, hubCenter.y, 10, hubCenter.x, hubCenter.y, Math.max(W, H) * 0.56);
        grad.addColorStop(0, `rgba(255,251,235,${flashAlpha.toFixed(2)})`);
        grad.addColorStop(0.32, `rgba(253,224,71,${(flashAlpha * 0.55).toFixed(2)})`);
        grad.addColorStop(0.68, `rgba(52,211,153,${(flashAlpha * 0.22).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        flashAlpha *= Math.pow(0.925, dt);
      }

      for (let i = canvasRings.length - 1; i >= 0; i--) {
        const ring = canvasRings[i];
        ring.r += ring.speed * dt;
        ring.speed *= Math.pow(0.978, dt);
        ring.alpha -= 0.016 * dt;
        if (ring.alpha <= 0.01 || ring.r >= ring.maxR) {
          canvasRings.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.lineWidth = ring.width;
        ctx.strokeStyle = `rgba(${ring.color},${ring.alpha.toFixed(2)})`;
        ctx.stroke();
      }

      for (let i = burstSparks.length - 1; i >= 0; i--) {
        const s = burstSparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const drag = Math.pow(0.962, dt);
        s.vx *= drag;
        s.vy *= drag;
        s.alpha -= s.decay * dt;
        if (s.alpha <= 0.02) {
          burstSparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * s.trail, s.y - s.vy * s.trail);
        ctx.lineWidth = s.r;
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${s.color},${s.alpha.toFixed(2)})`;
        ctx.stroke();
      }

      for (let i = glitterEmbers.length - 1; i >= 0; i--) {
        const e = glitterEmbers[i];
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const drag = Math.pow(0.972, dt);
        e.vx *= drag;
        e.vy = e.vy * drag + 0.024 * dt;
        e.phase += 0.2 * dt;
        e.alpha -= e.decay * dt;
        if (e.alpha <= 0.02) {
          glitterEmbers.splice(i, 1);
          continue;
        }
        const tw = e.alpha * (0.5 + 0.5 * Math.sin(e.phase));
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${e.color},${tw.toFixed(2)})`;
        ctx.fill();
      }
    }
    rafId = requestAnimationFrame(animateScene);
  }

  function triggerSupernovaBurst() {
    const L = SPLASH_I18N[splashLang];
    splash.classList.add('step-burst');
    setStepText(L.stepBurst, L.headlineBurst, true);
    updateHubCenter();
    flashAlpha = 0.52;
    burstRaysAlpha = 0.22;
    playBurstChord();

    const maxRad = Math.max(W, H) * 0.82;
    canvasRings.push({
      x: hubCenter.x, y: hubCenter.y,
      r: W < 680 ? 54 : 96, maxR: maxRad,
      speed: W < 680 ? 11.2 : 15.5, alpha: 0.94, width: 3.2, color: '254,240,138'
    });
    canvasRings.push({
      x: hubCenter.x, y: hubCenter.y,
      r: W < 680 ? 36 : 70, maxR: maxRad * 1.05,
      speed: W < 680 ? 9.0 : 12.8, alpha: 0.82, width: 2.3, color: '52,211,153'
    });
    canvasRings.push({
      x: hubCenter.x, y: hubCenter.y,
      r: W < 680 ? 22 : 46, maxR: maxRad * 1.1,
      speed: W < 680 ? 7.2 : 10.4, alpha: 0.72, width: 1.9, color: '196,181,253'
    });

    const burstColors = ['254,240,138', '245,158,11', '52,211,153', '196,181,253', '56,189,248', '255,255,255'];
    spawnSparksAt(hubCenter.x, hubCenter.y, W < 700 ? 34 : 56, burstColors, 1.38, 2.9);
    spawnGlitterEmbers(W < 700 ? 24 : 42, burstColors);
  }

  function runSplashSequence() {
    timers.forEach(id => clearTimeout(id));
    timers = [];
    dismissed = false;
    burstSparks = [];
    glitterEmbers = [];
    canvasRings = [];
    comets = [];
    flashAlpha = 0;
    burstRaysAlpha = 0;
    lastTime = 0;
    seqStartTs = performance.now();
    ensureAudio();

    applySplashLocale(getActiveSplashLang());
    const L = SPLASH_I18N[splashLang];

    document.body.classList.remove('splash-revealing-app');
    document.body.classList.add('splash-is-open');

    splash.classList.remove('is-hidden', 'is-leaving', 'is-ready', 'step-cv', 'step-mot', 'step-rec', 'step-charge', 'step-burst');
    if (fillEl) fillEl.style.width = '0%';
    if (pctEl) pctEl.textContent = '0%';
    setStepText(L.stepInit, L.headlineInit);

    if (canvas && canvas.getContext && !reduced) {
      if (!ctx) ctx = canvas.getContext('2d', { alpha: true });
      resizeCanvas();
      seedAmbientStars();
      if (!rafId) rafId = requestAnimationFrame(animateScene);
    } else {
      layoutSplashConduits();
    }

    requestAnimationFrame(() => {
      layoutSplashConduits();
      splash.classList.add('is-ready');
    });

    if (reduced) {
      splash.classList.add('step-cv', 'step-mot', 'step-rec', 'step-charge', 'step-burst');
      timers.push(setTimeout(() => window.dismissMinhatiSplash(true), 220));
      return;
    }

    // Stage 1: CV drops from Top-Center + Golden Comet
    timers.push(setTimeout(() => {
      if (dismissed) return;
      layoutSplashConduits();
      splash.classList.add('step-cv');
      setStepText(SPLASH_I18N[splashLang].stepCV);
      spawnCometAlong('CV', '253,224,71', 0.044);
      timers.push(setTimeout(() => {
        if (!dismissed) pulseHubImpact('253,224,71', 440, 'CV');
      }, 370));
    }, 300));

    // Stage 2: Motivation Letter sweeps in from Bottom-Right + Emerald Comet
    timers.push(setTimeout(() => {
      if (dismissed) return;
      splash.classList.add('step-mot');
      setStepText(SPLASH_I18N[splashLang].stepMot);
      spawnCometAlong('Mot', '52,211,153', 0.044);
      timers.push(setTimeout(() => {
        if (!dismissed) pulseHubImpact('52,211,153', 523.25, 'Mot');
      }, 370));
    }, 1160));

    // Stage 3: Recommendation completes the triangle from Bottom-Left + Violet Comet
    timers.push(setTimeout(() => {
      if (dismissed) return;
      splash.classList.add('step-rec');
      setStepText(SPLASH_I18N[splashLang].stepRec);
      spawnCometAlong('Rec', '167,139,250', 0.044);
      timers.push(setTimeout(() => {
        if (!dismissed) pulseHubImpact('196,181,253', 659.25, 'Rec');
      }, 370));
    }, 2020));

    // Stage 4: Triple Energy Surge & Convergence into the Core
    timers.push(setTimeout(() => {
      if (dismissed) return;
      splash.classList.add('step-charge');
      setStepText(SPLASH_I18N[splashLang].stepCharge);
      spawnCometAlong('CV', '253,224,71', 0.075);
      spawnCometAlong('Mot', '52,211,153', 0.075);
      spawnCometAlong('Rec', '167,139,250', 0.075);
    }, 2880));

    // Stage 5: Refined Luxury Supernova Reveal (Minhati AI)
    timers.push(setTimeout(() => {
      if (dismissed) return;
      triggerSupernovaBurst();
    }, 3240));

    // Stage 6: Silky Portal Entry into Platform
    timers.push(setTimeout(() => {
      window.dismissMinhatiSplash(false);
    }, 4760));

    timers.push(setTimeout(() => window.dismissMinhatiSplash(true), 7000));
  }

  const SPLASH_SEEN_KEY = 'minhati_splash_seen_v1';

  window.replayMinhatiSplash = function() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    runSplashSequence();
  };

  window.addEventListener('resize', resizeCanvas, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!dismissed && (e.key === 'Escape' || e.key === 'Enter')) {
      window.dismissMinhatiSplash(true);
    }
  });

  let alreadySeenSplash = false;
  try { alreadySeenSplash = localStorage.getItem(SPLASH_SEEN_KEY) === '1'; } catch {}
  if (alreadySeenSplash) {
    dismissed = true;
    splash.classList.add('is-hidden');
    document.body.classList.remove('splash-is-open', 'splash-revealing-app');
  } else {
    runSplashSequence();
  }
})();

/* ==========================================================================
   Minhati AI v5.3 — Zero-Eval Delegated Event Dispatcher & Unified Bootstrap
   ========================================================================== */
(function initDelegatedEventsAndBootstrap() {
  // Zero-eval delegated click dispatcher for all static UI controls
  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-nav], [data-page], [data-mnav], [data-click], [data-action]');
    if (!el) return;
    // Avoid double-firing if a JS module dynamically attached an element-level .onclick handler
    if (typeof el.onclick === 'function') return;

    const action = el.dataset.action;
    if (action) {
      if (action === 'closeCmdkBackdrop') {
        if (event.target === el && typeof closeCommandPalette === 'function') closeCommandPalette();
      } else if (action === 'scrollTop') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'downloadMotDocx') {
        if (typeof downloadLetterDocx === 'function' && typeof letterFilename === 'function') {
          downloadLetterDocx('motOutput', letterFilename().replace(/\.txt$/i, '.docx'), 'motLanguage');
        }
      } else if (action === 'printMotLetter') {
        if (typeof printLetter === 'function' && typeof letterFilename === 'function') {
          printLetter('motOutput', letterFilename().replace(/\.txt$/i, ''), 'motLanguage');
        }
      } else if (action === 'testAI') {
        if (typeof testAI === 'function') testAI(el);
      }
      return;
    }

    if (el.dataset.nav) {
      if (typeof showPage === 'function') showPage(el.dataset.nav);
      return;
    }

    // Legacy sidebar buttons use data-page; route them through the same page controller.
    if (el.dataset.page) {
      if (typeof showPage === 'function') showPage(el.dataset.page);
      return;
    }

    if (el.dataset.mnav) {
      if (typeof mobileGo === 'function') mobileGo(el.dataset.mnav);
      return;
    }

    const fnName = el.dataset.click;
    if (fnName && typeof window[fnName] === 'function') {
      let args = [];
      if (el.dataset.args) {
        try { args = JSON.parse(el.dataset.args); } catch { args = []; }
      }
      window[fnName].apply(window, args);
    }
  });

  // Sync initial active state
  const activeSec = document.querySelector('.section.active');
  if (activeSec) syncNavigationState(activeSec.id);
})();

/* ==========================================================================
   Minhati AI v5.3 — Single Unified Startup & UI Binding Pipeline
   ========================================================================== */
(function bootstrapMinhatiUI() {
  function runStartup() {
    try { setSearchMode('global'); } catch {}
    try { updateCVTemplateGuide(); } catch {}
    try { renderReadinessBar(); } catch {}
    try { populateStudioOppImports(); } catch {}
    try { renderDocs(); } catch {}
    try { commandRefresh(); } catch {}
    try { syncOppFormFold(); } catch {}

    // Live preview bindings for Motivation & Recommendation studios
    ['motOutput', 'recOutput'].forEach(id => {
      const el = $(id);
      if (!el) return;
      const kind = id === 'recOutput' ? 'rec' : 'mot';
      el.addEventListener('input', () => {
        const box = $(kind + 'LivePreview');
        if (box && box.classList.contains('open')) renderLiveLetterPreview(kind);
      });
    });
    ['motLanguage', 'recLanguage'].forEach(id => {
      const el = $(id);
      if (!el) return;
      const kind = id === 'recLanguage' ? 'rec' : 'mot';
      el.addEventListener('change', () => {
        const box = $(kind + 'LivePreview');
        if (box && box.classList.contains('open')) renderLiveLetterPreview(kind);
      });
    });

    // Clean any restored duplicate numbering in Interview Lab preview
    const rawInt = $('intOutput');
    if (rawInt && rawInt.value.trim()) cleanInterviewPlanPreview();

    // Checklist progress badges
    updatePresChecklistBadge();
    document.querySelectorAll('#presentationChecks input[type="checkbox"]').forEach(b => {
      b.addEventListener('change', updatePresChecklistBadge);
    });
    updateQualChecklistBadge();
    document.querySelectorAll('#finalQualityChecks input[type="checkbox"]').forEach(b => {
      b.addEventListener('change', updateQualChecklistBadge);
    });

    // Quality Playbook active tab badge sync
    syncQualityActiveBadge();
    document.querySelectorAll('#quality .q-tab').forEach(btn => {
      btn.addEventListener('click', () => setTimeout(syncQualityActiveBadge, 20));
    });

    // Restore persisted active section across reloads
    const savedPage = getPersistedPageId();
    if (savedPage && savedPage !== 'dashboard') {
      showPage(savedPage, { instantScroll: true, skipHash: false });
      if (savedPage === 'assistant' && typeof restoreChatHistory === 'function') {
        restoreChatHistory();
      }
    } else {
      try {
        const curHash = String(window.location.hash || '');
        if (!curHash.startsWith('#page=')) history.replaceState(null, '', '#page=dashboard');
      } catch {}
    }

    // Apply preferred UI language (device language unless manually toggled)
    try {
      const preferred = (typeof window.getMinhatiPreferredLang === 'function')
        ? window.getMinhatiPreferredLang()
        : 'ar';
      if (preferred === 'en') {
        applyAppLanguage('en');
      } else {
        currentUiLang = 'ar';
        if (typeof window.syncMinhatiSplashLang === 'function') window.syncMinhatiSplashLang('ar');
        renderEligibilityProfileGate();
      }
    } catch {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runStartup, { once: true });
  } else {
    runStartup();
  }
})();

/* ---------- Unified Documents Workspace: same preview before and after sign-in ---------- */
(function installUnifiedDocumentsWorkspace() {
  const validTracks = new Set(['bachelor', 'master', 'job']);
  let guestTrack = 'bachelor';

  getDocsTrack = function() {
    if (!accountUser) return guestTrack;
    try {
      const saved = get('minhati_docs_track_v1', 'bachelor');
      return validTracks.has(saved) ? saved : 'bachelor';
    } catch { return 'bachelor'; }
  };

  setDocsTrack = function(track, syncProfile = false, refresh = true) {
    if (!validTracks.has(track)) return;
    if (!accountUser) {
      // Guest selection is temporary UI state only; never write it to browser storage.
      guestTrack = track;
    } else {
      try { put('minhati_docs_track_v1', track); }
      catch (e) { toast(e.message); return; }
    }
    if (refresh !== false) {
      renderDocs();
      if (typeof commandRenderDocs === 'function') commandRenderDocs();
    } else {
      document.querySelectorAll('[data-docs-track]').forEach(btn => {
        const active = btn.dataset.docsTrack === track;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
  };

  // Keep the original full checklist renderer for every visitor.
  // Only the write actions are protected by accountRequireWorkspaceAccess().
  const unifiedRenderDocs = renderDocs;
  renderDocs = function() {
    unifiedRenderDocs();
    if (typeof accountApplyWorkspaceAccess === 'function') accountApplyWorkspaceAccess();
  };
  renderDocs();
})();

/* ---------- Europass CV Template Presentation & Shared Mode Support ---------- */
(function installEuropassCVModeSupport() {
  const baseGuide = updateCVTemplateGuide;
  const baseBuilder = buildCVTemplate;
  updateCVTemplateGuide = function() {
    baseGuide.apply(this, arguments);
    const isEuro = ($('cvTemplate')?.value || 'standard') === 'europass';
    const isEn = currentUiLang === 'en';
    const modeMark = $('cvModeMark');
    if (modeMark) { modeMark.hidden = !isEuro; modeMark.textContent = isEuro ? 'EU' : 'ATS'; modeMark.setAttribute('aria-label', isEuro ? 'Europass' : 'ATS'); }
    const kicker = document.querySelector('#cv .output-kicker');
    const heading = document.querySelector('#cv .output-pane-heading h3');
    const description = document.querySelector('#cv .output-pane-heading p');
    const previewButton = $('cvPreviewBtn');
    const previewOpen = $('cvLivePreview')?.classList.contains('open') || false;
    if (kicker) kicker.textContent = isEuro ? 'EUROPASS CV WORKSPACE' : 'LIVE ATS WORKSPACE';
    if (heading) heading.textContent = isEuro
      ? (isEn ? 'Europass CV Preview & Export' : 'معاينة وتصدير السيرة الأوروبية')
      : (isEn ? 'ATS CV Preview & Export' : 'معاينة وتصدير السيرة المتوافقة مع ATS');
    if (description) description.textContent = isEuro
      ? (isEn ? 'Review the European CV structure, then export your finished document.' : 'راجع بنية السيرة الأوروبية ثم صدّر نسختك النهائية.')
      : (isEn ? 'Review your ATS-friendly CV, then export your finished document.' : 'راجع سيرتك المتوافقة مع ATS ثم صدّر نسختك النهائية.');
    if (previewButton && typeof getCVPreviewButtonLabel === 'function') {
      previewButton.innerHTML = getCVPreviewButtonLabel(previewOpen);
    }
    if (previewOpen && typeof renderLiveCVPreview === 'function') renderLiveCVPreview();
  };
  buildCVTemplate = function(text, outputLanguage) {
    return baseBuilder.call(this, text, outputLanguage);
  };
  updateCVTemplateGuide();
})();
