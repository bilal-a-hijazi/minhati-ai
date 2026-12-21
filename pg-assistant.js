(function(){
  var OK=['مؤكد','مضمونة','مجانية','تمويل كامل','منحة كاملة'];
  var WARN=['يحتاج تحقق','غير مؤكد','تحقق','آخر موعد','الموعد النهائي','ينتهي','عاجل','ناقص','نواقص'];
  var KW=['IELTS','TOEFL','GPA','GRE','GMAT','رسالة الدافع','رسالة التوصية','السيرة الذاتية','خطاب التغطية','بيان الغرض','شروط','مستندات','المستندات','الأولوية','أولوية','تقديم','موعد','منحة','المنح','جامعة','تخصص','معدل','لغة','سفر','تأشيرة','Chevening','DAAD','Fulbright','Erasmus','Turkiye','تركيا','ألمانيا','كندا','بريطانيا'];
  var all=[].concat(OK.map(function(w){return[w,'ok']}),WARN.map(function(w){return[w,'warn']}),KW.map(function(w){return[w,'']}));
  all.sort(function(a,b){return b[0].length-a[0].length});
  var map={};all.forEach(function(p){map[p[0]]=p[1]});
  var re=new RegExp('(?<![\\u0621-\\u064A])('+all.map(function(p){return p[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('|')+')(?![\\u0621-\\u064A])','g');
  function hl(b){
    if(b.dataset.kwDone||b.classList.contains('pending'))return;
    var w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT,{acceptNode:function(n){
      return n.parentNode.closest('mark,button,.bubble-copy-row')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}});
    var nodes=[],n;while(n=w.nextNode())nodes.push(n);
    nodes.forEach(function(t){
      if(!re.test(t.nodeValue)){re.lastIndex=0;return}re.lastIndex=0;
      var f=document.createDocumentFragment(),s=t.nodeValue,last=0,m;
      while((m=re.exec(s))){
        f.appendChild(document.createTextNode(s.slice(last,m.index)));
        var k=document.createElement('mark');k.className='kw '+map[m[1]];k.textContent=m[1];f.appendChild(k);last=m.index+m[1].length}
      f.appendChild(document.createTextNode(s.slice(last)));t.parentNode.replaceChild(f,t)});
    b.dataset.kwDone='1';
  }
  function scan(log){log.querySelectorAll('.bubble.ai').forEach(function(b,i){if(i>0)hl(b)})}
  function init(){
    var log=document.getElementById('chatlog');if(!log||log.dataset.asInit)return false;
    log.dataset.asInit='1';
    var chips=document.createElement('div');chips.className='as-chips';
    [['ما أفضل منحة تناسب ملفي؟','ما أفضل المنح المناسبة لملفي وما الذي ينقصني؟'],
     ['رتّب أولوياتي هذا الأسبوع','رتّب لي أولوياتي هذا الأسبوع حسب المواعيد النهائية'],
     ['ما المستندات الناقصة؟','ما المستندات التي ما زالت ناقصة عندي؟'],
     ['اشرح شروط منحة','اشرح لي شروط المنحة التي أتابعها بوضوح']].forEach(function(c){
      var b=document.createElement('button');b.type='button';b.className='as-chip';b.textContent=c[0];
      b.onclick=function(){var i=document.getElementById('chatInput');i.value=c[1];i.focus();
        if(typeof window.sendChat==='function')window.sendChat()};chips.appendChild(b)});
    log.parentNode.insertBefore(chips,log);
    new MutationObserver(function(){scan(log)}).observe(log,{childList:true,subtree:true,characterData:true});
    scan(log);return true;
  }
  var tries=0,t=setInterval(function(){if(init()||++tries>40)clearInterval(t)},1000);
})();

/* Link the assistant to site data: profile, opportunities, tasks (sent only when the question relates to them) */
(function(){
  var REL=/(ملفي|بياناتي|فرصي|فرص|التقديم|مهام|مهامي|موعد|مواعيد|أولويات|اولويات|أولوياتي|ناقص|نواقص|مستندات|منح|متابعة|جاهز|خطة|أسبوع|my profile|deadline|tasks?|applications?)/i;
  function ctx(){
    var o={};
    try{if(typeof profile==='function'){var p=profile(),f={};Object.keys(p).forEach(function(k){if(p[k])f[k]=p[k]});if(Object.keys(f).length)o['الملف الشخصي']=f}}catch(e){}
    try{var list=(typeof getOpportunities==='function'?getOpportunities():[])||[];
      if(list.length)o['الفرص المتابَعة']=list.slice(0,25).map(function(x){return{
        الاسم:x.name,الجهة:x.provider,الموعد:x.deadline,الحالة:x.status,الأولوية:x.priority,
        'مهامي':(x.mine||[]).map(function(t){return typeof t==='string'?t:(t.text||t.title||t.name||'')}).filter(Boolean).slice(0,8)}})}catch(e){}
    return Object.keys(o).length?o:null;
  }
  var orig=window.aiCall;
  if(typeof orig!=='function'){var n=0,w=setInterval(function(){if(typeof window.aiCall==='function'){clearInterval(w);hook()}else if(++n>40)clearInterval(w)},500);}else hook();
  function hook(){
    if(window.aiCall.__linked)return;var o=window.aiCall;
    var f=function(messages,temp,history){
      try{
        var sys=messages&&messages[0]&&messages[0].role==='system'&&String(messages[0].content).indexOf('أنت مساعد منحتي AI')===0;
        var last=messages&&messages[messages.length-1];
        if(sys&&last&&last.role==='user'&&REL.test(String(last.content).slice(0,400))){
          var c=ctx();
          if(c){messages=messages.slice();
            messages[0]={role:'system',content:messages[0].content+'\nبيانات المستخدم المسجلة في الموقع (استخدمها عند الحاجة فقط ولا تخترع ما ليس فيها؛ إن كان شيء ناقصاً فاذكر ذلك): '+JSON.stringify(c)};
            var st=document.getElementById('chatStatus');if(st)setTimeout(function(){st.textContent='تم الرد بالاعتماد على ملفك وفرصك ومهامك المسجلة.'},800)}
        }
      }catch(e){}
      return o.call(this,messages,temp,history)};
    f.__linked=true;window.aiCall=f;
  }
})();

/* ---------- open at the latest message + save useful answers ---------- */
(function () {
  var KEY = 'minhati_chat_saved_v1';
  function load() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function store(v) { try { localStorage.setItem(KEY, JSON.stringify(v.slice(0, 60))); } catch (e) { /* ignore */ } }
  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h); }
  function log() { return document.getElementById('chatlog'); }
  function toBottom() { var l = log(); if (!l) return; l.scrollTop = l.scrollHeight; }
  function bubbleText(b) { var c = b.cloneNode(true); c.querySelectorAll('.bubble-copy-row,.cs-btn').forEach(function (n) { n.remove(); }); return (c.innerText || c.textContent || '').trim(); }
  function questionFor(b) {
    var p = b.previousElementSibling;
    while (p && !p.classList.contains('user')) p = p.previousElementSibling;
    return p ? (p.textContent || '').trim() : '';
  }
  function t(msg) { if (typeof toast === 'function') toast(msg); }

  function addSaveBtn(b) {
    if (b.dataset.saveBtn || b.classList.contains('pending') || b.classList.contains('error')) return;
    var row = b.querySelector('.bubble-copy-row'); if (!row) return;
    b.dataset.saveBtn = '1';
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'bubble-copy-btn as-save-btn';
    function paint() { var on = load().some(function (x) { return x.id === hash(bubbleText(b)); }); btn.classList.toggle('is-saved', on); btn.innerHTML = '<span>' + (on ? '★ محفوظ' : '☆ حفظ في محفوظاتي') + '</span>'; }
    btn.onclick = function () {
      var txt = bubbleText(b), id = hash(txt), list = load(), i = list.findIndex(function (x) { return x.id === id; });
      if (i > -1) { list.splice(i, 1); store(list); t('أُزيل من المحفوظات'); }
      else { list.unshift({ id: id, q: questionFor(b) || 'ملاحظة من المساعد', a: txt, ts: Date.now() }); store(list); t('تم الحفظ في «محفوظاتي» داخل المساعد الذكي'); }
      paint(); render();
    };
    row.appendChild(btn); paint();
    // gentle suggestion for substantial answers
    if (window.__asReady && txtLen(b) > 160 && !b.querySelector('.as-suggest')) {
      var s = document.createElement('div'); s.className = 'as-suggest';
      s.innerHTML = '<span>تبي تحفظ هذا الرد لترجع له بسهولة؟</span>';
      var y = document.createElement('button'); y.type = 'button'; y.textContent = 'احفظه'; y.onclick = function () { if (!btn.classList.contains('is-saved')) btn.click(); s.remove(); };
      var n = document.createElement('button'); n.type = 'button'; n.className = 'as-no'; n.textContent = 'لا'; n.onclick = function () { s.remove(); };
      s.appendChild(y); s.appendChild(n); b.appendChild(s);
    }
  }
  function txtLen(b) { return bubbleText(b).length; }

  function panel() {
    var p = document.getElementById('asSaved'); if (p) return p;
    var l = log(); if (!l) return null;
    p = document.createElement('details'); p.id = 'asSaved'; p.className = 'as-saved';
    p.innerHTML = '<summary><span>★ محفوظاتي</span><b id="asSavedCount">0</b></summary><div class="as-saved-list" id="asSavedList"></div>';
    var chips = l.parentNode.querySelector('.as-chips');
    l.parentNode.insertBefore(p, chips || l);
    return p;
  }
  function render() {
    var p = panel(); if (!p) return;
    var list = load(), box = document.getElementById('asSavedList');
    document.getElementById('asSavedCount').textContent = list.length;
    p.hidden = false;
    if (!list.length) { box.innerHTML = '<p class="as-saved-empty">لا يوجد شيء محفوظ بعد. اضغط «حفظ» تحت أي رد مفيد وسيبقى هنا حتى لو مسحت المحادثة.</p>'; return; }
    box.innerHTML = '';
    list.forEach(function (x) {
      var it = document.createElement('div'); it.className = 'as-saved-item';
      var h = document.createElement('button'); h.type = 'button'; h.className = 'as-saved-q'; h.textContent = x.q.slice(0, 90);
      var a = document.createElement('div'); a.className = 'as-saved-a'; a.hidden = true; a.textContent = x.a;
      h.onclick = function () { a.hidden = !a.hidden; };
      var act = document.createElement('div'); act.className = 'as-saved-act';
      var c = document.createElement('button'); c.type = 'button'; c.textContent = 'نسخ'; c.onclick = function () { navigator.clipboard && navigator.clipboard.writeText(x.a).then(function () { t('تم النسخ'); }); };
      var d = document.createElement('button'); d.type = 'button'; d.textContent = 'حذف'; d.onclick = function () { store(load().filter(function (y) { return y.id !== x.id; })); render(); log() && log().querySelectorAll('.bubble.ai').forEach(function (b) { delete b.dataset.saveBtn; var o = b.querySelector('.as-save-btn'); if (o) o.remove(); addSaveBtn(b); }); };
      act.appendChild(c); act.appendChild(d);
      it.appendChild(h); it.appendChild(a); it.appendChild(act); box.appendChild(it);
    });
  }

  function init() {
    var l = log(); if (!l || l.dataset.saveInit) return false;
    l.dataset.saveInit = '1';
    render();
    function scan() { l.querySelectorAll('.bubble.ai').forEach(function (b, i) { if (i > 0 || l.children.length > 1) addSaveBtn(b); }); }
    var nearBottom = true;
    l.addEventListener('scroll', function () { nearBottom = l.scrollHeight - l.scrollTop - l.clientHeight < 80; });
    new MutationObserver(function () { scan(); if (nearBottom) toBottom(); }).observe(l, { childList: true });
    scan(); toBottom(); setTimeout(function () { window.__asReady = true; }, 2500);
    return true;
  }
  // open the assistant at the newest message every time the page is shown
  function hookShow() {
    var base = window.showPage; if (typeof base !== 'function' || base.__asHooked) return;
    var f = function (id) { var r = base.apply(this, arguments); if (id === 'assistant') { init(); [60, 300, 900].forEach(function (ms) { setTimeout(toBottom, ms); }); } return r; };
    f.__asHooked = true; window.showPage = f;
    try { showPage = f; } catch (e) { /* ignore */ }
  }
  var n = 0, w = setInterval(function () { hookShow(); init(); if (++n > 40) clearInterval(w); }, 1000);

  var st = document.createElement('style');
  st.textContent = '.as-save-btn.is-saved{color:var(--accent,#D97706);border-color:var(--accent,#D97706)}' +
    '.as-suggest{margin-top:8px;padding:7px 10px;border-radius:12px;background:var(--gold-soft,#fff7e6);display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px}.as-suggest button{border:1px solid var(--accent,#D97706);background:#fff;color:var(--accent,#D97706);border-radius:999px;padding:3px 12px;font:inherit;font-weight:700;cursor:pointer}.as-suggest .as-no{border-color:var(--line-strong);color:var(--muted)}' +
    '.as-saved{margin:0 0 10px;border:1px solid var(--line-strong);border-radius:16px;background:var(--surface);overflow:hidden}.as-saved summary{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;font-weight:800;cursor:pointer;list-style:none}.as-saved summary::-webkit-details-marker{display:none}.as-saved summary b{background:var(--gold-soft,#fff7e6);color:var(--accent,#D97706);border-radius:999px;padding:1px 10px;font-size:12px}' +
    '.as-saved-list{padding:4px 12px 12px;display:grid;gap:8px;max-height:320px;overflow:auto}.as-saved-empty{margin:6px 2px;color:var(--muted);font-size:12.5px}.as-saved-item{border:1px solid var(--line);border-radius:12px;padding:8px 10px}.as-saved-q{all:unset;cursor:pointer;font-weight:700;font-size:13px;display:block;width:100%}.as-saved-a{white-space:pre-wrap;font-size:12.5px;margin:6px 0;color:var(--ink-soft)}.as-saved-act{display:flex;gap:8px;margin-top:4px}.as-saved-act button{border:1px solid var(--line-strong);background:var(--surface);border-radius:999px;padding:2px 12px;font:inherit;font-size:12px;cursor:pointer}';
  document.head.appendChild(st);
})();
