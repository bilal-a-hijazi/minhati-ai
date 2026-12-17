(function(){
  var STAGES=[['Found','اكتشفتها'],['Verified','تحققت'],['In Progress','أجهّز'],['Waiting for Others','بانتظار غيري'],['Submitted','قدّمت'],['Result Out','النتيجة']];
  function root(){return document.getElementById('command');}
  function go(k){var r=root();if(!r)return;
    r.querySelectorAll('.ap-pane').forEach(function(p){p.classList.toggle('is-on',p.dataset.ap===k);});
    r.querySelectorAll('.ap-nav-btn').forEach(function(b){b.classList.toggle('is-on',b.dataset.apGo===k);});}
  function track(){var r=root();if(!r)return;var t=r.querySelector('#apStageTrack'),s=r.querySelector('#appStage');if(!t||!s)return;
    var cur=STAGES.findIndex(function(x){return x[0]===s.value;});
    t.innerHTML=STAGES.map(function(x,i){return '<div class="ap-st '+(i<cur?'done':i===cur?'now':'')+'"><i></i>'+x[1]+'</div>';}).join('');}
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-ap-go]');if(b)go(b.dataset.apGo);});
  document.addEventListener('change',function(e){if(e.target&&e.target.id==='appStage')track();});
  function init(){var r=root();if(!r)return;if(!r.querySelector('.ap-pane.is-on'))go('file');track();}
  window.minhatiOnPage=(function(prev){return function(id){if(prev)try{prev(id)}catch(_){ }if(id==='command'){init();setTimeout(track,300);}};})(window.minhatiOnPage);
  setInterval(function(){if(root()&&root().classList.contains('active'))track();},1500);
  document.addEventListener('DOMContentLoaded',function(){setTimeout(init,600);});
})();
