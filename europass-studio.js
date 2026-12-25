/* ---------- Europass Studio 2.0: CEFR self-assessment & flexible sections ---------- */
(function installEuropassStudioV2() {
  const $id = id => document.getElementById(id);
  const tr = (ar,en) => currentUiLang === 'en' ? en : ar;
  const dims = [['listening','الاستماع','Listening'],['reading','القراءة','Reading'],['interaction','التفاعل الشفهي','Spoken interaction'],['production','الإنتاج الشفهي','Spoken production'],['writing','الكتابة','Writing']];
  let languageRows=0, customRows=0;
  function addLanguage() {
    const row=document.createElement('div'); row.className='euro-language-row';
    row.innerHTML='<div class="euro-language-top"><label>'+tr('اللغة','Language')+' <input class="euro-language-name" type="text" placeholder="'+tr('مثال: الإنجليزية','e.g. English')+'"></label><label class="euro-native-check"><input class="euro-native" type="checkbox"> '+tr('لغة أم','Mother tongue')+'</label><button type="button" class="euro-remove">'+tr('حذف','Remove')+'</button></div><div class="euro-cefr-grid">'+dims.map(d=>'<label>'+tr(d[1],d[2])+'<select data-cefr="'+d[0]+'"><option value="">'+tr('غير محدد','Not assessed')+'</option><option>A1</option><option>A2</option><option>B1</option><option>B2</option><option>C1</option><option>C2</option></select></label>').join('')+'</div>';
    row.querySelector('.euro-remove').addEventListener('click',()=>row.remove());
    $id('euroLanguageRows').appendChild(row); languageRows++;
  }
  function addCustom() {
    const row=document.createElement('div'); row.className='euro-custom-row';
    row.innerHTML='<div class="euro-custom-head"><input class="euro-custom-title" aria-label="عنوان القسم" maxlength="70" placeholder="'+tr('عنوان القسم، مثل العضويات والجوائز','Section title, e.g. Memberships & Awards')+'"><div class="euro-custom-actions"><button type="button" data-move="-1" aria-label="Move up">↑</button><button type="button" data-move="1" aria-label="Move down">↓</button><button type="button" data-remove>'+tr('حذف','Remove')+'</button></div></div><textarea class="euro-custom-content" aria-label="محتوى القسم" rows="3" placeholder="'+tr('أدخل المعلومات الحقيقية والتواريخ والأدوار والنتائج...','Enter factual details, dates, roles and outcomes...')+'"></textarea>';
    row.querySelector('[data-remove]').addEventListener('click',()=>row.remove());
    row.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{const p=row.parentElement,n=Number(b.dataset.move);if(n<0&&row.previousElementSibling)p.insertBefore(row,row.previousElementSibling);if(n>0&&row.nextElementSibling)p.insertBefore(row.nextElementSibling,row);}));
    $id('euroCustomRows').appendChild(row); customRows++;
  }
  function mount() {
    const dynamic=$id('cvDynamicFields'); if(!dynamic||$id('europassStudioV2')) return;
    const panel=document.createElement('section'); panel.id='europassStudioV2'; panel.className='europass-studio-panel';
    panel.hidden = $id('cvTemplate')?.value !== 'europass';
    panel.innerHTML='<div class="euro-panel-head"><div><span class="euro-eyebrow">EUROPASS PROFILE BUILDER</span><h3>'+tr('محرر Europass المتقدم','Advanced Europass editor')+'</h3><p>'+tr('أدخل تقييمك بنفسك. لن يستنتج النظام مستوى لغة لم تحدده.','Enter your own assessment. The system will never infer an unselected language level.')+'</p></div><span class="euro-mark">EU</span></div><div class="euro-subhead"><div><b>'+tr('تقييم اللغات وفق CEFR','CEFR language self-assessment')+'</b><small>'+tr('خمسة أبعاد مستقلة لكل لغة من A1 إلى C2','Five independent dimensions per language, A1–C2')+'</small></div><button type="button" class="euro-add" id="euroAddLanguage">+ '+tr('إضافة لغة','Add language')+'</button></div><div id="euroLanguageRows" class="euro-language-list"></div><div class="euro-guidance">'+tr('اختر المستوى الذي تستطيع إثباته فعليًا. اترك البعد فارغًا إذا لم تقيّمه بعد.','Choose only a level you can demonstrate. Leave a dimension blank if it has not been assessed.')+'</div><div class="euro-divider"></div><div class="euro-subhead"><div><b>'+tr('الأقسام الإضافية المخصصة','Custom CV sections')+'</b><small>'+tr('أضف أقسامًا مثل العضويات أو المؤتمرات أو المنشورات أو أي قسم مناسب.','Add memberships, conferences, publications, or another relevant section.')+'</small></div><button type="button" class="euro-add" id="euroAddSection">+ '+tr('إضافة قسم','Add section')+'</button></div><div id="euroCustomRows" class="euro-custom-list"></div><p class="euro-footnote">'+tr('ستدخل هذه البيانات ضمن طلب إنشاء السيرة وتدقيقها.','These details are included in CV generation and review.')+'</p>';
    const lang=dynamic.querySelector('[data-cv-field="languages"]'); if(lang)lang.insertAdjacentElement('afterend',panel);else dynamic.appendChild(panel);
    $id('euroAddLanguage').addEventListener('click',addLanguage); $id('euroAddSection').addEventListener('click',addCustom);
    addLanguage(); addCustom();
  }
  function collectLanguages() {
    return Array.from(document.querySelectorAll('#euroLanguageRows .euro-language-row')).map(row=>{
      const name=row.querySelector('.euro-language-name').value.trim(); if(!name)return '';
      if(row.querySelector('.euro-native').checked)return name+': '+tr('اللغة الأم','Mother tongue');
      const values=dims.map(d=>{const v=row.querySelector('[data-cefr="'+d[0]+'"]').value;return v?tr(d[1],d[2])+': '+v:'';}).filter(Boolean);
      return name+(values.length?' — '+values.join('؛ '):'');
    }).filter(Boolean).join('\n');
  }
  function collectCustom() {
    return Array.from(document.querySelectorAll('#euroCustomRows .euro-custom-row')).map(row=>({title:row.querySelector('.euro-custom-title').value.trim(),content:row.querySelector('.euro-custom-content').value.trim()})).filter(x=>x.title&&x.content);
  }
  const base=window.generateSingle;
  if(typeof base==='function') window.generateSingle=async function(kind) {
    if(kind!=='cv'||$id('cvTemplate')?.value!=='europass')return base.apply(this,arguments);
    const lf=$id('cvLanguages'),ef=$id('cvExtraInfo'),oldL=lf.value,oldE=ef.value;
    const languages=collectLanguages(),custom=collectCustom();
    window.__MINHATI_EUROPASS_CUSTOM_HEADINGS=custom.map(x=>x.title.toUpperCase());
    if(languages)lf.value=[oldL,languages].filter(Boolean).join('\n');
    if(custom.length)ef.value=[oldE,tr('أقسام إضافية مخصصة:','Custom sections:'),...custom.map(x=>x.title.toUpperCase()+'\n'+x.content)].filter(Boolean).join('\n\n');
    try{return await base.apply(this,arguments);}finally{lf.value=oldL;ef.value=oldE;}
  };
  try{mount();}catch(e){console.warn('Europass editor initialization:',e);}
})();
