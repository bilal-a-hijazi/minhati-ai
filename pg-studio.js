/* استوديو الصفحات: يحوّل أقسام الصفحة إلى شريط جانبي + مساحة عمل (بدون حذف أي عنصر) */
(function(){
  var SKIP={};
  var PAGES={matches:1,interview:1,presentation:1,profile:1,assistant:1,sources:1};
  var ICONS=['sparkles','file-text','target','layers','list-checks','pen','shield','calendar'];
  function ico(n){return '<svg aria-hidden="true" class="icon icon-sm"><use href="#ico-'+n+'"></use></svg>';}
  var LABELS={profile:['بياناتي الأكاديمية','خطة تحسين ملفي']};
  function title(b){var h=b.querySelector('h2,h3,h4');var t=h?h.textContent.replace(/\s+/g,' ').trim():'';return t.length>34?t.slice(0,32)+'…':t||'القسم';}
  function build(sec){
    if(sec.__st||SKIP[sec.id])return;
    var blocks=[].filter.call(sec.children,function(c){return /(^|\s)(card|cmd-moved)(\s|$)/.test(c.className)&&!/q-panel/.test(c.className);});
    if(blocks.length>=2){
      sec.__st=1;
      var shell=document.createElement('div');shell.className='st-shell'+(blocks.length<=3?' st-inline':'');
      var rail=document.createElement('nav');rail.className='st-rail';rail.setAttribute('aria-label','أقسام الصفحة');
      var stage=document.createElement('div');stage.className='st-stage';
      blocks[0].parentNode.insertBefore(shell,blocks[0]);
      shell.appendChild(rail);shell.appendChild(stage);
      blocks.forEach(function(b,i){
        b.classList.add('st-pane');var kk=b.querySelector('.section-kicker');if(kk&&kk.firstChild&&kk.firstChild.nodeType===3)kk.firstChild.nodeValue=kk.firstChild.nodeValue.replace(/^\s*\d+\s*\/\s*/,'');if(i===0)b.classList.add('is-on');b.dataset.stI=i;stage.appendChild(b);
        var btn=document.createElement('button');btn.type='button';btn.className='st-tab'+(i===0?' is-on':'');btn.dataset.stGo=i;
        btn.innerHTML='<span class="st-n">'+(i+1)+'</span><span class="st-t">'+((LABELS[sec.id]&&LABELS[sec.id][i])||title(b))+'</span>';
        rail.appendChild(btn);
      });
      rail.addEventListener('click',function(e){var t=e.target.closest('.st-tab');if(!t)return;var i=t.dataset.stGo;
        rail.querySelectorAll('.st-tab').forEach(function(x){x.classList.toggle('is-on',x===t);});
        stage.querySelectorAll(':scope > .st-pane').forEach(function(p){p.classList.toggle('is-on',p.dataset.stI===i);});
        if(window.innerWidth<900)shell.scrollIntoView({behavior:'smooth',block:'start'});});
    }else if(blocks.length===1){
      sec.__st=1;var card=blocks[0];card.classList.add('st-doc');
      var hs=[].filter.call(card.querySelectorAll('h3'),function(h){return h.textContent.trim().length>1&&!h.closest('details,.cmd-tool-card,[hidden]');}).slice(0,10);
      if(hs.length>=3){
        var j=document.createElement('nav');j.className='st-jump';
        hs.forEach(function(h,i){h.id=h.id||('stH_'+sec.id+'_'+i);var a=document.createElement('button');a.type='button';a.className='st-j';a.textContent=h.textContent.replace(/\s+/g,' ').trim().slice(0,30);a.onclick=function(){h.scrollIntoView({behavior:'smooth',block:'start'});};j.appendChild(a);});
        card.parentNode.insertBefore(j,card);
      }
    }
  }
  function all(){Object.keys(PAGES).forEach(function(id){var s=document.getElementById(id);if(s)build(s);});}
  var n=0,iv=setInterval(function(){all();if(++n>40)clearInterval(iv);},1000);
})();

