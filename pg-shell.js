/* الهيكل الجديد: قائمة علوية ضخمة (Mega menu) بدل الشريط الجانبي + شبكة Bento للرئيسية */
(function(){
  var DESC={dashboard:'نظرة عامة على لوحتك',search:'ابحث في الويب والمصادر الرسمية',matches:'قارن شروط المنحة بملفك',sources:'مكتبة المصادر الموثوقة',opportunities:'لوحة كانبان لكل فرصك',command:'ملف التقديم والمهام',documents:'كل مستنداتك في مكان واحد',cv:'ATS أو Europass',motivation:'رسائل أكاديمية وبريد مهني',recommendation:'صياغة رسالة توصية',presentation:'عرض مقنع للقبول',interview:'تدرّب بصوتك وبـ STAR',quality:'قواعد وأمثلة الجودة',profile:'ملفك الأكاديمي',account:'الحساب والمزامنة'};
  var ACC={'cat-home':'#0B6B50','cat-grants':'#0EA5A4','cat-requests':'#16A34A','cat-papers':'#8B5E34','cat-prepare':'#F59E0B','cat-account':'#6F7A72'};
  function ico(h){return h.querySelector('svg use')?h.querySelector('svg use').getAttribute('href'):'#ico-sparkles';}
  function groups(){return [].map.call(document.querySelectorAll('.sidebar-scroll > .nav-group'),function(g){
    var cls=[].find.call(g.classList,function(c){return /^cat-/.test(c)})||'cat-home';
    return {cls:cls,label:g.querySelector('.nav-group-label').textContent.trim(),items:[].map.call(g.querySelectorAll('.nav button[data-page]'),function(b){return {id:b.dataset.page,t:b.querySelector('.nav-label').textContent.trim(),i:ico(b)};})};});}
  function build(){
    var inner=document.querySelector('.topbar-inner');if(!inner||document.querySelector('.mx-nav'))return;
    var gs=groups();if(!gs.length)return;
    var nav=document.createElement('nav');nav.className='mx-nav';nav.setAttribute('aria-label','القائمة الرئيسية');
    var brand=document.createElement('button');brand.type='button';brand.className='mx-brand';brand.dataset.nav='dashboard';
    brand.innerHTML='<span class="mx-logo"><svg class="icon"><use href="#ico-sparkles"></use></svg></span><b>منحتي <em>AI</em></b>';
    nav.appendChild(brand);
    gs.forEach(function(g){
      var w=document.createElement('div');w.className='mx-g '+g.cls;w.style.setProperty('--ac',ACC[g.cls]);w.dataset.g=g.cls;
      var single=g.items.length===1;
      var b=document.createElement('button');b.type='button';b.className='mx-top';
      b.innerHTML='<span>'+g.label+'</span>'+(single?'':'<svg class="icon icon-sm mx-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>');
      if(single){b.dataset.nav=g.items[0].id;}
      else{b.addEventListener('click',function(e){e.stopPropagation();var o=w.classList.contains('open');close();if(!o)w.classList.add('open');});}
      w.appendChild(b);
      if(!single){var p=document.createElement('div');p.className='mx-panel';
        p.innerHTML=g.items.map(function(it){return '<button type="button" class="mx-item" data-nav="'+it.id+'"><span class="mx-ic"><svg class="icon"><use href="'+it.i+'"></use></svg></span><span><b>'+it.t+'</b><small>'+(DESC[it.id]||'')+'</small></span></button>';}).join('');
        w.appendChild(p);}
      w.__ids=g.items.map(function(i){return i.id;});
      nav.appendChild(w);
    });
    inner.insertBefore(nav,inner.firstChild);
    document.addEventListener('click',function(e){if(!e.target.closest('.mx-g'))close();else if(e.target.closest('.mx-item'))setTimeout(close,0);});
    function close(){document.querySelectorAll('.mx-g.open').forEach(function(x){x.classList.remove('open');});}
    sync();
  }
  function sync(){var id=document.body.dataset.currentPage||'dashboard';var map={matches:'search',sources:'search',command:'opportunities'};
    document.querySelectorAll('.mx-g').forEach(function(w){var on=w.__ids.indexOf(id)>-1;w.classList.toggle('is-on',on);});}
  window.minhatiOnPage=(function(prev){return function(id){if(prev)try{prev(id)}catch(_){}build();sync();setTimeout(sync,120);setTimeout(sync,600);};})(window.minhatiOnPage);
  document.addEventListener('DOMContentLoaded',function(){setTimeout(build,300);setTimeout(build,2000);});
  /* Bento */
  function bento(){
    var s=document.getElementById('dashboard');if(!s||s.querySelector('.bn-grid'))return;
    var anchor=s.querySelector('.nh-stage');if(!anchor)return;
    var T=[['search','البحث العالمي','ابحث بالعربية والإنجليزية في الويب والمصادر الرسمية','search','b1 big'],['matches','تحليل الأهلية','الصق الإعلان وقارنه بملفك شرطاً شرطاً','check-circle','b2'],['opportunities','فرصي','لوحة كانبان بمراحل واضحة وتنبيهات المواعيد','calendar','b3'],['command','التقديم والمهام','ملف مستقل لكل منحة وقوائم تجهيز','list-checks','b4'],['cv','السيرة الذاتية','ATS أو Europass بنقرات قليلة','file-text','b5'],['motivation','الرسائل والبريد','رسالة دافعة وبريد مهني جاهز','pen','b6'],['interview','مختبر المقابلات','تدرّب بصوتك واحصل على تقييم','mic','b7 wide'],['presentation','استوديو العروض','حوّل فكرتك إلى شرائح مقنعة','monitor','b8'],['profile','ملفي الأكاديمي','بياناتك مرة واحدة وتستفيد منها كل الأدوات','user','b9']];
    var g=document.createElement('section');g.className='bn-grid';g.setAttribute('aria-label','أدواتك');
    g.innerHTML='<div class="bn-head"><span>كل أدواتك</span><h2>اختر أداة وابدأ</h2></div>'+T.map(function(t){return '<button type="button" class="bn '+t[4]+'" data-nav="'+t[0]+'"><span class="bn-ic"><svg class="icon"><use href="#ico-'+t[3]+'"></use></svg></span><b>'+t[1]+'</b><small>'+t[2]+'</small><i class="bn-arrow"><svg class="icon icon-sm"><use href="#ico-arrow-left"></use></svg></i></button>';}).join('');
    anchor.parentNode.insertBefore(g,anchor);
  }
  document.addEventListener('DOMContentLoaded',function(){setTimeout(bento,500);setTimeout(bento,2500);});
})();
