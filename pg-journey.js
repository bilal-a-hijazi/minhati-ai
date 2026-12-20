/* نموذج تفاعل جديد: خريطة رحلة + شريط تنقّل عائم (Dock) بدل القوائم التقليدية */
(function(){
  var ST=[
   {n:1,t:'اكتشف المنحة',d:'ابحث في الويب والمصادر الرسمية عن فرص تناسبك',ic:'search',c:'#0B6B50',tools:[['search','البحث العالمي','search'],['sources','المصادر الرسمية','globe']]},
   {n:2,t:'حلّل أهليتك',d:'قارن شروط المنحة بملفك شرطاً شرطاً قبل ما تتعب',ic:'check-circle',c:'#B7791F',tools:[['matches','تحليل الأهلية','check-circle'],['profile','ملفي الأكاديمي','user']]},
   {n:3,t:'جهّز أوراقك',d:'سيرة، رسالة دافع، توصية، عرض — كل شي بجودة وبسرعة',ic:'file-text',c:'#8B5E34',tools:[['cv','السيرة الذاتية','file-text'],['motivation','الرسائل والبريد','pen'],['recommendation','رسالة التوصية','mail'],['presentation','استوديو العروض','monitor'],['documents','مستنداتي','folder']]},
   {n:4,t:'قدّم وتابع',d:'لوحة لفرصك ومواعيدها وملف تقديم لكل منحة',ic:'calendar',c:'#0E7490',tools:[['opportunities','فرصي','calendar'],['command','التقديم والمهام','list-checks']]},
   {n:5,t:'استعد للمقابلة',d:'تدرّب بصوتك وارفع جودة كل ما قدّمته',ic:'mic',c:'#A63D5A',tools:[['interview','مختبر المقابلات','mic'],['quality','دليل الجودة','shield']]}
  ];
  function ico(n){return '<svg class="icon" aria-hidden="true"><use href="#ico-'+n+'"></use></svg>';}
  function build(){
    var s=document.getElementById('dashboard');if(!s||s.querySelector('.jr'))return;
    var a=s.querySelector('.nh-hero');if(!a)return;
    var j=document.createElement('section');j.className='jr';
    j.innerHTML='<div class="jr-top"><span class="jr-eyebrow">رحلتك نحو المنحة</span><h1>وين وصلت اليوم؟</h1><p>خمس محطات من أول فكرة لحد المقابلة. اضغط على أي محطة وكمّل من وين وقفت.</p><div class="jr-cta"><button class="jr-go" type="button" data-nav="search">ابدأ من المحطة الأولى '+ico('arrow-left')+'</button><button class="jr-go ghost" type="button" data-nav="opportunities">كمّل فرصي</button></div></div>'+
    '<ol class="jr-path">'+ST.map(function(x,i){return '<li class="jr-st" style="--c:'+x.c+'"><div class="jr-node"><span>'+x.n+'</span></div><div class="jr-card"><div class="jr-ic">'+ico(x.ic)+'</div><div class="jr-tx"><h3>'+x.t+'</h3><p>'+x.d+'</p></div><div class="jr-tools">'+x.tools.map(function(t){return '<button type="button" data-nav="'+t[0]+'">'+ico(t[2])+'<span>'+t[1]+'</span></button>';}).join('')+'</div></div></li>';}).join('')+'</ol>';
    a.parentNode.insertBefore(j,a);
  }
  function dock(){
    var nav=document.querySelector('.mx-nav');if(!nav||nav.__dock)return;nav.__dock=1;
    var br=nav.querySelector('.mx-brand'),inner=document.querySelector('.topbar-inner');
    if(br&&inner)inner.insertBefore(br,inner.firstChild);
    document.body.appendChild(nav);nav.classList.add('mx-dock');
    nav.querySelectorAll('.mx-g').forEach(function(w){var top=w.querySelector('.mx-top');var ic={'cat-home':'home','cat-grants':'search','cat-requests':'calendar','cat-papers':'file-text','cat-prepare':'mic','cat-account':'user'}[w.dataset.g];
      top.insertAdjacentHTML('afterbegin','<svg class="icon mx-dic"><use href="#ico-'+ic+'"></use></svg>');});
  }
  var prev=window.minhatiOnPage;
  window.minhatiOnPage=function(id){if(prev)try{prev(id)}catch(_){}build();dock();};
  document.addEventListener('DOMContentLoaded',function(){[400,1500,3500].forEach(function(t){setTimeout(function(){build();dock();},t);});});
})();
