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
