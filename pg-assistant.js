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
