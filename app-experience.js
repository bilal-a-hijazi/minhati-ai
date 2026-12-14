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
  command: 'التقديم والمهام',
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
  try { localStorage.setItem('minhati_sidebar_collapsed_v1', collapsed ? '1' : '0'); } catch (err) { console.debug('[Minhati]', err); }
}
(function initSaasShell() {
  try {
    if (localStorage.getItem('minhati_sidebar_collapsed_v1') === '1' && window.innerWidth > 1024) {
      document.body.classList.add('sidebar-collapsed');
      const btn = $('sidebarCollapseBtn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  } catch (err) { console.debug('[Minhati]', err); }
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
  command: 'Applications & Tasks',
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
} catch (err) { console.debug('[Minhati]', err); }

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
            } catch (err) { console.debug('[Minhati]', err); }
          }));
        }
      } catch (err) { console.debug('[Minhati]', err); }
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
  const safeCall = fn => { try { if (typeof fn === 'function') fn(); } catch (err) { console.debug('[Minhati]', err); } };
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
      try { window.syncMinhatiSplashLang(currentUiLang); } catch (err) { console.debug('[Minhati]', err); }
    }
    try { localStorage.setItem('minhati_ui_lang_v1', currentUiLang); } catch (err) { console.debug('[Minhati]', err); }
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
  try { localStorage.setItem('minhati_ui_lang_manual_v1', next); } catch (err) { console.debug('[Minhati]', err); }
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

/* ---------- Guide cards open on tap; guide search shows full text ---------- */
(function initGuideCards() {
  const toggle = (title) => {
    const open = title.parentElement.classList.toggle('open');
    title.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  document.querySelectorAll('#quality .sticker > h4').forEach(title => {
    title.tabIndex = 0;
    title.setAttribute('role', 'button');
    title.setAttribute('aria-expanded', 'false');
    title.addEventListener('click', () => toggle(title));
    title.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(title); }
    });
  });
  document.addEventListener('input', event => {
    const input = event.target;
    if (input.matches?.('#quality input[type="search"]')) {
      input.closest('.q-panel')?.classList.toggle('searching', !!input.value.trim());
    }
  });
})();
