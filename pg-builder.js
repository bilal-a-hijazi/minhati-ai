/* استوديو الإنشاء: يحوّل نماذج (السيرة/الرسائل/التوصية) إلى خطوات + ورقة معاينة حيّة */
(function(){
  var NAMES=['النوع والقالب','بياناتك','الإعدادات','أنشئ وراجع'];
  function mk(c,h){var d=document.createElement('div');d.className=c;if(h)d.innerHTML=h;return d;}
  function build(sec){
    if(sec.__bd)return;var grid=sec.querySelector('.document-builder-grid');if(!grid)return;
    var inp=grid.querySelector('.document-input-pane'),out=grid.querySelector('.document-output-pane');if(!inp||!out)return;
    sec.__bd=1;grid.classList.add('bd-grid');
    var kids=[].slice.call(inp.children);
    var gen=kids.filter(function(k){return /generate-bar/.test(k.className)})[0];
    var tabsI=kids.findIndex(function(k){return /input-mode-tabs/.test(k.className)});
    var panels=kids.filter(function(k){return /cv-mode-panel/.test(k.className)});
    var lastPanel=panels.length?kids.indexOf(panels[panels.length-1]):tabsI;
    var g1=kids.slice(0,tabsI<0?1:tabsI).filter(function(k){return k.tagName!=='INPUT'});
    var g2=tabsI<0?[]:kids.slice(tabsI,lastPanel+1);
    var g3=kids.slice(lastPanel+1).filter(function(k){return k!==gen&&k.tagName!=='INPUT'});
    var steps=[g1,g2,g3,gen?[gen]:[]];
    var picker=sec.querySelector('[class*=-type-picker],[class*=type-picker]');
    var wrap=mk('bd-steps');var panesEl=mk('bd-panes');
    var bar=mk('bd-bar');
    steps.forEach(function(g,i){
      var p=mk('bd-step'+(i===0?' is-on':''));p.dataset.i=i;
      if(i===0&&picker)p.appendChild(picker);
      g.forEach(function(k){p.appendChild(k);});
      panesEl.appendChild(p);
      var b=document.createElement('button');b.type='button';b.className='bd-chip'+(i===0?' is-on':'');b.dataset.i=i;
      b.innerHTML='<i>'+(i+1)+'</i><span>'+NAMES[i]+'</span>';bar.appendChild(b);
    });
    var nav=mk('bd-nav','<button type="button" class="bd-prev">السابق</button><button type="button" class="bd-next">التالي ←</button>');
    wrap.appendChild(bar);wrap.appendChild(panesEl);wrap.appendChild(nav);
    inp.insertBefore(wrap,inp.firstChild);
    var cur=0;
    function go(i){cur=Math.max(0,Math.min(3,i));
      panesEl.querySelectorAll('.bd-step').forEach(function(p){p.classList.toggle('is-on',+p.dataset.i===cur);});
      bar.querySelectorAll('.bd-chip').forEach(function(c){var n=+c.dataset.i;c.classList.toggle('is-on',n===cur);c.classList.toggle('is-done',n<cur);});
      nav.querySelector('.bd-prev').style.visibility=cur?'visible':'hidden';
      nav.querySelector('.bd-next').style.display=cur===3?'none':'';}
    bar.addEventListener('click',function(e){var c=e.target.closest('.bd-chip');if(c)go(+c.dataset.i);});
    nav.addEventListener('click',function(e){if(e.target.closest('.bd-next'))go(cur+1);if(e.target.closest('.bd-prev'))go(cur-1);});
    go(0);
    var h=mk('bd-paper-head','<span>معاينة حيّة</span><small>تظهر هنا النتيجة أثناء الإنشاء</small>');out.insertBefore(h,out.firstChild);
  }
  function all(){['cv','motivation','recommendation'].forEach(function(id){var s=document.getElementById(id);if(s)build(s);});}
  var prev=window.minhatiOnPage;window.minhatiOnPage=function(id){if(prev)try{prev(id)}catch(_){}setTimeout(all,80);setTimeout(all,1000);};
  document.addEventListener('DOMContentLoaded',function(){setTimeout(all,1500);setTimeout(all,4000);});
})();
