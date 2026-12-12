var currentUiLang = 'ar';
/* ==========================================================================
   Minhati AI — Core Application Logic
   ========================================================================== */
const LIBRARY_URLS = {
  mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js',
  pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  docx: 'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js'
};
const libraryLoads = Object.create(null);
function loadExternalLibrary(name) {
  const urls = LIBRARY_URLS;
  const globals = { mammoth: 'mammoth', pdfjs: 'pdfjsLib', docx: 'docx' };
  if (!urls[name] || !globals[name]) return Promise.reject(new Error('مكتبة غير معروفة.'));
  if (window[globals[name]]) return Promise.resolve(window[globals[name]]);
  if (!libraryLoads[name]) {
    libraryLoads[name] = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = urls[name];
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => {
        const lib = window[globals[name]];
        if (!lib) { delete libraryLoads[name]; reject(new Error('تعذر تهيئة المكتبة المطلوبة.')); return; }
        if (name === 'pdfjs') lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve(lib);
      };
      script.onerror = () => { delete libraryLoads[name]; reject(new Error('تعذر تحميل المكتبة. تحقق من اتصال الإنترنت ثم أعد المحاولة.')); };
      document.head.appendChild(script);
    });
  }
  return libraryLoads[name];
}

const $ = id => document.getElementById(id);
const svgIcon = (name, cls = 'icon-sm') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;
const DEFAULT_WORKER = 'https://minhati-ai-worker-v2.bilal00un.workers.dev';
const MAX_AI_REQUEST_CHARS = 22000;
const MAX_AUDIT_REQUEST_CHARS = 22000;
const OPP_STORE_KEY = 'minhati_opportunities_v1';
const CHECKLIST_STORE_KEY = 'minhati_checklists_v1';

const fields = ['nationality','residence','origin','studyStage','level','currentQualification','currentQualificationMaster','institution','majorCurrent','studyYear','credits','researchArea','researchTitle','grade','cohort','gradyear','gradyearMaster','branch','bachelorStatus','jobTitle','experienceLevel','experienceYears','skills','linkedin','portfolio','major1','majors','english','test','sat','funding','intake','prep','certificateNote','extra'];
const docsList = ['جواز سفر أو وثيقة سفر سارية','شهادة الثانوية العامة','كشف علامات الثانوية','السيرة الذاتية الأكاديمية','رسالة الدافع','رسائل التوصية (إذا طُلبت)','إثبات اللغة أو طلب الإعفاء','إثباتات المشاريع والإنجازات'];
const PROFILE_FIELDS = new Set(fields);
const FILE_FIELDS = new Set(['motFile','cvFile','recFile']);

let latestResults = [];
let aiConnectionVerified = false;
let editingOpportunityId = null;
let minhatiChatHistory = [];
let minhatiChatBusy = false;

/* ---------- Global Country Picker ---------- */
const MINHATI_COUNTRIES = [
'أفغانستان','ألبانيا','الجزائر','أندورا','أنغولا','أنتيغوا وباربودا','الأرجنتين','أرمينيا','أستراليا','النمسا','أذربيجان','الباهاما','البحرين','بنغلاديش','باربادوس','بيلاروس','بلجيكا','بليز','بنين','بوتان','بوليفيا','البوسنة والهرسك','بوتسوانا','البرازيل','بروناي','بلغاريا','بوركينا فاسو','بوروندي','الرأس الأخضر','كمبوديا','الكاميرون','كندا','جمهورية أفريقيا الوسطى','تشاد','تشيلي','الصين','كولومبيا','جزر القمر','الكونغو','جمهورية الكونغو الديمقراطية','ساحل العاج','كوستاريكا','كرواتيا','كوبا','قبرص','التشيك','الدنمارك','جيبوتي','دومينيكا','جمهورية الدومينيكان','الإكوادور','مصر','السلفادور','غينيا الاستوائية','إريتريا','إستونيا','إسواتيني','إثيوبيا','فيجي','فنلندا','فرنسا','الغابون','غامبيا','جورجيا','ألمانيا','غانا','اليونان','غرينادا','غواتيمالا','غينيا','غينيا بيساو','غيانا','هايتي','هندوراس','المجر','آيسلندا','الهند','إندونيسيا','إيران','العراق','أيرلندا','إيطاليا','جامايكا','اليابان','الأردن','كازاخستان','كينيا','كيريباتي','الكويت','قرغيزستان','لاوس','لاتفيا','لبنان','ليسوتو','ليبيريا','ليبيا','ليختنشتاين','ليتوانيا','لوكسمبورغ','مدغشقر','ملاوي','ماليزيا','المالديف','مالي','مالطا','جزر مارشال','موريتانيا','موريشيوس','المكسيك','ميكرونيزيا','مولدوفا','موناكو','منغوليا','الجبل الأسود','المغرب','موزمبيق','ميانمار','ناميبيا','ناورو','نيبال','هولندا','نيوزيلندا','نيكاراغوا','النيجر','نيجيريا','كوريا الشمالية','مقدونيا الشمالية','النرويج','عُمان','باكستان','بالاو','فلسطين','بنما','بابوا غينيا الجديدة','باراغواي','بيرو','الفلبين','بولندا','البرتغال','قطر','رومانيا','روسيا','رواندا','سانت كيتس ونيفيس','سانت لوسيا','سانت فنسنت والغرينادين','ساموا','سان مارينو','ساو تومي وبرينسيب','السعودية','السنغال','صربيا','سيشل','سيراليون','سنغافورة','سلوفاكيا','سلوفينيا','جزر سليمان','الصومال','جنوب أفريقيا','كوريا الجنوبية','جنوب السودان','إسبانيا','سريلانكا','السودان','سورينام','السويد','سويسرا','سوريا','طاجيكستان','تنزانيا','تايلاند','تيمور الشرقية','توغو','تونغا','ترينيداد وتوباغو','تونس','تركيا','تركمانستان','توفالو','أوغندا','أوكرانيا','الإمارات العربية المتحدة','المملكة المتحدة','الولايات المتحدة','أوروغواي','أوزبكستان','فانواتو','الفاتيكان','فنزويلا','فيتنام','اليمن','زامبيا','زيمبابوي','تايوان','كوسوفو'
].sort((a,b)=>a.localeCompare(b,'ar'));
// أسماء الجنسيات بصيغة الصفة فقط، دون تكرار اسم الدولة بجانبها.
const MINHATI_DEMONYMS = {
'أفغانستان':'أفغاني','ألبانيا':'ألباني','الجزائر':'جزائري','أندورا':'أندوري','أنغولا':'أنغولي','أنتيغوا وباربودا':'أنتيغوي','الأرجنتين':'أرجنتيني','أرمينيا':'أرميني','أستراليا':'أسترالي','النمسا':'نمساوي','أذربيجان':'أذربيجاني','الباهاما':'باهامي','البحرين':'بحريني','بنغلاديش':'بنغلاديشي','باربادوس':'باربادوسي','بيلاروس':'بيلاروسي','بلجيكا':'بلجيكي','بليز':'بليزي','بنين':'بنيني','بوتان':'بوتاني','بوليفيا':'بوليفي','البوسنة والهرسك':'بوسني','بوتسوانا':'بوتسواني','البرازيل':'برازيلي','بروناي':'بروناوي','بلغاريا':'بلغاري','بوركينا فاسو':'بوركيني','بوروندي':'بوروندي','الرأس الأخضر':'رأس أخضري','كمبوديا':'كمبودي','الكاميرون':'كاميروني','كندا':'كندي','جمهورية أفريقيا الوسطى':'أفريقي أوسطي','تشاد':'تشادي','تشيلي':'تشيلي','الصين':'صيني','كولومبيا':'كولومبي','جزر القمر':'قمري','الكونغو':'كونغولي','جمهورية الكونغو الديمقراطية':'كونغولي','ساحل العاج':'إيفواري','كوستاريكا':'كوستاريكي','كرواتيا':'كرواتي','كوبا':'كوبي','قبرص':'قبرصي','التشيك':'تشيكي','الدنمارك':'دنماركي','جيبوتي':'جيبوتي','دومينيكا':'دومينيكي','جمهورية الدومينيكان':'دومينيكاني','الإكوادور':'إكوادوري','مصر':'مصري','السلفادور':'سلفادوري','غينيا الاستوائية':'غيني استوائي','إريتريا':'إريتري','إستونيا':'إستوني','إسواتيني':'إسواتيني','إثيوبيا':'إثيوبي','فيجي':'فيجي','فنلندا':'فنلندي','فرنسا':'فرنسي','الغابون':'غابوني','غامبيا':'غامبي','جورجيا':'جورجي','ألمانيا':'ألماني','غانا':'غاني','اليونان':'يوناني','غرينادا':'غرينادي','غواتيمالا':'غواتيمالي','غينيا':'غيني','غينيا بيساو':'غيني بيساوي','غيانا':'غياني','هايتي':'هايتي','هندوراس':'هندوراسي','المجر':'مجري','آيسلندا':'آيسلندي','الهند':'هندي','إندونيسيا':'إندونيسي','إيران':'إيراني','العراق':'عراقي','أيرلندا':'أيرلندي','إيطاليا':'إيطالي','جامايكا':'جامايكي','اليابان':'ياباني','الأردن':'أردني','كازاخستان':'كازاخستاني','كينيا':'كيني','كيريباتي':'كيريباتي','الكويت':'كويتي','قرغيزستان':'قرغيزستاني','لاوس':'لاوسي','لاتفيا':'لاتفي','لبنان':'لبناني','ليسوتو':'ليسوتي','ليبيريا':'ليبيري','ليبيا':'ليبي','ليختنشتاين':'ليختنشتايني','ليتوانيا':'ليتواني','لوكسمبورغ':'لوكسمبورغي','مدغشقر':'مدغشقري','ملاوي':'ملاوي','ماليزيا':'ماليزي','المالديف':'مالديفي','مالي':'مالي','مالطا':'مالطي','جزر مارشال':'مارشالي','موريتانيا':'موريتاني','موريشيوس':'موريشيوسي','المكسيك':'مكسيكي','ميكرونيزيا':'ميكرونيزي','مولدوفا':'مولدوفي','موناكو':'موناكي','منغوليا':'منغولي','الجبل الأسود':'مونتينيغري','المغرب':'مغربي','موزمبيق':'موزمبيقي','ميانمار':'ميانماري','ناميبيا':'ناميبي','ناورو':'ناوروي','نيبال':'نيبالي','هولندا':'هولندي','نيوزيلندا':'نيوزيلندي','نيكاراغوا':'نيكاراغوي','النيجر':'نيجري','نيجيريا':'نيجيري','كوريا الشمالية':'كوري شمالي','مقدونيا الشمالية':'مقدوني شمالي','النرويج':'نرويجي','عُمان':'عُماني','باكستان':'باكستاني','بالاو':'بالاوي','فلسطين':'فلسطيني','بنما':'بنمي','بابوا غينيا الجديدة':'بابوي','باراغواي':'باراغواياني','بيرو':'بيروفي','الفلبين':'فلبيني','بولندا':'بولندي','البرتغال':'برتغالي','قطر':'قطري','رومانيا':'روماني','روسيا':'روسي','رواندا':'رواندي','سانت كيتس ونيفيس':'كيتسي','سانت لوسيا':'لوسي','سانت فنسنت والغرينادين':'فنسنتي','ساموا':'ساموي','سان مارينو':'سان ماريني','ساو تومي وبرينسيب':'ساوتومي','السعودية':'سعودي','السنغال':'سنغالي','صربيا':'صربي','سيشل':'سيشلي','سيراليون':'سيراليوني','سنغافورة':'سنغافوري','سلوفاكيا':'سلوفاكي','سلوفينيا':'سلوفيني','جزر سليمان':'سليماني','الصومال':'صومالي','جنوب أفريقيا':'جنوب أفريقي','كوريا الجنوبية':'كوري جنوبي','جنوب السودان':'جنوب سوداني','إسبانيا':'إسباني','سريلانكا':'سريلانكي','السودان':'سوداني','سورينام':'سورينامي','السويد':'سويدي','سويسرا':'سويسري','سوريا':'سوري','طاجيكستان':'طاجيكي','تنزانيا':'تنزاني','تايلاند':'تايلندي','تيمور الشرقية':'تيموري شرقي','توغو':'توغولي','تونغا':'تونغي','ترينيداد وتوباغو':'ترينيدادي','تونس':'تونسي','تركيا':'تركي','تركمانستان':'تركماني','توفالو':'توفالي','أوغندا':'أوغندي','أوكرانيا':'أوكراني','الإمارات العربية المتحدة':'إماراتي','المملكة المتحدة':'بريطاني','الولايات المتحدة':'أمريكي','أوروغواي':'أوروغواياني','أوزبكستان':'أوزبكي','فانواتو':'فانواتي','الفاتيكان':'فاتيكاني','فنزويلا':'فنزويلي','فيتنام':'فيتنامي','اليمن':'يمني','زامبيا':'زامبي','زيمبابوي':'زيمبابوي','تايوان':'تايواني','كوسوفو':'كوسوفي'
};
function getNationalityLabel(countryName) { return MINHATI_DEMONYMS[countryName] || countryName; }
// مرادفات شائعة لأسماء الدول: البحث بها يعرض الاسم الرسمي الموحد في نتيجة واحدة.
const MINHATI_COUNTRY_ALIASES = {
  'الولايات المتحدة':['أمريكا','الولايات','الولايات المتحدة الأمريكية','امريكا','USA','US'],
  'المملكة المتحدة':['بريطانيا','إنجلترا','انجلترا','UK','بريطانيا العظمى'],
  'أذربيجان':['اذربيجان','أذربيجاني','اذربيجاني'],
  'الإمارات العربية المتحدة':['الإمارات','الامارات','الإمارات العربية','امارات'],
  'كوريا الجنوبية':['كوريا','كوريا الجنوبيه'],
  'جمهورية الكونغو الديمقراطية':['الكونغو الديمقراطية'],
  'جمهورية الدومينيكان':['الدومينيكان'],
  'هولندا':['الأراضي المنخفضة','نيذرلاندز'],
  'الرأس الأخضر':['كابو فيردي'],
  'ميانمار':['بورما'],
  'ساحل العاج':['كوت ديفوار','كوت ديفوار'],
  'فلسطين':['دولة فلسطين']
};
function normalizeCountrySearch(value) {
  return String(value || '').toLocaleLowerCase('ar')
    .replace(/[أإآٱ]/g, 'ا').replace(/[ىي]/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْـ]/g, '').replace(/[.,،]/g, ' ').replace(/\s+/g, ' ').trim();
}
const MINHATI_COUNTRIES_EN = {"أفغانستان": ["Afghanistan", "Afghan"], "ألبانيا": ["Albania", "Albanian"], "الجزائر": ["Algeria", "Algerian"], "أندورا": ["Andorra", "Andorran"], "أنغولا": ["Angola", "Angolan"], "أنتيغوا وباربودا": ["Antigua and Barbuda", "Antiguan"], "الأرجنتين": ["Argentina", "Argentine"], "أرمينيا": ["Armenia", "Armenian"], "أستراليا": ["Australia", "Australian"], "النمسا": ["Austria", "Austrian"], "أذربيجان": ["Azerbaijan", "Azerbaijani"], "الباهاما": ["Bahamas", "Bahamian"], "البحرين": ["Bahrain", "Bahraini"], "بنغلاديش": ["Bangladesh", "Bangladeshi"], "باربادوس": ["Barbados", "Barbadian"], "بيلاروس": ["Belarus", "Belarusian"], "بلجيكا": ["Belgium", "Belgian"], "بليز": ["Belize", "Belizean"], "بنين": ["Benin", "Beninese"], "بوتان": ["Bhutan", "Bhutanese"], "بوليفيا": ["Bolivia", "Bolivian"], "البوسنة والهرسك": ["Bosnia and Herzegovina", "Bosnian"], "بوتسوانا": ["Botswana", "Motswana"], "البرازيل": ["Brazil", "Brazilian"], "بروناي": ["Brunei", "Bruneian"], "بلغاريا": ["Bulgaria", "Bulgarian"], "بوركينا فاسو": ["Burkina Faso", "Burkinabe"], "بوروندي": ["Burundi", "Burundian"], "الرأس الأخضر": ["Cabo Verde", "Cape Verdean"], "كمبوديا": ["Cambodia", "Cambodian"], "الكاميرون": ["Cameroon", "Cameroonian"], "كندا": ["Canada", "Canadian"], "جمهورية أفريقيا الوسطى": ["Central African Republic", "Central African"], "تشاد": ["Chad", "Chadian"], "تشيلي": ["Chile", "Chilean"], "الصين": ["China", "Chinese"], "كولومبيا": ["Colombia", "Colombian"], "جزر القمر": ["Comoros", "Comoran"], "الكونغو": ["Congo", "Congolese"], "جمهورية الكونغو الديمقراطية": ["Democratic Republic of the Congo", "Congolese (DRC)"], "ساحل العاج": ["Cote d'Ivoire", "Ivorian"], "كوستاريكا": ["Costa Rica", "Costa Rican"], "كرواتيا": ["Croatia", "Croatian"], "كوبا": ["Cuba", "Cuban"], "قبرص": ["Cyprus", "Cypriot"], "التشيك": ["Czech Republic", "Czech"], "الدنمارك": ["Denmark", "Danish"], "جيبوتي": ["Djibouti", "Djiboutian"], "دومينيكا": ["Dominica", "Dominican"], "جمهورية الدومينيكان": ["Dominican Republic", "Dominican"], "الإكوادور": ["Ecuador", "Ecuadorian"], "مصر": ["Egypt", "Egyptian"], "السلفادور": ["El Salvador", "Salvadoran"], "غينيا الاستوائية": ["Equatorial Guinea", "Equatorial Guinean"], "إريتريا": ["Eritrea", "Eritrean"], "إستونيا": ["Estonia", "Estonian"], "إسواتيني": ["Eswatini", "Swazi"], "إثيوبيا": ["Ethiopia", "Ethiopian"], "فيجي": ["Fiji", "Fijian"], "فنلندا": ["Finland", "Finnish"], "فرنسا": ["France", "French"], "الغابون": ["Gabon", "Gabonese"], "غامبيا": ["Gambia", "Gambian"], "جورجيا": ["Georgia", "Georgian"], "ألمانيا": ["Germany", "German"], "غانا": ["Ghana", "Ghanaian"], "اليونان": ["Greece", "Greek"], "غرينادا": ["Grenada", "Grenadian"], "غواتيمالا": ["Guatemala", "Guatemalan"], "غينيا": ["Guinea", "Guinean"], "غينيا بيساو": ["Guinea-Bissau", "Bissau-Guinean"], "غيانا": ["Guyana", "Guyanese"], "هايتي": ["Haiti", "Haitian"], "هندوراس": ["Honduras", "Honduran"], "المجر": ["Hungary", "Hungarian"], "آيسلندا": ["Iceland", "Icelandic"], "الهند": ["India", "Indian"], "إندونيسيا": ["Indonesia", "Indonesian"], "إيران": ["Iran", "Iranian"], "العراق": ["Iraq", "Iraqi"], "أيرلندا": ["Ireland", "Irish"], "إيطاليا": ["Italy", "Italian"], "جامايكا": ["Jamaica", "Jamaican"], "اليابان": ["Japan", "Japanese"], "الأردن": ["Jordan", "Jordanian"], "كازاخستان": ["Kazakhstan", "Kazakh"], "كينيا": ["Kenya", "Kenyan"], "كيريباتي": ["Kiribati", "I-Kiribati"], "الكويت": ["Kuwait", "Kuwaiti"], "قرغيزستان": ["Kyrgyzstan", "Kyrgyz"], "لاوس": ["Laos", "Lao"], "لاتفيا": ["Latvia", "Latvian"], "لبنان": ["Lebanon", "Lebanese"], "ليسوتو": ["Lesotho", "Mosotho"], "ليبيريا": ["Liberia", "Liberian"], "ليبيا": ["Libya", "Libyan"], "ليختنشتاين": ["Liechtenstein", "Liechtensteiner"], "ليتوانيا": ["Lithuania", "Lithuanian"], "لوكسمبورغ": ["Luxembourg", "Luxembourgish"], "مدغشقر": ["Madagascar", "Malagasy"], "ملاوي": ["Malawi", "Malawian"], "ماليزيا": ["Malaysia", "Malaysian"], "المالديف": ["Maldives", "Maldivian"], "مالي": ["Mali", "Malian"], "مالطا": ["Malta", "Maltese"], "جزر مارشال": ["Marshall Islands", "Marshallese"], "موريتانيا": ["Mauritania", "Mauritanian"], "موريشيوس": ["Mauritius", "Mauritian"], "المكسيك": ["Mexico", "Mexican"], "ميكرونيزيا": ["Micronesia", "Micronesian"], "مولدوفا": ["Moldova", "Moldovan"], "موناكو": ["Monaco", "Monegasque"], "منغوليا": ["Mongolia", "Mongolian"], "الجبل الأسود": ["Montenegro", "Montenegrin"], "المغرب": ["Morocco", "Moroccan"], "موزمبيق": ["Mozambique", "Mozambican"], "ميانمار": ["Myanmar", "Burmese"], "ناميبيا": ["Namibia", "Namibian"], "ناورو": ["Nauru", "Nauruan"], "نيبال": ["Nepal", "Nepalese"], "هولندا": ["Netherlands", "Dutch"], "نيوزيلندا": ["New Zealand", "New Zealander"], "نيكاراغوا": ["Nicaragua", "Nicaraguan"], "النيجر": ["Niger", "Nigerien"], "نيجيريا": ["Nigeria", "Nigerian"], "كوريا الشمالية": ["North Korea", "North Korean"], "مقدونيا الشمالية": ["North Macedonia", "Macedonian"], "النرويج": ["Norway", "Norwegian"], "عُمان": ["Oman", "Omani"], "باكستان": ["Pakistan", "Pakistani"], "بالاو": ["Palau", "Palauan"], "فلسطين": ["Palestine", "Palestinian"], "بنما": ["Panama", "Panamanian"], "بابوا غينيا الجديدة": ["Papua New Guinea", "Papua New Guinean"], "باراغواي": ["Paraguay", "Paraguayan"], "بيرو": ["Peru", "Peruvian"], "الفلبين": ["Philippines", "Filipino"], "بولندا": ["Poland", "Polish"], "البرتغال": ["Portugal", "Portuguese"], "قطر": ["Qatar", "Qatari"], "رومانيا": ["Romania", "Romanian"], "روسيا": ["Russia", "Russian"], "رواندا": ["Rwanda", "Rwandan"], "سانت كيتس ونيفيس": ["Saint Kitts and Nevis", "Kittitian"], "سانت لوسيا": ["Saint Lucia", "Saint Lucian"], "سانت فنسنت والغرينادين": ["Saint Vincent and the Grenadines", "Vincentian"], "ساموا": ["Samoa", "Samoan"], "سان مارينو": ["San Marino", "Sammarinese"], "ساو تومي وبرينسيب": ["Sao Tome and Principe", "Sao Tomean"], "السعودية": ["Saudi Arabia", "Saudi"], "السنغال": ["Senegal", "Senegalese"], "صربيا": ["Serbia", "Serbian"], "سيشل": ["Seychelles", "Seychellois"], "سيراليون": ["Sierra Leone", "Sierra Leonean"], "سنغافورة": ["Singapore", "Singaporean"], "سلوفاكيا": ["Slovakia", "Slovak"], "سلوفينيا": ["Slovenia", "Slovenian"], "جزر سليمان": ["Solomon Islands", "Solomon Islander"], "الصومال": ["Somalia", "Somali"], "جنوب أفريقيا": ["South Africa", "South African"], "كوريا الجنوبية": ["South Korea", "South Korean"], "جنوب السودان": ["South Sudan", "South Sudanese"], "إسبانيا": ["Spain", "Spanish"], "سريلانكا": ["Sri Lanka", "Sri Lankan"], "السودان": ["Sudan", "Sudanese"], "سورينام": ["Suriname", "Surinamese"], "السويد": ["Sweden", "Swedish"], "سويسرا": ["Switzerland", "Swiss"], "سوريا": ["Syria", "Syrian"], "طاجيكستان": ["Tajikistan", "Tajik"], "تنزانيا": ["Tanzania", "Tanzanian"], "تايلاند": ["Thailand", "Thai"], "تيمور الشرقية": ["Timor-Leste", "Timorese"], "توغو": ["Togo", "Togolese"], "تونغا": ["Tonga", "Tongan"], "ترينيداد وتوباغو": ["Trinidad and Tobago", "Trinidadian"], "تونس": ["Tunisia", "Tunisian"], "تركيا": ["Turkey", "Turkish"], "تركمانستان": ["Turkmenistan", "Turkmen"], "توفالو": ["Tuvalu", "Tuvaluan"], "أوغندا": ["Uganda", "Ugandan"], "أوكرانيا": ["Ukraine", "Ukrainian"], "الإمارات العربية المتحدة": ["United Arab Emirates", "Emirati"], "المملكة المتحدة": ["United Kingdom", "British"], "الولايات المتحدة": ["United States", "American"], "أوروغواي": ["Uruguay", "Uruguayan"], "أوزبكستان": ["Uzbekistan", "Uzbek"], "فانواتو": ["Vanuatu", "Ni-Vanuatu"], "الفاتيكان": ["Vatican City", "Vatican"], "فنزويلا": ["Venezuela", "Venezuelan"], "فيتنام": ["Vietnam", "Vietnamese"], "اليمن": ["Yemen", "Yemeni"], "زامبيا": ["Zambia", "Zambian"], "زيمبابوي": ["Zimbabwe", "Zimbabwean"], "تايوان": ["Taiwan", "Taiwanese"], "كوسوفو": ["Kosovo", "Kosovar"]};
function renderCountryMenu(inputId) {
  const input = $(inputId), menu = $(inputId + 'Options');
  if (!input || !menu) return;
  const isNationality = inputId === 'applicantNationality';
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const q = normalizeCountrySearch(input.value);
  const options = MINHATI_COUNTRIES.map(country => {
    const enPair = MINHATI_COUNTRIES_EN[country] || [country, country];
    const value = isEn ? (isNationality ? enPair[1] : enPair[0]) : (isNationality ? getNationalityLabel(country) : country);
    return {
      country,
      value,
      searchTerms: [country, getNationalityLabel(country), enPair[0], enPair[1], ...(MINHATI_COUNTRY_ALIASES[country] || [])]
    };
  }).sort((a, b) => a.value.localeCompare(b.value, isEn ? 'en' : 'ar'));
  const starts = [], contains = [];
  options.forEach(item => {
    const terms = item.searchTerms.map(normalizeCountrySearch).filter(Boolean);
    if (!q || terms.some(term => term.startsWith(q))) starts.push(item);
    else if (terms.some(term => term.includes(q))) contains.push(item);
  });
  const matches = starts.concat(contains);
  const emptyText = isEn ? 'No matching results.' : 'لا توجد نتائج مطابقة.';
  menu.innerHTML = matches.length ? matches.map(item => `<button type="button" role="option" data-country="${esc(item.value)}">${esc(item.value)}</button>`).join('') : `<div class="country-empty">${emptyText}</div>`;
  menu.querySelectorAll('[data-country]').forEach(option => option.addEventListener('click', () => chooseCountry(inputId, option.dataset.country)));
}
function toggleCountryMenu(inputId) {
  const menu = $(inputId + 'Options'), button = menu?.parentElement?.querySelector('.country-toggle');
  if (!menu) return;
  const opening = !menu.classList.contains('open');
  document.querySelectorAll('.country-options.open').forEach(el => el.classList.remove('open'));
  document.querySelectorAll('.country-toggle[aria-expanded="true"]').forEach(el => el.setAttribute('aria-expanded','false'));
  if (opening) { renderCountryMenu(inputId); menu.classList.add('open'); button?.setAttribute('aria-expanded','true'); }
}
function chooseCountry(inputId, countryName) {
  const input = $(inputId); if (!input) return;
  input.value = countryName; input.dispatchEvent(new Event('input',{bubbles:true}));
  const menu = $(inputId + 'Options'); menu?.classList.remove('open');
  menu?.parentElement?.querySelector('.country-toggle')?.setAttribute('aria-expanded','false');
}
['applicantNationality','country'].forEach(id => {
  const input = $(id);
  if (input) {
    // افتح الاقتراحات تلقائيًا أثناء الكتابة، وحدّثها مع كل حرف دون الحاجة لضغط السهم.
    input.addEventListener('input', () => {
      const menu = $(id + 'Options');
      if (!menu) return;
      renderCountryMenu(id);
      menu.classList.add('open');
      menu.parentElement?.querySelector('.country-toggle')?.setAttribute('aria-expanded','true');
    });
    input.addEventListener('focus', () => {
      if (input.value.trim()) {
        renderCountryMenu(id);
        $(id + 'Options')?.classList.add('open');
        input.parentElement?.querySelector('.country-toggle')?.setAttribute('aria-expanded','true');
      }
    });
  }
});
document.addEventListener('click', event => {
  if (event.target.closest('.country-picker')) return;
  document.querySelectorAll('.country-options.open').forEach(el => el.classList.remove('open'));
  document.querySelectorAll('.country-toggle[aria-expanded="true"]').forEach(el => el.setAttribute('aria-expanded','false'));
});

/* ---------- Storage Helpers ---------- */
const get = (k, d = []) => {
  try {
    const raw = localStorage.getItem(k);
    return raw === null ? d : JSON.parse(raw);
  } catch (e) {
    console.warn('تعذر قراءة التخزين المحلي', k, e);
    return d;
  }
};
const put = (k, v) => {
  if (!accountUser) {
    throw new Error('لم يتم حفظ بياناتك لأنك لم تسجّل الدخول. سجّل الدخول لحفظ بياناتك ومزامنتها.');
  }
  try {
    const raw = JSON.stringify(v);
    if (localStorage.getItem(k) === raw) return true;
    localStorage.setItem(k, raw);
    if (localStorage.getItem(k) !== raw) throw new Error('لم يتم تأكيد الحفظ في المتصفح');
    // Every successful save of a cloud-supported field enters the sync queue.
    if (typeof accountMarkLocalChange === 'function') accountMarkLocalChange(k);
    return true;
  } catch (e) {
    console.error('تعذر الحفظ المحلي', k, e);
    throw new Error('تعذر حفظ البيانات. حاول مجدداً.');
  }
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// Encode untrusted values as JavaScript string literals, then HTML-escape for inline attributes.
function jsArg(value) { return esc(JSON.stringify(String(value ?? ''))); }
function safeUrl(raw) {
  try { const u = new URL(raw); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; }
}
function hostOf(raw) {
  try { return new URL(raw).hostname.replace(/^www\./, ''); } catch { return ''; }
}
function renderToastBanner(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2800);
}
function toast(msg) {
  if (typeof currentUiLang !== 'undefined' && currentUiLang === 'en' && typeof msg === 'string' && /[\u0600-\u06FF]/.test(msg)) {
    const cached = typeof getSessionEn === 'function' ? getSessionEn(msg) : null;
    if (cached) { renderToastBanner(cached); return; }
    const token = typeof trSessionId !== 'undefined' ? trSessionId : 0;
    if (typeof fetchLiveEnBatch === 'function') {
      fetchLiveEnBatch([msg], token).then(() => {
        if (currentUiLang === 'en' && token === trSessionId) {
          renderToastBanner(getSessionEn(msg) || msg);
        }
      });
      return;
    }
  }
  renderToastBanner(msg);
}

/* ---------- Custom Modal (Replaces confirm() & prompt()) ---------- */
function openModal({ title = 'تأكيد', message = '', isPrompt = false, placeholder = '' }) {
  return new Promise(resolve => {
    const modal = $('appModal'), inputWrap = $('modalInputWrap'), input = $('modalInput');
    $('modalTitle').textContent = title;
    $('modalMessage').textContent = message;
    inputWrap.style.display = isPrompt ? 'block' : 'none';
    if (isPrompt) { input.value = ''; input.placeholder = placeholder || ''; }
    modal.classList.add('open');
    if (isPrompt) setTimeout(() => input.focus(), 60);

    const cleanup = (val) => {
      modal.classList.remove('open');
      $('modalConfirm').onclick = null;
      $('modalCancel').onclick = null;
      input.onkeydown = null;
      resolve(val);
    };
    $('modalConfirm').onclick = () => cleanup(isPrompt ? input.value : true);
    $('modalCancel').onclick = () => cleanup(isPrompt ? null : false);
    if (isPrompt) {
      input.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); cleanup(input.value); }
        else if (e.key === 'Escape') { e.preventDefault(); cleanup(null); }
      };
    }
  });
}
function customConfirm(message, title = 'تأكيد الإجراء') {
  return openModal({ title, message, isPrompt: false });
}

/* ---------- Navigation & Theme (Unified) ---------- */
const SUBPAGE_PARENT_MAP = {
  journey: 'opportunities',
  command: 'opportunities',
};

function syncNavigationState(targetId) {
  const parentId = SUBPAGE_PARENT_MAP[targetId] || targetId;
  // Keep every navigation representation in sync (sidebar, shortcuts and mobile sheet).
  document.querySelectorAll('.sidebar [data-page], #mobileSheet [data-page]').forEach(b => {
    const isActive = b.dataset.page === parentId;
    b.classList.toggle('active', isActive);
    if (isActive) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('.workspace-subtabs [data-subtab]').forEach(b => {
    const isActive = b.dataset.subtab === targetId;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
  const mainMobileTabs = new Set(['dashboard', 'opportunities', 'search', 'profile']);
  document.querySelectorAll('.mobile-nav button').forEach(b => {
    const mp = b.dataset.mpage;
    if (mp) b.classList.toggle('active', mp === targetId);
    else if (b.id === 'mobileMoreBtn') b.classList.toggle('active', !mainMobileTabs.has(targetId));
  });
}

const MINHATI_PRIVATE_WORKSPACE_PAGES = new Set(['profile', 'documents']);
const MINHATI_PENDING_WORKSPACE_KEY = 'minhati_pending_private_workspace_v1';

function accountRestorePendingWorkspace() {
  if (!accountUser) return false;
  let target = '';
  try {
    target = sessionStorage.getItem(MINHATI_PENDING_WORKSPACE_KEY) || '';
    sessionStorage.removeItem(MINHATI_PENDING_WORKSPACE_KEY);
  } catch {}
  if (MINHATI_PRIVATE_WORKSPACE_PAGES.has(target)) {
    showPage(target, { instantScroll: true });
    return true;
  }
  return false;
}

function showPage(id, opts = {}) {
  const validIds = new Set(Array.from(document.querySelectorAll('.section[id]')).map(s => s.id));
  const requestedId = validIds.has(id) ? id : 'dashboard';
  // Public preview: allow visitors to inspect the workspace before signing in.
  // Editing, saving and profile-powered actions are gated separately.
  id = requestedId;
  const targetId = validIds.has(id) ? id : 'dashboard';
  try { sessionStorage.setItem('minhati_active_page_v1', targetId); } catch {}
  if (!opts.skipHash) {
    try {
      const nextHash = '#page=' + encodeURIComponent(targetId);
      if (window.location.hash !== nextHash) history.replaceState(null, '', nextHash);
    } catch {}
  }

  document.querySelectorAll('.section').forEach(s => s.classList.toggle('active', s.id === targetId));
  syncNavigationState(targetId);
  // Always refresh the visitor-preview lock when entering either workspace section.
  if ((targetId === 'profile' || targetId === 'documents') && typeof accountApplyWorkspaceAccess === 'function') {
    accountApplyWorkspaceAccess();
  }

  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const titleMap = isEn
    ? (typeof PAGE_TITLES_EN !== 'undefined' ? PAGE_TITLES_EN : null)
    : (typeof PAGE_TITLES_AR !== 'undefined' ? PAGE_TITLES_AR : null);
  const activeBtn = document.querySelector(`.sidebar .nav button[data-page="${SUBPAGE_PARENT_MAP[targetId] || targetId}"]`);
  const fallbackLabel = activeBtn?.querySelector('.nav-label')?.textContent?.trim() || targetId;
  const pageTitle = (titleMap && titleMap[targetId]) || fallbackLabel;
  if ($('topbarPageTitle')) $('topbarPageTitle').textContent = pageTitle;
  if (typeof updateTopbarBreadcrumb === 'function') updateTopbarBreadcrumb(pageTitle);

  if (targetId === 'dashboard') { renderDashboardDeadlines(); renderStats(); }
  else if (targetId === 'journey' && typeof renderJourney === 'function') renderJourney();
  else if (targetId === 'command' && typeof commandRefresh === 'function') commandRefresh();
  else if (targetId === 'search') {
    try {
      if (typeof renderSearchContextPreviews === 'function') renderSearchContextPreviews();
      if (typeof syncSearchModeTranslations === 'function') syncSearchModeTranslations();
    } catch {}
  } else if (targetId === 'matches' && typeof renderEligibilityProfileGate === 'function') {
    try { renderEligibilityProfileGate(); } catch {}
  }

  if (isEn && typeof translateSubtreeLive === 'function') {
    const sec = $(targetId);
    if (sec) translateSubtreeLive(sec, trSessionId);
  }

  if (!opts.silentScroll) {
    window.scrollTo({ top: 0, behavior: opts.instantScroll ? 'instant' : 'smooth' });
  }
}

function openDevelopmentFeature(pageId, targetId, qualityTabId) {
  // Bring the existing course tools into clear view without duplicating their IDs or storage.
  if (targetId === 'cvEvidenceGuide') {
    const guide = $('cvEvidenceGuide');
    const qualityPanel = $('q-cv');
    const emailBuilder = $('professionalEmailBuilder');
    if (guide && qualityPanel && emailBuilder && guide.parentElement !== qualityPanel) {
      emailBuilder.insertAdjacentElement('afterend', guide);
    }
  }
  showPage(pageId);
  if (qualityTabId && typeof showQualityTab === 'function') showQualityTab(qualityTabId);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const target = $(targetId);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
}

function getPersistedPageId() {
  try {
    const h = String(window.location.hash || '');
    const m = h.match(/^#page=([a-zA-Z0-9_-]+)$/);
    if (m && m[1]) return m[1];
  } catch {}
  try {
    const s = String(sessionStorage.getItem('minhati_active_page_v1') || '').trim();
    if (s) return s;
  } catch {}
  return '';
}
function toggleMobileSheet(open) {
  $('mobileSheet').classList.toggle('open', open);
  $('mobileSheetBackdrop').classList.toggle('open', open);
}
function mobileGo(id) {
  toggleMobileSheet(false);
  showPage(id);
}
function applyTheme(theme) {
  const dark = theme === 'dark';
  document.body.dataset.theme = dark ? 'dark' : 'light';
  const b = $('themeToggle');
  if (b) {
    const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
    const label = isEn ? (dark ? 'Light' : 'Dark') : (dark ? 'نهاري' : 'ليلي');
    b.innerHTML = `${svgIcon(dark ? 'sun' : 'moon')}<span>${label}</span>`;
    b.setAttribute('aria-pressed', dark ? 'true' : 'false');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', dark ? '#090D16' : '#0F172A');
  try { localStorage.setItem('minhati_theme_v1', dark ? 'dark' : 'light'); } catch {}
}
function toggleTheme() { applyTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark'); }
try { applyTheme(localStorage.getItem('minhati_theme_v1') || 'light'); } catch { applyTheme('light'); }
document.querySelectorAll('.sidebar .nav button').forEach(b => b.addEventListener('click', () => showPage(b.dataset.page)));

/* ---------- Profile Management ---------- */
function profile() {
  const p = {};
  fields.forEach(k => { const el = $(k); p[k] = el ? el.value : ''; });
  return p;
}
function updateSidebarGoal() {
  const p = profile();
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const track = p.studyStage === 'job'
    ? (p.jobTitle || (isEn ? 'Employment' : 'التوظيف'))
    : p.studyStage === 'master'
      ? (isEn ? "Master's" : 'ماجستير')
      : p.studyStage === 'bachelor'
        ? (isEn ? "Bachelor's" : 'بكالوريوس') : '';
  const fallback = isEn ? 'Set your goal in your profile' : 'حدد هدفك في الملف الشخصي';
  const text = [track, p.studyStage === 'job' ? '' : p.major1, p.studyStage === 'job' ? '' : p.intake].filter(Boolean).join(' · ') || fallback;
  if ($('sidebarGoalText')) $('sidebarGoalText').textContent = text;
}
function loadProfile() {
  // Never expose a previous account's locally cached personal details to a signed-out visitor.
  if (!accountUser) {
    fields.forEach(k => { if ($(k)) $(k).value = ''; });
    updateProfileStageFields();
    updateSidebarGoal();
    return;
  }
  const p = get('minhati_profile_v3', null);
  if (p && typeof p === 'object' && !Array.isArray(p)) {
    // Restore only values saved by this student; never inject sample identity or academic data.
    fields.forEach(k => { if (p[k] !== undefined && $(k)) $(k).value = p[k]; });
    if (!['bachelor','master','job'].includes($('studyStage')?.value)) {
      const legacyTarget = String(p.level || '').toLowerCase();
      $('studyStage').value = /ماجستير|master/.test(legacyTarget) ? 'master' : /بكالوريوس|bachelor/.test(legacyTarget) ? 'bachelor' : /وظيفة|توظيف|job/.test(legacyTarget) ? 'job' : '';
    }
  }
  updateProfileStageFields();
  if (['bachelor','master','job'].includes($('studyStage')?.value)) {
    setDocsTrack($('studyStage').value, false, false);
  }
  updateSidebarGoal();
}
function updateProfileStageFields() {
  const stage = $('studyStage')?.value || '';
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const config = {
    bachelor: isEn
      ? ["Bachelor's Scholarship Profile",'Your secondary-school record and target undergraduate study.','High-school GPA (%)','Graduation cohort']
      : ['ملف منح البكالوريوس','بياناتك المدرسية وهدفك من دراسة البكالوريوس.','معدل الثانوية (%)','سنة الدفعة'],
    master: isEn
      ? ["Master's Scholarship Profile",'Your previous university qualification and academic or research interests.',"Bachelor's GPA (%)",'Graduation year']
      : ['ملف منح الماجستير','مؤهلك الجامعي السابق واهتماماتك الأكاديمية والبحثية.','معدل البكالوريوس (%)','سنة التخرج'],
    job: isEn
      ? ['Employment Profile','Your qualification, skills, experience and target role.','GPA (optional)','']
      : ['ملف التوظيف وفرص العمل','مؤهلك ومهاراتك وخبراتك المهنية والوظيفة المستهدفة.','المعدل (اختياري)','']
  };
  document.querySelectorAll('[data-field-for]').forEach(wrapper => {
    const visible = !!stage && wrapper.dataset.fieldFor.split(',').includes(stage);
    wrapper.hidden = !visible;
    wrapper.querySelectorAll('input,select,textarea').forEach(el => { el.disabled = !visible || (!accountUser && el.tagName === 'SELECT'); });
  });
  const c = config[stage];
  if ($('level')) $('level').value = stage === 'bachelor' ? 'بكالوريوس' : stage === 'master' ? 'ماجستير' : stage === 'job' ? 'التوظيف' : '';
  if ($('stageFieldsTitle')) $('stageFieldsTitle').textContent = c ? c[0] : (isEn ? 'Your profile details' : 'بياناتك الأساسية');
  if ($('stageFieldsDescription')) $('stageFieldsDescription').textContent = c ? c[1] : (isEn ? 'Choose one of the three tracks to get started.' : 'اختر أحد المسارات الثلاثة لبدء إعداد ملفك.');
  if ($('gradeLabel')) $('gradeLabel').textContent = c ? c[2] : (isEn ? 'Latest qualification GPA (%)' : 'معدل آخر مؤهل (%)');
  if ($('cohortLabel')) $('cohortLabel').textContent = c ? c[3] : (isEn ? 'Graduation cohort' : 'سنة الدفعة');
  if ($('profileStageHint')) $('profileStageHint').textContent = c ? c[1] : (isEn ? 'Choose a track to display only the relevant fields.' : 'بعد اختيار المسار، سنعرض فقط المعلومات اللازمة له.');
  const card = $('profileFieldsGroup');
  if (card) card.classList.toggle('is-stage-selected', !!stage);
}
function saveProfile() {
  if (!accountRequireWorkspaceAccess('profile')) return;
  try {
    const p = profile();
    put('minhati_profile_v3', p);
    put('minhati_profile_migration_v2', true);
    $('saved').textContent = 'تم حفظ الملف بنجاح.';
    renderProfile();
    updateSidebarGoal();
    toast('تم حفظ الملف بنجاح');
  } catch (e) { $('saved').textContent = e.message; toast(e.message); }
}
let profileSaveTimer = null;
function persistProfileNow() {
  if (!accountRequireWorkspaceAccess('profile')) return;
  try {
    put('minhati_profile_v3', profile());
    put('minhati_profile_migration_v2', true);
    $('saved').textContent = 'تم الحفظ تلقائياً';
  } catch (e) { $('saved').textContent = e.message; }
}
function autoSaveProfile() {
  if (!accountRequireWorkspaceAccess('profile')) return;
  // Keep the interface responsive while typing; persist once the user pauses.
  updateSidebarGoal();
  clearTimeout(profileSaveTimer);
  profileSaveTimer = setTimeout(() => {
    profileSaveTimer = null;
    persistProfileNow();
  }, 350);
}
function renderProfile() {
  const p = profile();
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const unknown = isEn ? 'Not provided' : 'غير محدد بعد';
  const track = p.studyStage === 'bachelor'
    ? (isEn ? "Bachelor's Scholarships" : 'منح البكالوريوس')
    : p.studyStage === 'master'
      ? (isEn ? "Master's Scholarships" : 'منح الماجستير')
      : p.studyStage === 'job'
        ? (isEn ? 'Employment' : 'التوظيف وفرص العمل')
        : (isEn ? 'Not selected' : 'لم يُحدد بعد');
  const qualification = p.studyStage === 'master' ? p.currentQualificationMaster : p.currentQualification;
  const summary = [
    [isEn ? 'Track' : 'المسار', track],
    [isEn ? 'Nationality & Residence' : 'الجنسية والإقامة', [p.nationality,p.residence].filter(Boolean).join(' · ') || unknown],
    [isEn ? 'Qualification / Field' : 'المؤهل / التخصص', [qualification,p.majorCurrent,p.branch].filter(Boolean).join(' · ') || unknown],
    [isEn ? 'GPA' : 'المعدل', p.grade ? p.grade + '%' : unknown],
    [isEn ? 'Goal' : 'الهدف', p.studyStage === 'job' ? (p.jobTitle || unknown) : (p.major1 || unknown)],
    [isEn ? 'Experience' : 'الخبرة', p.studyStage === 'job' ? (p.experienceLevel || unknown) : '—']
  ];
  const target = $('profileSummary');
  if (target) target.innerHTML = summary.map(x => `<div class="profile-line"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('');
  updateSidebarGoal();
}
/* Optional explicit import from Profile to CV fields */
function importProfileToCV() {
  if (!accountRequireWorkspaceAccess('profile')) return;
  const p = profile();
  const isJob = p.studyStage === 'job';
  const targetVal = [isJob ? p.jobTitle : (p.studyStage === 'master' ? 'متقدم لمنحة ماجستير' : 'متقدم لمنحة بكالوريوس'), p.major1, p.majorCurrent].filter(Boolean).join(' — ');
  if (!$('cvTarget').value.trim() && targetVal) $('cvTarget').value = targetVal;
  const locVal = [p.residence, p.origin].filter(Boolean).join(' — ');
  if (!$('cvLocation').value.trim() && locVal) $('cvLocation').value = locVal;
  const qualification = p.studyStage === 'master' ? p.currentQualificationMaster : p.currentQualification;
  const eduLine = [qualification,p.institution,p.majorCurrent,p.branch,p.grade ? 'المعدل: '+p.grade+'%' : '',p.studyStage === 'master' ? p.gradyearMaster : p.gradyear].filter(Boolean).join(' | ');
  if (!$('cvEducation').value.trim() && eduLine) $('cvEducation').value = eduLine;
  if (isJob && p.skills && !$('cvSkills').value.trim()) $('cvSkills').value = p.skills;
  const langLine = ['العربية: اللغة الأم',p.english ? 'الإنجليزية: '+p.english : ''].filter(Boolean).join(' | ');
  if (!$('cvLanguages').value.trim()) $('cvLanguages').value = langLine;
  saveFormState();
  toast('تم استيراد البيانات الأساسية إلى خانات السيرة الذاتية. راجعها وعدّلها قبل الإنشاء.');
}
/* ---------- Form State & Checklists Persistence ---------- */
function collectFormState() {
  const state = {};
  document.querySelectorAll('input[id],textarea[id],select[id]').forEach(el => {
    if (FILE_FIELDS.has(el.id) || PROFILE_FIELDS.has(el.id) || el.type === 'password' || /^(cv|mot|rec)Output$/.test(el.id) || el.id === 'modalInput') return;
    state[el.id] = el.type === 'checkbox' ? el.checked : el.value;
  });
  ['cvOutput', 'motOutput', 'recOutput'].forEach(id => { const el = $(id); if (el) state[id] = el.value; });
  return state;
}
let formSaveTimer = null;
function persistFormStateNow() {
  try { put('minhati_form_state_v1', collectFormState()); } catch {}
}
function saveFormState() {
  // Debounce frequent input events to avoid synchronous storage writes per keystroke.
  clearTimeout(formSaveTimer);
  formSaveTimer = setTimeout(() => {
    formSaveTimer = null;
    persistFormStateNow();
  }, 300);
}
function flushPendingSaves() {
  if (profileSaveTimer !== null) {
    clearTimeout(profileSaveTimer);
    profileSaveTimer = null;
    persistProfileNow();
  }
  if (formSaveTimer !== null) {
    clearTimeout(formSaveTimer);
    formSaveTimer = null;
    persistFormStateNow();
  }
}
window.addEventListener('pagehide', flushPendingSaves);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushPendingSaves();
});
function loadFormState() {
  const state = get('minhati_form_state_v1', {});
  Object.entries(state || {}).forEach(([id, value]) => {
    const el = $(id);
    if (!el || FILE_FIELDS.has(id) || PROFILE_FIELDS.has(id)) return;
    if (el.type === 'checkbox') el.checked = !!value;
    else if (['cvLanguage', 'motLanguage', 'recLanguage'].includes(id)) el.value = ['ar', 'en'].includes(String(value)) ? String(value) : 'en';
    else el.value = String(value ?? '');
  });
}
function loadChecklists() {
  const saved = get(CHECKLIST_STORE_KEY, {});
  document.querySelectorAll('input[data-chk]').forEach(cb => {
    cb.checked = !!saved[cb.dataset.chk];
    cb.addEventListener('change', () => {
      const cur = get(CHECKLIST_STORE_KEY, {});
      cur[cb.dataset.chk] = cb.checked;
      try { put(CHECKLIST_STORE_KEY, cur); } catch {}
    });
  });
}

/* ---------- Dashboard Stats & Upcoming Deadlines ---------- */
function renderStats() {
  const opps = getOpportunities();
  const urgent = opps.filter(o => !['Submitted', 'Result Out'].includes(o.status) && o.eligible !== 'no' && (() => {
    const d = calcOppDates(o).days; return d !== null && d >= 0 && d <= 7;
  })()).length;
  $('resultCount').textContent = latestResults.length;
  $('savedCount').textContent = get('minhati_saved', []).length;
  $('trackedCount').textContent = opps.length;
  $('urgentCount').textContent = urgent;
  $('sourceCount').textContent = get('minhati_sources', []).length;
  $('docCount').textContent = get('minhati_docs', []).length + '/' + docsList.length;
  if (typeof renderReadinessBar === 'function') renderReadinessBar();
  if (typeof populateStudioOppImports === 'function') populateStudioOppImports();
}
function renderDashboardDeadlines() {
  const box = $('dashboardDeadlines');
  if (!box) return;
  const upcoming = getOpportunities()
    .filter(o => !['Submitted', 'Result Out'].includes(o.status) && o.eligible !== 'no')
    .map(o => ({ o, d: calcOppDates(o) }))
    .sort((a, b) => opportunityDeadlineTimestamp(a.o) - opportunityDeadlineTimestamp(b.o))
    .slice(0, 4);
  if (!upcoming.length) {
    box.innerHTML = '<div class="empty">لا توجد مواعيد قادمة مسجلة. أضف فرصك من قسم «متابعة الفرص».</div>';
    return;
  }
  box.innerHTML = upcoming.map(({ o, d }) => {
    const badgeClass = d.days !== null && d.days <= 7 ? 'bad' : d.days !== null && d.days <= 14 ? 'warn' : 'good';
    const itemTone = d.days !== null && d.days <= 7 ? 'is-urgent' : d.days !== null && d.days <= 14 ? 'is-soon' : 'is-safe';
    const daysText = d.days === null ? 'غير محدد' : d.days < 0 ? 'انتهى الموعد' : `متبقي ${d.days} يوم`;
    return `<div class="deadline-item ${itemTone}" onclick="showPage('opportunities')">
      <div><b style="font-size:13.5px;color:var(--navy)">${esc(o.name)}</b><div class="muted">${esc(o.provider || 'جهة غير محددة')} · ابدأ: ${esc(d.startDate)}</div></div>
      <span class="tag ${badgeClass}">${esc(daysText)}</span>
    </div>`;
  }).join('');
}

/* ---------- Multi-Track Documents Checklist & Trusted Sources ---------- */
let currentDocsFilter = 'all';
const DOCS_TRACK_CONFIG = {
  bachelor: {
    labelAr: 'جاهزية مستندات البكالوريوس',
    labelEn: "Bachelor's Documents Readiness",
    storeKey: 'minhati_docs',
    customKey: 'minhati_custom_docs_v1',
    items: [
      { ar: 'جواز سفر أو وثيقة سفر سارية', en: 'Valid Passport or Travel Document' },
      { ar: 'شهادة الثانوية العامة (مصدّقة ومترجمة)', en: 'High School Diploma (Certified & Translated)' },
      { ar: 'كشف علامات الثانوية العامة', en: 'Official High School Transcript' },
      { ar: 'السيرة الذاتية الأكاديمية (CV)', en: 'Academic CV', studio: { page: 'cv', ar: 'افتح استوديو السيرة', en: 'Open CV Studio' } },
      { ar: 'رسالة الدافع (Motivation Letter)', en: 'Motivation Letter', studio: { page: 'motivation', ar: 'افتح استوديو الرسائل', en: 'Open Letters Studio' } },
      { ar: 'رسائل التوصية (إذا طُلبت)', en: 'Recommendation Letters (if required)', studio: { page: 'recommendation', ar: 'افتح استوديو التوصية', en: 'Open Rec Studio' } },
      { ar: 'إثبات اللغة (IELTS / TOEFL) أو طلب الإعفاء', en: 'Language Proof (IELTS / TOEFL) or Waiver' },
      { ar: 'شهادات المشاريع والأنشطة والتطوع', en: 'Projects, Activities & Volunteering Certificates' }
    ]
  },
  master: {
    labelAr: 'جاهزية مستندات الماجستير',
    labelEn: "Master's Documents Readiness",
    storeKey: 'minhati_docs_master_v1',
    customKey: 'minhati_custom_docs_master_v1',
    items: [
      { ar: 'جواز سفر ساري المفعول', en: 'Valid Passport' },
      { ar: 'شهادة البكالوريوس (مصدّقة ومترجمة)', en: "Bachelor's Degree Certificate (Certified)" },
      { ar: 'كشف الدرجات الجامعي الرسمي (Transcript & GPA)', en: 'Official University Transcript & GPA' },
      { ar: 'السيرة الذاتية الأكاديمية والبحثية (Academic CV)', en: 'Academic & Research CV', studio: { page: 'cv', ar: 'افتح استوديو السيرة', en: 'Open CV Studio' } },
      { ar: 'بيان الغرض من الدراسة (Statement of Purpose)', en: 'Statement of Purpose (SOP)', studio: { page: 'motivation', ar: 'افتح استوديو الرسائل', en: 'Open SOP Studio' } },
      { ar: 'رسالتان إلى 3 رسائل توصية أكاديمية', en: '2–3 Academic Recommendation Letters', studio: { page: 'recommendation', ar: 'افتح استوديو التوصية', en: 'Open Rec Studio' } },
      { ar: 'اختبار اللغة المطلوب (IELTS / TOEFL / Duolingo)', en: 'Language Test (IELTS / TOEFL / Duolingo)' },
      { ar: 'مقترح بحثي أو عيّنة كتابة (Research Proposal)', en: 'Research Proposal or Writing Sample' }
    ]
  },
  job: {
    labelAr: 'جاهزية مستندات التوظيف والعمل',
    labelEn: 'Job & Career Documents Readiness',
    storeKey: 'minhati_docs_job_v1',
    customKey: 'minhati_custom_docs_job_v1',
    items: [
      { ar: 'السيرة الذاتية الاحترافية المتوافقة مع ATS', en: 'ATS-Friendly Professional CV', studio: { page: 'cv', ar: 'افتح استوديو السيرة', en: 'Open CV Studio' } },
      { ar: 'خطاب التغطية الوظيفي (Cover Letter)', en: 'Tailored Cover Letter', studio: { page: 'motivation', ar: 'افتح استوديو الرسائل', en: 'Open Cover Letter' } },
      { ar: 'ملف الأعمال أو الروابط (Portfolio / GitHub / LinkedIn)', en: 'Portfolio / GitHub / LinkedIn Profile' },
      { ar: 'شهادات الخبرة والدورات التخصصية', en: 'Experience Letters & Specialized Certificates' },
      { ar: 'رسالة توصية مهنية أو قائمة مراجع (References)', en: 'Professional Recommendation / References', studio: { page: 'recommendation', ar: 'افتح استوديو التوصية', en: 'Open Rec Studio' } },
      { ar: 'الشهادة الجامعية أو المؤهل العلمي الأخير', en: 'Latest Academic Degree / Qualification' },
      { ar: 'وثيقة الهوية أو جواز السفر (عند التعاقد)', en: 'ID or Passport (upon hiring)' }
    ]
  }
};

function getDocsTrack() {
  try {
    const raw = localStorage.getItem('minhati_docs_track_v1');
    if (!raw) return 'bachelor';
    let saved = raw;
    try { saved = JSON.parse(raw); } catch {}
    if (saved && DOCS_TRACK_CONFIG[saved]) return saved;
  } catch {}
  return 'bachelor';
}

function setDocsTrack(track, syncProfile = true, refresh = true) {
  if (!DOCS_TRACK_CONFIG[track]) return;
  put('minhati_docs_track_v1', track);
  if (syncProfile && $('studyStage') && $('studyStage').value !== track) {
    $('studyStage').value = track;
    updateProfileStageFields();
    autoSaveProfile();
  }
  document.querySelectorAll('[data-docs-track]').forEach(btn => {
    const active = btn.dataset.docsTrack === track;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  if (refresh) {
    renderDocs();
    if (typeof commandRenderDocs === 'function') commandRenderDocs();
  }
}

function openDocStudio(page, track) {
  if (!accountRequireWorkspaceAccess('documents')) return;
  showPage(page);
  if (page === 'cv' && typeof setCVType === 'function') {
    setCVType(track);
  } else if (page === 'motivation' && typeof setLetterType === 'function') {
    setLetterType(track);
  } else if (page === 'recommendation' && typeof setRecType === 'function') {
    const recMap = { bachelor: 'scholarship', master: 'academic', job: 'professional' };
    setRecType(recMap[track] || 'scholarship');
  }
}

function setDocsFilter(f) {
  currentDocsFilter = f || 'all';
  document.querySelectorAll('.docs-filter-btn').forEach(b => b.classList.toggle('active', b.dataset.docFilter === currentDocsFilter));
  renderDocs();
}

function renderDocs() {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const track = getDocsTrack();
  const cfg = DOCS_TRACK_CONFIG[track] || DOCS_TRACK_CONFIG.bachelor;

  document.querySelectorAll('[data-docs-track]').forEach(btn => {
    const active = btn.dataset.docsTrack === track;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  // Show the public checklist preview without revealing another account's saved progress.
  const c = accountUser ? get(cfg.storeKey, []) : [];
  const custom = accountUser ? get(cfg.customKey, []) : [];
  const allItems = [
    ...cfg.items.map((item, idx) => ({
      kind: 'core',
      idx,
      title: isEn ? item.en : item.ar,
      done: c.includes(idx),
      studio: item.studio || null
    })),
    ...custom.map(item => ({
      kind: 'custom',
      id: item.id,
      title: item.title,
      done: !!item.done,
      studio: null
    }))
  ];

  const doneCount = allItems.filter(x => x.done).length;
  const totalCount = allItems.length;
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  if ($('docsProgressLabel')) $('docsProgressLabel').textContent = isEn ? cfg.labelEn : cfg.labelAr;
  if ($('docsProgressPct')) $('docsProgressPct').textContent = pct + '%';
  if ($('docsProgressFill')) $('docsProgressFill').style.width = pct + '%';
  if ($('docsCountNote')) $('docsCountNote').textContent = isEn ? `${doneCount} of ${totalCount} ready` : `تم تجهيز ${doneCount} من ${totalCount}`;

  const visible = allItems.filter(x => currentDocsFilter === 'all' ? true : currentDocsFilter === 'done' ? x.done : !x.done);
  const box = $('docs');
  if (!box) return;
  if (!visible.length) {
    box.innerHTML = `<div class="empty">${isEn ? 'No documents match this filter.' : 'لا توجد مستندات ضمن هذا التصنيف حالياً.'}</div>`;
  } else {
    box.innerHTML = visible.map(item => {
      const checkHandler = item.kind === 'core'
        ? `toggleDoc(${item.idx}, this.checked)`
        : `toggleCustomDoc(${jsArg(item.id)}, this.checked)`;
      const studioBtn = item.studio
        ? `<button type="button" class="teal-btn doc-studio-btn" onclick="openDocStudio('${item.studio.page}','${track}')" title="${isEn ? 'Sign in to use this tool' : 'سجّل الدخول لاستخدام هذه الأداة'}">${esc(isEn ? item.studio.en : item.studio.ar)}</button>`
        : '';
      const delBtn = item.kind === 'custom'
        ? `<button type="button" class="danger-btn doc-del-btn" onclick="deleteCustomDoc(${jsArg(item.id)})" title="${isEn ? 'Delete' : 'حذف'}">${svgIcon('x')}</button>`
        : '';
      return `<div class="doc-item-row ${item.done ? 'is-done' : ''}">
        <label class="doc-item-label">
          <span class="doc-item-text">${esc(item.title)}</span>
          <input type="checkbox" ${item.done ? 'checked' : ''} onchange="${checkHandler}" aria-label="${esc(item.title)}">
        </label>
        ${(studioBtn || delBtn) ? `<div class="doc-item-actions">${studioBtn}${delBtn}</div>` : ''}
      </div>`;
    }).join('');
  }
  renderStats();
  if ($('docCount')) $('docCount').textContent = `${doneCount}/${totalCount}`;
  if (typeof accountApplyWorkspaceAccess === 'function') accountApplyWorkspaceAccess();
}

function toggleDoc(i, on) {
  if (!accountRequireWorkspaceAccess('documents')) { renderDocs(); return; }
  const cfg = DOCS_TRACK_CONFIG[getDocsTrack()] || DOCS_TRACK_CONFIG.bachelor;
  let c = get(cfg.storeKey, []);
  c = on ? [...new Set([...c, i])] : c.filter(x => x !== i);
  try { put(cfg.storeKey, c); } catch { toast('تعذر حفظ حالة المستندات.'); }
  renderDocs();
}

function addCustomDoc() {
  if (!accountRequireWorkspaceAccess('documents')) return;
  const inp = $('customDocInput');
  const title = (inp?.value || '').trim();
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (!title) { toast(isEn ? 'Enter a document name first' : 'اكتب اسم المستند أولاً'); inp?.focus(); return; }
  const cfg = DOCS_TRACK_CONFIG[getDocsTrack()] || DOCS_TRACK_CONFIG.bachelor;
  const list = get(cfg.customKey, []);
  list.push({ id: 'doc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), title, done: false });
  try {
    put(cfg.customKey, list);
    if (inp) inp.value = '';
    renderDocs();
    toast(isEn ? 'Document added' : 'تمت إضافة المستند إلى القائمة');
  } catch (e) { toast(e.message); }
}

function toggleCustomDoc(id, on) {
  if (!accountRequireWorkspaceAccess('documents')) { renderDocs(); return; }
  const cfg = DOCS_TRACK_CONFIG[getDocsTrack()] || DOCS_TRACK_CONFIG.bachelor;
  const list = get(cfg.customKey, []).map(item => item.id === id ? { ...item, done: !!on } : item);
  try { put(cfg.customKey, list); renderDocs(); } catch (e) { toast(e.message); }
}

function deleteCustomDoc(id) {
  if (!accountRequireWorkspaceAccess('documents')) return;
  const cfg = DOCS_TRACK_CONFIG[getDocsTrack()] || DOCS_TRACK_CONFIG.bachelor;
  const list = get(cfg.customKey, []).filter(item => item.id !== id);
  try { put(cfg.customKey, list); renderDocs(); toast('تم حذف المستند'); } catch (e) { toast(e.message); }
}
function renderSources() {
  const a = get('minhati_sources', []);
  const el = $('sourceList');
  if (!el) return;
  if (!a.length) {
    el.innerHTML = '<div class="empty">لم تضف مصادر بعد. يمكنك تفعيل أي مصدر من المكتبة المقترحة أدناه متى شئت.</div>';
    try { renderCuratedSources(); } catch {}
    renderStats();
    return;
  }
  el.innerHTML = `<div class="src-count-bar"><span>المصادر الموثوقة المحفوظة</span><span class="tag good">${a.length} مصدر</span></div>` +
    a.map((s, i) => {
      const u = safeUrl(s.url);
      const host = u ? esc(hostOf(u)) : '';
      const initial = esc((s.name || '?').trim().charAt(0).toUpperCase());
      return `<div class="source src-card">
        <div class="src-card-main">
          <span class="src-avatar" aria-hidden="true">${initial}</span>
          <div class="src-card-info">
            <b class="src-card-name">${esc(s.name)}</b>
            ${u
              ? `<a class="src-card-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true" class="icon icon-sm"><use href="#ico-external"></use></svg><span>${host}</span></a>`
              : '<span class="muted">رابط غير صالح</span>'}
          </div>
        </div>
        <button type="button" class="danger-btn src-del-btn" onclick="removeSource(${i})" title="حذف المصدر">
          <svg aria-hidden="true" class="icon icon-sm"><use href="#ico-x"></use></svg>
          <span>حذف</span>
        </button>
      </div>`;
    }).join('');
  try { renderCuratedSources(); } catch {}
  renderStats();
}
function addSource() {
  const name = $('sourceName').value.trim(), url = safeUrl($('sourceUrl').value.trim());
  if (!name || !url) { toast('أدخل اسم المصدر ورابطاً صحيحاً'); return; }
  const a = get('minhati_sources', []);
  if (a.some(x => x.url === url)) { toast('هذا المصدر موجود مسبقاً'); return; }
  a.push({ name, url, addedAt: new Date().toISOString() });
  try {
    put('minhati_sources', a);
    renderSources();
    $('sourceName').value = ''; $('sourceUrl').value = '';
    toast('تمت إضافة المصدر');
  } catch (e) { toast(e.message); }
}
function removeSource(i) {
  const a = get('minhati_sources', []);
  a.splice(i, 1);
  try { put('minhati_sources', a); renderSources(); } catch (e) { toast(e.message); }
}
const CURATED_SOURCES_CATALOG = [
  // منح حكومية ودولية
  { id: 'turkiye_burslari', name: 'Türkiye Bursları (المنح التركية)', url: 'https://www.turkiyeburslari.gov.tr/', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'منح حكومية تركية ممولة بالكامل للبكالوريوس والماجستير والدكتوراه.' },
  { id: 'daad', name: 'DAAD Scholarships', url: 'https://www.daad.de/en/', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'الهيئة الألمانية للتبادل الأكاديمي للمنح والزمالات الدراسية والبحثية.' },
  { id: 'erasmus_mundus', name: 'Erasmus Mundus Joint Masters', url: 'https://erasmus-plus.ec.europa.eu/', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'برامج ماجستير مشتركة ممولة من الاتحاد الأوروبي عبر عدة جامعات.' },
  { id: 'stipendium_hungaricum', name: 'Stipendium Hungaricum', url: 'https://stipendiumhungaricum.hu/', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'برنامج منح حكومي مجري للبكالوريوس والماجستير والدكتوراه.' },
  { id: 'chevening', name: 'Chevening Scholarships', url: 'https://www.chevening.org/', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'منح حكومية بريطانية للماجستير والقادة الواعدين.' },
  { id: 'fulbright', name: 'Fulbright Foreign Student Program', url: 'https://foreign.fulbrightonline.org/', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'برنامج منح دراسية وبحثية دولية للدراسات العليا في الولايات المتحدة.' },
  { id: 'mext', name: 'MEXT Scholarship (Japan)', url: 'https://www.studyinjapan.go.jp/en/planning/scholarships/', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'منح الحكومة اليابانية للدراسة في الجامعات والكليات التقنية اليابانية.' },
  { id: 'australia_awards', name: 'Australia Awards Scholarships', url: 'https://www.dfat.gov.au/people-to-people/australia-awards', cat: 'scholarships', catLabel: 'منح حكومية', desc: 'منح حكومية أسترالية للدراسة الجامعية والبحث والتطوير القيادي.' },

  // مؤسسات ودعم عربي
  { id: 'al_ghurair', name: 'Al Ghurair Foundation', url: 'https://www.alghurairfoundation.org/', cat: 'arab', catLabel: 'دعم عربي', desc: 'مؤسسة عبد الله الغرير لدعم الشباب العربي عبر المنح والتدريب المهني.' },
  { id: 'said_foundation', name: 'Said Foundation', url: 'https://saidfoundation.org/', cat: 'arab', catLabel: 'دعم عربي', desc: 'منح للدراسات العليا والتطوير المهني للشباب في المشرق العربي.' },
  { id: 'hbku', name: 'Hamad Bin Khalifa University (HBKU)', url: 'https://www.hbku.edu.qa/', cat: 'arab', catLabel: 'دعم عربي', desc: 'جامعة حمد بن خليفة في قطر وبرامجها الأكاديمية والمنح الجامعية.' },
  { id: 'hqsf', name: 'Hani Qaddumi Scholarship Foundation', url: 'https://hqsf.org/', cat: 'arab', catLabel: 'دعم عربي', desc: 'مؤسسة هاني القدومي للمنح الدراسية ودعم التعليم الجامعي.' },
  { id: 'spark', name: 'SPARK Higher Education', url: 'https://spark.ngo/', cat: 'arab', catLabel: 'دعم عربي', desc: 'منح ودعم تعليمي وتوظيفي للشباب في الشرق الأوسط.' },
  { id: 'iie_peer', name: 'IIE Education & Student Support', url: 'https://www.iie.org/', cat: 'arab', catLabel: 'دعم عربي', desc: 'مبادرات وبرامج دعم تعليمي وتبادل أكاديمي دولي للطلاب.' },
  { id: 'amideal_edu', name: 'AMIDEAST Education', url: 'https://www.amideast.org/', cat: 'arab', catLabel: 'دعم عربي', desc: 'برامج منح وتبادل تعليمي وتدريب لغوي ومهني في الشرق الأوسط وشمال أفريقيا.' },

  // بوابات ومحركات منح
  { id: 'for9a', name: 'فرصة (For9a)', url: 'https://www.for9a.com/', cat: 'portals', catLabel: 'بوابة منح', desc: 'منصة عربية لفرص المنح الدراسية، الدورات، المسابقات، والتدريب.' },
  { id: 'alfanar', name: 'Al-Fanar Media', url: 'https://www.al-fanarmedia.org/', cat: 'portals', catLabel: 'بوابة منح', desc: 'منصة إعلامية وأكاديمية تغطي المنح والجامعات والتعليم العالي في العالم العربي.' },
  { id: 'mastersportal', name: 'Mastersportal', url: 'https://www.mastersportal.com/', cat: 'portals', catLabel: 'بوابة منح', desc: 'دليل دولي واسع لبرامج الماجستير والمنح الجامعية حول العالم.' },
  { id: 'bachelorsportal', name: 'Bachelorsportal', url: 'https://www.bachelorsportal.com/', cat: 'portals', catLabel: 'بوابة منح', desc: 'دليل دولي لبرامج البكالوريوس والمنح الجامعية في مختلف الدول.' },
  { id: 'scholars4dev', name: 'Scholars4Dev', url: 'https://www.scholars4dev.com/', cat: 'portals', catLabel: 'بوابة منح', desc: 'فهرس دولي للمنح الدراسية للطلاب الدوليين.' },
  { id: 'opportunity_desk', name: 'Opportunity Desk', url: 'https://opportunitydesk.org/', cat: 'portals', catLabel: 'بوابة منح', desc: 'نشرة دولية للمنح، الزمالات، المؤتمرات، وبرامج التبادل الشبابي.' },
  { id: 'we_make_scholars', name: 'WeMakeScholars', url: 'https://www.wemakescholars.com/', cat: 'portals', catLabel: 'بوابة منح', desc: 'بوابة معلومات عن المنح الدراسية الدولية والتمويل التعليمي.' },

  // تدريب ومهارات وتوظيف
  { id: 'gaza_sky_geeks', name: 'Gaza Sky Geeks', url: 'https://gazaskygeeks.com/', cat: 'careers', catLabel: 'تقنية وعمل', desc: 'برامج تدريبية ومسارات عمل عن بُعد وتقنية للشباب.' },
  { id: 'forage', name: 'Forage Job Simulations', url: 'https://www.theforage.com/', cat: 'careers', catLabel: 'تدريب ومهارات', desc: 'محاكاة عملية مجانية لمهام العمل في شركات وتخصصات متنوعة.' },
  { id: 'coursera_aid', name: 'Coursera Financial Aid', url: 'https://www.coursera.org/', cat: 'careers', catLabel: 'تدريب ومهارات', desc: 'دورات وتخصصات جامعية ومهنية مع إمكانية التقديم على دعم مالي.' },
  { id: 'edx_org', name: 'edX Courses & MicroMasters', url: 'https://www.edx.org/', cat: 'careers', catLabel: 'تدريب ومهارات', desc: 'مساقات جامعية وبرامج متقدمة من جامعات ومؤسسات دولية.' },
  { id: 'linkedin_jobs', name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/', cat: 'careers', catLabel: 'توظيف وتدريب', desc: 'منصة مهنية لمتابعة فرص العمل والتدريب والتواصل المهني.' },
  { id: 'reliefweb_jobs', name: 'ReliefWeb Jobs', url: 'https://reliefweb.int/jobs', cat: 'careers', catLabel: 'توظيف وتدريب', desc: 'بوابة وظائف وتدريب في المنظمات الدولية والإنسانية والتنموية.' }
];

let activeCuratedCategory = 'all';

function normalizeSourceHost(u) {
  try {
    return new URL(u).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return (u || '').toLowerCase();
  }
}

function isCuratedSourceActive(item) {
  const saved = get('minhati_sources', []);
  const targetHost = normalizeSourceHost(item.url);
  return saved.some(s => s.url === item.url || (targetHost && normalizeSourceHost(s.url) === targetHost));
}

function setCuratedCategory(cat) {
  activeCuratedCategory = cat || 'all';
  document.querySelectorAll('#curatedFilterPills .curated-pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.curatedCat === activeCuratedCategory);
  });
  renderCuratedSources();
}

function toggleCuratedSource(id) {
  const item = CURATED_SOURCES_CATALOG.find(x => x.id === id);
  if (!item) return;
  const saved = get('minhati_sources', []);
  const targetHost = normalizeSourceHost(item.url);
  const existsIdx = saved.findIndex(s => s.url === item.url || (targetHost && normalizeSourceHost(s.url) === targetHost));

  if (existsIdx !== -1) {
    saved.splice(existsIdx, 1);
    put('minhati_sources', saved);
    toast(`تم إيقاف المصدر: ${item.name}`);
  } else {
    saved.push({ name: item.name, url: item.url, addedAt: new Date().toISOString() });
    put('minhati_sources', saved);
    toast(`تم تفعيل المصدر في «مصادري»: ${item.name}`);
  }
  renderSources();
}

function renderCuratedSources() {
  const listEl = $('curatedSourcesList');
  const countBadge = $('curatedEnabledCount');
  if (!listEl) return;

  const enabledCount = CURATED_SOURCES_CATALOG.filter(isCuratedSourceActive).length;
  if (countBadge) {
    countBadge.textContent = `${enabledCount} / ${CURATED_SOURCES_CATALOG.length} مفعّل`;
    countBadge.className = enabledCount ? 'tag good' : 'tag';
  }

  const filtered = activeCuratedCategory === 'all'
    ? CURATED_SOURCES_CATALOG
    : CURATED_SOURCES_CATALOG.filter(x => x.cat === activeCuratedCategory);

  listEl.innerHTML = filtered.map(item => {
    const active = isCuratedSourceActive(item);
    return `<div class="curated-item ${active ? 'is-enabled' : ''}">
      <div class="curated-item-info">
        <div class="curated-item-title-row">
          <b>${esc(item.name)}</b>
          <span class="curated-cat-tag">${esc(item.catLabel)}</span>
        </div>
        <div class="curated-item-desc">${esc(item.desc)}</div>
        <div class="curated-item-host">${esc(normalizeSourceHost(item.url))}</div>
      </div>
      <button type="button" class="${active ? 'danger-btn' : 'teal-btn'} curated-toggle-btn" onclick="toggleCuratedSource('${item.id}')">
        ${active ? 'إيقاف التفعيل' : '+ تفعيل'}
      </button>
    </div>`;
  }).join('');
}

function seedSources() {
  const a = get('minhati_sources', []);
  const items = CURATED_SOURCES_CATALOG.map(x => [x.name, x.url]);
  for (const [name, url] of items) {
    if (!a.some(x => x.url === url)) a.push({ name, url, addedAt: new Date().toISOString() });
  }
  try { put('minhati_sources', a); renderSources(); toast('تم تفعيل جميع المصادر المقترحة'); } catch (e) { toast(e.message); }
}

/* ---------- Cloudflare Worker & AI Engine ---------- */
function aiSettings() {
  const saved = get('minhati_ai_settings', { worker: '' });
  return { ...saved, worker: (saved.worker || '').trim() || DEFAULT_WORKER };
}
function saveAISettings() {
  const worker = $('workerUrl').value.trim().replace(/\/$/, '');
  if (!/^https:\/\//i.test(worker)) { toast('أدخل رابط Worker صحيحاً يبدأ بـ https://'); return; }
  try {
    const previous = aiSettings().worker;
    put('minhati_ai_settings', { worker });
    if (previous !== worker) aiConnectionVerified = false;
    $('aiStatus').textContent = 'تم حفظ رابط Worker في هذا المتصفح. اختبر الاتصال للتحقق منه.';
    health();
    toast('تم حفظ الإعدادات');
  } catch (e) { $('aiStatus').textContent = e.message; toast(e.message); }
}
function loadAISettings() {
  const x = aiSettings(), saved = get('minhati_ai_settings', { worker: '' });
  $('workerUrl').value = x.worker || '';
  $('aiStatus').textContent = saved?.worker ? 'رابط Worker محفوظ. اختبر الاتصال للتحقق من عمله.' : 'يُستخدم رابط Worker الافتراضي. اختبر الاتصال قبل الاعتماد عليه.';
}
function clearAISettings() {
  aiConnectionVerified = false;
  health();
  $('aiStatus').textContent = 'أُعيد ضبط حالة الاتصال. اختبر الاتصال للتحقق من الخدمة.';
  toast('يمكنك اختبار الاتصال الآن');
}
function health() {
  const configured = Boolean(aiSettings().worker);
  const el = $('connection');
  if (!el) return;
  el.textContent = aiConnectionVerified
    ? 'تم التحقق من اتصال Gemini'
    : configured ? 'لم يتم التحقق من الاتصال' : 'غير متصل';
  el.classList.toggle('connected', aiConnectionVerified);
  el.classList.toggle('unverified', !aiConnectionVerified);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 65000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal, cache: 'no-store' });
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('انتهت مهلة الاتصال بعد ' + Math.round(timeoutMs / 1000) + ' ثانية.');
    if (e instanceof TypeError) throw new Error('تعذر الاتصال بـ Worker. افحص الإنترنت وتأكد من صحة الرابط وإعداد SITE_ORIGIN.');
    throw e;
  } finally { clearTimeout(timer); }
}
async function readJsonResponse(r) {
  const raw = await r.text();
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw new Error('استجابة الخادم ليست JSON سليمة (HTTP ' + r.status + ').'); }
}
async function aiCall(messages, temperature = 0.3, history = []) {
  const x = aiSettings();
  if (!x.worker) throw new Error('أدخل رابط Cloudflare Worker أولاً من الإعدادات.');
  let system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
  const user = messages.filter(m => m.role !== 'system').map(m => m.content).join('\n\n');
  const isHealthProbe = user.trim() === 'اختبار اتصال قصير.';
  if (!isHealthProbe) {
    system += '\n\nSMART RELEVANCE & ANTI-NONSENSE RULE: Before generating any full plan, CV, letter, or analysis, verify that the user input is meaningful and actually relevant to scholarships, education, jobs, interviews, or presentations. If the input is nonsensical, random filler, placeholder names only, or completely off-topic, DO NOT fabricate a full plan — instead reply briefly (2-3 sentences max) politely asking the user to enter real, relevant information.';
    if (typeof currentUiLang !== 'undefined' && currentUiLang === 'en') {
      system += '\n\nIMPORTANT LANGUAGE RULE: The user interface is currently set to ENGLISH. Respond entirely in clear, professional ENGLISH (unless the user explicitly asks for Arabic).';
    }
  }
  const message = (system ? 'تعليمات المهمة:\n' + system + '\n\n' : '') + user;
  if (!message.trim()) throw new Error('لا يوجد نص لإرساله إلى المساعد.');
  if (message.length > MAX_AI_REQUEST_CHARS) {
    throw new Error(`تعذّرت معالجة هذا الطلب الطويل دفعة واحدة. احتُفظ بجميع بياناتك؛ جرّب تقسيمه إلى أقسام دون حذف أي معلومة.`);
  }
  const h = (history || []).slice(-12).map(m => ({ role: m.role === 'assistant' ? 'model' : m.role, text: String(m.text || '') }));
  let r, d, lastTransientError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      r = await fetchWithTimeout(x.worker + '/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history: h })
      }, 75000);
      d = await readJsonResponse(r);
    } catch (err) {
      const msg = String(err?.message || err);
      const transientNetwork = /network|fetch|timeout|timed out|انتهت مهلة|شبكة/i.test(msg);
      if (!transientNetwork || attempt === 2) throw err;
      lastTransientError = err;
      await new Promise(resolve => setTimeout(resolve, 900 * (attempt + 1)));
      continue;
    }
    if (!r.ok) {
      const messageText = String(d.error || '');
      const transient = [429, 500, 502, 503, 504].includes(r.status) ||
        /high demand|overload|temporar|rate.?limit|try again later|busy|ضغط|مؤقت|الطلب مرتفع/i.test(messageText);
      if (transient && attempt < 2) {
        lastTransientError = new Error(messageText || ('HTTP ' + r.status));
        await new Promise(resolve => setTimeout(resolve, 1200 * (attempt + 1)));
        continue;
      }
      throw new Error((messageText || 'فشل طلب Gemini') + ' (HTTP ' + r.status + ').');
    }
    break;
  }
  if (!r?.ok) throw lastTransientError || new Error('تعذر الاتصال بالمساعد بعد محاولات إعادة الاتصال.');
  if (typeof d.answer !== 'string' || !d.answer.trim()) throw new Error('وصل رد فارغ من الخادم.');
  aiConnectionVerified = true;
  health();
  return d.answer.trim();
}
async function testAI(btn) {
  if (btn) btn.disabled = true;
  try {
    const x = aiSettings();
    if (!x.worker) throw new Error('أدخل رابط Worker أولاً.');
    $('aiStatus').textContent = 'الخطوة 1/2: فحص إعدادات Worker وقاعدة البيانات...';
    const r = await fetchWithTimeout(x.worker + '/api/health', {}, 15000);
    const d = await readJsonResponse(r);
    if (!r.ok || !d.ok) throw new Error(d.error || 'لم يستجب Worker بشكل صحيح.');
    if (d.assistantConfigured === false || d.assistant === false) {
      throw new Error('مفتاح Gemini غير مضبوط في Worker. راجع Secrets في Cloudflare.');
    }
    $('aiStatus').textContent = 'الخطوة 2/2: اختبار Gemini فعلياً...';
    const answer = await aiCall([{ role: 'system', content: 'أجب بكلمة واحدة فقط: ناجح.' }, { role: 'user', content: 'اختبار اتصال قصير.' }], 0.1, []);
    const warnings = [];
    if (d.searchConfigured === false) warnings.push('البحث الخارجي غير مهيأ');
    if (d.databaseConnected === false) warnings.push('قاعدة البيانات غير متصلة');
    else if (d.knowledgeBase === false) warnings.push('قاعدة المعرفة فارغة');
    const detail = warnings.length ? ' · تنبيه: ' + warnings.join('، ') : ' · البحث وقاعدة المعرفة مهيآن';
    $('aiStatus').textContent = 'نجح الاختبار: Worker متصل وGemini يجيب فعلياً. النموذج: ' + (d.model || 'غير محدد') + ' · الرد: ' + answer + detail;
    aiConnectionVerified = true;
    health();
    toast(warnings.length ? 'Gemini يعمل، لكن توجد إعدادات تحتاج مراجعة' : 'الاتصال يعمل بنجاح');
  } catch (e) {
    aiConnectionVerified = false;
    health();
    $('aiStatus').textContent = 'فشل الاختبار: ' + e.message;
  } finally { if (btn) btn.disabled = false; }
}

/* ---------- Search Engine & Cross-Module Links ---------- */
function resultCard(r, i) {
  const url = safeUrl(r.sourceUrl || r.url || '');
  const title = r.title || 'فرصة تعليمية';
  const provider = r.provider || r.sourceTitle || 'الجهة المعلنة غير محددة';
  const snippet = r.eligibilitySummary || r.snippet || 'لا يتوفر ملخص إضافي.';
  const facts = [
    ['الدولة', r.country], ['الدرجة', r.degreeLevel], ['التخصص', r.subject],
    ['التمويل', r.funding], ['آخر موعد', r.deadline], ['تاريخ النشر', r.publicationDate]
  ].filter(x => x[1]);
  return `<article class="opp">
    <h3>${esc(title)}</h3>
    <div class="muted">${esc(provider)}</div>
    <div class="facts">${facts.map(x => `<div><b>${esc(x[0])}:</b> ${esc(x[1])}</div>`).join('')}<div>${esc(snippet)}</div></div>
    ${r.status ? `<span class="tag">حالة الفرصة: ${esc(r.status)}</span>` : ''}
    ${r.confidence ? `<span class="tag">${esc(r.confidence)}</span>` : ''}
    ${url ? `<div style="margin-top:8px"><a href="${esc(url)}" target="_blank" rel="noopener">فتح المصدر الأصلي ↗</a></div>` : ''}
    <div class="hint" style="margin-top:8px">هذه نتيجة مرشحة مستخرجة آلياً؛ راجع صفحة الجهة المعلنة وتأكد من الموعد والأهلية قبل التقديم.</div>
    <div class="toolbar">
      <button class="light" onclick="saveResult(${i})">حفظ</button>
      <button class="teal-btn" onclick="sendSearchToTracker(${i})">+ أضف لمتابعة الفرص</button>
      <button class="light" onclick="useForAnalysis(${i})">تحليل الأهلية</button>
    </div>
  </article>`;
}
function renderSaved() {
  const a = get('minhati_saved', []);
  const clearBtn = $('clearAllSavedBtn');
  if (clearBtn) clearBtn.style.display = a.length ? 'inline-flex' : 'none';
  if (!a.length) {
    $('recentSaved').innerHTML = '<div class="empty">لم تحفظ أي فرصة بعد.</div>';
    renderStats();
    return;
  }
  const recent = a.map((r, idx) => ({ r, idx })).slice(-6).reverse();
  $('recentSaved').innerHTML = recent.map(({ r, idx }) => {
    const u = safeUrl(r.url || r.sourceUrl || '');
    return `<article class="opp">
      <h3>${esc(r.title || 'فرصة محفوظة')}</h3>
      <div class="muted">${esc(hostOf(u) || r.provider || '')}</div>
      <div class="facts">${esc(r.snippet || r.eligibilitySummary || 'لا يتوفر ملخص إضافي.')}</div>
      <div class="saved-card-actions">
        ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">فتح الإعلان ↗</a>` : '<span></span>'}
        <div class="saved-card-btns">
          <button class="teal-btn" type="button" onclick="sendSavedToTracker(${idx})">+ للمتابعة</button>
          <button class="danger-btn" type="button" onclick="removeSaved(${idx})">حذف</button>
        </div>
      </div>
    </article>`;
  }).join('');
  renderStats();
}
function removeSaved(idx) {
  const a = get('minhati_saved', []);
  if (idx < 0 || idx >= a.length) return;
  a.splice(idx, 1);
  try {
    put('minhati_saved', a);
    renderSaved();
    toast('تمت إزالة العنصر من المحفوظات');
  } catch (e) { toast(e.message); }
}
async function clearAllSaved() {
  const ok = await customConfirm('هل تريد حذف جميع العناصر المحفوظة مؤخراً؟', 'حذف المحفوظات');
  if (!ok) return;
  try {
    put('minhati_saved', []);
    renderSaved();
    toast('تم مسح جميع العناصر المحفوظة');
  } catch (e) { toast(e.message); }
}
function sendSavedToTracker(idx) {
  const a = get('minhati_saved', []), r = a[idx];
  if (!r) return;
  resetOpportunityForm();
  $('oppName').value = r.title || '';
  $('oppProvider').value = r.provider || r.sourceTitle || hostOf(r.url || '') || '';
  $('oppUrl').value = safeUrl(r.url || r.sourceUrl || '');
  $('oppNotes').value = [r.country ? 'الدولة: ' + r.country : '', r.degreeLevel ? 'الدرجة: ' + r.degreeLevel : '', r.funding ? 'التمويل: ' + r.funding : '', r.deadline ? 'الموعد: ' + r.deadline : '', r.eligibilitySummary || r.snippet || ''].filter(Boolean).join('\n');
  showPage('opportunities');
  $('oppDeadline')?.focus();
  toast('تم نقل الفرصة إلى متابعة الفرص. حدّد الموعد النهائي واضغط حفظ.');
}
function saveResult(i) {
  const r = latestResults[i]; if (!r) return;
  const a = get('minhati_saved', []), url = safeUrl(r.sourceUrl || r.url || '');
  if (!a.some(x => (x.sourceUrl || x.url) === url && url)) a.push({ ...r, url, savedAt: new Date().toISOString() });
  try { put('minhati_saved', a); renderSaved(); toast('تم حفظ الفرصة'); } catch (e) { toast(e.message); }
}
function sendSearchToTracker(i) {
  const r = latestResults[i]; if (!r) return;
  resetOpportunityForm();
  $('oppName').value = r.title || '';
  $('oppProvider').value = r.provider || r.sourceTitle || '';
  $('oppUrl').value = safeUrl(r.sourceUrl || r.url || '');
  $('oppDocuments').value = '';
  $('oppNotes').value = [r.country ? 'الدولة: ' + r.country : '', r.degreeLevel ? 'الدرجة: ' + r.degreeLevel : '', r.funding ? 'التمويل: ' + r.funding : '', r.deadline ? 'الموعد المذكور: ' + r.deadline : '', r.eligibilitySummary || r.snippet || ''].filter(Boolean).join('\n');
  showPage('opportunities');
  $('oppDeadline').focus();
  toast('تم نقل بيانات الفرصة. حدّد الموعد النهائي واضغط حفظ.');
}
function useForAnalysis(i) {
  const r = latestResults[i]; if (!r) return;
  const url = safeUrl(r.sourceUrl || r.url || '');
  $('scholarshipUrl').value = url;
  $('scholarshipInput').value = [r.title, r.provider ? 'الجهة: ' + r.provider : '', r.country ? 'الدولة: ' + r.country : '', r.degreeLevel ? 'الدرجة: ' + r.degreeLevel : '', r.subject ? 'التخصص: ' + r.subject : '', r.funding ? 'التمويل: ' + r.funding : '', r.deadline ? 'آخر موعد: ' + r.deadline : '', r.eligibilitySummary || r.snippet || '', url ? 'المصدر: ' + url : ''].filter(Boolean).join('\n');
  showPage('matches');
  toast('تم نقل بيانات الفرصة للتحليل. أكمل الشروط الرسمية ثم اضغط حلّل.');
}

let activeSearchMode = 'global';

function renderSearchContextPreviews() {
  const profBox = $('searchProfilePreview');
  if (profBox) {
    const p = profile();
    const items = [
      ['المرحلة', p.level],
      ['التخصص', p.major1 || p.majors],
      ['الجنسية', p.nationality],
      ['التمويل', p.funding],
      ['السنة التحضيرية', p.prep],
      ['سنة البدء', p.intake],
      ['المعدل', p.grade ? `${p.grade}%` : '']
    ].filter(([, v]) => String(v || '').trim() !== '');

    if (items.length) {
      profBox.innerHTML = `
        <div class="search-context-head">
          <b><svg aria-hidden="true" class="icon icon-sm"><use href="#ico-user"></use></svg>بيانات ملفك الأكاديمي المستخدمة في البحث</b>
          <button type="button" class="light" onclick="showPage('profile')" style="min-height:30px;padding:4px 10px;font-size:12px">تعديل ملفي</button>
        </div>
        <div class="search-context-pills">${items.map(([k, v]) => `<span class="tag">${esc(k)}: ${esc(v)}</span>`).join('')}</div>`;
    } else {
      profBox.innerHTML = `
        <div class="search-context-head">
          <b><svg aria-hidden="true" class="icon icon-sm"><use href="#ico-alert"></use></svg>ملفك الأكاديمي فارغ حالياً</b>
          <button type="button" class="teal-btn" onclick="showPage('profile')" style="min-height:30px;padding:4px 10px;font-size:12px">إكمال ملفي الآن</button>
        </div>
        <div class="muted">أضف مرحلتك الدراسية وتخصصك وجنسيتك في «ملفي الشخصي» ليتمكن المحرك من البحث نيابةً عنك بدقة.</div>`;
    }
  }

  const srcBox = $('searchSourcesPreview');
  if (srcBox) {
    const sources = get('minhati_sources', []);
    if (sources.length) {
      srcBox.innerHTML = `
        <div class="search-context-head">
          <b><svg aria-hidden="true" class="icon icon-sm"><use href="#ico-bookmark"></use></svg>المصادر المضافة (${sources.length})</b>
          <button type="button" class="light" onclick="showPage('sources')" style="min-height:30px;padding:4px 10px;font-size:12px">إدارة مصادري</button>
        </div>
        <div class="search-context-pills">${sources.map(s => `<span class="tag good">${esc(s.name || hostOf(s.url))}</span>`).join('')}</div>`;
    } else {
      srcBox.innerHTML = `
        <div class="search-context-head">
          <b><svg aria-hidden="true" class="icon icon-sm"><use href="#ico-alert"></use></svg>لا توجد مصادر مضافة بعد</b>
          <button type="button" class="teal-btn" onclick="showPage('sources')" style="min-height:30px;padding:4px 10px;font-size:12px">إضافة مصادر الآن</button>
        </div>
        <div class="muted">أضف مواقع الجامعات والجهات المانحة في قسم «مصادري» لتقييد البحث بها حصرياً.</div>`;
    }
  }
}

function isProfileSourcesCombined() {
  return (activeSearchMode === 'sources' || activeSearchMode === 'profile') && Boolean($('searchCombineToggle')?.checked);
}

function toggleSearchCombine() {
  setSearchMode(activeSearchMode);
  if (typeof syncSearchModeTranslations === 'function') syncSearchModeTranslations();
}

function setSearchMode(mode = 'global') {
  const valid = ['global', 'profile', 'filters', 'sources'];
  activeSearchMode = valid.includes(mode) ? mode : 'global';
  const combined = isProfileSourcesCombined();

  if ($('searchModeInput')) $('searchModeInput').value = combined ? 'profile_sources' : activeSearchMode;
  if ($('searchScope')) $('searchScope').value = (activeSearchMode === 'sources' || combined) ? 'saved' : 'all';

  document.querySelectorAll('.search-mode-btn').forEach(btn => {
    const isAct = btn.dataset.searchMode === activeSearchMode;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });

  renderSearchContextPreviews();

  const cfgMap = {
    global: {
      note: 'اختر المرحلة الدراسية أولاً لتظهر لك فرص البكالوريوس أو الماجستير أو الوظائف فقط، مع تحديد حالة فتح التقديم.',
      qLabel: 'عبارة البحث العالمي',
      qPlaceholder: 'مثال: منح بكالوريوس ممولة بالكامل في هندسة البرمجيات',
      btnText: 'ابحث عالمياً',
      btnIcon: 'globe',
      showProfile: false,
      showSources: false,
      showCombine: false,
      showChips: true,
      showNat: false,
      showCountry: false,
      showStage: true,
      showLang: true,
      showFresh: true
    },
    profile: {
      note: 'يبحث تلقائياً بالاعتماد على بيانات ملفك الأكاديمي (المرحلة، التخصص، الجنسية، التمويل، والسنة التحضيرية).',
      qLabel: 'كلمات إضافية فوق ملفك الشخصي (اختياري)',
      qPlaceholder: 'اختياري: أضف كلمة محددة مثل 2027 أو دولة معينة، أو اتركه فارغاً...',
      btnText: 'ابحث حسب ملفي الشخصي',
      btnIcon: 'user',
      showProfile: true,
      showSources: false,
      showCombine: true,
      showChips: false,
      showNat: false,
      showCountry: false,
      showStage: false,
      showLang: false,
      showFresh: false
    },
    filters: {
      note: 'يبحث وفق عبارة البحث مع الفلاتر التي تختارها هنا فقط (الجنسية، دولة الدراسة، المرحلة، اللغة، والحداثة).',
      qLabel: 'عبارة البحث (اختياري مع الفلاتر)',
      qPlaceholder: 'مثال: منح ممولة بالكامل أو تدريب أو وظيفة...',
      btnText: 'ابحث حسب الاختيارات',
      btnIcon: 'search',
      showProfile: false,
      showSources: false,
      showCombine: false,
      showChips: true,
      showNat: true,
      showCountry: true,
      showStage: true,
      showLang: true,
      showFresh: true
    },
    sources: {
      note: 'يقيّد البحث حصرياً داخل المواقع والنطاقات المضافة في قسم «مصادري» دون الخروج لمواقع أخرى.',
      qLabel: 'ما الذي تبحث عنه داخل مصادرك؟',
      qPlaceholder: 'مثال: منح بكالوريوس، سنة تحضيرية، ماجستير...',
      btnText: 'ابحث ضمن مصادري',
      btnIcon: 'bookmark',
      showProfile: false,
      showSources: true,
      showCombine: true,
      showChips: true,
      showNat: false,
      showCountry: false,
      showStage: false,
      showLang: true,
      showFresh: true
    }
  };

  let cfg = { ...cfgMap[activeSearchMode] };
  if (combined) {
    cfg.note = 'يبحث تلقائياً ببيانات ملفك الأكاديمي (المرحلة، التخصص، الجنسية، التمويل، والسنة التحضيرية) حصرياً داخل المواقع المضافة في قسم «مصادري».';
    cfg.qLabel = 'كلمات إضافية فوق ملفك ومصادرك (اختياري)';
    cfg.qPlaceholder = 'اختياري: أضف كلمة محددة مثل 2027 أو دولة معينة، أو اتركه فارغاً للبحث بملفك داخل مصادرك...';
    cfg.btnText = 'ابحث ضمن مصادري حسب ملفي';
    cfg.btnIcon = 'sparkles';
    cfg.showProfile = true;
    cfg.showSources = true;
    cfg.showChips = false;
    cfg.showLang = false;
    cfg.showFresh = true;
  }

  if ($('searchModeNote')) $('searchModeNote').textContent = cfg.note;
  if ($('searchQueryLabel')) $('searchQueryLabel').textContent = cfg.qLabel;
  if ($('query')) $('query').placeholder = cfg.qPlaceholder;

  const combineWrap = $('searchCombineWrap');
  if (combineWrap) {
    combineWrap.style.display = cfg.showCombine ? 'flex' : 'none';
    combineWrap.classList.toggle('is-on', combined);
    if ($('searchCombineTitle')) {
      $('searchCombineTitle').textContent = activeSearchMode === 'profile'
        ? 'تقييد البحث حسب ملفي داخل «مصادري» فقط'
        : 'مطابقة البحث داخل مصادري مع ملفي الأكاديمي';
    }
    if ($('searchCombineSub')) {
      $('searchCombineSub').textContent = activeSearchMode === 'profile'
        ? 'يبحث ببيانات ملفك الأكاديمي حصرياً داخل المواقع المضافة في قسم مصادري دون الخروج لمواقع أخرى.'
        : 'يفحص الفرص داخل مصادرك المضافة بما يناسب مرحلتك وتخصصك وجنسيتك والتمويل المطلوب.';
    }
    if ($('searchCombineBadge')) {
      $('searchCombineBadge').style.display = combined ? 'inline-flex' : 'none';
    }
  }

  const setVis = (id, show) => { if ($(id)) $(id).style.display = show ? '' : 'none'; };
  setVis('searchProfilePreview', cfg.showProfile);
  setVis('searchSourcesPreview', cfg.showSources);
  setVis('searchQuickChipsWrap', cfg.showChips);
  setVis('searchFilterNatWrap', cfg.showNat);
  setVis('searchFilterCountryWrap', cfg.showCountry);
  setVis('searchFilterStageWrap', activeSearchMode === 'filters' && cfg.showStage);
  setVis('searchGlobalStageWrap', activeSearchMode === 'global' && cfg.showStage);
  setVis('searchFilterLangWrap', cfg.showLang);
  setVis('searchFilterFreshWrap', cfg.showFresh);

  const btn = $('searchBtn');
  if (btn && !btn.disabled) {
    btn.innerHTML = `${svgIcon(cfg.btnIcon)}<span>${cfg.btnText}</span>`;
  }
  if (typeof syncSearchModeTranslations === 'function') syncSearchModeTranslations();
}

async function runSearchMode(mode = activeSearchMode) {
  if (mode && mode !== activeSearchMode) setSearchMode(mode);
  const qEl = $('query');
  const qVal = (qEl?.value || '').trim();
  if (qVal && typeof guardField === 'function') {
    if (!guardField(qEl, { fieldAr: 'عبارة البحث', fieldEn: 'Search Query', minChars: 2, allowShortEntity: true })) return;
  }
  const combined = isProfileSourcesCombined();
  const currentMode = combined ? 'profile_sources' : activeSearchMode;
  if ((currentMode === 'profile' || currentMode === 'profile_sources') && !accountRequireWorkspaceAccess('profile')) return;
  const isEnUi = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const modeMeta = {
    global:          { label: isEnUi ? 'Open Global Search' : 'بحث عالمي مفتوح', btnText: isEnUi ? 'Search Globally' : 'ابحث عالمياً', btnIcon: 'globe' },
    profile:         { label: isEnUi ? 'Search by My Profile' : 'بحث حسب ملفي الشخصي', btnText: isEnUi ? 'Search by My Profile' : 'ابحث حسب ملفي الشخصي', btnIcon: 'user' },
    filters:         { label: isEnUi ? 'Search by Custom Filters' : 'بحث حسب الاختيارات', btnText: isEnUi ? 'Search by Filters' : 'ابحث حسب الاختيارات', btnIcon: 'search' },
    sources:         { label: isEnUi ? 'Search My Sources Only' : 'بحث ضمن مصادري فقط', btnText: isEnUi ? 'Search My Sources' : 'ابحث ضمن مصادري', btnIcon: 'bookmark' },
    profile_sources: { label: isEnUi ? 'My Sources × My Profile' : 'بحث ضمن مصادري حسب ملفي', btnText: isEnUi ? 'Search My Sources by Profile' : 'ابحث ضمن مصادري حسب ملفي', btnIcon: 'sparkles' }
  };
  const meta = modeMeta[currentMode] || modeMeta.global;

  const rawQuery = ($('query')?.value || '').trim();
  const searchLang = $('searchLang')?.value || 'ar';
  const sources = get('minhati_sources', []);
  const p = profile();

  let q = '';
  let country = '';
  let applicantNationality = '';
  let scope = 'all';
  let age = '';
  let domains = [];

  if (currentMode === 'global') {
    if (!rawQuery) { toast('اكتب عبارة البحث أولاً للبحث العالمي المفتوح'); $('query')?.focus(); return; }
    q = rawQuery;
    const globalStage = $('searchGlobalStage')?.value || '';
    const globalStageLabels = { bachelor: "بكالوريوس undergraduate bachelor's degree scholarships", master: "ماجستير postgraduate master's degree scholarships", job: "وظائف jobs career vacancies" };
    if (globalStage && globalStageLabels[globalStage]) q += ' ' + globalStageLabels[globalStage];
    if (searchLang === 'ar' && !/منحة|وظيفة|تدريب/u.test(q)) q += globalStage === 'job' ? ' وظائف رسمية' : ' منحة دراسية رسمية';
    else if (searchLang === 'en' && !/scholarship|job|internship/i.test(q)) q += globalStage === 'job' ? ' official jobs' : ' scholarship official';
    age = $('freshness')?.value || '';
    scope = 'all';
    domains = [];
  } else if (currentMode === 'profile') {
    const parts = [];
    const level = (p.level || '').trim();
    const major1 = (p.major1 || '').trim();
    const majors = (p.majors || '').trim();
    const nat = (p.nationality || '').trim();
    const funding = (p.funding || '').trim();
    const prep = (p.prep || '').trim();
    const intake = (p.intake || '').trim();
    const grade = (p.grade || '').trim();

    if (!level && !major1 && !nat) {
      toast('أكمل بيانات «ملفي الشخصي» أولاً (المرحلة أو التخصص أو الجنسية) لتفعيل البحث حسب الملف.');
      showPage('profile');
      return;
    }

    if (rawQuery) parts.push(rawQuery);
    parts.push(`fully funded ${level || 'university'} scholarships`);
    if (major1) parts.push(`in ${major1}`);
    else if (majors) parts.push(`in ${majors}`);
    if (funding) parts.push(`funding: ${funding}`);
    if (prep && !/لا أحتاج/.test(prep)) parts.push('with preparatory language year');
    if (intake) parts.push(`intake ${intake}`);
    if (grade) parts.push(`GPA ${grade}%`);
    if (nat) {
      applicantNationality = nat;
      parts.push(`Applicant nationality: ${nat}. Find scholarships open to this nationality and exclude ineligible ones.`);
    }
    q = parts.join(' ');
    scope = 'all';
    domains = [];
  } else if (currentMode === 'filters') {
    applicantNationality = $('applicantNationality')?.value.trim() || '';
    country = $('country')?.value.trim() || '';
    age = $('freshness')?.value || '';
    const searchStage = $('searchStage')?.value || '';
    const stageLabels = {
      bachelor: "Bachelor's undergraduate scholarship",
      master: "Master's graduate scholarship",
      phd: 'PhD doctoral fellowship',
      job: 'Job / career vacancy',
      internship: 'Internship opportunity'
    };

    if (!rawQuery && !country && !applicantNationality && !searchStage) {
      toast('اكتب عبارة بحث أو اختر فلتراً واحداً على الأقل (الدولة، الجنسية، أو المرحلة).');
      return;
    }
    q = rawQuery || (searchLang === 'en' ? 'fully funded scholarships official' : 'منح دراسية ممولة بالكامل رسمية');
    if (applicantNationality) q += ` Applicant nationality: ${applicantNationality}. Find opportunities open to this nationality and exclude explicitly ineligible ones.`;
    if (country) q += ` Preferred study destination: ${country}.`;
    if (searchStage && stageLabels[searchStage]) q += ` Target level/type: ${stageLabels[searchStage]}.`;
    scope = 'all';
    domains = [];
  } else if (currentMode === 'profile_sources') {
    domains = sources.map(s => hostOf(s.url)).filter(Boolean);
    if (!domains.length) {
      toast('أضف مصادر أولاً من قسم «مصادري» ثم أعد المحاولة.');
      showPage('sources');
      return;
    }
    const level = (p.level || '').trim();
    const major1 = (p.major1 || '').trim();
    const majors = (p.majors || '').trim();
    const nat = (p.nationality || '').trim();
    const funding = (p.funding || '').trim();
    const prep = (p.prep || '').trim();
    const intake = (p.intake || '').trim();
    const grade = (p.grade || '').trim();

    if (!level && !major1 && !nat) {
      toast('أكمل بيانات «ملفي الشخصي» أولاً (المرحلة أو التخصص أو الجنسية) لتفعيل المطابقة مع مصادرك.');
      showPage('profile');
      return;
    }

    const parts = [];
    if (rawQuery) parts.push(rawQuery);
    parts.push(`fully funded ${level || 'university'} scholarships`);
    if (major1) parts.push(`in ${major1}`);
    else if (majors) parts.push(`in ${majors}`);
    if (funding) parts.push(`funding: ${funding}`);
    if (prep && !/لا أحتاج/.test(prep)) parts.push('with preparatory language year');
    if (intake) parts.push(`intake ${intake}`);
    if (grade) parts.push(`GPA ${grade}%`);
    if (nat) {
      applicantNationality = nat;
      parts.push(`Applicant nationality: ${nat}. Find scholarships open to this nationality and exclude ineligible ones.`);
    }
    q = parts.join(' ');
    age = $('freshness')?.value || '';
    scope = 'saved';
  } else if (currentMode === 'sources') {
    domains = sources.map(s => hostOf(s.url)).filter(Boolean);
    if (!domains.length) {
      toast('أضف مصادر أولاً من قسم «مصادري» ثم أعد المحاولة.');
      showPage('sources');
      return;
    }
    q = rawQuery || (searchLang === 'en' ? 'scholarships official opportunities' : 'منح دراسية فرص رسمية');
    age = $('freshness')?.value || '';
    scope = 'saved';
  }

  const btn = $('searchBtn');
  const status = $('searchStatus'), resultsEl = $('searchResults');
  const modeBadge = $('searchModeBadge'), countBadge = $('searchResultCountBadge');

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${svgIcon('refresh')}<span>جارٍ تنفيذ ${meta.label}...</span>`;
  }
  if (modeBadge) {
    modeBadge.style.display = 'inline-flex';
    modeBadge.textContent = meta.label;
  }
  if (countBadge) countBadge.style.display = 'none';

  status.textContent = `جارٍ تنفيذ «${meta.label}»...`;
  resultsEl.innerHTML = '<div class="empty">جارٍ البحث وجمع الفرص والمصادر الرسمية...</div>';
  $('searchSources').textContent = '';
  $('searchAttribution').innerHTML = '';

  try {
    const x = aiSettings();
    if (!x.worker) throw new Error('أدخل رابط Cloudflare Worker أولاً من الإعدادات.');
    const response = await fetchWithTimeout(x.worker + '/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: q,
        searchMode: currentMode,
        country,
        nationality: applicantNationality,
        applicantNationality,
        scope,
        freshness: age,
        availability: $('searchAvailability')?.value || 'open',
        stage: currentMode === 'global' ? ($('searchGlobalStage')?.value || '') : (currentMode === 'filters' ? ($('searchStage')?.value || '') : ''),
        domains,
        language: 'auto',
        multilingual: true
      })
    }, 95000);
    const data = await readJsonResponse(response);
    if (!response.ok || data.ok === false) throw new Error(data.error || 'تعذر تنفيذ البحث.');

    const found = Array.isArray(data.results) ? data.results : [];
    latestResults = found.map(r => ({
      ...r,
      sourceUrl: safeUrl(r.sourceUrl || r.url || ''),
      url: safeUrl(r.sourceUrl || r.url || '')
    })).filter(r => r.title);
    try { put('minhati_latest_results_v1', latestResults); } catch {}

    if (latestResults.length) {
      resultsEl.innerHTML = latestResults.map((r, i) => resultCard(r, i)).join('');
      if (countBadge) {
        countBadge.style.display = 'inline-flex';
        countBadge.textContent = `${latestResults.length} نتيجة`;
      }
      status.textContent = `اكتمل «${meta.label}» — عُثر على ${latestResults.length} نتيجة مرشحة. تحقق من المصدر الرسمي قبل التقديم.`;
    } else if ((typeof data.summary === 'string' && data.summary.trim()) || (typeof data.answer === 'string' && data.answer.trim())) {
      const fallbackText = (typeof data.summary === 'string' && data.summary.trim()) ? data.summary : data.answer;
      resultsEl.innerHTML = `<div class="notice info"><b>ملخص ${esc(meta.label)}</b><div style="white-space:pre-wrap;margin-top:8px">${esc(fallbackText)}</div><div class="hint" style="margin-top:8px">لم يتم استخراج بطاقات فرص منظمة في هذه المحاولة. جرّب تعديل عبارة البحث أو توسيعها.</div></div>`;
      status.textContent = `اكتمل «${meta.label}» دون بطاقات منظمة.`;
    } else {
      resultsEl.innerHTML = '<div class="empty">لم يعثر البحث على فرص منظمة مرتبطة بمصادر قابلة للتحقق في هذه المحاولة. جرّب عبارة أوسع.</div>';
      status.textContent = `اكتمل «${meta.label}» دون نتائج منظمة.`;
    }

    const sourcesFound = Array.isArray(data.sources) ? data.sources : [];
    let srcHtml = sourcesFound.length ? '<b>مصادر الويب المستخدمة:</b><ul>' + sourcesFound.map(s => { const u = safeUrl(s.url); return `<li>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(s.title || hostOf(u))}</a>` : esc(s.title || 'مصدر')}</li>`; }).join('') + '</ul>' : '';
    if (data.summary && latestResults.length) srcHtml += '<div class="notice info" style="margin-top:10px"><b>ملخص البحث:</b> ' + esc(data.summary) + '</div>';
    if (Array.isArray(data.searchQueries) && data.searchQueries.length) srcHtml += '<div class="hint"><b>عبارات البحث:</b> ' + data.searchQueries.map(esc).join(' · ') + '</div>';
    $('searchSources').innerHTML = srcHtml;

    if (data.searchEntryPointHtml) {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
      iframe.setAttribute('title', 'Google Search suggestions');
      iframe.style.cssText = 'width:100%;border:0;min-height:70px;border-radius:10px;background:#fff';
      iframe.srcdoc = data.searchEntryPointHtml;
      $('searchAttribution').appendChild(iframe);
    }
    aiConnectionVerified = true; health(); renderStats();
  } catch (e) {
    resultsEl.innerHTML = '<div class="notice danger">' + esc(e.message) + '</div>';
    status.textContent = 'لم يكتمل البحث.';
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${svgIcon(meta.btnIcon)}<span>${meta.btnText}</span>`;
    }
  }
}

function runSearch() {
  return runSearchMode(activeSearchMode);
}

function quickSearch() {
  setSearchMode('profile');
  return runSearchMode('profile');
}

/* ---------- Opportunity Tracker + Cross-Studio Links ---------- */
const OPP_STAGES = ['Found', 'Verified', 'In Progress', 'Waiting for Others', 'Submitted', 'Result Out'];
function getOpportunities() {
  // Keep legacy records visible even when older versions used numeric IDs,
  // omitted deadlines, or wrapped the array in an object.
  const stored = get(OPP_STORE_KEY, []);
  const source = Array.isArray(stored) ? stored
    : Array.isArray(stored?.opportunities) ? stored.opportunities
    : Array.isArray(stored?.items) ? stored.items
    : Array.isArray(stored?.records) ? stored.records : [];
  return source.filter(o => o && typeof o === 'object' && !Array.isArray(o)).map((o, i) => {
    const id = o.id == null || String(o.id).trim() === '' ? `opp_legacy_${i}` : String(o.id);
    const rawName = o.name ?? o.title ?? o.opportunityName ?? o.scholarshipName ?? o.programName ?? '';
    const rawDeadline = o.deadline ?? o.deadlineDate ?? o.closingDate ?? o.applicationDeadline ?? '';
    return {
      ...o,
      id,
      name: String(rawName).trim() || `فرصة محفوظة ${i + 1}`,
      deadline: rawDeadline == null ? '' : String(rawDeadline).slice(0, 40),
      kind: ['scholarship', 'job', 'internship'].includes(o.kind) ? o.kind : 'scholarship',
      status: OPP_STAGES.includes(o.status) ? o.status : 'Found',
      eligible: ['yes', 'no', 'check'].includes(o.eligible) ? o.eligible : 'check',
      others: Array.isArray(o.others) ? o.others.map(t => typeof t === 'string' ? { text: t, done: false } : t).filter(t => t && typeof t.text === 'string') : [],
      mine: Array.isArray(o.mine) ? o.mine.map(t => typeof t === 'string' ? { text: t, done: false } : t).filter(t => t && typeof t.text === 'string') : []
    };
  });
}
function saveOpportunities(a) {
  const ok = put(OPP_STORE_KEY, a);
  if (!ok) toast('تعذر حفظ الفرص. حاول مجدداً.');
  return ok;
}
function zonedDeadline(date, time, tz) {
  const [y, m, d] = date.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
  const base = Date.UTC(y, m - 1, d, hh, mm, 0);
  try {
    let guess = base;
    for (let i = 0; i < 3; i++) {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess));
      const v = {}; parts.forEach(p => v[p.type] = p.value);
      guess += base - Date.UTC(+v.year, +v.month - 1, +v.day, +v.hour, +v.minute);
    }
    return new Date(guess);
  } catch { return new Date(date + 'T' + time + ':00'); }
}
function calcOppDates(o) {
  const deadline = zonedDeadline(o.deadline, o.deadlineTime || '23:59', o.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone);
  const days = Number.isNaN(deadline.getTime()) ? null : Math.ceil((deadline - new Date()) / 86400000);
  const start = o.deadline ? new Date(o.deadline + 'T12:00:00') : new Date(NaN);
  if (!Number.isNaN(start.getTime())) start.setDate(start.getDate() - Math.max(0, Number(o.waitDays) || 0) - Math.min(5, Math.max(3, Number(o.buffer) || 4)));
  const startDate = Number.isNaN(start.getTime()) ? '—' : [start.getFullYear(), String(start.getMonth() + 1).padStart(2, '0'), String(start.getDate()).padStart(2, '0')].join('-');
  return { days, startDate, deadline };
}
function opportunityPriority(o) { const n = Number.parseInt(o?.priority, 10); return Number.isFinite(n) && n >= 1 && n <= 5 ? n : 3; }
function opportunityDeadlineTimestamp(o) {
  if (!o?.deadline || !/^\d{4}-\d{2}-\d{2}$/.test(o.deadline)) return Number.POSITIVE_INFINITY;
  const time = /^\d{2}:\d{2}$/.test(o.deadlineTime || '') ? o.deadlineTime : '23:59';
  const d = zonedDeadline(o.deadline, time, o.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone);
  return (d instanceof Date && !Number.isNaN(d.getTime())) ? d.getTime() : Number.POSITIVE_INFINITY;
}

async function addOpportunity() {
  const name = $('oppName').value.trim(), deadline = $('oppDeadline').value;
  if (!name || (!deadline && !editingOpportunityId)) { toast('أدخل اسم الفرصة والموعد النهائي أولاً'); return; }
  if (deadline && new Date(deadline + 'T23:59:00') < new Date()) {
    const ok = await customConfirm('الموعد المدخل يبدو في الماضي. هل تريد حفظ الفرصة رغم ذلك؟');
    if (!ok) return;
  }
  const elFields = [['الجنسية/الإقامة', $('oppNationality').value], ['حد العمر', $('oppAge').value], ['الدرجة والمعدل', $('oppDegree').value], ['اختبار اللغة', $('oppLanguage').value], ['المستندات', $('oppDocuments').value]];
  const unverified = elFields.filter(x => !x[1].trim()).map(x => x[0]);
  let eligible = $('oppEligible').value, eligibilityNote = $('oppEligibilityNote').value.trim();
  if (unverified.length && eligible === 'yes') {
    eligible = 'check';
    eligibilityNote = (eligibilityNote ? eligibilityNote + ' · ' : '') + 'يحتاج التحقق من: ' + unverified.join('، ');
  }

  const a = getOpportunities(), existing = editingOpportunityId ? a.find(x => x.id === editingOpportunityId) : null;
  const preserveTasks = (kind) => {
    const lines = $('opp' + (kind === 'others' ? 'Others' : 'Mine')).value.split(/\n+/).map(x => x.trim()).filter(Boolean);
    return lines.map(text => {
      const old = (existing?.[kind] || []).find(t => t.text === text);
      return { text, done: old ? !!old.done : false };
    });
  };
  const payload = {
    name, kind: $('oppKind').value, provider: $('oppProvider').value.trim(), url: safeUrl($('oppUrl').value.trim()),
    nationality: $('oppNationality').value.trim(), age: $('oppAge').value.trim(), degree: $('oppDegree').value.trim(),
    language: $('oppLanguage').value.trim(), documents: $('oppDocuments').value.trim(), eligible, eligibilityNote,
    deadline: deadline || (existing?.deadline || ''), deadlineTime: $('oppDeadlineTime').value || existing?.deadlineTime || '23:59', timezone: $('oppTimezone').value.trim() || (Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'),
    waitDays: Number($('oppWaitDays').value) || 0, buffer: Number($('oppBuffer').value) || 4, priority: Number($('oppPriority').value) || 3,
    others: preserveTasks('others'), mine: preserveTasks('mine'), missing: $('oppMissing').value.trim(), notes: $('oppNotes').value.trim()
  };

  if (existing) {
    Object.assign(existing, payload);
    if (!saveOpportunities(a)) return;
    toast('تم تحديث الفرصة بنجاح');
  } else {
    a.unshift({ id: 'opp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), ...payload, status: 'Found', foundDate: new Date().toISOString(), submissionDate: '', outcome: 'none' });
    if (!saveOpportunities(a)) return;
    toast('تم حفظ الفرصة وخطة العمل');
  }
  resetOpportunityForm();
  renderOpportunityTracker();
  renderStats();
  renderDashboardDeadlines();
 
  renderJourney();
}
function editOpportunity(id) {
  const o = getOpportunities().find(x => x.id === id); if (!o) return;
  const fold = $('oppFormFold');
  if (fold) fold.open = true;
  editingOpportunityId = id;
  const map = {
    oppName: o.name, oppKind: o.kind, oppProvider: o.provider, oppUrl: o.url, oppNationality: o.nationality,
    oppAge: o.age, oppDegree: o.degree, oppLanguage: o.language, oppDocuments: o.documents, oppEligible: o.eligible,
    oppEligibilityNote: o.eligibilityNote, oppDeadline: o.deadline, oppDeadlineTime: o.deadlineTime || '23:59',
    oppTimezone: o.timezone, oppWaitDays: o.waitDays, oppBuffer: o.buffer, oppPriority: opportunityPriority(o),
    oppOthers: (o.others || []).map(t => t.text).join('\n'), oppMine: (o.mine || []).map(t => t.text).join('\n'),
    oppMissing: o.missing, oppNotes: o.notes
  };
  Object.entries(map).forEach(([k, v]) => { if ($(k)) $(k).value = v ?? ''; });
  $('oppSaveBtn').textContent = 'حفظ التعديلات';
  $('oppName').focus();
  if (fold) fold.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}
function resetOpportunityForm() {
  editingOpportunityId = null;
  ['oppName','oppProvider','oppUrl','oppNationality','oppAge','oppDegree','oppLanguage','oppDocuments','oppEligibilityNote','oppDeadline','oppMissing','oppNotes','oppOthers','oppMine'].forEach(id => $(id).value = '');
  $('oppDeadlineTime').value = '23:59'; $('oppWaitDays').value = '7'; $('oppBuffer').value = '5';
  $('oppPriority').value = '3'; $('oppEligible').value = 'check'; $('oppKind').value = 'scholarship';
  $('oppTimezone').value = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  $('oppSaveBtn').textContent = 'حفظ الفرصة وخطة العمل';
}

/* Cross-Module Studio Launchers from Opportunity Tracker */
function oppSummaryText(o) {
  return [
    o.name,
    o.provider ? 'الجهة: ' + o.provider : '',
    o.nationality ? 'الجنسية/الإقامة: ' + o.nationality : '',
    o.age ? 'العمر: ' + o.age : '',
    o.degree ? 'المؤهل والمعدل: ' + o.degree : '',
    o.language ? 'اللغة: ' + o.language : '',
    o.documents ? 'المستندات:\n' + o.documents : '',
    o.missing ? 'النواقص:\n' + o.missing : '',
    o.notes ? 'ملاحظات:\n' + o.notes : ''
  ].filter(Boolean).join('\n');
}
function analyzeOpportunity(id) {
  const o = getOpportunities().find(x => x.id === id); if (!o) return;
  $('scholarshipUrl').value = o.url || '';
  $('scholarshipInput').value = oppSummaryText(o);
  showPage('matches');
  toast('تم نقل الفرصة إلى تحليل الأهلية');
}
function createMotivationForOpportunity(id) {
  const o = getOpportunities().find(x => x.id === id); if (!o) return;
  setLetterType(o.kind === 'scholarship' ? 'bachelor' : 'job');
  $('motScholarship').value = o.name || '';
  $('motUniversity').value = o.provider || '';
  $('motOfficialUrl').value = o.url || '';
  $('motRequirements').value = oppSummaryText(o);
  showPage('motivation');
  toast('تم تجهيز استوديو الرسائل لهذه الفرصة');
}
function createCVForOpportunity(id) {
  const o = getOpportunities().find(x => x.id === id); if (!o) return;
  setCVType(o.kind === 'scholarship' ? 'bachelor' : 'job');
  $('cvScholarship').value = o.name || '';
  $('cvUniversity').value = o.provider || '';
  $('cvOfficialUrl').value = o.url || '';
  $('cvRequirements').value = oppSummaryText(o);
  showPage('cv');
  toast('تم تجهيز استوديو السيرة الذاتية لهذه الفرصة');
}
function prepInterviewForOpportunity(id) {
  const o = getOpportunities().find(x => x.id === id); if (!o) return;
  $('intType').value = o.kind === 'job' ? 'job' : o.kind === 'internship' ? 'internship' : 'scholarship';
  $('intTarget').value = [o.name, o.provider].filter(Boolean).join(' — ');
  $('intDescription').value = oppSummaryText(o);
  showPage('interview');
  toast('تم نقل الفرصة إلى مختبر المقابلات');
}

function taskMarkup(items, id, kind) {
  if (!items?.length) return '<div class="opp-small">لا توجد مهام مسجلة.</div>';
  return '<ul>' + items.map((t, i) => `<li><label style="display:inline-flex;align-items:center;margin:0;font-weight:600;cursor:pointer"><input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleOppTask(${jsArg(id)},${jsArg(kind)},${i},this.checked)"><span style="${t.done ? 'text-decoration:line-through;opacity:.55' : ''}">${esc(t.text)}</span></label></li>`).join('') + '</ul>';
}
function toggleOppTask(id, kind, idx, checked) {
  const a = getOpportunities(), o = a.find(x => x.id === id); if (!o) return;
  o[kind][idx].done = checked;
  saveOpportunities(a);
  renderOpportunityTracker();
}
async function advanceOpportunity(id) {
  const a = getOpportunities(), o = a.find(x => x.id === id); if (!o) return;
  if (o.eligible === 'no') { toast('الفرصة مصنفة غير مؤهلة. عدّل حالة الأهلية أولاً.'); return; }
  const i = OPP_STAGES.indexOf(o.status);
  if (i < 0 || i >= OPP_STAGES.length - 1) return;
  const next = OPP_STAGES[i + 1];
  if (next === 'Submitted' && ((o.others || []).some(x => !x.done) || (o.mine || []).some(x => !x.done))) {
    const ok = await customConfirm('ما زالت هناك مهام غير مكتملة. هل أنت متأكد أنك قدّمت الطلب فعلاً؟');
    if (!ok) return;
  }
  o.status = next;
  if (next === 'Submitted' && !o.submissionDate) o.submissionDate = new Date().toISOString();
  saveOpportunities(a);
  renderOpportunityTracker(); renderStats(); renderDashboardDeadlines();
}
function setOppOutcome(id, value) {
  const a = getOpportunities(), o = a.find(x => x.id === id); if (!o) return;
  o.outcome = value; saveOpportunities(a); renderOpportunityTracker();
  if (['interview', 'accepted'].includes(value)) toast('مبروك! اضغط «مختبر المقابلات» في بطاقة الفرصة للتدرّب على الأسئلة المتوقعة');
}
function setOppPriority(id, value) {
  const n = Number.parseInt(value, 10); if (!Number.isFinite(n) || n < 1 || n > 5) return;
  const a = getOpportunities(), o = a.find(x => x.id === id); if (!o) return;
  o.priority = n; saveOpportunities(a); renderOpportunityTracker(); toast('تم تحديث الأولوية');
}
async function deleteOpportunity(id) {
  const ok = await customConfirm('هل تريد حذف هذه الفرصة نهائياً من السجل؟');
  if (!ok) return;
  saveOpportunities(getOpportunities().filter(x => x.id !== id));
  renderOpportunityTracker(); renderStats(); renderDashboardDeadlines();
  toast('تم حذف الفرصة');
}

function renderOpportunityTracker() {
  const a = getOpportunities(), list = $('opportunityList'), alerts = $('oppAlerts');
  if (!list || !alerts) return;
  const now = new Date();
  const q = ($('oppSearch')?.value || '').trim().toLowerCase();
  const filter = $('oppFilter')?.value || 'all';
  const sort = $('oppSort')?.value || 'deadline';

  let alertLines = [];
  a.forEach(o => {
    const d = calcOppDates(o), submitted = ['Submitted', 'Result Out'].includes(o.status);
    if (o.eligible === 'no' || submitted) return;
    if (d.days !== null && d.days < 0) alertLines.push(`[منتهي] ${o.name}: انتهى الموعد منذ ${Math.abs(d.days)} يوم ولم يُقدّم بعد.`);
    else if (d.days !== null && d.days === 0) alertLines.push(`[عاجل] ${o.name}: اليوم هو آخر موعد للتقديم!`);
    else if (d.days !== null && d.days <= 7) alertLines.push(`[عاجل] ${o.name}: متبقي ${d.days} يوم ولم يُقدّم بعد.`);
    else if (OPP_STAGES.indexOf(o.status) < OPP_STAGES.indexOf('In Progress') && now >= new Date(d.startDate + 'T00:00:00')) {
      alertLines.push(`[تذكير] ${o.name}: حان تاريخ البدء المخطط (${d.startDate}).`);
    }
  });

  const filtered = a.filter(o => {
    if (q && !(o.name + ' ' + (o.provider || '') + ' ' + (o.notes || '')).toLowerCase().includes(q)) return false;
    const d = calcOppDates(o), submitted = ['Submitted', 'Result Out'].includes(o.status);
    if (filter === 'urgent') return !submitted && o.eligible !== 'no' && d.days !== null && d.days <= 7;
    if (filter === 'active') return !submitted && o.eligible !== 'no';
    if (filter === 'submitted') return submitted;
    if (filter === 'ineligible') return o.eligible === 'no';
    return true;
  });

  const countLabel = $('oppCountLabel');
  if (countLabel) countLabel.textContent = `إجمالي الفرص المحفوظة: ${a.length} · الظاهرة حالياً: ${filtered.length}`;

  const ordered = [...filtered].sort((x, y) => {
    if (sort === 'priority') return (opportunityPriority(x) - opportunityPriority(y)) || (opportunityDeadlineTimestamp(x) - opportunityDeadlineTimestamp(y));
    if (sort === 'newest') return (Date.parse(y.foundDate || '') - Date.parse(x.foundDate || '')) || (opportunityDeadlineTimestamp(x) - opportunityDeadlineTimestamp(y));
    return opportunityDeadlineTimestamp(x) - opportunityDeadlineTimestamp(y);
  });

  list.innerHTML = ordered.length ? ordered.map(o => {
    const d = calcOppDates(o), isNo = o.eligible === 'no', submitted = ['Submitted', 'Result Out'].includes(o.status);
    const red = d.days !== null && d.days <= 7 && !submitted && !isNo;
    const orange = !submitted && !isNo && OPP_STAGES.indexOf(o.status) < OPP_STAGES.indexOf('In Progress') && now >= new Date(d.startDate + 'T00:00:00');
    const alertBadge = red ? '<span class="opp-pill bad">تنبيه أحمر: ≤7 أيام</span>' : orange ? '<span class="opp-pill warn">حان موعد البدء</span>' : submitted ? '<span class="opp-pill good">تم التقديم</span>' : '';
    const elBadge = { yes: '<span class="opp-pill good">مؤهل: Yes</span>', check: '<span class="opp-pill warn">تحقق: Check</span>', no: '<span class="opp-pill bad">غير مؤهل</span>' }[o.eligible] || '';
    const next = OPP_STAGES[OPP_STAGES.indexOf(o.status) + 1];
    let deadlineText;
    if (!o.deadline || !Number.isFinite(d.deadline?.getTime?.())) deadlineText = 'غير محدد — اضغط تعديل لإضافته';
    else { try { deadlineText = d.deadline.toLocaleString('ar', { dateStyle: 'long', timeStyle: 'short', timeZone: o.timezone || undefined }); } catch { deadlineText = o.deadline; } }
    let startDateLabel = d.startDate || 'غير محدد';
    try { if (d.startDate) startDateLabel = new Date(d.startDate + 'T00:00:00').toLocaleDateString('ar', { year:'numeric', month:'long', day:'numeric' }); } catch {}
    const countdownLabel = d.days === null ? 'المدة غير محددة' : d.days < 0 ? `انتهى الموعد منذ ${Math.abs(d.days)} يوم` : d.days === 0 ? 'آخر يوم للتقديم' : `متبقي ${d.days} يوم`;
    const countdownClass = (d.days !== null && d.days < 0) || red ? 'urgent' : '';

    return `<article class="opp-card ${isNo ? 'ineligible' : ''}">
      <div class="opp-card-head">
        <div class="opp-title-wrap"><span class="opp-type-kicker">${o.kind === 'job' ? 'فرصة عمل' : o.kind === 'internship' ? 'فرصة تدريب' : 'فرصة تعليمية'}</span><h3>${esc(o.name)}</h3>${o.provider ? `<div class="opp-provider-line">${esc(o.provider)}</div>` : ''}</div>
        <label class="opp-priority-control"><span>الأولوية</span><select aria-label="أولوية ${esc(o.name)}" onchange="setOppPriority(${jsArg(o.id)},this.value)">${[1,2,3,4,5].map(n => `<option value="${n}" ${opportunityPriority(o) === n ? 'selected' : ''}>${n} · ${{1:'عاجلة',2:'عالية',3:'متوسطة',4:'منخفضة',5:'لاحقاً'}[n]}</option>`).join('')}</select></label>
      </div>
      <div class="opp-meta">
        ${elBadge}
        <span class="opp-pill stage-pill">${({Found:'تم العثور عليها',Verified:'تم التحقق', 'In Progress':'قيد التجهيز','Waiting for Others':'بانتظار الآخرين',Submitted:'تم التقديم','Result Out':'ظهرت النتيجة'})[o.status] || esc(o.status)}</span>
        ${alertBadge}
      </div>
      <div class="opp-date-panel">
        <div class="opp-date-box deadline">
          <div class="opp-date-heading"><span class="opp-date-label">${svgIcon('clock')} آخر موعد للتقديم</span><strong class="opp-date-value">${esc(deadlineText)}</strong></div>
          <span class="opp-date-sub">${esc(o.timezone || 'المنطقة الزمنية غير محددة')}</span>
          <span class="opp-countdown ${countdownClass}">${esc(countdownLabel)}</span>
        </div>
        <div class="opp-date-box start">
          <div class="opp-date-heading"><span class="opp-date-label">${svgIcon('calendar')} ابدأ التجهيز من</span><strong class="opp-date-value">${esc(startDateLabel)}</strong></div>
          <span class="opp-date-sub">موعد مقترح لبدء تجهيز الطلب</span>
        </div>
      </div>
      ${safeUrl(o.url) ? `<div style="margin-top:4px"><a href="${esc(safeUrl(o.url))}" target="_blank" rel="noopener noreferrer">فتح الإعلان الرسمي ↗</a></div>` : ''}
      <div class="opp-small">
        <b>الأهلية:</b> ${esc(o.eligibilityNote || '—')} | <b>المعدل/المؤهل:</b> ${esc(o.degree || '—')} | <b>اللغة:</b> ${esc(o.language || '—')}
      </div>
      <div class="opp-tasks">
        <div><b style="font-size:12.5px;color:var(--navy)">مطلوب من الآخرين — ابدأ أولاً</b>${taskMarkup(o.others, o.id, 'others')}</div>
        <div><b style="font-size:12.5px;color:var(--navy)">مطلوب مني</b>${taskMarkup(o.mine, o.id, 'mine')}</div>
      </div>
      ${o.missing ? `<div class="opp-small"><b>ما ينقصني:</b> ${esc(o.missing)}</div>` : ''}
      <div class="opp-actions">
        ${next ? `<button class="primary" onclick="advanceOpportunity(${jsArg(o.id)})">المرحلة التالية: ${esc(next)}</button>` : ''}
        <select aria-label="النتيجة" onchange="setOppOutcome(${jsArg(o.id)},this.value)">
          <option value="none" ${o.outcome === 'none' ? 'selected' : ''}>لا توجد نتيجة</option>
          <option value="interview" ${o.outcome === 'interview' ? 'selected' : ''}>مقابلة</option>
          <option value="accepted" ${o.outcome === 'accepted' ? 'selected' : ''}>قبول</option>
          <option value="rejected" ${o.outcome === 'rejected' ? 'selected' : ''}>رفض</option>
        </select>
        <button class="teal-btn" onclick="analyzeOpportunity(${jsArg(o.id)})">${svgIcon('check-circle')}تحليل الأهلية</button>
        <button class="light" onclick="createMotivationForOpportunity(${jsArg(o.id)})">${svgIcon('pen')}رسالة</button>
        <button class="light" onclick="createCVForOpportunity(${jsArg(o.id)})">${svgIcon('file-text')}CV مخصص</button>
        <button class="${['interview', 'accepted'].includes(o.outcome) ? 'primary' : 'light'}" onclick="ilabOpenForOpportunity(${jsArg(o.id)})">${svgIcon('mic')}مختبر المقابلات</button>
        <button class="light" onclick="editOpportunity(${jsArg(o.id)})">تعديل</button>
        <button class="danger-btn" onclick="deleteOpportunity(${jsArg(o.id)})">حذف</button>
      </div>
    </article>`;
  }).join('') : '<div class="empty">لا توجد فرص مطابقة للبحث أو التصفية الحالية.</div>';

  alerts.className = 'notice ' + (alertLines.some(x => x.startsWith('[عاجل]')) ? 'danger' : alertLines.length ? '' : 'success');
  alerts.innerHTML = alertLines.length ? alertLines.map(esc).join('<br>') : 'ممتاز! لا توجد تنبيهات عاجلة حالياً.';

  const submitted = a.filter(o => o.submissionDate);
  const jobs7 = submitted.filter(o => ['job', 'internship'].includes(o.kind) && new Date(o.submissionDate) >= new Date(Date.now() - 7 * 86400000)).length;
  const sch30 = submitted.filter(o => o.kind === 'scholarship' && new Date(o.submissionDate) >= new Date(Date.now() - 30 * 86400000)).length;
  const verified = a.filter(o => o.kind === 'scholarship' && ['yes', 'check'].includes(o.eligible)).length;
  const interviews = a.filter(o => o.outcome === 'interview').length;
  const acceptances = a.filter(o => o.outcome === 'accepted').length;
  const upcoming = a.filter(o => !['Submitted', 'Result Out'].includes(o.status) && calcOppDates(o).days >= 0 && calcOppDates(o).days <= 7).length;

  $('oppWeekly').innerHTML = [
    ['وظائف/تدريب (7 أيام)', jobs7 + '/5'],
    ['منح مقدمة (30 يوماً)', sch30 + '/4'],
    ['منح مؤهلة موثقة', verified + '/10'],
    ['إجمالي التقديمات', submitted.length],
    ['مقابلات / قبولات', interviews + acceptances],
    ['مواعيد خلال 7 أيام', upcoming]
  ].map(([k, v]) => `<div class="stat"><b>${esc(String(v))}</b><span>${esc(k)}</span></div>`).join('');

  $('oppDiagnostic').className = 'notice ' + (submitted.length >= 20 && interviews === 0 ? '' : 'info');
  $('oppDiagnostic').textContent = (submitted.length >= 20 && interviews === 0)
    ? 'تشخيص: أرسلت 20 طلباً أو أكثر دون مقابلات. راجع جودة السيرة الذاتية وتطابق الشروط قبل زيادة عدد الطلبات.'
    : `الأهداف: 5 طلبات عمل أسبوعياً، 4 منح خلال 30 يوماً. ${jobs7 < 5 ? 'تحتاج ' + (5 - jobs7) + ' طلبات عمل إضافية لهدف الأسبوع.' : 'حققت هدف الأسبوع للعمل!'}`;
}

/* ---------- CV & Letters Generation, Auditing, Preview & Export ---------- */
function letterWordCount(text) { return (String(text || '').trim().match(/\S+/g) || []).length; }
function recommendationWordRange(type) { return ({ scholarship: '350–450', academic: '450–650', professional: '300–400' })[type] || '350–450'; }
function letterTypeConfig(which = 'rec') {
  if (which === 'mot') {
    const t = $('motType')?.value || 'bachelor';
    return t === 'master' ? { words: '600–1,000', font: 'Times New Roman', size: '11.5pt', header: '14pt', line: 1.15 }
      : t === 'job' ? { words: '200–300', font: 'Arial', size: '10.75pt', header: '16pt', line: 1.15 }
      : { words: '400–600', font: 'Arial', size: '11pt', header: '16pt', line: 1.15 };
  }
  const t = $('recType')?.value || 'scholarship';
  return t === 'academic' ? { words: '450–650', font: 'Times New Roman', size: '11pt', header: '16pt', line: 1.15 }
    : t === 'professional' ? { words: '300–400', font: 'Arial', size: '10.75pt', header: '16pt', line: 1.15 }
    : { words: '350–450', font: 'Arial', size: '11pt', header: '16pt', line: 1.15 };
}
function wordCountStatus(count, range) {
  const nums = String(range).replace(/,/g, '').match(/\d+/g) || [];
  const min = Number(nums[0] || 0), max = Number(nums[1] || min);
  if (count === 0) return `عدد الكلمات: 0 · النطاق المستهدف: ${range}`;
  if (count < min) return `عدد الكلمات: ${count} (أقل من النطاق ${range} التزاماً بالبيانات المدخلة دون اختلاق)`;
  if (count > max) return `عدد الكلمات: ${count} (يتجاوز النطاق ${range} — يفضل الاختصار)`;
  return `عدد الكلمات: ${count} · ضمن النطاق المستهدف (${range})`;
}
function updateCVStats() {
  if ($('cvStats')) $('cvStats').textContent = 'عدد الكلمات: ' + letterWordCount($('cvOutput')?.value || '');
  if ($('cvLivePreview')?.classList.contains('open')) renderLiveCVPreview();
  // AI compatibility review runs only after an explicit user click.
}
function updateMotivationGuide() {
  const cfg = letterTypeConfig('mot'), count = letterWordCount($('motOutput')?.value || '');
  if ($('motStats')) $('motStats').textContent = wordCountStatus(count, cfg.words);
  const note = $('motModeNote');
  if (note) {
    const base = (note.dataset.base || note.textContent).split(' النطاق المستهدف: ')[0];
    note.dataset.base = base;
    note.textContent = base + ' النطاق المستهدف: ' + cfg.words + ' كلمة.';
  }
}
function updateRecommendationStats() {
  if ($('recStats')) $('recStats').textContent = wordCountStatus(letterWordCount($('recOutput')?.value || ''), recommendationWordRange($('recType')?.value));
}

function clearGeneratedResult(prefix) {
  const out = $(prefix + 'Output'), status = $(prefix + 'Research'), review = $(prefix + 'Review');
  if (out) out.value = '';
  if (review) review.innerHTML = '';
  if (status) status.innerHTML = '<div class="hint">تم تحديث المدخلات. أنشئ المستند من جديد لعرض النتيجة المطابقة.</div>';
  if (prefix === 'cv') {
    if ($('cvPrintArea')) $('cvPrintArea').innerHTML = '';
    if ($('cvLivePreview')) { $('cvLivePreview').classList.remove('open'); $('cvLivePreview').innerHTML = ''; }
    updateCVStats();
  }
}
function setLetterType(type) {
  if (!['bachelor', 'master', 'job'].includes(type)) return;
  clearGeneratedResult('mot');
  $('motType').value = type;
  document.querySelectorAll('[data-letter-type]').forEach(btn => {
    const active = btn.dataset.letterType === type;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const note = $('motModeNote'), label = $('motTargetLabel'), input = $('motScholarship'), gen = $('motGenerate');
  if (type === 'master') {
    note.textContent = 'يركّز على الخلفية الأكاديمية والاهتمامات البحثية والاستعداد للدراسات العليا دون اختراع أبحاث.';
    label.textContent = 'اسم برنامج الماجستير *'; input.placeholder = 'اسم برنامج الماجستير والتخصص'; gen.textContent = 'أنشئ بيان الغرض للماجستير';
  } else if (type === 'job') {
    note.textContent = 'يركّز على ملاءمتك لوظيفة محددة وخبراتك ومهاراتك وما تقدمه لصاحب العمل.';
    label.textContent = 'المسمى الوظيفي / جهة التوظيف *'; input.placeholder = 'المسمى الوظيفي واسم الشركة'; gen.textContent = 'أنشئ خطاب التغطية للوظيفة';
  } else {
    note.textContent = 'يركّز على دوافع دراسة البكالوريوس والاستعداد الأكاديمي والأنشطة وسبب اختيار المنحة والتخصص.';
    label.textContent = 'اسم المنحة أو البرنامج *'; input.placeholder = 'اسم المنحة أو برنامج البكالوريوس'; gen.textContent = 'أنشئ رسالة الدافع للبكالوريوس';
  }
  note.dataset.base = note.textContent;
  updateMotivationGuide();
  const motBox = $('motLivePreview');
  const motOpen = Boolean(motBox && motBox.classList.contains('open'));
  if ($('motPreviewBtn') && typeof getLetterPreviewButtonLabel === 'function') {
    $('motPreviewBtn').innerHTML = getLetterPreviewButtonLabel('mot', motOpen);
  }
  if (motOpen && typeof renderLiveLetterPreview === 'function') renderLiveLetterPreview('mot');
}
function letterFilename() {
  const t = $('motType').value;
  return t === 'master' ? 'statement-of-purpose.txt' : t === 'job' ? 'cover-letter.txt' : 'motivation-letter.txt';
}
const CV_FIELD_ORDERS = {
  bachelor: ['summary', 'education', 'projects', 'volunteering', 'skills', 'certificates', 'languages', 'awards', 'experience', 'references', 'research'],
  master:   ['summary', 'education', 'research', 'projects', 'experience', 'certificates', 'volunteering', 'awards', 'skills', 'languages', 'references'],
  job:      ['summary', 'experience', 'skills', 'projects', 'certificates', 'education', 'languages', 'volunteering', 'awards', 'references', 'research']
};
function reorderCVFieldsForType(type) {
  const container = $('cvDynamicFields');
  if (!container) return;
  const order = CV_FIELD_ORDERS[type] || CV_FIELD_ORDERS.bachelor;
  order.forEach((key, idx) => {
    const block = container.querySelector(`[data-cv-field="${key}"]`);
    if (!block) return;
    block.style.order = String(idx);
    if (key === 'research') {
      const hasText = Boolean($('cvResearchInterests')?.value.trim());
      block.classList.toggle('is-hidden', type !== 'master' && !hasText);
    }
  });
}
function setCVScope(scope) {
  const isOpp = scope === 'opportunity';
  if ($('cvScope')) $('cvScope').value = isOpp ? 'opportunity' : 'general';
  $('cvScopeBtnGeneral')?.classList.toggle('active', !isOpp);
  $('cvScopeBtnOpportunity')?.classList.toggle('active', isOpp);
  $('cvScopeBtnGeneral')?.setAttribute('aria-selected', !isOpp ? 'true' : 'false');
  $('cvScopeBtnOpportunity')?.setAttribute('aria-selected', isOpp ? 'true' : 'false');
  $('cvOpportunityBox')?.classList.toggle('open', isOpp);
  try { localStorage.setItem('minhati_cv_scope_v1', isOpp ? 'opportunity' : 'general'); } catch {}
}
function setCVType(type) {
  if (!['bachelor', 'master', 'job'].includes(type)) return;
  const draft = captureCVDraft();
  clearGeneratedResult('cv');
  $('cvType').value = type;
  document.querySelectorAll('.cv-type-btn[data-cv-type]').forEach(btn => {
    const active = btn.dataset.cvType === type;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  reorderCVFieldsForType(type);
  applyCVTemplateFields();
  const note = $('cvModeNote'), label = $('cvScholarshipLabel'), target = $('cvTarget'), gen = $('cvGenerate');
  if (type === 'job') {
    note.textContent = 'يركّز على الخبرات العملية والمهارات والإنجازات أولاً، ثم المشاريع والتعليم.';
    label.textContent = 'الوظيفة أو جهة التوظيف (اختياري)';
    target.placeholder = 'مثال: مطور واجهات أمامية / مساعد إداري';
    gen.textContent = 'أنشئ CV الوظائف';
  } else if (type === 'master') {
    note.textContent = 'يركّز على التعليم الجامعي والاهتمامات البحثية والأبحاث والمشاريع الأكاديمية أولاً.';
    label.textContent = 'اسم منحة أو برنامج الماجستير *';
    target.placeholder = 'مثال: متقدم لبرنامج ماجستير علوم الحاسوب';
    gen.textContent = 'أنشئ CV الماجستير';
  } else {
    note.textContent = 'يركّز على التعليم والمشاريع والتطوع والأنشطة والمهارات والاستعداد للدراسة الجامعية.';
    label.textContent = 'اسم منحة أو برنامج البكالوريوس *';
    target.placeholder = 'مثال: طالب متقدم لمنحة بكالوريوس';
    gen.textContent = 'أنشئ CV البكالوريوس';
  }
  // Changing the CV track must not erase the information already entered.
  restoreCVDraft(draft);
  if (typeof saveFormState === 'function' && accountUser) saveFormState();
}
function updateRecommendationGuide() {
  const t = $('recType')?.value || 'scholarship', g = $('recTypeGuide');
  if (!g) return;
  const map = {
    scholarship: 'بكالوريوس / منح: 350–450 كلمة · صفحة واحدة. ركّز على الاستعداد الأكاديمي والشخصية والمبادرة مع مثال محدد.',
    academic: 'ماجستير / دراسات عليا: 450–650 كلمة · صفحة إلى 1.5 صفحة. ركّز على القدرة البحثية والتفكير المستقل.',
    professional: 'وظائف / تدريب: 300–400 كلمة · 0.75 إلى صفحة. ركّز على التنفيذ والاعتمادية والأثر المهني.'
  };
  g.textContent = map[t];
}

/* Language Enforcement & Fact Auditing */
function letterLanguageName(code) { return code === 'ar' ? 'العربية' : 'الإنجليزية'; }
function letterLanguageRule(code) {
  const name = letterLanguageName(code);
  return `لغة الإخراج إلزامية: ${name} فقط. التزم بها مهما كانت لغة المدخلات. ترجم المضمون إلى لغة الإخراج بدقة دون خلط اللغات.`;
}
function letterLanguageLooksCorrect(text, code) {
  const s = String(text || ''), ar = (s.match(/[\u0600-\u06FF]/g) || []).length, en = (s.match(/[A-Za-z]/g) || []).length;
  if (code === 'ar') return ar >= 35 && ar > en * 0.22;
  if (code === 'en') return en >= 35 && en > ar * 2;
  return true;
}
async function generateLetterInSelectedLanguage(prompt, language) {
  const rule = letterLanguageRule(language);
  let result = await aiCall([
    { role: 'system', content: `أنت كاتب ومترجم محترف. التزم حرفياً بلغة الإخراج المحددة. ${rule} لا تشرح ولا تعتذر.` },
    { role: 'user', content: `${rule}\n\n${prompt}` }
  ], 0.2);
  const main = result.split(/REVIEW_NOTES\s*:?/i)[0].trim();
  if (letterLanguageLooksCorrect(main, language)) return result;
  result = await aiCall([
    { role: 'system', content: `تصحيح إلزامي: أعد كتابة النص كاملاً بلغة ${letterLanguageName(language)} فقط مع الحفاظ على جميع الحقائق دون إضافة أو حذف.` },
    { role: 'user', content: `لغة الإخراج المطلوبة: ${letterLanguageName(language)}.\n\n${result}` }
  ], 0.1);
  if (!letterLanguageLooksCorrect(result.split(/REVIEW_NOTES\s*:?/i)[0].trim(), language)) {
    throw new Error(`تعذر ضمان إنشاء الرسالة باللغة ${letterLanguageName(language)}. أعد المحاولة.`);
  }
  return result;
}
function splitReviewText(value) {
  const text = String(value || ''), m = text.match(/(?:^|\n)\s*REVIEW_NOTES\s*:?\s*([\s\S]*)$/i);
  return m ? { document: text.slice(0, m.index).trim(), notes: (m[1] || '').trim() } : { document: text.trim(), notes: '' };
}
async function auditGeneratedDocument(kind, language, sourceFacts, draft) {
  const lang = letterLanguageName(language);
  const auditPrompt = `دقّق مستند ${kind} بدقة مقابل SOURCE_FACTS فقط. لغة المستند: ${lang}.
صحّح دون اختراع أو حذف حقائق: لا تغيّر الأرقام أو التواريخ أو الأدوار أو مستويات اللغة، ولا تضف إنجازات أو نتائج سببية أو شهادات. احذف الكليشيهات، ولا تترك None أو عناوين STAR حرفية. حافظ على جميع المعلومات الصحيحة.
أعد فقط:
FINAL_DOCUMENT:
[المستند كاملاً بلغة ${lang}]
REVIEW_NOTES:
[ملاحظات بالعربية عن التصحيحات والنواقص التي تحتاج تأكيداً، أو: لا توجد ملاحظات إضافية]`;
  const user = `SOURCE_FACTS:\n${sourceFacts}\n\nDRAFT_TO_AUDIT:\n${draft}`;
  if ((auditPrompt + '\n' + user).length > MAX_AUDIT_REQUEST_CHARS) {
    throw new Error('حجم البيانات الأصلية والمسودة يتجاوز السعة الآمنة للتدقيق الآلي حتى بعد ضغط التنسيق. لم تُحذف أي معلومات ولم تُستبدل المسودة.');
  }
  const result = await aiCall([
    { role: 'system', content: 'أنت مدقق حقائق صارم لمستندات التقديم. لا تنشئ معلومات ولا تستخدم سياقاً سابقاً.' },
    { role: 'user', content: auditPrompt + '\n\n' + user }
  ], 0.1);
  const m = result.match(/FINAL_DOCUMENT\s*:?\s*([\s\S]*?)\s*REVIEW_NOTES\s*:?\s*([\s\S]*)$/i);
  if (!m || !m[1].trim()) throw new Error('لم يُرجع المدقق صيغة النتيجة المتوقعة.');
  return { document: m[1].trim(), notes: (m[2] || '').trim() };
}
function renderAiMarkdown(input) {
  const source = String(input || '').replace(/\r/g, '').trim();
  if (!source) return '';
  const inline = (value) => {
    let t = esc(value);
    // Inline code first, then emphasis. Raw HTML is escaped before any formatting.
    const codes = [];
    t = t.replace(/`([^`]+)`/g, (_, code) => { const key = `@@AICODE${codes.length}@@`; codes.push(`<code>${code}</code>`); return key; });
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/__(.+?)__/g, '<strong>$1</strong>');
    t = t.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    t = t.replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, '$1<em>$2</em>');
    return t.replace(/@@AICODE(\d+)@@/g, (_, i) => codes[Number(i)] || '');
  };
  const lines = source.split('\n'), out = [];
  let paragraph = [], listType = null, inCode = false, codeLines = [];
  const flushP = () => { if (paragraph.length) { out.push(`<p>${paragraph.map(inline).join('<br>')}</p>`); paragraph=[]; } };
  const closeList = () => { if (listType) { out.push(`</${listType}>`); listType=null; } };
  const closeCode = () => { if (inCode) { out.push(`<pre class="ai-code"><code>${esc(codeLines.join('\n'))}</code></pre>`); codeLines=[]; inCode=false; } };
  for (const raw of lines) {
    const line = raw.trim();
    if (/^```/.test(line)) { flushP(); closeList(); if (inCode) closeCode(); else inCode=true; continue; }
    if (inCode) { codeLines.push(raw); continue; }
    if (!line) { flushP(); closeList(); continue; }
    if (/^(---+|___+|\*\s*\*\s*\*)$/.test(line)) { flushP(); closeList(); out.push('<hr>'); continue; }
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) { flushP(); closeList(); const level=heading[1].length; out.push(`<h${level}>${inline(heading[2])}</h${level}>`); continue; }
    const quote = line.match(/^>\s?(.*)$/);
    if (quote) { flushP(); closeList(); out.push(`<blockquote>${inline(quote[1])}</blockquote>`); continue; }
    const bullet = line.match(/^(?:[-+*•])\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || ordered) {
      flushP(); const type = bullet ? 'ul' : 'ol';
      if (listType !== type) { closeList(); out.push(`<${type}>`); listType=type; }
      out.push(`<li>${inline((bullet || ordered)[1])}</li>`); continue;
    }
    closeList(); paragraph.push(raw);
  }
  flushP(); closeList(); closeCode();
  return `<div class="ai-rich">${out.join('')}</div>`;
}

function showReviewNotes(id, items, warning = '') {
  const clean = (items || []).map(x => String(x || '').trim()).filter(Boolean), el = $(id);
  if (!el) return;
  const parts = [];
  if (warning) parts.push(`<div class="notice danger"><b>تنبيه:</b> ${esc(warning)}</div>`);
  if (clean.length) parts.push(`<div class="notice info"><b>مراجعة الدقة قبل الاعتماد:</b>${renderAiMarkdown(clean.join('\n\n'))}</div>`);
  el.innerHTML = parts.join('');
}

async function generateSingle(kind) {
  const isEnLang = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (typeof guardField === 'function' && typeof checkSmartTextQuality === 'function') {
    if (kind === 'cv') {
      const isOpp = ($('cvScope')?.value || 'general') === 'opportunity';
      if (isOpp && !guardField('cvScholarship', { fieldAr: 'اسم المنحة أو الوظيفة المستهدفة', fieldEn: 'Target Scholarship / Role', minChars: 2, allowShortEntity: true })) return;
      const modeUpload = $('cvPanelUpload')?.classList.contains('active');
      if (modeUpload) {
        if (!guardField('cvSource', { fieldAr: 'نص سيرتك الذاتية الحالية', fieldEn: 'Current CV Text', minChars: 35, minWords: 6 })) return;
      } else {
        const combinedCV = ['cvFullName', 'cvTarget', 'cvSummary', 'cvEducation', 'cvExperience', 'cvProjects', 'cvVolunteering', 'cvSkills', 'cvSource']
          .map(id => $(id)?.value.trim() || '').filter(Boolean).join(' ');
        const check = checkSmartTextQuality(combinedCV, { fieldAr: 'بيانات السيرة الذاتية', fieldEn: 'CV Information', minChars: 30, minWords: 6 });
        if (!check.ok) {
          flagInvalidField($('cvEducation') || $('cvFullName'), isEnLang ? check.reasonEn : check.reasonAr);
          return;
        }
      }
    } else if (kind === 'motivation') {
      const isOpp = ($('motScope')?.value || 'opportunity') === 'opportunity';
      if (isOpp && !guardField('motScholarship', { fieldAr: 'اسم المنحة أو البرنامج', fieldEn: 'Target Program / Scholarship', minChars: 2, allowShortEntity: true })) return;
      const modeUpload = $('motPanelUpload')?.classList.contains('active');
      if (modeUpload) {
        if (!guardField('motSource', { fieldAr: 'مسودة الرسالة', fieldEn: 'Letter Draft', minChars: 35, minWords: 6 })) return;
      } else {
        const combinedMot = ['motBackground', 'motWhyProgram', 'motGoals', 'motSource']
          .map(id => $(id)?.value.trim() || '').filter(Boolean).join(' ');
        const check = checkSmartTextQuality(combinedMot, { fieldAr: 'بيانات الرسالة', fieldEn: 'Letter Details', minChars: 30, minWords: 6 });
        if (!check.ok) {
          flagInvalidField($('motBackground'), isEnLang ? check.reasonEn : check.reasonAr);
          return;
        }
      }
    }
  }
  const isMot = kind === 'motivation', prefix = isMot ? 'mot' : 'cv';
  const scholarship = $(prefix + 'Scholarship').value.trim(), btn = $(prefix + 'Generate');
  const motStructuredText = isMot ? [
    $('motBackground')?.value.trim() ? 'الخلفية والإنجازات: ' + $('motBackground').value.trim() : '',
    $('motWhyProgram')?.value.trim() ? 'سبب اختيار البرنامج/الجهة: ' + $('motWhyProgram').value.trim() : '',
    $('motGoals')?.value.trim() ? 'الأهداف المستقبلية والأثر: ' + $('motGoals').value.trim() : ''
  ].filter(Boolean).join('\n\n') : '';
  const rawSource = $(prefix + 'Source').value.trim();
  const source = isMot ? (rawSource && motStructuredText ? (motStructuredText + '\n\nمسودة إضافية:\n' + rawSource) : (rawSource || motStructuredText)) : rawSource;
  const isGeneralCV = !isMot && ($('cvScope')?.value || 'general') === 'general';
  if (!isMot && !isGeneralCV && $('cvType').value === 'job' && !$('cvTarget').value.trim() && !scholarship) { toast('اكتب المسمى الوظيفي المستهدف'); return; }
  if (!isMot && !isGeneralCV && $('cvType').value !== 'job' && !scholarship) { toast('اكتب اسم المنحة أو البرنامج أولاً، أو اختر «سيرة ذاتية عامة وشاملة»'); return; }
  const isGeneralMot = isMot && ($('motScope')?.value || 'opportunity') === 'general';
  if (isMot && !isGeneralMot && !scholarship) { toast('اكتب اسم المنحة أو الوظيفة أولاً، أو اختر «رسالة عامة وشاملة»'); return; }
  if (isMot && ['master', 'bachelor'].includes($('motType').value)) {
    const combined = ($('motRequirements').value + ' ' + $('motSource').value).toLowerCase();
    if (/(job title|job description|cover letter|التقدم لوظيفة|وصف الوظيفة)/i.test(combined) && !/(scholarship|university|bachelor|master|منحة|جامعة)/i.test(combined)) {
      const ok = await customConfirm('تبدو المدخلات مرتبطة بوظيفة بينما النوع المختار أكاديمي. هل تريد المتابعة بالنوع الحالي؟');
      if (!ok) return;
    }
  }
  if (!source && isMot) { toast('ارفع مسودتك أو اكتب معلوماتك أولاً'); return; }
  if (!source && !isMot && !['cvFullName','cvEducation','cvProjects','cvSkills','cvCertificates','cvLanguages','cvSummary','cvExperience','cvVolunteering'].some(id => $(id).value.trim())) {
    toast('أدخل نص سيرتك أو املأ خانة واحدة على الأقل'); return;
  }

  const country = $(prefix + 'Country').value.trim(), university = $(prefix + 'University').value.trim();
  const requirements = $(prefix + 'Requirements').value.trim(), officialUrl = safeUrl($(prefix + 'OfficialUrl').value.trim());
  const language = $(prefix + 'Language').value;
  const extraInfo = $(prefix + 'ExtraInfo')?.value.trim() || '';
  const notes = [$(prefix + 'Notes')?.value.trim() || '', extraInfo ? ('شروط وبيانات اختيارية إضافية: ' + extraInfo) : ''].filter(Boolean).join(' | ');
  btn.disabled = true; btn.textContent = 'جارٍ إعداد المستند...';
  $(prefix + 'Research').innerHTML = buildSkeletonHtml('جارٍ صياغة المسودة بناءً على مدخلاتك الحالية فقط...');
  $(prefix + 'Review').innerHTML = ''; $(prefix + 'Output').value = '';

  try {
    const cvType = isMot ? '' : $('cvType').value, letterType = isMot ? $('motType').value : '';
    const kindText = isMot
      ? (letterType === 'master' ? 'بيان غرض من الدراسة للماجستير (Statement of Purpose)' : letterType === 'job' ? 'خطاب تغطية لوظيفة (Cover Letter)' : 'رسالة دافع لمنحة بكالوريوس (Motivation Letter)')
      : (cvType === 'master' ? 'سيرة ذاتية للماجستير' : cvType === 'job' ? 'سيرة ذاتية مهنية للوظائف' : 'سيرة ذاتية للبكالوريوس والمنح');

    const structuredFields = isMot ? null : {
      name: $('cvFullName').value.trim(), target: $('cvTarget').value.trim(), location: $('cvLocation').value.trim(),
      email: $('cvEmail').value.trim(), phone: $('cvPhone').value.trim(), links: $('cvLinks').value.trim(),
      summary: $('cvSummary').value.trim(), education: $('cvEducation').value.trim(), experience: $('cvExperience').value.trim(),
      projects: $('cvProjects').value.trim(), volunteering: $('cvVolunteering').value.trim(), skills: $('cvSkills').value.trim(),
      courses: $('cvCertificates').value.trim(), languages: $('cvLanguages').value.trim(), awards: $('cvAwards').value.trim(),
      research: $('cvResearchInterests')?.value.trim() || '', references: $('cvReferences')?.value.trim() || ''
    };

    const letterGuide = isMot ? (
      letterType === 'master'
        ? 'خطاب دافع/بيان غرض أكاديمي (1–2 صفحة، 600–1000 كلمة): أجب عن الأسئلة الـ 4: (1) ما الذي أوصلك هنا؟ (2) لماذا هذا البرنامج وهذه الجامعة تحديداً (مقرران/مختبر/أستاذ من المعطيات دون مديح عام)؟ (3) ماذا تريد أن تبحث؟ (4) الأثر بعد التخرج. التحية: Dear Selection Committee أو اسم محدد (ممنوع To Whom It May Concern أو Dear Sir). الظروف الصعبة: جملة واقعية بكرامة + ما فعلته للتغلب عليها.'
        : letterType === 'job'
        ? 'خطاب تقديم وظيفي (صفحة واحدة، 3–4 فقرات قصيرة، أقل من 250–300 كلمة): (1) تحية باسم حقيقي أو Dear Hiring Manager (ممنوع To Whom It May Concern أو Dear Sir)، (2) مقدمة 2–3 جمل (المسمى الوظيفي + من أنت + أقوى إنجاز مناسب)، (3) متن 1–2 فقرة يربط 1–2 متطلب من الإعلان بقصص حقيقية بكلمات الإعلان دون البدء بـ «أنا/I» في كل جملة ودون كليشيهات، (4) خاتمة تشير للسيرة وتطلب المقابلة بوضوح مع التوقيع.'
        : 'خطاب دافع لمنحة بكالوريوس (صفحة إلى 1.5 صفحة، 400–600 كلمة): أجب عن الأسئلة الـ 4 (الخلفية، لماذا هذا البرنامج/الجامعة تحديداً بلا عبارات عامة، شغف التخصص المدعوم بدليل، والخطة بعد التخرج). التحية: Dear Selection Committee أو اسم محدد. الظروف: جملة واقعية بكرامة + الصمود والتطوير الذاتي.'
    ) : ($('cvTemplate')?.value === 'europass'
      ? `قواعد إعداد السيرة الذاتية وفق نظام أوروبا الرسمي (Europass CV — معيار الاتحاد الأوروبي):
1) الهيكل والأقسام الرسمية لـ Europass (احذف أي قسم لا توجد له بيانات حقيقية):
   - PERSONAL INFORMATION (الاسم الكامل، المدينة/الدولة، البريد الإلكتروني، الهاتف، الروابط — لا تضف رقم هوية أو جواز أو صورة أو تاريخ ميلاد إلا إذا أدخله المستخدم صراحةً).
   - ABOUT ME (نبذة شخصية/أكاديمية موجزة 2–4 أسطر مبنية حصراً على حقائق المستخدم).
   - EDUCATION AND TRAINING (بترتيب زمني عكسي: المؤهل، اسم المؤسسة، المدينة/الدولة، التواريخ، المعدل/الدرجات والمقررات الرئيسية إن وُجدت).
   - WORK EXPERIENCE أو VOLUNTEERING & ACTIVITIES (المسمى/الدور، الجهة، المدينة/الدولة، التواريخ، نقاط إنجاز واضحة بدورك الشخصي؛ رتّب جميع السجلات من الأحدث إلى الأقدم، ولا تخترع تاريخًا مفقودًا).
   - PROJECTS (المشاريع الأكاديمية أو التقنية مع الأدوات والنتائج الحقيقية).
   - LANGUAGE SKILLS (وفق الإطار الأوروبي المرجعي الموحد CEFR: اذكر Mother tongue(s) أولاً، ثم Other language(s) بمستوى CEFR الحقيقي الذي أدخله المستخدم فقط: Listening, Reading, Spoken interaction, Spoken production, Writing — وإذا لم يحدد المستخدم تفصيل المهارات فاكتب المستوى العام الصادق دون اختلاق مستويات فرعية).
   - DIGITAL SKILLS (المهارات الرقمية والتقنية والأدوات الحقيقية التي أدخلها المستخدم).
   - HONOURS AND AWARDS / CERTIFICATIONS (الجوائز والدورات حسب حقيقتها دون تحويل دورة إلى اعتماد مهني).
2) التنسيق: نص منظم وواضح بعناوين Europass القياسية، متوافق مع القراءة الآلية (ATS) والبشرية، خالٍ من الحشو والمبالغات، وبالتزام تام بالحقائق المدخلة فقط. الطول المستهدف: ${$('cvLength').value === '1' ? 'صفحة واحدة مفضلة عندما تسمح كمية المعلومات؛ لا يوجد سقف كلمات يبرر حذف حقيقة مهمة، ويمكن تجاوز الصفحة عند الحاجة للحفاظ على جميع البيانات ذات الصلة' : 'صفحتان مفضلتان كإرشاد بصري لا كحد قاطع؛ إذا احتاجت البيانات الصحيحة مساحة إضافية فاحتفظ بها ولا تحذف معلومات مهمة'}.`
      : `قواعد إعداد السيرة الذاتية (النظام الدولي / الأمريكي المختصر ATS): خصّص المحتوى للفرصة، واستخدم عناوين واضحة وتنسيقاً بسيطاً يسهل قراءته. لنسخة ATS فضّل عموداً واحداً وتجنب الجداول ومربعات النص والصور والرسوم، لكن اتبع تعليمات الجهة بشأن نوع الملف. رتّب الأقسام بحسب صلتها، واستخدم الترتيب الزمني العكسي غالباً. اجعل الملخص اختيارياً وموجزاً إذا أضاف قيمة. صغ النقاط بفعل واضح + دورك وسياق العمل + نتيجة حقيقية؛ استخدم STAR داخلياً دون عناوينه. وضّح حجم الفريق ومساهمتك الفردية دون تضخيم. صنّف الدورات تدريباً والشهادات حسب حقيقتها، واختر ما هو ذو صلة دون حد عددي ثابت. اكتب مستوى اللغة بصدق ولا تستنتج CEFR أو تفرض عتبة عامة على Fluent/Proficient. احذف الأقسام الفارغة، ولا تخترع أي بيانات. الطول المستهدف: ${$('cvLength').value === '1' ? 'صفحة واحدة إذا كانت المعلومات تكفي دون حذف ما هو مهم' : 'حتى صفحتين عند الحاجة إلى محتوى ذي صلة'}.`);

    const prompt = `${letterLanguageRule(language)}
أنشئ ${kindText} باللغة ${letterLanguageName(language)}. أخرج المستند كنص عادي فقط دون JSON أو مقدمات.
${letterGuide}
${!isMot && $('cvTemplate')?.value === 'europass' ? 'الأقسام الإضافية التي أدخلها المستخدم يجب أن تظهر بعناوينها نفسها ومحتواها دون إسقاطها أو دمجها عشوائياً: ' + (window.__MINHATI_EUROPASS_CUSTOM_HEADINGS || []).join('، ') + '. أدرج كل قسم غير فارغ كقسم مستقل، واحذف الفارغ فقط.' : ''}
النطاق: ${(isGeneralCV || isGeneralMot) ? 'مستند عام وشامل (غير مقيد بفرصة واحدة)' : ('مخصص لفرصة محددة: ' + (scholarship || 'غير محدد'))} | الدولة: ${isGeneralCV ? 'عام' : (country || 'غير محددة')} | الجامعة/التخصص: ${isGeneralCV ? 'عام' : (university || 'غير محدد')}
الرابط (لا تدّعِ فتحه): ${officialUrl || 'غير متوفر'}
المتطلبات: ${requirements || 'لا توجد'} | ملاحظات: ${notes || 'لا توجد'}
${structuredFields ? 'البيانات المنظمة: ' + JSON.stringify(structuredFields) : ''}
النص الأصلي:
${source || 'استخدم البيانات المنظمة أعلاه.'}
قواعد الدليل التنفيذي الحاكمة (إلزامية):
1. لا تخترع أي شيء: المصدر الوحيد للحقائق هو النص والحقول أعلاه. لا تضف أرقاماً أو تواريخ (مثل Present) أو شهادات أو نتائج أو علاقات سببية (leading to / ensured) لم يذكرها المستخدم.
2. اختبار الدقيقتين: لا تكتب أي ادعاء أو مسمى وظيفي مترقٍ أو مستوى لغة لا يستطيع المتقدم الدفاع عنه لدقيقتين.
3. ممنوع الكليشيهات الرنانة (passionate, results-driven, dynamic, hardworking, proven track record) — استبدلها بالدليل الملموس.
4. أخرج المستند باللغة المطلوبة فقط، ثم أضف REVIEW_NOTES بالعربية تتضمن أي نواقص أو شروط غير مستوفاة أو نقاط تحتاج تأكيداً.`;

    const result = isMot
      ? await generateLetterInSelectedLanguage(prompt, language)
      : await aiCall([{ role: 'system', content: 'اكتب بدقة وشفافية وفق معايير ATS، ولا تختلق أي حقائق.' }, { role: 'user', content: prompt }], 0.25);

    const first = splitReviewText(result), draft = first.document;
    if (!draft) throw new Error('لم يصل نص مستند صالح.');
    $(prefix + 'Output').value = draft;
    $(prefix + 'Research').innerHTML = '<div class="notice info">تم إنشاء المسودة. جارٍ التدقيق الواقعي المستقل مقابل مدخلات هذا الطلب...</div>';

    const sourceFacts = JSON.stringify(isMot ? { documentType: kindText, language, scholarship, country, university, requirements, notes, source } : { documentType: kindText, language, scholarship, country, university, requirements, notes, source, structuredFields });
    const auditNotes = []; if (first.notes) auditNotes.push(first.notes);
    let auditWarning = '';

    try {
      const audited = await auditGeneratedDocument(kindText, language, sourceFacts, draft);
      if (isMot && !letterLanguageLooksCorrect(audited.document, language)) throw new Error('نتيجة التدقيق خرجت عن اللغة المطلوبة.');
      $(prefix + 'Output').value = audited.document;
      if (audited.notes) auditNotes.push(audited.notes);
      $(prefix + 'Research').innerHTML = '<div class="notice success">اكتمل التدقيق الذكي بنجاح. راجع الملاحظات قبل التصدير.</div>';
    } catch (auditErr) {
      auditWarning = 'لم يكتمل التدقيق الآلي الثاني: ' + auditErr.message + '؛ بقيت المسودة الأصلية وتحتاج مراجعة يدوية.';
      $(prefix + 'Research').innerHTML = '<div class="notice info">احتُفظ بالمسودة الأصلية. راجع تنبيه التدقيق أدناه قبل التصدير.</div>';
    }

    if (isMot) updateMotivationGuide(); else updateCVStats();
    showReviewNotes(prefix + 'Review', auditNotes, auditWarning);
    if (officialUrl) $(prefix + 'Research').innerHTML += `<div class="hint">الرابط المرجعي: <a href="${esc(officialUrl)}" target="_blank" rel="noopener">فتح الإعلان ↗</a></div>`;
  } catch (e) {
    $(prefix + 'Research').innerHTML = `<div class="notice danger">تعذر إنشاء المستند: ${esc(e.message)}</div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = isMot
      ? ($('motType').value === 'master' ? 'أنشئ بيان الغرض للماجستير' : $('motType').value === 'job' ? 'أنشئ خطاب التغطية' : 'أنشئ رسالة الدافع')
      : ($('cvType').value === 'job' ? 'أنشئ CV الوظائف' : $('cvType').value === 'master' ? 'أنشئ CV الماجستير' : 'أنشئ CV البكالوريوس');
  }
}

async function generateRecommendation() {
  if (typeof guardField === 'function' && typeof checkSmartTextQuality === 'function') {
    const isEnLang = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
    const modeUpload = $('recPanelUpload')?.classList.contains('active');
    if (modeUpload) {
      if (!guardField('recSource', { fieldAr: 'نص رسالة التوصية الحالية', fieldEn: 'Current Recommendation Draft', minChars: 35, minWords: 6 })) return;
    } else {
      if (!guardField('recApplicant', { fieldAr: 'اسم الطالب / المتقدم', fieldEn: 'Applicant Name', minChars: 2, allowShortEntity: true })) return;
      if (!guardField('recWriter', { fieldAr: 'اسم كاتب التوصية', fieldEn: 'Recommender Name', minChars: 2, allowShortEntity: true })) return;
      const details = ['recEvidenceDetails', 'recStrengths', 'recExamples'].map(id => $(id)?.value.trim() || '').filter(Boolean).join(' ');
      if (details) {
        const check = checkSmartTextQuality(details, { fieldAr: 'نقاط القوة والأمثلة', fieldEn: 'Strengths & Examples', minChars: 20, minWords: 4 });
        if (!check.ok) {
          flagInvalidField($('recStrengths'), isEnLang ? check.reasonEn : check.reasonAr);
          return;
        }
      }
    }
  } else if ((!$('recApplicant').value.trim() || !$('recWriter').value.trim()) && !$('recSource').value.trim()) {
    toast('أدخل اسم الطالب والموصي أو الصق مسودة التوصية الحالية أولاً');
    return;
  }
  const btn = $('recGenerate');
  btn.disabled = true; btn.textContent = 'جارٍ الإنشاء...';
  $('recReview').innerHTML = ''; $('recOutput').value = '';
  $('recResearch').innerHTML = buildSkeletonHtml('جارٍ صياغة رسالة التوصية بصوت الموصي وبناءً على بيانات الطلب فقط...');

  const data = {
    type: $('recType').value, language: $('recLanguage').value, applicant: $('recApplicant').value.trim(),
    writer: $('recWriter').value.trim(), writerTitle: $('recWriterTitle').value.trim(), institution: $('recInstitution').value.trim(),
    writerContact: $('recWriterContact').value.trim(), applicantRole: $('recApplicantRole').value.trim(),
    evidenceDetails: $('recEvidenceDetails').value.trim(), relationship: $('recRelationship').value.trim(),
    duration: $('recDuration').value.trim(), target: ($('recScope')?.value === 'opportunity' ? $('recTarget').value.trim() : 'توصية عامة وشاملة'),
    strengths: $('recStrengths').value.trim(), examples: $('recExamples').value.trim(), source: $('recSource').value.trim(),
    notes: $('recNotes')?.value.trim() || '',
    extraInfo: $('recExtraInfo')?.value.trim() || '',
    officialUrl: $('recScope')?.value === 'opportunity' ? safeUrl($('recOfficialUrl')?.value.trim() || '') : '',
    requirements: $('recScope')?.value === 'opportunity' ? ($('recRequirements')?.value.trim() || '') : ''
  };
  const cfg = letterTypeConfig('rec');
  const prompt = `اكتب رسالة توصية (${data.type}) باللغة ${letterLanguageName(data.language)} بصوت كاتب التوصية.
البيانات الوحيدة المسموحة: ${JSON.stringify(data)}
الطول المستهدف: ${cfg.words} كلمة. لا تخترع أي واقعة أو مدة أو إنجاز أو تقييم أو ترتيب مقارن أو بريد غير مدخل. لا تترك placeholders.
أخرج الرسالة فقط ثم REVIEW_NOTES منفصلة للنواقص التي يجب على الموصي تأكيدها قبل التوقيع.`;

  try {
    const result = await generateLetterInSelectedLanguage(prompt, data.language);
    const first = splitReviewText(result);
    if (!first.document) throw new Error('لم يصل نص صالح.');
    $('recOutput').value = first.document; updateRecommendationStats();
    $('recResearch').innerHTML = '<div class="notice info">تم إنشاء المسودة. جارٍ التدقيق الواقعي...</div>';

    const notes = []; if (first.notes) notes.push(first.notes);
    let warning = '';
    try {
      const audited = await auditGeneratedDocument('رسالة توصية', data.language, JSON.stringify(data, null, 2), first.document);
      if (!letterLanguageLooksCorrect(audited.document, data.language)) throw new Error('خرج التدقيق عن اللغة المختارة.');
      $('recOutput').value = audited.document; updateRecommendationStats();
      if (audited.notes) notes.push(audited.notes);
      $('recResearch').innerHTML = '<div class="notice success">اكتمل التدقيق الذكي. يجب مراجعة الرسالة واعتمادها من الموصي.</div>';
    } catch (err) {
      warning = 'لم يكتمل التدقيق الثاني: ' + err.message;
      $('recResearch').innerHTML = '<div class="notice info">احتُفظ بالمسودة الأصلية. راجع تنبيه التدقيق أدناه قبل الاعتماد.</div>';
    }
    showReviewNotes('recReview', notes, warning);
  } catch (e) {
    $('recResearch').innerHTML = `<div class="notice danger">تعذر إنشاء التوصية: ${esc(e.message)}</div>`;
  } finally {
    btn.disabled = false; if (typeof updateRecGenerateLabel === 'function') updateRecGenerateLabel(); else btn.textContent = 'إنشاء رسالة التوصية';
  }
}

/* ---------- CV Template Builder, Live ATS Preview, DOCX & PDF Export ---------- */
function cvCleanLine(v) { return String(v || '').replace(/\uFEFF/g, '').trim().replace(/^\s*(?:\*{3,}|_{3,}|-{3,})\s*$/, ''); }
function cvInline(text) {
  return esc(String(text || '').trim())
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,;:])/g, '$1<em>$2</em>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/\*{2,}/g, '');
}


/* ---------- AI-powered CV format compatibility review ---------- */
function parseCVFormatReview(raw) {
  const clean=String(raw||'').trim().replace(/^\s*\{?\s*/,'{');
  try{return JSON.parse(clean)}catch{}
  const m=String(raw||'').match(/\{[\s\S]*\}/);if(m){try{return JSON.parse(m[0])}catch{}}
  return null;
}
async function analyzeCVFormatWithAI(format) {
  const eu = format === 'europass';
  const cv = $('cvOutput')?.value?.trim() || '';
  const result = $(eu ? 'europassAnalysisResult' : 'atsAnalysisResult');
  const button = $(eu ? 'europassAiAnalyzeBtn' : 'atsAiAnalyzeBtn');
  if (!cv) { if (result) result.innerHTML = '<div class="notice info">أنشئ السيرة أو الصق نصها أولاً، ثم اضغط التحليل.</div>'; return; }
  if (!result || !button) return;

  const rubric = eu ? [
    {id:'contact',name:'البيانات الشخصية ووسائل الاتصال',weight:10,guide:'وضوح الاسم ووسائل الاتصال والموقع والروابط المهنية عند توفرها'},
    {id:'profile',name:'الملف الشخصي / About Me',weight:10,guide:'ملخص مهني أو أكاديمي موجز وملائم؛ لا تعاقب غيابه إذا كان غير ضروري لطبيعة السيرة'},
    {id:'education',name:'التعليم والتدريب',weight:20,guide:'المؤهلات والمؤسسات والتواريخ والتخصصات والتفاصيل ذات الصلة'},
    {id:'experience',name:'الخبرة والعمل التطوعي والمشاريع',weight:15,guide:'عرض الخبرة أو التدريب أو التطوع أو المشاريع بشكل واضح؛ إذا لم يكن لدى الشخص خبرة فلا تعتبر ذلك نقصاً تلقائياً'},
    {id:'languages',name:'اللغات ومستويات CEFR',weight:15,guide:'ذكر اللغات ومستوياتها بدقة وفق CEFR عند توفرها، وعدم اختراع مستوى أو اشتراط شهادة غير مذكورة'},
    {id:'digital',name:'المهارات الرقمية',weight:10,guide:'مهارات رقمية محددة وواقعية وأدوات معروفة، دون مبالغة'},
    {id:'skills',name:'المهارات والكفاءات',weight:10,guide:'تنظيم المهارات الشخصية والمهنية والتقنية ذات الصلة'},
    {id:'chronology',name:'الترتيب الزمني واتساق التواريخ',weight:10,guide:'تسلسل زمني واضح واتساق التواريخ دون تناقضات'}
  ] : [
    {id:'parsing',name:'قابلية الاستخراج والقراءة الآلية',weight:20,guide:'نص قابل للاستخراج، بنية خطية، تجنب الأعمدة والجداول والعناصر التي تربك ATS؛ لا يمكن الجزم من النص وحده بشكل PDF النهائي'},
    {id:'headings',name:'عناوين الأقسام القياسية',weight:15,guide:'عناوين واضحة ومألوفة مثل Summary, Education, Experience, Projects, Skills'},
    {id:'order',name:'ترتيب الأقسام والتسلسل المنطقي',weight:15,guide:'ترتيب واضح يناسب المرحلة والخبرة مع إبراز الأهم'},
    {id:'contact',name:'بيانات الاتصال والروابط',weight:10,guide:'اسم واضح وبريد ووسائل اتصال وروابط مهنية عند توفرها'},
    {id:'dates',name:'وضوح التواريخ والاتساق',weight:10,guide:'تواريخ مفهومة ومتسقة، وعدم وجود تواريخ مستقبلية أو متناقضة دون تفسير'},
    {id:'bullets',name:'النقاط والإنجازات والوضوح',weight:10,guide:'عبارات مباشرة ونقاط موجزة وإنجازات أو مسؤوليات محددة عند توفرها'},
    {id:'keywords',name:'المهارات والكلمات المفتاحية',weight:10,guide:'مهارات محددة مستندة إلى المحتوى الفعلي؛ لا تربطها بوظيفة أو إعلان محدد'},
    {id:'format',name:'بساطة التنسيق واتساقه',weight:10,guide:'تنسيق نصي واضح ومتسق دون رموز أو زخارف تعيق القراءة'}
  ];
  button.disabled = true;
  const originalLabel = button.textContent;
  button.textContent = 'جارٍ تحليل المستند وفق معايير القالب...';
  result.innerHTML = '<div class="notice info">يجري تحليل المستند وفق قائمة معايير مستقلة لهذا القالب. تُحسب الدرجة من تقييم كل معيار وأدلته، لا من رقم يختاره النظام مباشرة.</div>';

  const rubricText = rubric.map(x => x.id + ' | ' + x.name + ' | الوزن ' + x.weight + '% | ' + x.guide).join('\n');
  const prompt = [
    'حلّل السيرة التالية وفق معيار ' + (eu ? 'Europass' : 'ATS') + ' فقط. لا تخلط بين المعيارين.',
    'قيّم كل معيار من 0 إلى 5: 0 غير متحقق، 1 ضعيف جداً، 2 ضعيف، 3 مقبول جزئياً، 4 جيد، 5 متحقق بوضوح.',
    'أعد جميع المعرّفات التالية مرة واحدة فقط، ولا تضف معايير أخرى:',
    rubricText,
    'إذا كان المعيار غير منطبق فعلاً (مثل الخبرة العملية لشخص لا يملك خبرة)، استخدم score:null وstatus:"غير منطبق" ولا تخصم وزنه من الدرجة. إذا كان مطلوباً لكنه غير موجود فاستخدم score:0 وstatus:"غير ظاهر". لا تستخدم غير منطبق لتجاوز نقص حقيقي.',
    'لكل معيار اكتب evidence مقتبساً أو ملخصاً دقيقاً لما يظهر في السيرة. لا تخترع حقائق، ولا تعتبر التوصيات معلومات موجودة بالفعل.',
    'أعد JSON صالحاً فقط بالشكل: {"verdict":"خلاصة قصيرة","criteria":[{"id":"المعرّف","score":0,"status":"مستوفى أو جزئي أو غير ظاهر أو غير منطبق","evidence":"الدليل من السيرة"}],"issues":["ملاحظة مثبتة"],"recommendations":["توصية عملية"]}. لا تضع score إجمالياً؛ سيُحسب آلياً من الأوزان.',
    'نص السيرة الذاتية:\n' + cv
  ].join('\n\n');

  try {
    const raw = await aiCall([
      {role:'system',content:'أنت مدقق متخصص في تقييم السير الذاتية. كن صارماً ومحايداً، وافصل بين المعايير المطلوبة وغير المنطبقة. استند إلى النص فقط ولا تخترع معلومات.'},
      {role:'user',content:prompt}
    ],0.1,[]);
    const parsed = parseCVFormatReview(raw);
    if (!parsed || !Array.isArray(parsed.criteria)) throw new Error('لم يُرجع الذكاء الاصطناعي تفصيلاً صالحاً للمعايير.');
    const returned = new Map(parsed.criteria.map(x => [String(x.id || ''),x]));
    const rows = [];
    let weighted = 0, totalWeight = 0;
    for (const item of rubric) {
      const found = returned.get(item.id);
      if (!found) throw new Error('نتيجة التحليل ناقصة: ' + item.name);
      const notApplicable = found.score === null || found.status === 'غير منطبق';
      if (notApplicable) {
        rows.push({...item,status:'غير منطبق',evidence:String(found.evidence || 'لا ينطبق على الحالة بحسب المعلومات المتاحة.'),score:null});
        continue;
      }
      const n = Number(found.score);
      if (!Number.isFinite(n) || n < 0 || n > 5) throw new Error('درجة غير صالحة للمعيار: ' + item.name);
      weighted += (n / 5) * item.weight;
      totalWeight += item.weight;
      rows.push({...item,score:n,status:String(found.status || (n >= 4 ? 'مستوفى' : n >= 2 ? 'جزئي' : 'غير ظاهر')),evidence:String(found.evidence || 'لم يقدم الذكاء الاصطناعي دليلاً واضحاً.')});
    }
    if (!totalWeight) throw new Error('لا توجد معايير كافية لحساب نتيجة موثوقة.');
    const score = Math.round(weighted / totalWeight * 100);
    const color = score >= 85 ? 'success' : score >= 65 ? 'info' : 'warning';
    const list = arr => Array.isArray(arr) && arr.length ? '<ul>' + arr.map(v => '<li>' + esc(String(v)) + '</li>').join('') + '</ul>' : '<p class="hint">لا توجد ملاحظات إضافية.</p>';
    const criterionRows = rows.map(x => '<div class="ats-check-row"><span><b>' + esc(x.name) + '</b> · ' + (x.score === null ? 'غير منطبق' : esc(String(x.score) + '/5 · وزن ' + x.weight + '% · ' + x.status)) + '</span><small>' + esc(x.evidence) + '</small></div>').join('');
    result.innerHTML =
      '<div class="ats-score-head"><div><span class="ats-eyebrow">AI REVIEW · ' + (eu ? 'EUROPASS RUBRIC' : 'ATS RUBRIC') + '</span><h4>درجة التوافق: ' + score + '/100</h4><span class="badge ' + color + '">' + esc(String(parsed.verdict || 'نتيجة التقييم الموزون')) + '</span></div><div class="ats-score-ring" style="--ats-score:' + score + '"><strong>' + score + '%</strong></div></div>' +
      '<p class="hint">حُسبت الدرجة من تقييم المعايير الخاصة بقالب ' + (eu ? 'Europass' : 'ATS') + ' وأوزانها. المعايير غير المنطبقة مستثناة من المقام. هذا تقييم إرشادي وليس اعتماداً رسمياً أو ضماناً للقبول.</p>' +
      '<h4>تفصيل المعايير والأدلة</h4><div class="ats-check-list">' + criterionRows + '</div>' +
      '<h4>الملاحظات والنواقص</h4>' + list(parsed.issues) +
      '<h4>التوصيات</h4>' + list(parsed.recommendations) +
      '<div class="notice info">لا تضف أي معلومة غير صحيحة لمجرد رفع الدرجة. تقييم ATS من النص لا يغني عن اختبار استخراج ملف PDF الفعلي.</div>';
    result.dataset.score = String(score);
    result.dataset.template = eu ? 'europass' : 'ats';
  } catch (e) {
    result.innerHTML = '<div class="notice danger">تعذر إكمال التحليل: ' + esc(e.message) + '</div>';
  } finally {
    button.disabled = false;
    button.textContent = originalLabel;
  }
}

const CV_FONT_SETS = {
  standard: [['Arial','Arial'],['Calibri','Calibri'],['Aptos','Aptos'],['Verdana','Verdana'],['Georgia','Georgia'],['Times New Roman','Times New Roman'],['Helvetica','Helvetica']],
  europass: [['Arial','Arial'],['Calibri','Calibri'],['Aptos','Aptos'],['Verdana','Verdana'],['Times New Roman','Times New Roman'],['Tahoma','Tahoma'],['Cairo','Cairo (للعربية والإنجليزية)']]
};
function getCVFontName() { return $('cvFont')?.value || 'Arial'; }
function getCVFontStack(name = getCVFontName()) {
  const safe = String(name || 'Arial').replace(/[^a-zA-Z0-9 -]/g,'');
  return '"' + safe + '", Tahoma, Arial, sans-serif';
}
function setCVFontOptions() {
  const select = $('cvFont'); if (!select) return;
  const tpl = $('cvTemplate')?.value === 'europass' ? 'europass' : 'standard';
  const options = CV_FONT_SETS[tpl], previous = select.value || '';
  select.innerHTML = options.map(([v,l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join('');
  let stored = ''; try { stored = localStorage.getItem('minhati_cv_font_' + tpl) || ''; } catch {}
  select.value = [previous,stored].find(v => options.some(o => o[0] === v)) || 'Arial';
  const hint = $('cvFontHint'); if (hint) hint.textContent = tpl === 'europass' ? 'خطوط مناسبة لتنسيق Europass ودعم العربية' : 'خطوط شائعة وواضحة لمستندات ATS';
  if ($('cvLivePreview')?.classList.contains('open')) renderLiveCVPreview();
}
function setCVFont(value) {
  const select = $('cvFont'); if (select && [...select.options].some(o => o.value === value)) select.value = value;
  const tpl = $('cvTemplate')?.value === 'europass' ? 'europass' : 'standard';
  try { localStorage.setItem('minhati_cv_font_' + tpl, select?.value || 'Arial'); } catch {}
  if ($('cvLivePreview')?.classList.contains('open')) renderLiveCVPreview();
}
function buildCVTemplate(text, outputLanguage = 'auto') {
  const raw = String(text || '').replace(/^\uFEFF/, '').replace(/```[\s\S]*?```/g, '');
  const lines = raw.split(/\r?\n/).map(cvCleanLine).filter(Boolean);
  const sections = [], header = [];
  let current = null;
  const headings = ['PERSONAL INFORMATION','ABOUT ME','SUMMARY','PROFILE','ACADEMIC SUMMARY','EDUCATION','EDUCATION & TRAINING','EDUCATION AND TRAINING','EXPERIENCE','WORK EXPERIENCE','PROJECTS','VOLUNTEERING','VOLUNTEERING & LEADERSHIP','SKILLS','TECHNICAL SKILLS','PERSONAL SKILLS','LANGUAGES','LANGUAGE SKILLS','DIGITAL SKILLS','COMMUNICATION SKILLS','ORGANISATIONAL SKILLS','ORGANIZATIONAL SKILLS','JOB-RELATED SKILLS','CERTIFICATIONS & TRAINING','COURSES & TRAINING','CERTIFICATIONS','TRAINING','AWARDS','ACHIEVEMENTS','ADDITIONAL INFORMATION','PUBLICATIONS','CONFERENCES AND SEMINARS','DRIVING LICENCE','البيانات الشخصية','نبذة عني','المعلومات الشخصية','الملخص المهني','الملخص الأكاديمي','التعليم','التعليم والتدريب','الخبرات المهنية','الخبرة العملية','المشاريع','التطوع والقيادة','العمل التطوعي','المهارات','المهارات الرقمية','المهارات اللغوية','مهارات التواصل','المهارات التنظيمية','الدورات والتدريب','الشهادات','اللغات','الجوائز والإنجازات', 'معلومات إضافية', ...(window.__MINHATI_EUROPASS_CUSTOM_HEADINGS || [])];
  const cleanH = x => x.replace(/^#+\s*/, '').replace(/^\*{1,2}/, '').replace(/\*{1,2}$/, '').trim();
  for (const line of lines) {
    const c = cleanH(line).toUpperCase();
    if (headings.includes(c)) { current = { title: c, items: [] }; sections.push(current); continue; }
    if (!current) header.push(line); else current.items.push(line);
  }
  const strip = x => String(x || '').replace(/^\*{1,2}/, '').replace(/\*{1,2}$/, '').trim();
  const name = strip(header[0] || 'Curriculum Vitae');
  const second = header[1] || '';
  const isContact = /@|https?:|linkedin|github|\+?\d[\d ()-]{6,}/i.test(second);
  const target = isContact ? '' : strip(second);
  const contact = header.slice(isContact ? 1 : 2).map(strip).filter(Boolean).join(' | ');
  const rtl = outputLanguage === 'ar' || (outputLanguage === 'auto' && /[\u0600-\u06FF]/.test(raw));

  let body = '';
  for (const sec of sections) {
    let inner = '', entry = [];
    if (['PERSONAL INFORMATION','ABOUT ME','SUMMARY','PROFILE','ACADEMIC SUMMARY','البيانات الشخصية','نبذة عني','المعلومات الشخصية','الملخص المهني','الملخص الأكاديمي'].includes(sec.title)) {
      inner = sec.items.map(x => `<p>${cvInline(x.replace(/^[-*•]\s+/, ''))}</p>`).join('');
    } else if (['SKILLS','TECHNICAL SKILLS','PERSONAL SKILLS','LANGUAGES','LANGUAGE SKILLS','DIGITAL SKILLS','COMMUNICATION SKILLS','ORGANISATIONAL SKILLS','ORGANIZATIONAL SKILLS','JOB-RELATED SKILLS','AWARDS','المهارات','المهارات الرقمية','المهارات اللغوية','مهارات التواصل','المهارات التنظيمية','اللغات','الجوائز والإنجازات'].includes(sec.title)) {
      inner = `<ul>${sec.items.map(x => `<li>${cvInline(x.replace(/^[-*•]\s+/, ''))}</li>`).join('')}</ul>`;
    } else {
      const flush = () => {
        if (!entry.length) return;
        let first = strip(entry[0].replace(/^[-*•]\s+/, '')), date = '', bullets = [], paras = [];
        const bits = first.split(/\s+\|\s+/);
        if (bits.length > 1) { first = bits[0]; date = bits.slice(1).join(' | '); }
        for (const x of entry.slice(1)) {
          if (/^[-*•]\s+/.test(x)) bullets.push(x.replace(/^[-*•]\s+/, ''));
          else if (!date && /^(?:19|20)\d{2}/.test(x.trim())) date = x.trim();
          else paras.push(x);
        }
        inner += `<div class="cv-entry"><div class="cv-entry-head"><p class="cv-entry-title">${cvInline(first)}</p>${date ? `<span class="cv-entry-date">${cvInline(date)}</span>` : ''}</div>${paras.map(x => `<p class="cv-entry-meta">${cvInline(x)}</p>`).join('')}${bullets.length ? `<ul>${bullets.map(x => `<li>${cvInline(x)}</li>`).join('')}</ul>` : ''}</div>`;
        entry = [];
      };
      for (const line of sec.items) {
        if (/^[-*•]\s+/.test(line)) entry.push(line);
        else { if (entry.length && (/^\*\*/.test(line) || entry.some(e => /^[-*•]\s+/.test(e)))) flush(); entry.push(line); }
      }
      flush();
    }
    if (inner) body += `<section class="cv-section"><h2>${esc(sec.title)}</h2>${inner}</section>`;
  }
  const templateClass = ($('cvTemplate')?.value || 'standard') === 'europass' ? 'cv-paper-europass' : 'cv-paper-ats';
  const fontStack = getCVFontStack();
  return `<article class="cv-paper ${templateClass}" dir="${rtl ? 'rtl' : 'ltr'}" style="font-family:${esc(fontStack)};direction:${rtl ? 'rtl' : 'ltr'};text-align:${rtl ? 'right' : 'left'}"><div class="cv-head"><h1>${cvInline(name)}</h1>${target ? `<p class="cv-target">${cvInline(target)}</p>` : ''}${contact ? `<div class="cv-contact">${cvInline(contact)}</div>` : ''}</div>${body}</article>`;
}

function renderLiveCVPreview() {
  const text = $('cvOutput').value.trim(), box = $('cvLivePreview');
  if (!text) { box.innerHTML = '<div class="empty">أنشئ السيرة الذاتية أو الصق نصها أولاً لعرض المعاينة.</div>'; return; }
  box.innerHTML = buildCVTemplate(text, $('cvLanguage').value);
}
function toggleCVPreview() {
  const box = $('cvLivePreview');
  if (!box) return;
  const open = !box.classList.contains('open');
  box.classList.toggle('open', open);
  const btn = $('cvPreviewBtn');
  if (btn) {
    btn.innerHTML = typeof getCVPreviewButtonLabel === 'function'
      ? getCVPreviewButtonLabel(open)
      : (open ? `${svgIcon('x')}إخفاء المعاينة` : `${svgIcon('eye')}معاينة القالب (ATS)`);
  }
  if (open) renderLiveCVPreview();
}

async function downloadCVDocx() {
  try { await loadExternalLibrary('docx'); } catch (e) { toast(e.message); return; }
  const text = $('cvOutput').value.trim();
  if (!text) { toast('أنشئ السيرة أولاً'); return; }
  if (!window.docx?.Document) { toast('مكتبة Word غير متاحة. تحقق من الإنترنت.'); return; }
  try {
    const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, TabStopType } = window.docx;
    const holder = document.createElement('div');
    holder.innerHTML = buildCVTemplate(text, $('cvLanguage').value);
    const paper = holder.querySelector('.cv-paper');
    const rtl = /[\u0600-\u06FF]/.test(text), align = rtl ? AlignmentType.RIGHT : AlignmentType.LEFT;
    const isEuro = ($('cvTemplate')?.value || 'standard') === 'europass';
    const isOnePage = $('cvLength')?.value === '1';
    const paras = [];
    const selectedFont = getCVFontName();
    const run = (v, o = {}) => new TextRun({ text: String(v || ''), font: selectedFont, size: isOnePage ? 18 : 20, ...o });
    const para = (c, o = {}) => new Paragraph({ children: Array.isArray(c) ? c : [run(c)], alignment: align, bidirectional: rtl, spacing: { after: isOnePage ? 25 : 70, line: isOnePage ? 235 : 276 }, ...o });

    const h1 = paper.querySelector('.cv-head h1');
    if (h1) paras.push(new Paragraph({ children: [run(h1.textContent.trim(), { bold: true, size: 34, color: isEuro ? '003399' : '111111' })], alignment: AlignmentType.CENTER, bidirectional: rtl, spacing: { after: 70 } }));
    const tgt = paper.querySelector('.cv-target');
    if (tgt) paras.push(new Paragraph({ children: [run(tgt.textContent.trim(), { bold: true, size: 21 })], alignment: AlignmentType.CENTER, bidirectional: rtl, spacing: { after: 65 } }));
    const cnt = paper.querySelector('.cv-contact');
    if (cnt) paras.push(new Paragraph({ children: [run(cnt.textContent.trim(), { size: 17 })], alignment: AlignmentType.CENTER, bidirectional: rtl, spacing: { after: 180 } }));

    for (const sec of paper.querySelectorAll('.cv-section')) {
      const h2 = sec.querySelector(':scope > h2');
      if (h2) paras.push(new Paragraph({ children: [run(h2.textContent.trim(), { bold: true, size: 22, color: isEuro ? '003399' : '111111' })], alignment: align, bidirectional: rtl, spacing: { before: isOnePage ? 75 : 190, after: isOnePage ? 35 : 90 }, border: { bottom: { style: BorderStyle.SINGLE, size: 5, color: isEuro ? '003399' : '333333', space: 4 } } }));
      for (const ch of [...sec.children]) {
        if (ch.tagName === 'H2') continue;
        if (ch.classList.contains('cv-entry')) {
          const title = ch.querySelector('.cv-entry-title')?.textContent.trim() || '';
          const date = ch.querySelector('.cv-entry-date')?.textContent.trim() || '';
          const runs = [run(title, { bold: true })];
          if (date) { runs.push(run('\t')); runs.push(run(date, { bold: true, size: 18 })); }
          paras.push(para(runs, { spacing: { before: isOnePage ? 20 : 55, after: isOnePage ? 15 : 35 }, keepNext: true, tabStops: [{ type: rtl ? TabStopType.LEFT : TabStopType.RIGHT, position: 9000 }] }));
          for (const m of ch.querySelectorAll('.cv-entry-meta')) paras.push(para(run(m.textContent.trim(), { size: 18 }), { spacing: { after: 25 } }));
          for (const li of ch.querySelectorAll('ul > li')) paras.push(new Paragraph({ children: [run(li.textContent.trim())], alignment: align, bidirectional: rtl, bullet: { indent: 360 }, indent: { hanging: 180 }, spacing: { after: isOnePage ? 12 : 35, line: isOnePage ? 235 : 276 } }));
        } else if (ch.tagName === 'UL') {
          for (const li of ch.querySelectorAll(':scope > li')) paras.push(new Paragraph({ children: [run(li.textContent.trim())], alignment: align, bidirectional: rtl, bullet: { indent: 360 }, indent: { hanging: 180 }, spacing: { after: 35, line: 276 } }));
        } else if (ch.tagName === 'P') {
          const val = ch.textContent.trim(); if (val) paras.push(para(val, { spacing: { after: isOnePage ? 20 : 65, line: isOnePage ? 235 : 290 } }));
        }
      }
    }
    const doc = new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: isOnePage ? { top: 520, right: 650, bottom: 520, left: 650 } : { top: 850, right: 900, bottom: 850, left: 900 } } }, children: paras }] });
    const blob = await Packer.toBlob(doc), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = ((h1?.textContent || 'CV').trim().replace(/[^\p{L}\p{N}-]+/gu, '-') || 'CV') + '.docx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    toast('تم تنزيل ملف Word بنجاح');
  } catch (e) { toast('تعذر إنشاء Word: ' + e.message); }
}

function printCV() {
  const text = $('cvOutput')?.value.trim() || '';
  if (!text) { toast('أنشئ السيرة أولاً'); return; }
  const markup = buildCVTemplate(text, $('cvLanguage')?.value || 'auto');
  const w = window.open('', '_blank');
  if (!w) { toast('اسمح بالنوافذ المنبثقة لتجهيز PDF.'); return; }
  const tpl = $('cvTemplate')?.value === 'europass' ? 'europass' : 'standard';
  const font = getCVFontName(), isOnePage = $('cvLength')?.value === '1';
  const rtl = $('cvLanguage')?.value === 'ar' || /[\u0600-\u06FF]/.test(text), euro = tpl === 'europass';
  const css = `
    @page { size:A4 portrait; margin:${isOnePage ? '10mm 12mm' : '14mm 15mm'}; }
    * { box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    html,body { margin:0; padding:0; background:#fff; color:#172033; font-family:"${font}",Arial,Tahoma,sans-serif; font-size:${isOnePage ? '9pt' : '10pt'}; line-height:${isOnePage ? '1.24' : '1.38'}; direction:${rtl ? 'rtl' : 'ltr'}; }
    .cv-paper { width:100%; max-width:none; min-width:0; margin:0 auto; padding:0; border:0; border-radius:0; box-shadow:none; background:#fff; color:#172033; font-family:"${font}",Arial,Tahoma,sans-serif; font-size:inherit; line-height:inherit; direction:${rtl ? 'rtl' : 'ltr'}; text-align:${rtl ? 'right' : 'left'}; }
    .cv-head { text-align:${euro ? (rtl ? 'right':'left') : 'center'}; margin:0 0 10pt; padding:0 0 8pt; ${euro ? 'border-bottom:2px solid #d6e2f5;' : 'border-bottom:1px solid #d7dde5;'} }
    .cv-paper h1 { font-size:21pt; line-height:1.2; margin:0 0 5pt; color:${euro ? '#003399':'#111827'}; font-weight:800; overflow-wrap:anywhere; }
    .cv-target { font-size:10pt; margin:0 0 4pt; font-weight:600; color:${euro ? '#244b82':'#334155'}; }
    .cv-contact { font-size:8.5pt; line-height:1.5; color:#334155; margin:0; overflow-wrap:anywhere; }
    .cv-section { margin:10pt 0 0; break-inside:auto; page-break-inside:auto; }
    .cv-section h2 { font-size:10.5pt; color:${euro ? '#003399':'#111827'}; border-bottom:1px solid ${euro ? '#8ba9d8':'#64748b'}; padding:0 0 3pt; margin:0 0 5pt; font-weight:800; text-transform:uppercase; letter-spacing:.15pt; break-after:avoid; page-break-after:avoid; }
    .cv-entry { margin:0 0 7pt; break-inside:avoid; page-break-inside:avoid; }
    .cv-entry-head { display:flex; justify-content:space-between; align-items:baseline; gap:10pt; }
    .cv-entry-title { font-weight:700; color:#111827; margin:0; }
    .cv-entry-date { font-size:8.5pt; white-space:nowrap; color:${euro ? '#315a91':'#334155'}; }
    .cv-entry-meta { margin:2pt 0; color:#334155; font-size:9pt; }
    p { margin:2pt 0 4pt; white-space:pre-wrap; overflow-wrap:anywhere; }
    ul { margin:3pt 0 5pt; padding-inline-start:18pt; } li { margin:0 0 2pt; padding-inline-start:1pt; }
    .cv-paper-europass { border-top:5pt solid #003399; padding-top:10pt; } .cv-paper-ats { border:0; }
    @media screen { body { background:#eef2f7; padding:22px; } .cv-paper { max-width:210mm; min-height:297mm; padding:18mm 17mm; box-shadow:0 5px 28px rgba(15,23,42,.12); } }
    @media print { html,body { width:auto; min-height:0; } .cv-paper { padding:0; box-shadow:none; } }
  `;
  const googleFont = font === 'Cairo' ? '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap" rel="stylesheet">' : '';
  w.document.open();
  w.document.write(`<!doctype html><html lang="${rtl ? 'ar' : 'en'}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Curriculum Vitae</title>${googleFont}<style>${css}</style></head><body>${markup}<script>window.addEventListener('load',()=>{const go=()=>setTimeout(()=>{window.focus();window.print()},350);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(go);else go()});</script></body></html>`);
  w.document.close();
  toast('تم تجهيز نسخة الطباعة؛ اختر «حفظ كملف PDF» من نافذة الطباعة.');
}

function formatLetterHtml(text) {
  const lines = String(text).replace(/\r/g, '').split('\n');
  let seen = 0;
  return lines.map((line, i) => {
    const t = line.trim();
    if (!t) return '<p class="blank"></p>';
    let cls = 'body';
    if (seen === 0) cls = 'name';
    else if (/^(subject|الموضوع)\s*[:：]/i.test(t)) cls = 'subject';
    else if (i < 5) cls = 'meta';
    if (/^(sincerely|best regards|مع خالص التقدير|وتفضلوا بقبول)/i.test(t)) cls = 'closing';
    seen++;
    return `<p class="${cls}">${esc(line)}</p>`;
  }).join('');
}
function printLetter(outputId, fileTitle, languageId) {
  const text = $(outputId)?.value.trim() || '';
  if (!text) { toast('أنشئ الرسالة أولاً'); return; }
  const lang = $(languageId)?.value || 'en', rtl = lang === 'ar' || /[\u0600-\u06FF]/.test(text);
  const w = window.open('', '_blank');
  if (!w) { toast('اسمح بالنوافذ المنبثقة للطباعة وحفظ PDF.'); return; }
  const cfg = outputId === 'recOutput' ? letterTypeConfig('rec') : letterTypeConfig('mot');
  const css = `@page{size:A4;margin:25.4mm}body{margin:0;background:#fff;color:#111;font-family:${cfg.font},Arial,sans-serif;direction:${rtl ? 'rtl' : 'ltr'};text-align:${rtl ? 'right' : 'left'};font-size:${cfg.size};line-height:${cfg.line}}p{margin:0 0 7pt;white-space:pre-wrap}.blank{height:6pt}.name{font-size:${cfg.header};font-weight:700}.subject{font-weight:700;margin:9pt 0}.closing{margin-top:9pt}`;
  w.document.open();
  w.document.write(`<!doctype html><html lang="${esc(lang)}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(fileTitle)}</title><style>${css}
/* Opportunity tracker: unified premium card system */
.opp-card{border:1px solid rgba(69,34,104,.13);border-radius:22px;padding:18px;background:linear-gradient(155deg,var(--surface) 0%,var(--surface) 72%,rgba(0,166,166,.035) 100%);box-shadow:0 7px 24px rgba(35,25,60,.055);margin:0 0 16px}
.opp-card:before{content:"";position:absolute;inset:0 0 0 auto;width:4px;background:linear-gradient(180deg,#452268,#00A6A6);border-radius:0 22px 22px 0}
.opp-card-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:12px;padding-bottom:13px;border-bottom:1px solid var(--line)}
.opp-title-wrap{min-width:0}.opp-type-kicker{display:inline-flex;font-size:10px;font-weight:900;color:#00A6A6;background:rgba(0,166,166,.09);padding:4px 9px;border-radius:20px;margin-bottom:7px}
.opp-card-head h3{font-size:clamp(16px,2.5vw,19px);line-height:1.45;margin:0;color:var(--navy);overflow-wrap:anywhere}
.opp-card-head .opp-provider-line{margin-top:4px;font-size:11.5px}
.opp-priority-control{display:flex;flex-direction:column;gap:4px;align-items:stretch;padding:7px 9px;border:1px solid rgba(69,34,104,.12);border-radius:13px;background:rgba(69,34,104,.045);font-size:10px;font-weight:800;color:var(--muted);white-space:nowrap}
.opp-priority-control select{width:100%;min-width:88px;border:0!important;background:transparent!important;color:var(--primary)!important;font-size:12px!important;font-weight:900;padding:2px!important;margin:0!important;min-height:26px}
.opp-meta{gap:7px;margin:12px 0;align-items:center}.opp-pill{border-radius:999px;padding:6px 10px;font-size:10.5px;font-weight:850;line-height:1.35}
.opp-date-panel{gap:10px;margin:12px 0}.opp-date-box{padding:12px 13px;border-radius:16px;gap:6px;min-height:112px;justify-content:space-between}
.opp-date-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;min-width:0}.opp-date-label{flex:0 0 auto;font-size:10.5px;line-height:1.5}.opp-date-heading .opp-date-value{flex:1 1 auto;text-align:left;font-size:12px;line-height:1.55;overflow-wrap:anywhere}
.opp-date-sub{font-size:10px}.opp-countdown{font-size:10.5px;padding:5px 10px}
.opp-small{background:var(--surface-alt);border:1px solid var(--line);border-radius:13px;padding:9px 11px;line-height:1.8;margin-top:9px}
.opp-tasks{border-radius:16px;padding:12px;gap:10px}.opp-tasks>div{min-width:0}.opp-tasks>div+div{border-inline-start:1px solid var(--line);padding-inline-start:11px}
.opp-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:13px;padding-top:12px;border-top:1px solid var(--line)}
.opp-actions button,.opp-actions select{width:100%;min-width:0;min-height:40px;border-radius:12px;font-size:11px;padding:7px 8px;justify-content:center}
.opp-actions button.primary:first-child{grid-column:span 2;background:linear-gradient(110deg,#452268,#5141b8);box-shadow:0 5px 13px rgba(69,34,104,.15)}
.opp-actions select{grid-column:span 2}
@media(max-width:600px){.opp-card{padding:14px;border-radius:19px}.opp-card-head{grid-template-columns:minmax(0,1fr) 92px;gap:8px}.opp-card-head h3{font-size:15px}.opp-priority-control{padding:6px 7px}.opp-date-panel{grid-template-columns:1fr;gap:8px}.opp-date-box{min-height:0;padding:11px 12px}.opp-date-heading{align-items:center}.opp-date-heading .opp-date-value{font-size:12px}.opp-date-sub{padding-inline-start:2px}.opp-tasks{grid-template-columns:1fr;gap:10px}.opp-tasks>div+div{border-inline-start:0;border-top:1px solid var(--line);padding-inline-start:0;padding-top:10px}.opp-actions{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.opp-actions button.primary:first-child,.opp-actions select{grid-column:span 2}.opp-actions button,.opp-actions select{min-height:42px;font-size:11px}}
@media(min-width:601px) and (max-width:850px){.opp-actions{grid-template-columns:repeat(3,minmax(0,1fr))}}
</style>

</head><body>${formatLetterHtml(text)}</body></html>`);
  w.document.close(); w.focus();
  setTimeout(() => { try { w.print(); } catch {} }, 600);
}
async function downloadLetterDocx(outputId, filename, languageId) {
  try { await loadExternalLibrary('docx'); } catch (e) { toast(e.message); return; }
  const text = $(outputId)?.value.trim() || '';
  if (!text) { toast('أنشئ الرسالة أولاً'); return; }
  if (!window.docx?.Document) { toast('مكتبة Word غير متاحة.'); return; }
  try {
    const { Document, Packer, Paragraph, TextRun, AlignmentType } = window.docx;
    const lang = $(languageId)?.value || 'en', rtl = lang === 'ar' || /[\u0600-\u06FF]/.test(text);
    const cfg = outputId === 'recOutput' ? letterTypeConfig('rec') : letterTypeConfig('mot');
    let nonempty = 0;
    const children = text.replace(/\r/g, '').split('\n').map((line, i) => {
      const t = line.trim();
      let bold = false, size = Math.round(parseFloat(cfg.size) * 2);
      if (t) {
        if (nonempty === 0) { bold = true; size = Math.round(parseFloat(cfg.header) * 2); }
        else if (/^(subject|الموضوع)\s*[:：]/i.test(t)) { bold = true; size = 22; }
        nonempty++;
      }
      return new Paragraph({ children: [new TextRun({ text: line || ' ', font: cfg.font, bold, size })], alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT, bidirectional: rtl, spacing: { after: t ? 100 : 50, line: 276 } });
    });
    const doc = new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } }, children }] });
    const blob = await Packer.toBlob(doc), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    toast('تم تنزيل ملف Word');
  } catch (e) { toast('تعذر إنشاء Word: ' + e.message); }
}

/* ---------- Eligibility Analysis ---------- */
function saveAnalysisResult(rawText) {
  try { const el = $('analysisResult').querySelector('.facts'); put('minhati_analysis_text_v1', typeof rawText === 'string' ? rawText : (el ? el.innerText : '')); if (lastEligibilitySource) put('minhati_analysis_source_v1', lastEligibilitySource); } catch {}
}
function restoreAnalysisResult() {
  lastEligibilitySource = get('minhati_analysis_source_v1', null);
  const saved = get('minhati_analysis_text_v1', '');
  if (saved) $('analysisResult').innerHTML = '<div class="notice info">تحليل محفوظ؛ ليس قرار قبول رسمي.</div><div class="opp"><h3>نتيجة التحليل</h3><div class="facts">' + renderAiMarkdown(saved) + '</div><div class="toolbar"><button type="button" class="teal-btn" onclick="sendEligibilityToTracker()">مراجعة ونقل التحليل إلى متابعة الفرص</button><button type="button" class="light" onclick="printEligibilityReport()">تنزيل التحليل PDF</button></div></div>';
}
function parseEligibilityTransferData(analysis) {
  const marker = '[[MINHATI_TRANSFER_DATA]]';
  const start = String(analysis || '').indexOf(marker);
  if (start < 0) return null;
  const tail = String(analysis).slice(start + marker.length);
  const end = tail.indexOf('[[/MINHATI_TRANSFER_DATA]]');
  if (end < 0) return null;
  try { return JSON.parse(tail.slice(0, end).trim()); } catch { return null; }
}
function cleanEligibilityReport(analysis) {
  return String(analysis || '').replace(/\[\[MINHATI_TRANSFER_DATA\]\][\s\S]*?\[\[\/MINHATI_TRANSFER_DATA\]\]/, '').trim();
}
function sendEligibilityToTracker() {
  const analysis = $('analysisResult')?.querySelector('.facts')?.textContent?.trim() || get('minhati_analysis_text_v1', '');
  if (!analysis) { toast('لا يوجد تحليل أهلية لنقله.'); return; }
  const data = get('minhati_analysis_transfer_v1', null) || parseEligibilityTransferData(analysis) || {};
  resetOpportunityForm();
  const set = (id, value) => { if ($(id) && value !== undefined && value !== null && String(value).trim() !== '') $(id).value = String(value).trim(); };
  set('oppName', data.name);
  set('oppKind', data.kind || 'scholarship');
  set('oppProvider', data.provider);
  set('oppUrl', data.url || safeUrl($('scholarshipUrl')?.value?.trim() || ''));
  set('oppNationality', data.nationality);
  set('oppAge', data.age);
  set('oppDegree', data.degree);
  set('oppLanguage', data.language);
  set('oppDocuments', data.documents);
  set('oppEligible', data.eligible || (/(?:القرار|التوصية النهائية)[\s\S]{0,120}غير مؤهل|غير مؤهل لشرط أساسي/i.test(analysis) ? 'no' : 'check'));
  set('oppEligibilityNote', data.eligibilityNote || 'نتيجة التحليل الأولي؛ راجع الشروط الرسمية قبل اعتماد الحالة.');
  set('oppDeadline', data.deadline);
  set('oppDeadlineTime', data.deadlineTime);
  set('oppTimezone', data.timezone);
  set('oppWaitDays', data.waitDays);
  set('oppBuffer', data.buffer);
  set('oppPriority', data.priority);
  set('oppOthers', data.others);
  set('oppMine', data.mine);
  set('oppMissing', data.missing);
  set('oppNotes', [data.notes, 'نُقل من قسم تحليل الأهلية في ' + new Date().toLocaleString('ar'), cleanEligibilityReport(analysis)].filter(Boolean).join('\n\n'));
  showPage('opportunities');
  $('oppName').focus();
  const missing = ['oppName','oppDeadline'].filter(id => !$(id).value.trim());
  toast(missing.length ? 'نُقلت كل البيانات التي أمكن استخراجها. أكمل فقط الحقول غير المتوفرة ثم اضغط حفظ.' : 'تم تعبئة بيانات الفرصة. راجعها ثم اضغط حفظ فقط.');
}
async function fetchScholarshipPage(url) {
  const worker = aiSettings().worker;
  if (!worker) throw new Error('رابط خدمة الذكاء الاصطناعي غير مضبوط؛ لا يمكن جلب صفحة المنحة الآن.');
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('رابط المنحة غير صالح.'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('يجب أن يبدأ الرابط بـ https:// أو http://');
  const response = await fetchWithTimeout(worker.replace(/\/+$/, '') + '/api/fetch-page', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: parsed.href })
  }, 35000);
  const data = await readJsonResponse(response);
  if (!response.ok || !data.ok || !data.text) throw new Error(data.error || 'تعذر استخراج نص صفحة المنحة.');
  return data;
}
let lastEligibilitySource = null;

function printEligibilityReport() {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const p = profile();
  const report = $('analysisResult')?.querySelector('.facts')?.innerText?.trim() || get('minhati_analysis_text_v1', '');
  if (!report) { toast(isEn ? 'Run the analysis first.' : 'أنشئ تحليل الأهلية أولاً.'); return; }
  const savedSource = lastEligibilitySource || get('minhati_analysis_source_v1', null) || {};
  const url = safeUrl($('scholarshipUrl')?.value?.trim() || savedSource.url || '');
  const requirements = $('scholarshipInput')?.value?.trim() || '';
  const sourceTitle = savedSource.title || '';
  const retrievedAt = savedSource.retrievedAt || '';
  const pairs = [
    [isEn ? 'Name' : 'الاسم', p.name || p.fullName],
    [isEn ? 'Study / career track' : 'المسار', p.studyStage],
    [isEn ? 'Nationality' : 'الجنسية', p.nationality],
    [isEn ? 'Residence' : 'مكان الإقامة', p.residence],
    [isEn ? 'Current qualification' : 'المؤهل الحالي', p.studyStage === 'master' ? p.currentQualificationMaster : p.currentQualification],
    [isEn ? 'Institution' : 'الجامعة / المؤسسة', p.institution],
    [isEn ? 'Current major' : 'التخصص الحالي', p.majorCurrent],
    [isEn ? 'Academic branch' : 'الفرع الدراسي', p.branch],
    [isEn ? 'Target major' : 'التخصص المستهدف', p.major1],
    [isEn ? 'Grade' : 'المعدل', p.grade ? String(p.grade) + '%' : ''],
    [isEn ? 'High-school cohort' : 'دفعة الثانوية', p.cohort],
    [isEn ? 'Graduation year' : 'سنة التخرج', p.studyStage === 'master' ? p.gradyearMaster : p.gradyear],
    [isEn ? 'English level' : 'مستوى الإنجليزية', p.english],
    [isEn ? 'Language test' : 'اختبار اللغة', p.test],
    [isEn ? 'Funding needed' : 'التمويل المطلوب', p.funding],
    [isEn ? 'Target intake' : 'سنة بدء الدراسة', p.intake],
    [isEn ? 'Preparatory language year' : 'السنة التحضيرية للغة', p.prep],
    [isEn ? 'Additional notes' : 'معلومات إضافية', p.extra]
  ].filter(([,v]) => String(v ?? '').trim());
  const rtl = !isEn;
  const w = window.open('', '_blank');
  if (!w) { toast(isEn ? 'Allow pop-ups to save the PDF.' : 'اسمح بالنوافذ المنبثقة لإنشاء ملف PDF.'); return; }
  const escHtml = value => esc(String(value ?? ''));
  const profileHtml = pairs.length ? '<section><h2>'+(rtl?'بيانات المتقدم':'Applicant profile')+'</h2><div class="grid">'+pairs.map(([k,v])=>'<div class="kv"><b>'+escHtml(k)+'</b><span>'+escHtml(v)+'</span></div>').join('')+'</div></section>' : '';
  const sourceHtml = '<section><h2>'+(rtl?'بيانات الإعلان':'Announcement details')+'</h2>'+(sourceTitle?'<p><b>'+(rtl?'عنوان الصفحة: ':'Page title: ')+'</b>'+escHtml(sourceTitle)+'</p>':'')+(url?'<p class="url"><b>'+(rtl?'رابط المصدر: ':'Source URL: ')+'</b>'+escHtml(url)+'</p>':'')+(retrievedAt?'<p><b>'+(rtl?'وقت جلب المصدر: ':'Source retrieved: ')+'</b>'+escHtml(retrievedAt)+'</p>':'')+(requirements?'<div class="source-text">'+escHtml(requirements)+'</div>':'')+'</section>';
  const reportHtml = '<section class="result"><h2>'+(rtl?'نتيجة تحليل الأهلية':'Eligibility analysis result')+'</h2><div class="report">'+renderAiMarkdown(report)+'</div></section>';
  const css = '@page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;color:#182238;background:#fff;font-family:Arial,"IBM Plex Sans Arabic",sans-serif;direction:'+(rtl?'rtl':'ltr')+';line-height:1.8;font-size:10.5pt}.hero{padding:22px 26px;border-radius:16px;background:linear-gradient(120deg,#211638,#173a50);color:#fff;margin-bottom:18px}.brand{font-size:9pt;font-weight:800;letter-spacing:1px;color:#f4bd45}.hero h1{font-size:21pt;margin:7px 0}.hero p{margin:0;color:#dbe7f2;font-size:9pt}section{border:1px solid #dce5ed;border-radius:13px;padding:15px 17px;margin:0 0 14px;break-inside:avoid}h2{font-size:13pt;margin:0 0 11px;color:#452268;border-bottom:1px solid #e6ebf0;padding-bottom:7px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kv{padding:8px 10px;background:#f6f8fb;border-radius:8px;display:flex;flex-direction:column}.kv b{font-size:8.5pt;color:#64748b}.kv span{font-weight:700}.url{overflow-wrap:anywhere;color:#2563a6;font-size:9pt}.source-text{white-space:pre-wrap;background:#f7f9fc;padding:10px;border-radius:8px;font-size:9pt}.report{overflow-wrap:anywhere}.report p{margin:0 0 8px}.report h1,.report h2,.report h3,.report h4{color:#263653;margin:13px 0 7px}.report ul,.report ol{padding-inline-start:22px}.report li{margin:3px 0}.report blockquote{border-inline-start:3px solid #00a6a6;padding:7px 12px;background:#f3f8f8}.foot{text-align:center;color:#64748b;font-size:8pt;margin-top:18px;border-top:1px solid #e2e8f0;padding-top:9px}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}';
  w.document.open();
  w.document.write('<!doctype html><html lang="'+(rtl?'ar':'en')+'" dir="'+(rtl?'rtl':'ltr')+'"><head><meta charset="utf-8"><title>'+(rtl?'تقرير تحليل الأهلية':'Eligibility Analysis Report')+'</title><style>'+css+'</style></head><body><header class="hero"><div class="brand">MINHATI AI · ELIGIBILITY REPORT</div><h1>'+(rtl?'تقرير تحليل أهلية المنحة':'Scholarship Eligibility Report')+'</h1><p>'+(rtl?'مقارنة شروط الإعلان ببيانات الملف الأكاديمي':'Scholarship requirements compared with your academic profile')+'</p></header>'+profileHtml+sourceHtml+reportHtml+'<footer class="foot">منحتي AI · '+new Date().toLocaleString(rtl?'ar':'en')+' · '+(rtl?'راجع المصدر الرسمي قبل اتخاذ قرار التقديم.':'Verify all details with the official provider.')+'</footer></body></html>');
  w.document.close(); w.focus(); setTimeout(()=>{try{w.print();}catch{}},650);
}
async function analyzeScholarship() {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (!accountRequireWorkspaceAccess('profile')) return;
  if (typeof hasAcademicProfileForAnalysis === 'function' && !hasAcademicProfileForAnalysis()) {
    if (typeof renderEligibilityProfileGate === 'function') renderEligibilityProfileGate();
    toast(isEn
      ? 'Please complete your Academic Profile first before running Eligibility Analysis.'
      : 'أدخل بياناتك في «ملفي الشخصي» أولاً لتشغيل تحليل الأهلية.');
    return;
  }
  const url = $('scholarshipUrl').value.trim();
  let text = $('scholarshipInput').value.trim();
  if (!text && !url) { toast(isEn ? 'Enter the official URL or paste the requirements first.' : 'أدخل رابط الإعلان أو الصق شروط المنحة أولاً.'); return; }
  if (text && text.length < 35 && !url) { toast(isEn ? 'Please provide more announcement details.' : 'أدخل تفاصيل أكثر عن شروط المنحة.'); return; }

  lastEligibilitySource = null;
  put('minhati_analysis_source_v1', null);
  $('analysisResult').innerHTML = `<div class="empty">${isEn ? 'Preparing the announcement and analyzing your eligibility...' : 'جارٍ تجهيز الإعلان ومقارنة الشروط بملفك...'}</div>`;
  try {
    let fetchedPage = null;
    if (url) {
      $('analysisResult').innerHTML = `<div class="empty">${isEn ? 'Reading the scholarship page...' : 'جارٍ فتح رابط المنحة واستخراج شروطها تلقائياً...'}</div>`;
      fetchedPage = await fetchScholarshipPage(url);
      lastEligibilitySource = { title: String(fetchedPage.title || ''), url: String(fetchedPage.url || url), retrievedAt: new Date().toISOString() };
      put('minhati_analysis_source_v1', lastEligibilitySource);
      const fetchedText = [fetchedPage.title ? 'عنوان الإعلان: ' + fetchedPage.title : '', 'محتوى الصفحة المستخرج من المصدر: ' + fetchedPage.url, fetchedPage.text].filter(Boolean).join('\\n\\n');
      text = [text, fetchedText].filter(Boolean).join('\\n\\n---\\n\\n');
      $('scholarshipInput').value = text;
    }
    if (!text || text.length < 35) throw new Error(isEn ? 'The page did not contain enough readable scholarship requirements. Paste the requirements manually.' : 'لم نجد في الصفحة نصاً كافياً لشروط المنحة. الصق الشروط يدوياً ثم أعد التحليل.');
    $('analysisResult').innerHTML = `<div class="empty">${isEn ? 'Analyzing requirements against your Academic Profile...' : 'تم جلب الإعلان. جارٍ تحليل الشروط مقابل ملفك...'}</div>`;
    const p = profile(), now = new Date();
    const todayLocal = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    if (isEn) {
      const system = `You are a strict Scholarship Eligibility Analyst in Minhati AI. Compare ONLY the pasted announcement text against the applicant's Academic Profile without guessing. Quote the announcement for each criterion; if not mentioned, write "Not mentioned". Distinguish between currentQualification and target level, and between cohort and gradyear. Today's date: ${todayLocal}.
Output the ENTIRE analysis in clear, structured ENGLISH in 6 sections:
1) 2-Minute Decision (Eligible / Needs Verification / Not Eligible — warn not to apply if a mandatory requirement is missed).
2) Eligibility Criteria Quoted & Compared (Nationality/Residence, Age, Degree/GPA/Graduation Year, Language & Score).
3) Required Documents separated into: [Needed from Others First] and [Your Own Tasks].
4) Deadline (exact date, time, timezone) & Backward Planning Start Date.
5) Specific Gaps / Missing Items.
6) Verification Questions to ask the official provider.`;
      const userPrompt = `Applicant Profile:\n${JSON.stringify(p, null, 2)}\n\nOfficial URL: ${url || 'Not provided'}\n\nRetrieved page title: ${fetchedPage?.title || 'Not retrieved'}\n\nAnnouncement Text:\n${text}`;
      const out = await aiCall([{ role: 'system', content: system }, { role: 'user', content: userPrompt }], 0.15);
      $('analysisResult').innerHTML = `<div class="notice info">Initial eligibility analysis based on your profile and announcement text${fetchedPage ? " retrieved from the supplied URL" : ""}; always verify on the official portal.</div><div class="opp"><h3>Eligibility Analysis Result</h3><div class="facts">${renderAiMarkdown(out)}</div><div class="toolbar"><button type="button" class="teal-btn" onclick="sendEligibilityToTracker()">Review &amp; Send to Opportunity Tracker</button><button type="button" class="light" onclick="printEligibilityReport()">تنزيل التحليل PDF</button></div></div>`;
      saveAnalysisResult(out);
      return;
    }

    const system = `أنت محلل أهلية فرص دقيق في منحتي AI تلتزم حرفياً بقواعد الدليل التنفيذي (فحص الدقيقتين وبرومبت استخراج الشروط). قارن نص الإعلان الملصق فقط بملف المتقدم دون تخمين؛ اقتبس من الإعلان لكل بند، وإذا لم يُذكر شرط فاكتب «غير مذكور». ميّز بين currentQualification (المؤهل الحالي) وlevel (المرحلة المطلوبة)، وبين cohort وgradyear. تاريخ اليوم: ${todayLocal}.
أخرج التحليل بالعربية في 6 بنود منظمة:
1) فحص الدقيقتين والقرار (مؤهل / تحقق / غير مؤهل — مع التنبيه لعدم التقديم إن نقص شرط إلزامي أساسي).
2) شروط الأهلية مقتبسة ومقارنة بملفك (الجنسية/الإقامة، العمر، الشهادة والمعدل وسنة التخرج، اللغة والدرجة).
3) المستندات المطلوبة مفصولة إلى: [مطلوب من الآخرين أولاً] و[مطلوب منك ذاتياً].
4) الموعد النهائي بالتاريخ والوقت والمنطقة الزمنية كما وردت + التخطيط العكسي (الموعد − انتظار الآخرين − 5 أيام احتياط) + فحص علامات الاحتيال الأربع.
5) الفجوات والأسئلة المحددة للجهة الرسمية + خطوة صغيرة لسد كل فجوة.
6) التوصية النهائية مع تذكير بالتحقق المباشر من الصفحة الرسمية.
بعد التقرير أضف في النهاية كتلة بيانات آلية حرفياً بين العلامتين [[MINHATI_TRANSFER_DATA]] و [[/MINHATI_TRANSFER_DATA]]، وتكون JSON صحيحة فقط دون markdown. استخدم المفاتيح التالية كلها: name, kind, provider, url, nationality, age, degree, language, documents, eligible, eligibilityNote, deadline, deadlineTime, timezone, waitDays, buffer, priority, others, mine, missing, notes. املأ كل قيمة بما ورد صراحة في الإعلان أو أمكن استخلاصه بثقة من نص الإعلان والتحليل؛ لا تخترع أي معلومة. الحقول النصية غير المعروفة تكون ""، وothers وmine تكونان نصين متعددَي الأسطر، وdeadline بصيغة YYYY-MM-DD فقط إذا كان التاريخ واضحاً وإلا ""، وdeadlineTime بصيغة HH:MM إذا ورد وإلا ""، وeligible إحدى yes أو no أو check. name هو الاسم الرسمي للمنحة/الفرصة من الإعلان، وprovider الجهة المقدمة. kind تكون scholarship أو job أو internship. اترك waitDays وbuffer وpriority فارغة إذا لم ترد صراحة.`;
    const userPrompt = `الملف:\n${JSON.stringify(p, null, 2)}\nالرابط الرسمي: ${url || 'غير متوفر'}\nعنوان الصفحة المسترجعة: ${fetchedPage?.title || 'لم يتم جلب صفحة'}\nنص الإعلان المستخرج والمقدم:\n${text}`;
    const answer = await aiCall([{ role: 'system', content: system }, { role: 'user', content: userPrompt }], 0.15);
    const transferData = parseEligibilityTransferData(answer);
    if (transferData) put('minhati_analysis_transfer_v1', transferData);
    else put('minhati_analysis_transfer_v1', null);
    const readableAnswer = cleanEligibilityReport(answer);
    $('analysisResult').innerHTML = `<div class="notice info">${fetchedPage ? "تم جلب محتوى الصفحة من الرابط ومقارنته بملفك. " : "تحليل أولي للنص الذي أدخلته ومقارنته بملفك؛ "}راجع المصدر الرسمي دائماً.</div><div class="opp"><h3>نتيجة التحليل</h3><div class="facts">${renderAiMarkdown(readableAnswer)}</div><div class="toolbar"><button type="button" class="teal-btn" onclick="sendEligibilityToTracker()">مراجعة ونقل التحليل إلى متابعة الفرص</button><button type="button" class="light" onclick="printEligibilityReport()">تنزيل تحليل الأهلية PDF</button></div></div>`;
    saveAnalysisResult(readableAnswer);
  } catch (e) {
    $('analysisResult').innerHTML = `<div class="notice danger">${esc(e.message)}</div>`;
  }
}

/* ---------- AI Chat Assistant ---------- */
function addBubble(t, who) {
  const d = document.createElement('div');
  d.className = 'bubble ' + who;
  if (who === 'ai') {
    d.innerHTML = renderAiMarkdown(t);
    const row = document.createElement('div');
    row.className = 'bubble-copy-row';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bubble-copy-btn';
    btn.innerHTML = `${svgIcon('copy')}<span>نسخ الرد</span>`;
    btn.onclick = () => {
      navigator.clipboard?.writeText(String(t || '')).then(() => toast('تم نسخ الرد بنجاح')).catch(() => toast('تعذر النسخ التلقائي'));
    };
    row.appendChild(btn);
    d.appendChild(row);
  } else {
    d.textContent = t;
  }
  $('chatlog').appendChild(d);
  $('chatlog').scrollTop = $('chatlog').scrollHeight;
  return d;
}
function saveChatHistory() { try { put('minhati_chat_history_v1', minhatiChatHistory.slice(-40)); } catch {} }
function restoreChatHistory() {
  minhatiChatHistory = get('minhati_chat_history_v1', []);
  if (!Array.isArray(minhatiChatHistory)) minhatiChatHistory = [];
  if (minhatiChatHistory.length) {
    $('chatlog').innerHTML = '';
    minhatiChatHistory.slice(-40).forEach(m => addBubble(String(m.text || ''), m.role === 'user' ? 'user' : 'ai'));
  }
}
function chatNeedsProfile(q) { return /(ملفي|بياناتي|معدلي|مؤهلي|الثانوية|شهادتي|دفعتي|اللغة الإنجليزية|ielts|toefl|sat|أهليتي|تناسبني|منح لي|حسب وضعي|my profile|eligibility)/i.test(q); }
function chatIsGreeting(q) { return /^(مرحبا|مرحباً|اهلا|أهلاً|السلام عليكم|صباح الخير|مساء الخير|كيف الحال|كيفك|hi|hello|hey)[؟!.,\s]*$/i.test(q); }
async function sendChat() {
  const input = $('chatInput'), message = input.value.trim(), send = $('chatSend');
  if (!message || minhatiChatBusy) return;
  const shortAllowed = /^(مرحبا|اهلا|أهلاً|سلام|السلام عليكم|hi|hello|hey|شكرا|شكراً|thanks|ترجم|لخص|نعم|لا|ok|yes|no)$/i.test(message);
  if (!shortAllowed && typeof checkSmartTextQuality === 'function') {
    const res = checkSmartTextQuality(message, { fieldAr: 'سؤالك للمساعد', fieldEn: 'Your Question', minChars: 2, allowShortEntity: true });
    if (!res.ok) {
      const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
      flagInvalidField(input, isEn ? res.reasonEn : res.reasonAr);
      return;
    }
  }
  minhatiChatBusy = true; if (send) send.disabled = true;
  addBubble(message, 'user'); input.value = '';

  if (chatIsGreeting(message)) {
    const reply = 'أهلاً بك في منحتي AI! كيف أستطيع مساعدتك اليوم في رحلتك للبحث عن المنح أو تجهيز مستنداتك؟';
    addBubble(reply, 'ai');
    minhatiChatHistory.push({ role: 'user', text: message }, { role: 'assistant', text: reply });
    saveChatHistory();
    minhatiChatBusy = false; if (send) send.disabled = false; input.focus();
    return;
  }

  const pending = addBubble('جارٍ التفكير والرد عبر Gemini...', 'pending');
  try {
        const hasPriorTurns = Array.isArray(minhatiChatHistory) && minhatiChatHistory.length > 0;
    const isFollowUp = /^(ترجم|ترجمها|ترجم لي|translate|لخص|لخصها|أعطني|اعطني|هات|اختصر|وضح|اشرح|أول \d+|اول \d+|النقاط|الخطوات|بناءً على|بناء على|من كلامك|من إجابتك|من ردك|بالانجليزية|بالإنجليزية|بالعربية|عربي)/i.test(message.trim());
    const needsProfile = chatNeedsProfile(message) || (isFollowUp && hasPriorTurns && /(ملفي|بياناتي|معدلي|مؤهلي|تخصصي|منحي|فرصي)/i.test(minhatiChatHistory.slice(-4).map(m => m.text || '').join(' ')));
    const system = [
      'أنت مساعد منحتي AI.',
      'اعتمد دائماً على سياق المحادثة السابقة عند وجود طلبات متابعة أو ترجمة أو تلخيص أو استخراج نقاط (مثل: "ترجم لي إياه"، "أعطني أول ثلاث نقاط"، "لخصها")، وطبّقها مباشرة على آخر رد أو موضوع دون أن تطلب من المستخدم إعادة لصقه.',
      'أجب باللغة المطلوبة في السؤال (وإذا لم يُحدَّد لغة وطُلبت ترجمة أو لغة أخرى فالتزم باللغة المطلوبة)، بوضوح ودقة، ولا تختلق أي بيانات شخصية أو مواعيد أو شروط.'
    ].join('\n');
    const userText = needsProfile
      ? `الملف الشخصي (المصدر الوحيد للحقائق الشخصية): ${JSON.stringify(profile())}\nتذكر: currentQualification هو المؤهل الحالي، level هو المرحلة المطلوبة، cohort دفعة الثانوية، gradyear سنة الإصدار.\nسؤال أو متابعة المستخدم: ${message}`
      : message;
    const answer = await aiCall([{ role: 'system', content: system }, { role: 'user', content: userText }], 0.2, minhatiChatHistory);
    pending.remove();
    addBubble(answer, 'ai');
    minhatiChatHistory.push({ role: 'user', text: message }, { role: 'assistant', text: answer });
    saveChatHistory();
    $('chatStatus').textContent = needsProfile ? 'تم الرد باستخدام بيانات ملفك المسجلة.' : 'تم الرد دون إرسال بيانات الملف الشخصي.';
  } catch (e) {
    pending.remove();
    addBubble('تعذر التشغيل: ' + e.message, 'error');
  } finally {
    minhatiChatBusy = false; if (send) send.disabled = false; input.focus();
  }
}

/* ---------- Interview & Presentation Studios (Fixed PowerPoint Generator) ---------- */
function saveToolOutput(kind, id) {
  const value = $(id)?.value || '';
  if (!value.trim()) { toast('أنشئ المحتوى أولاً'); return; }
  put('minhati_tool_' + kind + '_v1', { value, savedAt: new Date().toISOString() });
  toast('تم الحفظ بنجاح');
}
let minhatiSTARStoryDraft = '';
async function generateSTARStory(){
 const val=id=>($(id)?.value||'').trim();
 const fields={situation:val('starSituation'),task:val('starTask'),action:val('starAction'),result:val('starResult'),learning:val('starLearning'),role:val('starRole')};
 if(!fields.situation||!fields.task||!fields.action){toast('أكمل الموقف والمهمة والإجراء أولاً.');return;}
 const btn=$('starGenerate'),status=$('starStoryStatus'),preview=$('starStoryPreview'),out=$('starStoryOutput');
 btn.disabled=true;status.textContent='يجري تنظيم تجربتك دون إضافة وقائع جديدة...';
 try{
  const prompt='حوّل التجربة الحقيقية التالية إلى إجابة مقابلة بمنهجية STAR باللغة العربية. حافظ على الحقائق كما هي، ولا تخترع أرقاماً أو نتائج أو مسؤوليات. إذا كانت النتيجة غير محددة فصرّح بذلك واقترح سؤالاً يستكملها بدلاً من التخمين. أبرز فعل المستخدم الفردي مع احترام دور الفريق. أخرج: عنواناً، Situation، Task، Action، Result، Learning، ثم نسخة شفوية من 60–90 ثانية، وثلاثة أسئلة متابعة مع نقاط إجابة لا تتجاوز المعلومات المدخلة. الدور: '+fields.role+'\nالبيانات: '+JSON.stringify(fields);
  minhatiSTARStoryDraft=await aiCall([{role:'system',content:'أنت مدرب مقابلات يلتزم بالصدق ولا يختلق إنجازات.'},{role:'user',content:prompt}],0.2);
  out.value=minhatiSTARStoryDraft;preview.innerHTML=renderAiMarkdown(minhatiSTARStoryDraft);status.textContent='تمت صياغة القصة. راجعها وتأكد من دقتها قبل استخدامها.';
 }catch(e){status.textContent='تعذر إنشاء القصة: '+e.message;toast(e.message)}
 finally{btn.disabled=false}
}
function appendSTARStory(){
 const story=($('starStoryOutput')?.value||'').trim();
 if(!story){toast('أنشئ القصة أولاً.');return;}
 const target=$('intStories');if(!target){toast('حقل قصص المقابلة غير متاح.');return;}
 target.value=(target.value.trim()?target.value.trim()+'\n\n--- قصة STAR جديدة ---\n':'')+story;
 target.dispatchEvent(new Event('input',{bubbles:true}));
 target.focus();toast('أُضيفت القصة إلى مدخلات تحضير المقابلة. راجعها قبل إنشاء الخطة.');
}

async function generateInterviewPrep() {
  if (typeof guardField === 'function') {
    if (!guardField('intTarget', { fieldAr: 'اسم الجهة والبرنامج / الوظيفة', fieldEn: 'Organization & Role', minChars: 2, allowShortEntity: true })) return;
    const descEl = $('intDescription');
    if (descEl && descEl.value.trim()) {
      if (!guardField(descEl, { fieldAr: 'وصف الفرصة ومتطلباتها', fieldEn: 'Opportunity Description', minChars: 12, minWords: 3 })) return;
    }
    if (!guardField('intStories', { fieldAr: 'قصصك وتجاربك الحقيقية', fieldEn: 'Your Real Stories & Experiences', minChars: 25, minWords: 5 })) return;
  }
  const type = $('intType').value, target = $('intTarget').value.trim(), description = $('intDescription').value.trim(), stories = $('intStories').value.trim(), language = $('intLanguage').value;
  if (!target || !stories) { toast('أدخل اسم الفرصة وقصصك الحقيقية أولاً'); return; }
  const btn = $('intGenerate'); btn.disabled = true; btn.textContent = 'جارٍ إعداد الخطة...';
  $('intStatus').textContent = 'يجري بناء خطة المقابلة من مدخلاتك فقط...';
  try {
    const kind = type === 'scholarship' ? 'منحة / قبول جامعي' : type === 'job' ? 'وظيفة' : 'تدريب';
    const prompt = `أعد خطة تحضير مقابلة ${kind} باللغة ${language === 'en' ? 'الإنجليزية' : 'العربية'} وفق الدليل التنفيذي للفرصة: ${target}.
الوصف:\n${description || 'غير مرفق'}
قصص المستخدم الحقيقية فقط:\n${stories}
المخرجات الإلزامية (دون اختراع أي رقم أو تجربة غير مذكورة):
1) معايير تقييم اللجنة وأهم الكلمات المكررة في الوصف.
2) إجابة «حدثنا عن نفسك» بمدة 60–90 ثانية حرفياً بمعادلة (الحاضر ← الماضي بإنجازين مرتبطين ← المستقبل).
3) قصتان سلوكيتان بمنهجية STAR (1–2 دقيقة مع التركيز على Action الفردي) + إجابات مقترحة لأسئلة المتابعة الخمسة (ماذا فعلت أنت؟ لماذا كان صعباً؟ ماذا تغيّر؟ كيف عرفت النجاح؟ ماذا تعلمت؟).
4) إجابة سؤال ظرفي («ماذا ستفعل لو...») بمنهجية CARE (السياق + الإجراء + السبب + مثال).
5) إجابات الأسئلة المفصلية: «لماذا نحن؟» (حقيقة محددة + سبب أهميتها + ما تقدمه)، «لماذا نختارك؟»، نقطة قوة بدليل، ونقطة ضعف حقيقية غير قاتلة + خطوة علاجها (بلا عبارة أسعى للكمال).
6) توجيه للتعامل الصادق مع أي سؤال حساس (جملة أو جملتان عن الظرف والباقي عن الفعل والجاهزية).
7) 5 أسئلة نوعية تطرحها على اللجنة (دون سؤال الراتب بالمقابلة الأولى) + مسودة رسالة شكر خلال 24 ساعة + تذكير بتجنب الأخطاء الثلاثة (جعل نفسك البطل الوحيد، التفاصيل الزائدة، وضياع الفكرة).`;
    const answer = await aiCall([{ role: 'system', content: 'أنت مدرب مقابلات مهني صارم لا يخترع أي حقيقة.' }, { role: 'user', content: prompt }], 0.2);
    $('intOutput').value = answer;
    if ($('intOutputPreview')) {
      $('intOutputPreview').innerHTML = renderAiMarkdown(answer);
      if (typeof cleanInterviewPlanPreview === 'function') cleanInterviewPlanPreview();
    }
    $('intStatus').textContent = 'اكتملت الخطة وحُفظت بنجاح.';
    saveToolOutput('interview', 'intOutput');
  } catch (e) { $('intStatus').textContent = 'تعذر الإنشاء: ' + e.message; toast(e.message); }
  finally { btn.disabled = false; btn.textContent = 'إنشاء خطة المقابلة بالذكاء الاصطناعي'; }
}

async function generatePresentationPlan() {
  if (typeof guardField === 'function') {
    if (!guardField('presAudience', { fieldAr: 'الجمهور المستهدف', fieldEn: 'Target Audience', minChars: 3, allowShortEntity: true })) return;
    if (!guardField('presGoal', { fieldAr: 'هدف العرض', fieldEn: 'Presentation Goal', minChars: 8, minWords: 2 })) return;
    if (!guardField('presTopic', { fieldAr: 'موضوع العرض / الفكرة', fieldEn: 'Presentation Topic', minChars: 15, minWords: 3 })) return;
    if (!guardField('presFacts', { fieldAr: 'المعلومات والأرقام والأدلة المتاحة', fieldEn: 'Available Facts & Evidence', minChars: 25, minWords: 5 })) return;
  }
  const audience = $('presAudience').value.trim(), goal = $('presGoal').value.trim(), topic = $('presTopic').value.trim(), facts = $('presFacts').value.trim();
  const duration = Math.max(1, Math.min(90, Number($('presDuration').value) || 7));
  if (!audience || !goal || !topic || !facts) { toast('أكمل الجمهور والهدف والموضوع والحقائق'); return; }
  const btn = $('presGenerate'); btn.disabled = true; btn.textContent = 'يجري بناء العرض...';
  $('presStatus').textContent = 'يتم تحليل الجمهور وبناء هيكل الشرائح...';
  try {
    const prompt = `أنت مهندس عروض تنفيذية تلتزم حرفياً بقواعد الدليل التنفيذي. أنشئ مخطط عرض عربي احترافي يقود القاعة إلى قرار.
الجمهور: ${audience} | الهدف: ${goal} | الموضوع: ${topic} | المدة: ${duration} دقائق
الحقائق المتاحة فقط:\n${facts}
المعايير الإلزامية (ممنوع اختراع أي رقم أو اقتباس أو مصدر):
1) تحليل الجمهور (من هم، ماذا يعرفون، ما اعتراضاتهم) + الرسالة الرئيسية في جملة واحدة مدعومة بتفصيل محدد.
2) التوزيع الزمني: المقدمة (10–15%)، صلب الموضوع (70–80%)، الخاتمة (10–15%) مع إنهاء التدريب قبل الوقت بـ 1–2 دقيقة.
3) 3 خطافات افتتاحية (Hook): سؤال، رقم، وقصة قصيرة + تسلسل الافتتاحية (Hook ← من أنت ولماذا ← الأركان الـ 3).
4) قاعدة 3 أركان × 3 نقاط فرعية كحد أقصى، وكل نقطة مبنية بـ (Point ← Proof ← So What ← Transition) وبأسلوب الكتابة للمستمعين (تقريب الأرقام + Signposting).
5) الشرائح: فكرة واحدة لكل شريحة، عنوان الشريحة جملة استنتاج كاملة، النص الظاهر ≤ 15 كلمة فقط، وكافة التفاصيل والأرقام والشرح في Speaker Notes.
6) خاتمة تغلق دائرة الـ Hook وتنتهي بـ Call to Action واضح + أصعب 5 أسئلة اعتراضية وإجابات مختصرة + سؤال احتياطي عند سكون القاعة + تحديد النقاط القابلة للحذف من المنتصف إن ضاق الوقت.`;
    const answer = await aiCall([{ role: 'system', content: 'أنت مستشار عروض تنفيذية يلتزم بالوضوح وعدم اختلاق البيانات.' }, { role: 'user', content: prompt }], 0.2);
    $('presOutput').value = answer;
    if ($('presOutputPreview')) $('presOutputPreview').innerHTML = renderAiMarkdown(answer);
    $('presStatus').textContent = 'اكتمل المخطط. يمكنك الآن تحويله إلى ملف PowerPoint.';
    saveToolOutput('presentation', 'presOutput');
  } catch (e) { $('presStatus').textContent = 'تعذر الإنشاء: ' + e.message; toast(e.message); }
  finally { btn.disabled = false; btn.textContent = 'بناء مخطط العرض بالذكاء الاصطناعي'; }
}

let pptxLibraryPromise = null;
async function loadPptxGenJS() {
  const getCtor = () => window.pptxgen || window.PptxGenJS || window.pptxgenjs || null;
  if (getCtor()) return getCtor();
  if (pptxLibraryPromise) return pptxLibraryPromise;
  pptxLibraryPromise = (async () => {
    const sources = [
      'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
      'https://unpkg.com/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
      'https://cdnjs.cloudflare.com/ajax/libs/pptxgenjs/3.12.0/pptxgen.bundle.js'
    ];
    for (const src of sources) {
      try {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          const t = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, 12000);
          s.src = src; s.async = true; s.crossOrigin = 'anonymous';
          s.onload = () => { clearTimeout(t); resolve(); };
          s.onerror = () => { clearTimeout(t); s.remove(); reject(new Error('load error')); };
          document.head.appendChild(s);
        });
        if (getCtor()) return getCtor();
      } catch {}
    }
    throw new Error('تعذر تحميل مكتبة PowerPoint. تحقق من الإنترنت.');
  })();
  try { return await pptxLibraryPromise; } catch (e) { pptxLibraryPromise = null; throw e; }
}
function extractJSON(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('لم يرجع الذكاء الاصطناعي بنية شرائح JSON صالحة.');
  return JSON.parse(t.slice(a, b + 1));
}

async function generatePowerPoint() {
  const plan = $('presOutput')?.value.trim();
  if (!plan) { toast('أنشئ مخطط العرض أولاً ثم حوّله إلى PowerPoint'); return; }
  const btn = $('presPptx');
  if (btn) { btn.disabled = true; btn.textContent = 'يجري تصميم PowerPoint...'; }
  $('presStatus').textContent = 'يجري توليد الشرائح النظيفة ووضع الإرشادات في ملاحظات المتحدث...';

  try {
    const prompt = `حوّل المخطط التالي إلى JSON صالح فقط دون Markdown:
{"title":"عنوان العرض","subtitle":"رسالة فرعية موجزة","hook":"افتتاحية قصيرة","slides":[{"title":"عنوان استنتاجي كامل","bullets":["نقطة قصيرة"],"layout":"statement|cards|process|roadmap|comparison|evidence","visual":"وصف بصري لملاحظات المتحدث","notes":"ملاحظات متحدث تفصيلية","transition":"جملة انتقال لملاحظات المتحدث"}],"closing":"طلب الإجراء المحدد"}
قواعد إلزامية: من 5 إلى 9 شرائح محتوى؛ مجموع الكلمات الظاهرة في كل شريحة (العنوان + النقاط) ≤15 كلمة؛ 1 إلى 3 نقاط قصيرة فقط؛ لا تخترع أي أرقام أو مصادر.\nالمخطط:\n${plan}`;
    const raw = await aiCall([{ role: 'system', content: 'أنت مصمم عروض تنفيذية. أخرج JSON صالحاً فقط.' }, { role: 'user', content: prompt }], 0.15);
    const data = extractJSON(raw);
    if (!Array.isArray(data.slides) || !data.slides.length) throw new Error('لم يتم إنشاء شرائح محتوى.');

    const countWords = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
    data.slides = data.slides.map((x, i) => ({
      ...x,
      title: String(x.title || `الفكرة ${i + 1}`).trim(),
      bullets: (Array.isArray(x.bullets) ? x.bullets : []).slice(0, 3).map(v => String(v).trim()).filter(Boolean)
    }));
    const over = data.slides.findIndex(x => countWords([x.title, ...x.bullets].join(' ')) > 15);
    if (over >= 0) throw new Error(`الشريحة ${over + 1} تتجاوز حد 15 كلمة ظاهرة. اختصر المخطط وأعد المحاولة.`);

    const PptxGen = await loadPptxGenJS();
    const pptx = new PptxGen();
    const W = 13.333, H = 7.5;
    const C = { purple: '452268', deep: '1E1342', teal: '0D9488', gold: 'F4BD45', coral: 'E11D48', paper: 'F7F8FC', white: 'FFFFFF', ink: '171923', muted: '647087', line: 'E4E7F2', mint: 'ECFEFF' };
    pptx.layout = 'LAYOUT_WIDE'; pptx.author = 'منحتي AI'; pptx.title = data.title || $('presTopic').value || 'عرض تقديمي';
    pptx.lang = 'ar-SA'; pptx.rtlMode = true;
    const rtl = { rtlMode: true, lang: 'ar-SA', fontFace: 'Arial', breakLine: false, fit: 'shrink', margin: 0.04, valign: 'mid' };
    const addText = (sl, t, o = {}) => sl.addText(String(t || ''), { ...rtl, ...o });
    const shape = (sl, type, o) => sl.addShape(type, o);
    const line = (sl, x, y, w, color = C.line, width = 1) => shape(sl, pptx.ShapeType.line, { x, y, w, h: 0, line: { color, width } });
    const footerBrand = (data.title || 'منحتي AI').slice(0, 42) + '  •  عرض تنفيذي';
    const addFooter = (sl, n, dark = false) => {
      addText(sl, footerBrand, { x: 0.58, y: 7.08, w: 6.5, h: 0.2, fontSize: 8.5, color: dark ? 'CBD5E1' : C.muted, align: 'left' });
      addText(sl, String(n).padStart(2, '0'), { x: 12.05, y: 7.06, w: 0.65, h: 0.22, fontSize: 9.5, bold: true, color: dark ? C.gold : C.teal, align: 'right' });
    };

    // Cover Slide
    let sl = pptx.addSlide(); sl.background = { color: C.deep };
    shape(sl, pptx.ShapeType.rect, { x: 0, y: 0, w: 0.22, h: H, fill: { color: C.teal }, line: { transparency: 100 } });
    addText(sl, 'PRESENTATION  •  ' + String($('presAudience').value || 'EXECUTIVE').toUpperCase(), { x: 1.0, y: 1.1, w: 11.0, h: 0.3, fontSize: 10, bold: true, color: C.gold, align: 'right' });
    addText(sl, data.title || $('presTopic').value || 'عرض تقديمي', { x: 1.0, y: 2.1, w: 11.0, h: 1.4, fontSize: 34, bold: true, color: C.white, align: 'right' });
    addText(sl, data.subtitle || $('presGoal').value || '', { x: 1.0, y: 3.7, w: 10.6, h: 0.9, fontSize: 18, color: 'E2E8F0', align: 'right' });
    shape(sl, pptx.ShapeType.rect, { x: 9.9, y: 5.3, w: 1.8, h: 0.07, fill: { color: C.gold }, line: { transparency: 100 } });
    addText(sl, 'منحتي AI', { x: 1.0, y: 5.55, w: 10.7, h: 0.3, fontSize: 11, color: 'CBD5E1', align: 'right' });
    addFooter(sl, 1, true);
    sl.addNotes(data.hook || 'ابدأ بالافتتاحية ثم قدّم الرسالة الرئيسية بوضوح.');

    // Content Slides (Ultra-clean: visual & transition go strictly into Speaker Notes!)
    for (let i = 0; i < data.slides.length; i++) {
      const item = data.slides[i], n = i + 2;
      sl = pptx.addSlide(); sl.background = { color: C.paper };
      shape(sl, pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.12, fill: { color: C.purple }, line: { transparency: 100 } });
      addText(sl, String(i + 1).padStart(2, '0') + '  /  الفكرة الرئيسية', { x: 0.7, y: 0.45, w: 5, h: 0.25, fontSize: 9.5, bold: true, color: C.teal, align: 'right' });
      addText(sl, item.title, { x: 0.7, y: 0.9, w: 11.9, h: 1.1, fontSize: 26, bold: true, color: C.deep, align: 'right' });
      line(sl, 9.8, 2.08, 2.8, C.teal, 2.5);

      const bullets = item.bullets, layout = item.layout || (['statement', 'cards', 'process'][i % 3]);
      if (layout === 'statement' || bullets.length === 1) {
        shape(sl, pptx.ShapeType.roundRect, { x: 1.0, y: 2.75, w: 11.3, h: 2.8, rectRadius: 0.12, line: { color: C.line, width: 1 }, fill: { color: C.white } });
        shape(sl, pptx.ShapeType.rect, { x: 12.16, y: 2.75, w: 0.14, h: 2.8, fill: { color: C.teal }, line: { transparency: 100 } });
        addText(sl, bullets[0] || item.title, { x: 1.5, y: 3.3, w: 10.0, h: 1.7, fontSize: 26, bold: true, color: C.purple, align: 'center' });
      } else if (layout === 'process' || layout === 'roadmap') {
        const gap = 0.28, cw = (11.1 - gap * (bullets.length - 1)) / Math.max(1, bullets.length), x0 = 1.1;
        bullets.forEach((b, j) => {
          const x = x0 + j * (cw + gap);
          shape(sl, pptx.ShapeType.roundRect, { x, y: 3.1, w: cw, h: 2.2, rectRadius: 0.1, line: { color: C.line, width: 1 }, fill: { color: j === 0 ? C.mint : C.white } });
          shape(sl, pptx.ShapeType.ellipse, { x: x + cw / 2 - 0.24, y: 2.72, w: 0.48, h: 0.48, fill: { color: j === 0 ? C.teal : C.purple }, line: { transparency: 100 } });
          addText(sl, String(j + 1), { x: x + cw / 2 - 0.18, y: 2.82, w: 0.36, h: 0.24, fontSize: 11, bold: true, color: C.white, align: 'center' });
          addText(sl, b, { x: x + 0.18, y: 3.55, w: cw - 0.36, h: 1.3, fontSize: 18, bold: true, color: C.ink, align: 'center' });
        });
      } else if (layout === 'comparison' && bullets.length >= 2) {
        bullets.slice(0, 2).forEach((b, j) => {
          const x = j === 0 ? 1.0 : 6.9;
          shape(sl, pptx.ShapeType.roundRect, { x, y: 2.8, w: 5.4, h: 2.6, rectRadius: 0.12, line: { color: C.line, width: 1 }, fill: { color: j === 0 ? C.white : C.mint } });
          addText(sl, j === 0 ? 'الوضع الحالي' : 'القيمة المقترحة', { x: x + 0.3, y: 3.1, w: 4.8, h: 0.32, fontSize: 11.5, bold: true, color: j === 0 ? C.muted : C.teal, align: 'right' });
          addText(sl, b, { x: x + 0.35, y: 3.7, w: 4.7, h: 1.2, fontSize: 20, bold: true, color: C.deep, align: 'center' });
        });
      } else {
        const gap = 0.24, cardW = (11.1 - gap * (bullets.length - 1)) / bullets.length;
        bullets.forEach((b, j) => {
          const x = 1.1 + j * (cardW + gap);
          shape(sl, pptx.ShapeType.roundRect, { x, y: 2.85, w: cardW, h: 2.65, rectRadius: 0.12, line: { color: C.line, width: 1 }, fill: { color: C.white } });
          shape(sl, pptx.ShapeType.rect, { x: x + 0.25, y: 3.15, w: 0.6, h: 0.07, fill: { color: [C.teal, C.gold, C.coral][j % 3] }, line: { transparency: 100 } });
          addText(sl, b, { x: x + 0.22, y: 3.55, w: cardW - 0.44, h: 1.5, fontSize: 18, bold: true, color: C.ink, align: 'center' });
        });
      }

      addFooter(sl, n);
      const speakerNotes = [
        item.notes || '',
        item.visual ? '\n[اقتراح بصري للتصميم]: ' + item.visual : '',
        item.transition ? '\n[جملة الانتقال للشريحة التالية]: ' + item.transition : ''
      ].filter(Boolean).join('\n');
      if (speakerNotes) sl.addNotes(speakerNotes);
    }

    // Closing Slide
    sl = pptx.addSlide(); sl.background = { color: C.deep };
    shape(sl, pptx.ShapeType.rect, { x: 0, y: 0, w: 0.22, h: H, fill: { color: C.coral }, line: { transparency: 100 } });
    addText(sl, 'الخطوة التالية', { x: 1, y: 1.4, w: 11.3, h: 0.38, fontSize: 12, bold: true, color: C.gold, align: 'center' });
    addText(sl, 'شكراً لكم', { x: 1, y: 2.15, w: 11.3, h: 1.1, fontSize: 36, bold: true, color: C.white, align: 'center' });
    addText(sl, data.closing || $('presGoal').value || 'أسئلتكم ونقاشكم', { x: 1.4, y: 3.65, w: 10.5, h: 1.1, fontSize: 21, bold: true, color: 'E2E8F0', align: 'center' });
    addFooter(sl, data.slides.length + 2, true);
    sl.addNotes('اختم بطلب الإجراء المحدد بوضوح ثم افتح المجال للأسئلة.');

    const safe = (data.title || 'Minhati-AI-Presentation').replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 70) || 'Minhati-AI-Presentation';
    await pptx.writeFile({ fileName: safe + '.pptx' });
    $('presStatus').textContent = 'تم تنزيل ملف PowerPoint بنجاح مع عزل الملاحظات البصرية والانتقالات داخل Speaker Notes.';
    toast('تم تنزيل عرض PowerPoint بنجاح');
  } catch (e) {
    $('presStatus').textContent = 'تعذر إنشاء PowerPoint: ' + e.message;
    toast(e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = `${svgIcon('presentation')}إنشاء ملف PowerPoint (.pptx)`; }
  }
}

/* ---------- File Upload Reading (PDF / DOCX / TXT), Copy & Download ---------- */
function bindDocumentFile(prefix) {
  const fileInput = $(prefix + 'File'), target = $(prefix + 'Source'), status = $(prefix + 'FileStatus');
  if (!fileInput || !target) return;
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]; if (!file) return;
    status.textContent = 'جارٍ قراءة الملف...';
    try {
      let text = '';
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const maxBytes = ext === 'txt' ? 2 * 1024 * 1024 : 15 * 1024 * 1024;
      if (file.size > maxBytes) throw new Error(ext === 'txt' ? 'حجم الملف النصي أكبر من الحد المسموح (2 MB).' : 'حجم الملف أكبر من الحد المسموح (15 MB).');
      if (ext === 'txt') text = await file.text();
      else if (ext === 'docx') {
        await loadExternalLibrary('mammoth');
        const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        const doc = new DOMParser().parseFromString(res.value || '', 'text/html');
        text = [...doc.body.querySelectorAll('p,li,h1,h2,h3')].map(el => el.textContent.trim()).filter(Boolean).join('\n') || doc.body.textContent;
      } else if (ext === 'pdf') {
        await loadExternalLibrary('pdfjs');
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const pages = [];
        for (let n = 1; n <= pdf.numPages; n++) {
          const content = await (await pdf.getPage(n)).getTextContent();
          pages.push(content.items.map(x => x.str).join(' '));
        }
        text = pages.join('\n\n');
      } else throw new Error('صيغة الملف غير مدعومة. استخدم PDF أو DOCX أو TXT.');
      if (!text.trim()) throw new Error('لم يُستخرج نص من الملف (قد يكون PDF مصوراً).');
      target.value = text.trim();
      status.textContent = 'تمت قراءة ' + file.name + ' بنجاح.';
    } catch (e) { status.textContent = e.message; toast(e.message); }
  });
}

async function copyOutput(id) {
  const el = $(id), value = el ? el.value.trim() : '';
  if (!value) { toast('لا يوجد نص لنسخه'); return; }
  try {
    el.focus(); el.select(); el.setSelectionRange(0, value.length);
    const ok = document.execCommand('copy');
    if (!ok && navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
    toast('تم نسخ النص بنجاح');
  } catch {
    toast('تم تحديد النص، انسخه يدوياً.');
  }
}
function exportTextPDF(outputId, title, subtitle) {
  const text = $(outputId)?.value.trim() || '';
  if (!text) { toast('أنشئ المحتوى أولاً'); return; }
  if (outputId === 'presOutput') {
    printPresentationPDF(title, subtitle, text);
    return;
  }
  printPremiumDocument(title, subtitle, text, title);
}

function cleanMarkdownInline(s) {
  return String(s || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function printPresentationPDF(title, subtitle, text) {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const rtl = /[\u0600-\u06FF]/.test(text + title) && !isEn;
  const dir = rtl ? 'rtl' : 'ltr';
  const lang = rtl ? 'ar' : 'en';

  const audience = ($('presAudience')?.value || '').trim();
  const duration = ($('presDuration')?.value || '').trim();
  const goal = ($('presGoal')?.value || '').trim();
  const topic = ($('presTopic')?.value || '').trim();

  const metaPills = [];
  if (audience) metaPills.push({ k: isEn ? 'Audience' : 'الجمهور', v: audience });
  if (duration) metaPills.push({ k: isEn ? 'Duration' : 'المدة', v: isEn ? `${duration} min` : `${duration} دقائق` });
  if (goal) metaPills.push({ k: isEn ? 'Goal' : 'الهدف', v: goal });

  const lines = String(text).replace(/\r/g, '').split('\n');
  const blocks = [];
  let slideCounter = 0;
  let listOpen = false;
  const closeList = () => {
    if (listOpen) {
      blocks.push('</ul>');
      listOpen = false;
    }
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || /^[─\-=]{3,}$/.test(trimmed)) {
      closeList();
      continue;
    }

    // Markdown table row or separator
    if (/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(trimmed)) {
      closeList();
      continue;
    }

    // Slide heading detection (e.g., "شريحة 1", "Slide 1", "الشريحة الأولى")
    const isSlide = /^(?:شريحة\s*\d+|الشريحة\s*\d+|slide\s*\d+)\b/i.test(cleanMarkdownInline(trimmed));
    if (isSlide) {
      closeList();
      slideCounter++;
      blocks.push(
        `<div class="slide-card"><div class="slide-head"><span class="slide-num">${isEn ? `SLIDE ${slideCounter}` : `شريحة ${slideCounter}`}</span><h3>${esc(cleanMarkdownInline(trimmed))}</h3></div><div class="slide-body">`
      );
      continue;
    }

    // Section heading (## or numbered section)
    if (/^#{1,3}\s*/.test(trimmed)) {
      closeList();
      blocks.push(`<h2>${esc(cleanMarkdownInline(trimmed.replace(/^#{1,3}\s*/, '')))}</h2>`);
      continue;
    }

    // Bullet item
    if (/^(?:[-*•]|\[\s?[x✓ ]\s?\])\s*/.test(trimmed)) {
      if (!listOpen) {
        blocks.push('<ul class="pres-list">');
        listOpen = true;
      }
      const itemTxt = cleanMarkdownInline(trimmed.replace(/^(?:[-*•]|\[\s?[x✓ ]\s?\])\s*/, ''));
      const isSpeakerNote = /(?:ملاحظات المتحدث|speaker notes?|ملاحظة صوتية|بصرية)/i.test(itemTxt);
      blocks.push(`<li class="${isSpeakerNote ? 'speaker-note' : ''}">${esc(itemTxt)}</li>`);
      continue;
    }

    closeList();

    // Key-value / structured line
    const cleanLine = cleanMarkdownInline(trimmed);
    const kv = cleanLine.match(/^([^:：]{2,42})[:：]\s*(.+)$/);
    if (kv && !/^https?:\/\//i.test(kv[1])) {
      const isNoteKey = /(?:ملاحظات المتحدث|speaker notes?|الانتقال|البصري)/i.test(kv[1]);
      blocks.push(
        `<div class="kv-box ${isNoteKey ? 'note-box' : ''}"><span class="kv-k">${esc(kv[1])}</span><span class="kv-v">${esc(kv[2])}</span></div>`
      );
    } else {
      blocks.push(`<p class="pres-p">${esc(cleanLine)}</p>`);
    }
  }
  closeList();

  const nowStamp = new Date().toLocaleString(isEn ? 'en-US' : 'ar', { dateStyle: 'long', timeStyle: 'short' });
  const w = window.open('', '_blank');
  if (!w) {
    toast(isEn ? 'Please allow pop-ups to generate the presentation PDF.' : 'اسمح بالنوافذ المنبثقة لإنشاء ملف PDF للعرض التقديمي.');
    return;
  }

  const metaHtml = metaPills.length
    ? `<div class="meta-strip">${metaPills.map(m => `<div class="meta-chip"><span>${esc(m.k)}</span><b>${esc(m.v)}</b></div>`).join('')}</div>`
    : '';

  const topicBanner = topic
    ? `<div class="topic-box"><b>${isEn ? 'Presentation Topic' : 'موضوع العرض'}</b><div>${esc(cleanMarkdownInline(topic))}</div></div>`
    : '';

  const css = `
    @page { size: A4; margin: 14mm 14mm 16mm; }
    * { box-sizing: border-box; }
    html { background: #F1F5F9; }
    body {
      margin: 0 auto;
      max-width: 210mm;
      background: #FFFFFF;
      color: #0F172A;
      font-family: 'IBM Plex Sans Arabic', system-ui, -apple-system, Arial, sans-serif;
      direction: ${dir};
      text-align: ${rtl ? 'right' : 'left'};
      font-size: 9.8pt;
      line-height: 1.68;
      padding: 0 0 12mm;
    }
    .hero {
      padding: 22px 26px;
      border-radius: 14px;
      margin: 14px 14px 16px;
      background: linear-gradient(135deg, #0F172A 0%, #1E1B4B 62%, #065F46 135%);
      color: #FFFFFF;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .brand { font-size: 9.5pt; font-weight: 800; color: #FBBF24; letter-spacing: 0.08em; margin-bottom: 6px; }
    .hero h1 { margin: 0 0 4px; font-size: 18.5pt; font-weight: 800; color: #FFFFFF; }
    .hero p { margin: 0; font-size: 9pt; color: #CBD5E1; }
    .wrap { padding: 0 16px; }
    .meta-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 9px;
      margin-bottom: 14px;
    }
    .meta-chip {
      padding: 9px 12px;
      border-radius: 10px;
      border: 1px solid #E2E8F0;
      background: #F8FAFC;
      break-inside: avoid;
    }
    .meta-chip span { display: block; font-size: 7.8pt; font-weight: 700; color: #64748B; }
    .meta-chip b { display: block; font-size: 9.8pt; font-weight: 800; color: #0F172A; margin-top: 2px; }
    .topic-box {
      padding: 11px 14px;
      border-radius: 10px;
      border: 1px solid #FDE68A;
      background: #FFFBEB;
      margin-bottom: 16px;
      break-inside: avoid;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .topic-box b { font-size: 8.5pt; color: #B45309; display: block; margin-bottom: 3px; }
    .topic-box div { font-size: 9.8pt; font-weight: 700; color: #0F172A; }
    h2 {
      font-size: 11.5pt;
      font-weight: 800;
      color: #0F172A;
      margin: 18px 0 9px;
      padding: 6px 11px;
      border-inline-start: 3.5px solid #059669;
      background: #F8FAFC;
      border-radius: 6px;
      break-after: avoid;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .slide-card {
      border: 1px solid #CBD5E1;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 11px;
      background: #FFFFFF;
      break-inside: avoid;
    }
    .slide-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 7px;
      margin-bottom: 8px;
      border-bottom: 1px solid #F1F5F9;
    }
    .slide-num {
      font-size: 7.8pt;
      font-weight: 800;
      color: #0F172A;
      background: #FEF3C7;
      border: 1px solid #FDE68A;
      padding: 2px 8px;
      border-radius: 999px;
      white-space: nowrap;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .slide-head h3 { margin: 0; font-size: 10.5pt; font-weight: 800; color: #0F172A; }
    .kv-box {
      display: grid;
      grid-template-columns: minmax(110px, 28%) 1fr;
      gap: 10px;
      padding: 7px 10px;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      margin-bottom: 7px;
      background: #FFFFFF;
      break-inside: avoid;
    }
    .kv-box.note-box {
      background: #ECFDF5;
      border-color: #A7F3D0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .kv-k { font-weight: 700; font-size: 8.8pt; color: #475569; }
    .kv-v { font-size: 9.4pt; color: #0F172A; overflow-wrap: anywhere; }
    .pres-p { margin: 0 0 8px; font-size: 9.6pt; color: #1E293B; overflow-wrap: anywhere; }
    .pres-list { margin: 4px 0 10px; padding-inline-start: 20px; }
    .pres-list li { margin-bottom: 5px; font-size: 9.4pt; color: #1E293B; break-inside: avoid; }
    .pres-list li.speaker-note {
      background: #F8FAFC;
      border-inline-start: 2.5px solid #D97706;
      padding: 5px 9px;
      border-radius: 6px;
      color: #334155;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .foot {
      margin: 20px 16px 0;
      padding-top: 10px;
      border-top: 1px solid #E2E8F0;
      color: #64748B;
      font-size: 8.2pt;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    @media print {
      html { background: #FFFFFF; }
      body { max-width: none; padding-bottom: 0; }
    }
  `;

  w.document.open();
  w.document.write(`<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body><header class="hero"><div class="brand">MINHATI AI · PRESENTATION STUDIO</div><h1>${esc(title)}</h1><p>${esc(subtitle || nowStamp)}</p></header><main class="wrap">${metaHtml}${topicBanner}${blocks.join('')}</main><footer class="foot"><span>منحتي AI — استوديو العروض التقديمية</span><span>${esc(nowStamp)}</span></footer></body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => { try { w.print(); } catch {} }, 600);
}

function printPremiumDocument(title, subtitle, text, documentTitle) {
  const rtl = /[\u0600-\u06FF]/.test(text + title);
  const safeTitle = esc(cleanMarkdownInline(title));
  const safeSubtitle = esc(cleanMarkdownInline(subtitle || 'منحتي AI'));
  const lines = String(text).replace(/\r/g, '').split('\n');
  const body = [];
  let listOpen = false;
  const closeList = () => { if (listOpen) { body.push('</ul>'); listOpen = false; } };
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || /^─{3,}$/.test(t) || /^-{3,}$/.test(t)) { closeList(); continue; }
    if (/^#{1,3}\s*/.test(t)) { closeList(); body.push(`<h2>${esc(cleanMarkdownInline(t.replace(/^#{1,3}\s*/, '')))}</h2>`); continue; }
    if (/^\d+[.)、-]?\s+/.test(t) && t.length < 115) { closeList(); body.push(`<h2>${esc(cleanMarkdownInline(t))}</h2>`); continue; }
    if (/^(?:[-*•]|\[\s?[x✓ ]\s?\])\s*/.test(t)) {
      if (!listOpen) { body.push('<ul class="report-list">'); listOpen = true; }
      body.push(`<li>${esc(cleanMarkdownInline(t.replace(/^(?:[-*•]|\[\s?[x✓ ]\s?\])\s*/, '')))}</li>`); continue;
    }
    closeList();
    const cleaned = cleanMarkdownInline(t);
    const field = cleaned.match(/^([^:：]{2,48})[:：]\s*(.+)$/);
    if (field && !/^https?:\/\//i.test(field[1])) {
      body.push(`<div class="field-row"><span class="field-label">${esc(field[1])}</span><span class="field-value">${esc(field[2])}</span></div>`);
    } else {
      body.push(`<p>${esc(cleaned)}</p>`);
    }
  }
  closeList();
  const w = window.open('', '_blank');
  if (!w) { toast('اسمح بالنوافذ المنبثقة لإنشاء ملف PDF.'); return; }
  const css = `@page{size:A4;margin:15mm 14mm 17mm}*{box-sizing:border-box}html{background:#F1F5F9}body{margin:0 auto;max-width:210mm;color:#0F172A;background:#fff;font-family:'IBM Plex Sans Arabic',system-ui,-apple-system,Arial,sans-serif;direction:${rtl?'rtl':'ltr'};text-align:${rtl?'right':'left'};font-size:10pt;line-height:1.72;padding:0 0 12mm}.hero{padding:22px 26px;border-radius:14px;margin:14px 14px 18px;background:linear-gradient(135deg,#0F172A 0%,#1E1B4B 62%,#065F46 135%);color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.brand{font-size:9.5pt;font-weight:800;color:#FBBF24;letter-spacing:.08em;margin-bottom:6px}.hero h1{font-size:18.5pt;font-weight:800;line-height:1.35;margin:0 0 5px;color:#fff}.hero .sub{font-size:9pt;color:#CBD5E1;margin:0}.content{padding:0 16px}p{margin:0 0 9px;white-space:pre-wrap;overflow-wrap:anywhere}h2{font-size:11.5pt;font-weight:800;color:#0F172A;margin:18px 0 9px;padding:6px 11px;border-inline-start:3.5px solid #D97706;background:#F8FAFC;border-radius:6px;break-after:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}.field-row{display:grid;grid-template-columns:minmax(110px,28%) 1fr;gap:12px;padding:8px 11px;border:1px solid #E2E8F0;border-radius:8px;margin-bottom:7px;background:#fff;break-inside:avoid}.field-label{font-weight:700;color:#475569}.field-value{overflow-wrap:anywhere}.report-list{margin:4px 0 12px;padding-inline-start:22px}.report-list li{padding:3px 0;break-inside:avoid}.foot{margin:22px 16px 0;padding-top:10px;border-top:1px solid #E2E8F0;color:#64748B;font-size:8.2pt;text-align:center}@media print{html{background:#fff}body{max-width:none;padding-bottom:0}}`;
  w.document.open();
  w.document.write(`<!doctype html><html lang="${rtl?'ar':'en'}" dir="${rtl?'rtl':'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(cleanMarkdownInline(documentTitle || title))}</title><style>${css}</style></head><body><header class="hero"><div class="brand">MINHATI AI · EXECUTIVE REPORT</div><h1>${safeTitle}</h1><p class="sub">${safeSubtitle}</p></header><main class="content">${body.join('')}</main><footer class="foot">مستند مُعدّ عبر منصة منحتي AI · راجع المعلومات قبل مشاركتها أو استخدامها في التقديم</footer></body></html>`);
  w.document.close(); w.focus();
  setTimeout(() => { try { w.print(); } catch {} }, 600);
}

/* ---------- Human-readable Notes Report Export ---------- */
function exportNotesReport() {
  if (!accountRequireWorkspaceAccess('profile')) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const p = profile();
  const opportunities = getOpportunities();
  const saved = get('minhati_saved', []);
  const docsConfig = DOCS_TRACK_CONFIG[p.studyStage] || DOCS_TRACK_CONFIG[getDocsTrack()] || DOCS_TRACK_CONFIG.bachelor;
  const preparedDocs = get(docsConfig.storeKey, []);
  const customPreparedDocs = get(docsConfig.customKey, []);
  const analysis = String(get('minhati_analysis_text_v1', '') || '').trim();

  // Collect ONLY non-empty profile fields (zero blank/default fields printed)
  const isJob = p.studyStage === 'job';
  const isMaster = p.studyStage === 'master';
  const trackLabel = isJob
    ? (isEn ? 'Employment' : 'التوظيف وفرص العمل')
    : isMaster
      ? (isEn ? "Master's Scholarships" : 'منح الماجستير')
      : (isEn ? "Bachelor's Scholarships" : 'منح البكالوريوس');
  const qualification = isMaster ? p.currentQualificationMaster : p.currentQualification;
  const profilePairs = [
    [isEn ? 'Full Name' : 'الاسم الكامل', $('cvFullName')?.value.trim() || p.name || p.fullName],
    [isEn ? 'Profile Track' : 'المسار', trackLabel],
    [isEn ? 'Nationality' : 'الجنسية', p.nationality],
    [isEn ? 'Current Residence' : 'مكان الإقامة الحالي', p.residence],
    [isEn ? 'Current Qualification' : 'المؤهل الحالي', qualification],
    [isEn ? 'Institution' : 'الجامعة / المؤسسة', p.institution],
    [isEn ? 'Field of Study' : 'التخصص الدراسي', p.majorCurrent],
    [isEn ? 'GPA / Percentage' : 'المعدل', p.grade ? `${p.grade}%` : ''],
    [isEn ? 'Academic Branch' : 'الفرع الدراسي', p.branch],
    [isEn ? 'High School Cohort' : 'دفعة الثانوية', isJob || isMaster ? '' : p.cohort],
    [isEn ? 'Graduation Year' : 'سنة التخرج', isMaster ? p.gradyearMaster : p.gradyear],
    [isEn ? 'Target Major' : 'التخصص المستهدف', isJob ? '' : p.major1],
    [isEn ? 'Research Interests' : 'الاهتمامات البحثية', isMaster ? p.researchArea : ''],
    [isEn ? 'Target Job Title' : 'المسمى الوظيفي المستهدف', isJob ? p.jobTitle : ''],
    [isEn ? 'Experience Level' : 'مستوى الخبرة', isJob ? p.experienceLevel : ''],
    [isEn ? 'Years of Experience' : 'سنوات الخبرة', isJob ? p.experienceYears : ''],
    [isEn ? 'Core Skills' : 'المهارات الأساسية', isJob ? p.skills : ''],
    [isEn ? 'LinkedIn' : 'رابط LinkedIn', isJob ? p.linkedin : ''],
    [isEn ? 'Portfolio' : 'معرض الأعمال', isJob ? p.portfolio : ''],
    [isEn ? 'English Level' : 'مستوى الإنجليزية', p.english],
    [isEn ? 'Language Test' : 'اختبار اللغة', isJob ? '' : p.test],
    [isEn ? 'SAT' : 'SAT', isJob || isMaster ? '' : p.sat],
    [isEn ? 'Funding Needed' : 'التمويل المطلوب', isJob ? '' : p.funding],
    [isEn ? 'Target Intake' : 'سنة بدء الدراسة', isJob ? '' : p.intake],
    [isEn ? 'Preparatory Language Year' : 'السنة التحضيرية للغة', isJob ? '' : p.prep],
    [isEn ? 'Additional Notes' : 'معلومات إضافية', p.extra]
  ].filter(([, val]) => String(val ?? '').trim() !== '');

  const hasAnyData = profilePairs.length > 0 || opportunities.length > 0 || saved.length > 0 || preparedDocs.length > 0 || customPreparedDocs.length > 0 || analysis.length > 0;
  if (!hasAnyData) {
    toast(isEn
      ? 'Enter your academic profile or add at least one opportunity before generating your PDF summary.'
      : 'أدخل بياناتك في الملف الأكاديمي أو أضف فرصة واحدة على الأقل قبل إنشاء ملخص التقدم.');
    return;
  }

  const now = new Date();
  const stamp = now.toLocaleString(isEn ? 'en-US' : 'ar', { dateStyle: 'long', timeStyle: 'short' });
  const urgentCount = opportunities.filter(o => !['Submitted', 'Result Out'].includes(o.status) && o.eligible !== 'no' && (() => {
    const d = calcOppDates(o).days; return d !== null && d >= 0 && d <= 7;
  })()).length;

  const kpis = [];
  if (opportunities.length) kpis.push({ num: opportunities.length, label: isEn ? 'Tracked Opportunities' : 'فرص قيد المتابعة', tone: 'blue' });
  if (urgentCount) kpis.push({ num: urgentCount, label: isEn ? 'Urgent (≤7d)' : 'مواعيد عاجلة', tone: 'danger' });
  if (preparedDocs.length || customPreparedDocs.length) kpis.push({ num: `${preparedDocs.length}/${docsConfig.items.length}`, label: isEn ? 'Ready Core Documents' : 'المستندات الأساسية الجاهزة', tone: 'teal' });
  if (saved.length) kpis.push({ num: saved.length, label: isEn ? 'Saved Listings' : 'فرص محفوظة', tone: 'gold' });

  let htmlBlocks = '';

  if (kpis.length) {
    htmlBlocks += `<div class="kpi-strip">${kpis.map(k => `<div class="kpi ${k.tone}"><b>${esc(k.num)}</b><span>${esc(k.label)}</span></div>`).join('')}</div>`;
  }

  if (profilePairs.length) {
    htmlBlocks += `<section class="sec">
      <h2>${isEn ? (isJob ? 'Employment Profile Summary' : 'Academic Profile Summary') : (isJob ? 'ملخص ملف التوظيف' : 'ملخص الملف الأكاديمي')}</h2>
      <div class="kv-grid">${profilePairs.map(([k, v]) => `<div class="kv-item"><span class="kv-k">${esc(k)}</span><span class="kv-v">${esc(v)}</span></div>`).join('')}</div>
    </section>`;
  }

  if (opportunities.length) {
    const oppCards = opportunities.map((o, idx) => {
      const dates = calcOppDates(o);
      const badgeTone = o.eligible === 'yes' ? 'good' : o.eligible === 'no' ? 'bad' : 'warn';
      const eligLabel = o.eligible === 'yes' ? (isEn ? 'Eligible' : 'مؤهل') : o.eligible === 'no' ? (isEn ? 'Not Eligible' : 'غير مؤهل') : (isEn ? 'Needs Check' : 'يحتاج تحقق');
      const url = safeUrl(o.url || '');
      const details = [
        [isEn ? 'Provider' : 'الجهة', o.provider],
        [isEn ? 'Deadline' : 'آخر موعد', [o.deadline, o.deadlineTime].filter(Boolean).join(' · ')],
        [isEn ? 'Recommended Start' : 'تاريخ البدء المقترح', dates.startDate && dates.startDate !== 'غير محدد' ? dates.startDate : ''],
        [isEn ? 'Status' : 'الحالة', o.status],
        [isEn ? 'Eligibility Note' : 'ملاحظة الأهلية', o.eligibilityNote],
        [isEn ? 'Missing / Gaps' : 'النواقص', o.missing],
        [isEn ? 'Notes' : 'ملاحظات', o.notes]
      ].filter(([, v]) => String(v ?? '').trim() !== '');
      return `<div class="opp-item">
        <div class="opp-head">
          <div><b>${idx + 1}. ${esc(o.name)}</b>${url ? `<div class="opp-url">${esc(hostOf(url))}</div>` : ''}</div>
          <span class="pill ${badgeTone}">${esc(eligLabel)}</span>
        </div>
        <div class="opp-details">${details.map(([k, v]) => `<div><strong>${esc(k)}:</strong> ${esc(v)}</div>`).join('')}</div>
      </div>`;
    }).join('');
    htmlBlocks += `<section class="sec"><h2>${isEn ? `Tracked Opportunities (${opportunities.length})` : `متابعة الفرص (${opportunities.length})`}</h2>${oppCards}</section>`;
  }

  if (preparedDocs.length || customPreparedDocs.length) {
    const totalCoreDocs = docsConfig.items.length;
    const pct = Math.round((preparedDocs.length / Math.max(1, totalCoreDocs)) * 100);
    const items = docsConfig.items.map((doc, i) => {
      const done = preparedDocs.includes(i);
      return `<li class="${done ? 'done' : 'todo'}"><span class="chk">${done ? '✓' : '○'}</span><span>${esc(isEn ? doc.en : doc.ar)}</span></li>`;
    }).join('');
    const customItems = customPreparedDocs.map(doc => `<li class="${doc.done ? 'done' : 'todo'}"><span class="chk">${doc.done ? '✓' : '○'}</span><span>${esc(doc.title || (isEn ? 'Custom document' : 'مستند إضافي'))}</span></li>`).join('');
    htmlBlocks += `<section class="sec">
      <h2>${isEn ? `Document Readiness (${pct}%)` : `جاهزية المستندات (${pct}%)`}</h2>
      <div class="prog-bar"><div style="width:${pct}%"></div></div>
      <ul class="doc-list">${items}${customItems}</ul>
    </section>`;
  }

  if (saved.length) {
    const savedCards = saved.map((s, i) => {
      const u = safeUrl(s.sourceUrl || s.url || '');
      const desc = String(s.eligibilitySummary || s.snippet || '').trim();
      return `<div class="saved-row">
        <b>${i + 1}. ${esc(s.title || (isEn ? 'Saved Opportunity' : 'فرصة محفوظة'))}</b>
        ${u ? `<span class="opp-url"> · ${esc(hostOf(u))}</span>` : ''}
        ${desc ? `<p>${esc(desc)}</p>` : ''}
      </div>`;
    }).join('');
    htmlBlocks += `<section class="sec"><h2>${isEn ? `Saved Listings (${saved.length})` : `الفرص المحفوظة (${saved.length})`}</h2>${savedCards}</section>`;
  }

  if (analysis) {
    htmlBlocks += `<section class="sec"><h2>${isEn ? 'Latest Eligibility Analysis' : 'آخر تحليل أهلية محفوظ'}</h2><div class="analysis-box">${esc(analysis)}</div></section>`;
  }

  const w = window.open('', '_blank');
  if (!w) { toast(isEn ? 'Please allow pop-ups to generate your PDF summary.' : 'اسمح بالنوافذ المنبثقة لإنشاء ملف PDF.'); return; }
  const dir = isEn ? 'ltr' : 'rtl';
  const lang = isEn ? 'en' : 'ar';
  const docTitle = isEn ? 'Minhati AI — Personal Progress Summary' : 'منحتي AI — ملخص التقدم الشخصي';
  const subTitle = isEn ? `Generated on ${stamp} · Includes only your entered data` : `تاريخ الإنشاء: ${stamp} · يعرض بياناتك المُدخلة فقط`;

  const reportCss = `
    @page { size: A4; margin: 14mm 14mm 16mm; }
    * { box-sizing: border-box; }
    html { background: #F1F5F9; }
    body {
      margin: 0 auto; max-width: 210mm; background: #FFFFFF; color: #0F172A;
      font-family: 'IBM Plex Sans Arabic', system-ui, -apple-system, Arial, sans-serif;
      direction: ${dir}; text-align: ${isEn ? 'left' : 'right'};
      font-size: 9.8pt; line-height: 1.65; padding: 0 0 12mm;
    }
    .hero {
      padding: 22px 26px; border-radius: 14px; margin: 14px 14px 18px;
      background: linear-gradient(135deg, #0F172A 0%, #1E1B4B 62%, #065F46 135%);
      color: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .brand { font-size: 10pt; font-weight: 800; color: #FBBF24; letter-spacing: 0.06em; margin-bottom: 6px; }
    .hero h1 { margin: 0 0 4px; font-size: 18pt; font-weight: 800; color: #FFFFFF; }
    .hero p { margin: 0; font-size: 9pt; color: #CBD5E1; }
    .wrap { padding: 0 16px; }
    .kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin-bottom: 18px; }
    .kpi { padding: 11px 13px; border-radius: 10px; border: 1px solid #E2E8F0; background: #F8FAFC; }
    .kpi b { display: block; font-size: 16pt; font-weight: 800; color: #0F172A; line-height: 1.2; }
    .kpi span { font-size: 8.5pt; color: #64748B; font-weight: 600; }
    .kpi.danger b { color: #DC2626; }
    .kpi.teal b { color: #059669; }
    .kpi.gold b { color: #D97706; }
    .sec { margin-bottom: 18px; break-inside: avoid-page; }
    .sec h2 {
      font-size: 11.5pt; font-weight: 800; color: #0F172A; margin: 0 0 10px;
      padding: 6px 11px; border-inline-start: 3.5px solid #D97706;
      background: #F8FAFC; border-radius: 6px; break-after: avoid;
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .kv-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; }
    .kv-item { padding: 7px 10px; border: 1px solid #E2E8F0; border-radius: 8px; background: #FFFFFF; break-inside: avoid; }
    .kv-k { display: block; font-size: 8pt; font-weight: 700; color: #64748B; }
    .kv-v { display: block; font-size: 9.5pt; font-weight: 600; color: #0F172A; margin-top: 2px; overflow-wrap: anywhere; }
    .opp-item { border: 1px solid #E2E8F0; border-radius: 10px; padding: 11px 13px; margin-bottom: 9px; background: #FFFFFF; break-inside: avoid; }
    .opp-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; padding-bottom: 6px; margin-bottom: 6px; border-bottom: 1px solid #F1F5F9; }
    .opp-head b { font-size: 10.5pt; color: #0F172A; }
    .opp-url { font-size: 8.2pt; color: #2563EB; }
    .opp-details { font-size: 9pt; color: #334155; display: grid; gap: 3px; }
    .pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 8pt; font-weight: 700; white-space: nowrap; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .pill.good { background: #ECFDF5; color: #059669; border: 1px solid #A7F3D0; }
    .pill.warn { background: #FFFBEB; color: #B45309; border: 1px solid #FDE68A; }
    .pill.bad { background: #FEF2F2; color: #DC2626; border: 1px solid #FECACA; }
    .prog-bar { height: 7px; border-radius: 99px; background: #E2E8F0; overflow: hidden; margin-bottom: 10px; }
    .prog-bar div { height: 100%; background: linear-gradient(90deg, #059669, #D97706); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .doc-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
    .doc-list li { display: flex; align-items: center; gap: 7px; font-size: 9pt; padding: 5px 8px; border-radius: 7px; border: 1px solid #E2E8F0; }
    .doc-list li.done { background: #ECFDF5; border-color: #A7F3D0; color: #065F46; font-weight: 600; }
    .doc-list li.todo { color: #64748B; }
    .saved-row { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; break-inside: avoid; }
    .saved-row:last-child { border-bottom: 0; }
    .saved-row p { margin: 3px 0 0; font-size: 8.8pt; color: #475569; }
    .analysis-box { padding: 11px 13px; border: 1px solid #E2E8F0; border-radius: 10px; background: #F8FAFC; white-space: pre-wrap; font-size: 9pt; color: #1E293B; }
    .foot { margin: 18px 16px 0; padding-top: 10px; border-top: 1px solid #E2E8F0; text-align: center; font-size: 8pt; color: #64748B; }
    @media screen { body { margin: 18px auto; box-shadow: 0 10px 36px rgba(15,23,42,.12); border-radius: 12px; padding-top: 4px; } }
    @media print { html { background: #fff; } body { max-width: none; box-shadow: none; margin: 0; } .hero { margin: 0 0 14px; } .wrap { padding: 0; } }
  `;

  w.document.open();
  w.document.write(`<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><title>${esc(docTitle)}</title><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700;800&display=swap" rel="stylesheet"><style>${reportCss}</style></head><body><header class="hero"><div class="brand">MINHATI AI</div><h1>${esc(docTitle)}</h1><p>${esc(subTitle)}</p></header><main class="wrap">${htmlBlocks}</main><footer class="foot">${isEn ? 'Generated dynamically by Minhati AI · Always verify official deadlines and requirements before applying.' : 'مُلخّص مُنشأ ديناميكياً عبر منصة منحتي AI بناءً على بياناتك المسجّلة فقط · تحقّق دائماً من المصادر الرسمية قبل التقديم.'}</footer></body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => { try { w.print(); } catch {} }, 700);
}

/* ---------- Interactive Quality Playbook Tabs & Executive Prompts ---------- */
function showQualityTab(tabId) {
  document.querySelectorAll('.q-tab').forEach(btn => {
    const active = btn.dataset.qtab === tabId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.q-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === tabId);
  });
}

async function copyExecutivePrompt(id) {
  const el = $(id), text = el ? el.textContent.trim() : '';
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    toast('تم نسخ البرومبت الجاهز بنجاح');
  } catch {
    toast('تعذر النسخ التلقائي — حدّد النص وانسخه يدوياً');
  }
}

function sendPromptToAssistant(id) {
  const el = $(id), text = el ? el.textContent.trim() : '';
  if (!text) return;
  showPage('assistant');
  if ($('chatInput')) {
    $('chatInput').value = text;
    $('chatInput').focus();
  }
  toast('تم نقل البرومبت للمساعد الذكي — استبدل ما بين $$...$$ ببياناتك ثم اضغط إرسال');
}

/* ---------- Interview Lab: Real Live Speech-to-Text & 90-Second Analyzer ---------- */
let voiceRecognition = null;
let voiceMediaRecorder = null;
let voiceAudioStream = null;
let voiceAudioChunks = [];
let voiceAudioUrl = '';
let voiceTimerInterval = null;
let voiceStartTime = 0;
let voiceElapsedSec = 0;
let voiceFinalTranscript = '';
let voiceLatestInterim = '';
let voiceIsRecording = false;
let voiceAudioOnlyLive = false;

function formatTimerMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function initVoiceDiagnostics() {
  const badge = $('voiceDiagBadge'), notice = $('voiceSupportNotice');
  if (!badge) return;
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const isFile = location.protocol === 'file:';
  if (!SpeechRec) {
    badge.className = 'tag warn voice-diag';
    badge.textContent = 'المتصفح لا يدعم Web Speech';
    if (notice) notice.innerHTML = '<b>ملاحظة:</b> هذا المتصفح لا يدعم التفريغ المباشر تلقائياً. يمكنك استخدام زر الميكروفون في لوحة مفاتيح الهاتف داخل المربع أدناه، أو تسجيل صوتك للاستماع ثم الضغط على «تحليل شامل».';
  } else if (isFile) {
    badge.className = 'tag warn voice-diag';
    badge.textContent = 'وضع المتصفح';
    if (notice) notice.innerHTML = '<b>جاهز للتجربة:</b> اضغط «ابدأ التفريغ المباشر». <i>ملاحظة لمستخدمي Chrome على الهاتف:</i> اضغط داخل مربع النص أدناه واستخدم <b>زر الميكروفون في لوحة مفاتيح الهاتف (Gboard)</b> للتفريغ المباشر ثم اضغط «تحليل شامل».';
  } else {
    badge.className = 'tag good voice-diag';
    badge.textContent = 'التفريغ المباشر جاهز';
  }
}

function updateVoiceLiveMetrics() {
  const text = ($('voiceTranscript')?.value || '').trim();
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const sec = voiceElapsedSec;

  const timerEl = $('voiceTimer');
  if (timerEl) {
    timerEl.textContent = formatTimerMMSS(sec);
    timerEl.classList.toggle('in-zone', sec >= 60 && sec <= 90);
    timerEl.classList.toggle('over-zone', sec > 90);
  }
  const fill = $('voiceProgressFill');
  if (fill) {
    const pct = Math.min(100, (sec / 90) * 100);
    fill.style.width = pct + '%';
    fill.classList.toggle('in-zone', sec >= 60 && sec <= 90);
    fill.classList.toggle('over-zone', sec > 90);
  }
  const durTag = $('voiceDurationTag');
  if (durTag) {
    durTag.className = 'tag ' + (sec === 0 ? '' : sec > 90 ? 'bad' : sec >= 60 ? 'good' : 'warn');
    durTag.textContent = sec === 0
      ? 'المدة: 0 ثانية (الهدف 60–90)'
      : sec > 90 ? `المدة: ${sec} ثانية (تجاوزت 90 ثانية — اختصر)`
      : sec >= 60 ? `المدة: ${sec} ثانية (مثالية)`
      : `المدة: ${sec} ثانية (أقصر من 60 ثانية)`;
  }
  if ($('voiceWordsTag')) $('voiceWordsTag').textContent = 'الكلمات: ' + words;
  if ($('voicePaceTag')) {
    if (sec >= 5 && words > 0) {
      const wpm = Math.round((words / sec) * 60);
      $('voicePaceTag').textContent = `الإيقاع: ~${wpm} كلمة/دقيقة`;
    } else {
      $('voicePaceTag').textContent = 'الإيقاع: —';
    }
  }
}

/* Mode A: Dedicated Live Speech-to-Text (NO MediaRecorder mic conflict on Android!) */
function startVoicePitch() {
  if (voiceIsRecording) return;
  if (voiceAudioOnlyLive) toggleAudioOnlyRec();

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const notice = $('voiceSupportNotice'), interimBox = $('voiceInterimBox');
  if (!SpeechRec) {
    toast('التفريغ المباشر غير مدعوم في هذا المتصفح — استخدم ميكروفون لوحة المفاتيح');
    if ($('voiceTranscript')) $('voiceTranscript').focus();
    return;
  }

  voiceElapsedSec = 0;
  voiceStartTime = Date.now();
  voiceFinalTranscript = ($('voiceTranscript')?.value || '').trim();
  if (voiceFinalTranscript) voiceFinalTranscript += ' ';
  voiceLatestInterim = '';
  if ($('voiceLocalFeedback')) $('voiceLocalFeedback').innerHTML = '';
  if ($('voiceAiFeedback')) $('voiceAiFeedback').style.display = 'none';

  try {
    voiceRecognition = new SpeechRec();
    voiceRecognition.lang = $('voiceLang')?.value || 'ar-PS';
    voiceRecognition.continuous = true;
    voiceRecognition.interimResults = true;
    voiceRecognition.maxAlternatives = 1;

    voiceRecognition.onstart = () => {
      voiceIsRecording = true;
      if ($('voiceStartBtn')) $('voiceStartBtn').disabled = true;
      if ($('voiceStopBtn')) $('voiceStopBtn').disabled = false;
      if ($('voiceRecDot')) $('voiceRecDot').classList.add('live');
      if (interimBox) { interimBox.classList.add('live'); interimBox.textContent = 'جارٍ الاستماع الآن... ابدأ بـ: الحاضر ← الماضي ← المستقبل'; }
      if (notice) {
        notice.className = 'notice success';
        notice.textContent = 'التفريغ المباشر يعمل الآن! تحدّث بوضوح وسيتحول كلامك إلى نص مباشرة. توقف بين الثانية 60 و90.';
      }
      clearInterval(voiceTimerInterval);
      voiceTimerInterval = setInterval(() => {
        voiceElapsedSec = Math.floor((Date.now() - voiceStartTime) / 1000);
        updateVoiceLiveMetrics();
        if (voiceElapsedSec === 90) toast('وصلت إلى 90 ثانية! يُفضّل الختام الآن.');
      }, 250);
    };

    voiceRecognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = (event.results[i][0]?.transcript || '').trim();
        if (!piece) continue;
        if (event.results[i].isFinal) {
          voiceFinalTranscript += piece + ' ';
        } else {
          interim += piece + ' ';
        }
      }
      voiceLatestInterim = interim.trim();
      if ($('voiceTranscript')) {
        $('voiceTranscript').value = (voiceFinalTranscript + voiceLatestInterim).trim();
      }
      if (interimBox) {
        interimBox.textContent = voiceLatestInterim
          ? 'جارٍ الالتقاط: ' + voiceLatestInterim
          : 'أستمع لك... واصل الحديث بثقة';
      }
      updateVoiceLiveMetrics();
    };

    voiceRecognition.onerror = (ev) => {
      const reasons = {
        'not-allowed': 'تم رفض إذن الميكروفون (أو المتصفح لا يتيح التفريغ المباشر). اسمح بالميكروفون أو استخدم ميكروفون لوحة مفاتيح الهاتف داخل مربع النص.',
        'service-not-allowed': 'خدمة التفريغ غير متاحة في هذا الوضع. استخدم زر الميكروفون في لوحة مفاتيح هاتفك (Gboard) داخل المربع أدناه.',
        'network': 'التفريغ المباشر غير متاح حالياً في هذا المتصفح.',
        'audio-capture': 'لم يُعثر على ميكروفون متاح على الجهاز.',
        'no-speech': 'لم يُلتقط صوت بعد — قرّب الميكروفون وتحدث بصوت واضح.'
      };
      if (ev.error === 'no-speech') {
        if (interimBox) interimBox.textContent = 'لم أسمع صوتاً بعد... تحدّث بوضوح';
        return;
      }
      if (notice) {
        if ((ev.error === 'not-allowed' || ev.error === 'service-not-allowed') && location.protocol === 'file:') {
          notice.className = 'notice';
          notice.innerHTML = '<b>ملاحظة:</b> قد لا يتيح هذا المتصفح الوصول المباشر للميكروفون. <b>الحل:</b> اضغط داخل مربع النص أدناه واستخدم أيقونة الميكروفون في لوحة مفاتيح هاتفك للتحدث وتفريغ كلامك مباشرة، ثم اضغط <b>«فحص فوري»</b> أو <b>«تحليل شامل بالذكاء الاصطناعي»</b>.';
          if ($('voiceTranscript')) $('voiceTranscript').focus();
        } else {
          notice.className = 'notice danger';
          notice.textContent = reasons[ev.error] || ('توقف التفريغ: ' + ev.error);
        }
      }
      stopVoicePitch(false);
    };

    voiceRecognition.onend = () => {
      if (voiceIsRecording) {
        // Android Chrome stops SpeechRecognition after brief pauses — seamlessly restart!
        if (voiceLatestInterim) {
          voiceFinalTranscript += voiceLatestInterim + ' ';
          voiceLatestInterim = '';
        }
        try { voiceRecognition.start(); } catch { stopVoicePitch(true); }
      }
    };

    voiceRecognition.start();
  } catch (e) {
    if (notice) {
      notice.className = 'notice danger';
      notice.textContent = 'تعذر تشغيل التفريغ المباشر: ' + e.message;
    }
    stopVoicePitch(false);
  }
}

function stopVoicePitch(runAutoCheck = true) {
  voiceIsRecording = false;
  clearInterval(voiceTimerInterval);
  if (voiceLatestInterim) {
    voiceFinalTranscript += voiceLatestInterim + ' ';
    voiceLatestInterim = '';
    if ($('voiceTranscript')) $('voiceTranscript').value = voiceFinalTranscript.trim();
  }
  if (voiceRecognition) {
    try { voiceRecognition.onend = null; voiceRecognition.stop(); } catch {}
    voiceRecognition = null;
  }
  if ($('voiceStartBtn')) $('voiceStartBtn').disabled = false;
  if ($('voiceStopBtn')) $('voiceStopBtn').disabled = true;
  if ($('voiceRecDot')) $('voiceRecDot').classList.remove('live');
  if ($('voiceInterimBox')) { $('voiceInterimBox').classList.remove('live'); $('voiceInterimBox').textContent = ''; }
  updateVoiceLiveMetrics();
  if (runAutoCheck && ($('voiceTranscript')?.value || '').trim()) {
    runLocalPitchCheck();
    if ($('voiceSupportNotice')) {
      $('voiceSupportNotice').className = 'notice info';
      $('voiceSupportNotice').textContent = 'تم تثبيت النص المفرّغ وإجراء الفحص الفوري أدناه. اضغط «تحليل شامل بالذكاء الاصطناعي» لتقييم معمّق من 10.';
    }
  }
}

/* Mode B: Optional Audio-Only Recording so user can listen to tone & pace */
async function toggleAudioOnlyRec() {
  const btn = $('voiceAudioRecBtn'), notice = $('voiceSupportNotice');
  if (voiceAudioOnlyLive) {
    voiceAudioOnlyLive = false;
    clearInterval(voiceTimerInterval);
    if (voiceMediaRecorder && voiceMediaRecorder.state !== 'inactive') {
      try { voiceMediaRecorder.stop(); } catch {}
    } else if (voiceAudioStream) {
      voiceAudioStream.getTracks().forEach(t => t.stop()); voiceAudioStream = null;
    }
    if (btn) btn.innerHTML = `${svgIcon('volume')}تسجيل صوتي للاستماع`;
    if ($('voiceRecDot')) $('voiceRecDot').classList.remove('live');
    return;
  }
  if (voiceIsRecording) stopVoicePitch(false);
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    toast('التسجيل الصوتي غير مدعوم في هذا المتصفح'); return;
  }
  try {
    voiceAudioChunks = [];
    if (voiceAudioUrl) { URL.revokeObjectURL(voiceAudioUrl); voiceAudioUrl = ''; }
    if ($('voiceAudioWrap')) $('voiceAudioWrap').style.display = 'none';
    voiceAudioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    voiceMediaRecorder = new MediaRecorder(voiceAudioStream);
    voiceMediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) voiceAudioChunks.push(e.data); };
    voiceMediaRecorder.onstop = () => {
      if (voiceAudioChunks.length) {
        const blob = new Blob(voiceAudioChunks, { type: voiceMediaRecorder.mimeType || 'audio/webm' });
        voiceAudioUrl = URL.createObjectURL(blob);
        if ($('voiceAudioPlayer')) $('voiceAudioPlayer').src = voiceAudioUrl;
        if ($('voiceAudioWrap')) $('voiceAudioWrap').style.display = 'block';
      }
      if (voiceAudioStream) { voiceAudioStream.getTracks().forEach(t => t.stop()); voiceAudioStream = null; }
    };
    voiceMediaRecorder.start();
    voiceAudioOnlyLive = true;
    voiceElapsedSec = 0; voiceStartTime = Date.now();
    if (btn) btn.innerHTML = `${svgIcon('stop')}إيقاف التسجيل الصوتي`;
    if ($('voiceRecDot')) $('voiceRecDot').classList.add('live');
    if (notice) { notice.className = 'notice info'; notice.textContent = 'جارٍ تسجيل صوتك للاستماع وتقييم النبرة... اضغط إيقاف عند الانتهاء.'; }
    clearInterval(voiceTimerInterval);
    voiceTimerInterval = setInterval(() => {
      voiceElapsedSec = Math.floor((Date.now() - voiceStartTime) / 1000);
      updateVoiceLiveMetrics();
    }, 250);
  } catch (err) {
    toast('تعذر تشغيل الميكروفون: ' + err.message);
  }
}

function resetVoicePitch() {
  stopVoicePitch(false);
  if (voiceAudioOnlyLive) toggleAudioOnlyRec();
  voiceElapsedSec = 0;
  voiceFinalTranscript = '';
  voiceLatestInterim = '';
  if ($('voiceTranscript')) $('voiceTranscript').value = '';
  if ($('voiceLocalFeedback')) $('voiceLocalFeedback').innerHTML = '';
  if ($('voiceAiFeedback')) { $('voiceAiFeedback').style.display = 'none'; $('voiceAiFeedback').textContent = ''; }
  if (voiceAudioUrl) { URL.revokeObjectURL(voiceAudioUrl); voiceAudioUrl = ''; }
  if ($('voiceAudioWrap')) $('voiceAudioWrap').style.display = 'none';
  initVoiceDiagnostics();
  updateVoiceLiveMetrics();
}

function runLocalPitchCheck() {
  const text = ($('voiceTranscript')?.value || '').trim();
  const box = $('voiceLocalFeedback');
  if (!text) { toast('فرّغ كلامك أو اكتبه أولاً ثم اضغط فحص'); return; }

  const words = text.split(/\s+/).filter(Boolean).length;
  const estSec = voiceElapsedSec > 0 ? voiceElapsedSec : Math.round(words / 2.2);
  const timeOk = estSec >= 60 && estSec <= 90;

  const hasPresent = /(حالي|حالياً|أدرس|طالب|خريج|أعمل|مطور|مهندس|اسمي|أنا|currently|i am|student|graduate|working as)/i.test(text);
  const hasPast = /(سابق|بنيت|طورت|أنشأت|شاركت|مشروع|إنجاز|نتيجة|حققت|عملت|تطوعت|built|developed|led|project|achieved|graduated|previously)/i.test(text);
  const hasFuture = /(أطمح|أهدف|مستقبل|اليوم|هذه المنحة|هذه الوظيفة|البرنامج|أساهم|أرغب|looking to|excited to|goal|future|scholarship|role|opportunity|contribute)/i.test(text);

  const clicheRegex = /(passionate|results-driven|dynamic|hardworking|perfectionist|شغوف جداً|طموحي لا حدود|أفضل شخص|مثالي)/gi;
  const cliches = [...new Set((text.match(clicheRegex) || []).map(x => x.trim()))];

  const notes = [];
  notes.push(`• الزمن (${voiceElapsedSec > 0 ? 'مقاس' : 'تقديري'}): ${estSec} ثانية — ${timeOk ? 'ضمن النطاق المثالي (60–90 ثانية)' : estSec < 60 ? 'قصير قليلاً؛ أضف دليلاً عملياً آخر من الماضي.' : 'أطول من 90 ثانية؛ اختصر التفاصيل الجانبية.'}`);
  notes.push(`• الحاضر (من أنت الآن): ${hasPresent ? 'موجود' : 'غير واضح — ابدأ بتعريف واضح لوضعك الحالي.'}`);
  notes.push(`• الماضي (إنجازان مرتبطان): ${hasPast ? 'موجود' : 'غير واضح — أضف مشروعاً أو إنجازاً ملموساً بدليل.'}`);
  notes.push(`• المستقبل (لماذا هذه الفرصة اليوم): ${hasFuture ? 'موجود' : 'غير واضح — اربط حضورك اليوم بهدفك القادم.'}`);
  notes.push(cliches.length
    ? `• كليشيهات رُصدت: (${cliches.join('، ')}) — استبدلها بأدلة ملموسة حسب الدليل التنفيذي.`
    : '• الكليشيهات: لم تُرصد عبارات رنانة مستهلكة');

  const cls = (timeOk && hasPresent && hasPast && hasFuture && !cliches.length) ? 'success' : 'info';
  box.innerHTML = `<div class="notice ${cls}"><b>نتيجة الفحص الفوري (وفق الدليل التنفيذي):</b><div style="white-space:pre-wrap;margin-top:4px">${esc(notes.join('\n'))}</div></div>`;
}

async function analyzeVoicePitchAI() {
  if (typeof guardField === 'function') {
    if (!guardField('voiceTranscript', { fieldAr: 'نص التعريف الصوتي', fieldEn: '90-Second Pitch Transcript', minChars: 35, minWords: 8 })) return;
  }
  const text = ($('voiceTranscript')?.value || '').trim();
  if (!text) { toast('فرّغ كلامك أو اكتب نص التعريف أولاً'); return; }
  runLocalPitchCheck();

  const btn = $('voiceAnalyzeBtn'), outBox = $('voiceAiFeedback');
  const words = text.split(/\s+/).filter(Boolean).length;
  const secInfo = voiceElapsedSec > 0 ? `${voiceElapsedSec} ثانية (مقاسة فعلياً)` : `غير مسجلة بالعداد (تقديرياً ~${Math.round(words / 2.2)} ثانية من ${words} كلمة)`;
  const target = ($('intTarget')?.value || '').trim();
  const type = $('intType')?.value || 'scholarship';

  btn.disabled = true; btn.textContent = 'جارٍ التحليل وفق الدليل...';
  outBox.style.display = 'block';
  outBox.textContent = 'جارٍ تحليل إجابتك مقابل معايير أول 90 ثانية في الدليل التنفيذي...';

  try {
    const prompt = `أنت عضو لجنة مقابلات صارم تقيّم إجابة سؤال «حدثنا عن نفسك» حصراً وفق الدليل التنفيذي الشامل.
نوع المقابلة: ${type} | الفرصة المستهدفة: ${target || 'غير محددة'}
المدة: ${secInfo} | عدد الكلمات: ${words}
نص إجابة المتقدم كما قالها:
"""
${text}
"""
قدّم تقييماً منظماً بالعربية يتضمن بدقة:
1) التقييم العام والدرجة من 10 (بناءً على الالتزام بمدة 60–90 ثانية وجودة المحتوى).
2) فحص المعادلة الثلاثية:
   - الحاضر (Present): هل عرّف نفسه ووضعه الحالي بوضوح؟
   - الماضي (Past): هل ذكر 1–2 إنجاز حقيقي بدليل ملموس مرتبط بالفرصة أم مجرد صفات؟
   - المستقبل (Future): هل ربط سبب تواجده اليوم بهدفه القادم؟
3) كشف الأخطاء الثلاثة الشائعة من الدليل التنفيذي: (جعل نفسه البطل المطلق، التفاصيل الزائدة، ضياع الفكرة) + أي كليشيهات رنانة أو ادعاءات تصعب حمايتها في اختبار الدقيقتين.
4) نسخة محسّنة مقترحة جاهزة للإلقاء خلال 60–90 ثانية بنفس لغة المتقدم، مبنية حصراً على الحقائق التي ذكرها المتقدم أعلاه دون اختراع أي معلومة أو رقم جديد.`;

    const answer = await aiCall([
      { role: 'system', content: 'أنت مدرب مقابلات صارم تلتزم بالمعايير التنفيذية ولا تخترع أي حقائق غير موجودة في كلام المتقدم.' },
      { role: 'user', content: prompt }
    ], 0.2);
    outBox.innerHTML = renderAiMarkdown(answer);
  } catch (e) {
    outBox.innerHTML = `<div class="notice danger" style="margin:0">تعذر التحليل بالذكاء الاصطناعي: ${esc(e.message)}</div>`;
  } finally {
    btn.disabled = false;
    btn.innerHTML = `${svgIcon('sparkles')}تحليل شامل بالذكاء الاصطناعي (وفق الدليل)`;
  }
}
/* ---------- Smart Student Command Center (local-first) ---------- */
const CMD_TASK_KEY='minhati_cmd_tasks_v1', CMD_VERIFY_KEY='minhati_cmd_verify_v1', CMD_UNI_KEY='minhati_cmd_universities_v1', CMD_NOTE_KEY='minhati_cmd_notes_v1';
function cmdStore(k,d=[]){const v=get(k,d);return Array.isArray(v)?v:d;}
function cmdEsc(v){return esc(String(v??''));}
function cmdOpportunityOptions(){const a=getOpportunities();return a.map(o=>`<option value="${cmdEsc(o.id)}">${cmdEsc(o.name||'فرصة بلا اسم')}</option>`).join('');}

const APP_WORKSPACE_KEY='minhati_application_workspaces_v1';
const APP_CHECK_ITEMS=[
 ['cv','سيرة ذاتية مخصصة للمنحة'],
 ['motivation','خطاب دافع مخصص لهذه المنحة'],
 ['recommendation','خطاب / خطابات التوصية'],
 ['transcript','الشهادة وكشف العلامات'],
 ['passport','جواز السفر أو إثبات الهوية'],
 ['language','إثبات اللغة إن كان مطلوباً'],
 ['supporting','الشهادات والمرفقات الداعمة'],
 ['portal','تعبئة جميع حقول نموذج التقديم'],
 ['review','مراجعة نهائية للأسماء والتواريخ والمرفقات']
];
function appStore(){const x=get(APP_WORKSPACE_KEY,{});return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}
function appCurrentId(){return String($('appWorkspaceOpp')?.value||'');}
function appChecklistRender(data={}){
 const el=$('appChecklist');if(!el)return;
 if(!appCurrentId()){
  el.innerHTML='<div class="empty" style="grid-column:1/-1;padding:16px">اختر منحة من القائمة أعلاه لعرض قائمة تجهيز الطلب الخاصة بها.</div>';
  if($('appReadyPercent'))$('appReadyPercent').textContent='0%';
  if($('appMissingCount'))$('appMissingCount').textContent=String(APP_CHECK_ITEMS.length);
  if($('appSavedCount'))$('appSavedCount').textContent=String(Object.keys(appStore()).length);
  return;
 }
 el.innerHTML=APP_CHECK_ITEMS.map(([k,label])=>`<label><input type="checkbox" data-app-check="${k}" ${data.checks?.[k]?'checked':''} onchange="appUpdateMetrics()"> <span>${cmdEsc(label)}</span></label>`).join('');
 appUpdateMetrics();
}
function appLoadWorkspace(){
 const id=appCurrentId(),op=getOpportunities().find(o=>String(o.id)===id),data=id?appStore()[id]:null;
 if(!id){['appStage','appPortalUrl','appReference','appSubmittedAt','appNotes','appAnswerBank'].forEach(x=>{if($(x))$(x).value='';});appChecklistRender();$('appWorkspaceFeedback').textContent='اختر منحة محفوظة لبدء العمل.';$('appPreflight').innerHTML='';return;}
 const d=data||{};
 $('appStage').value=d.stage||'not_started';$('appPortalUrl').value=d.portalUrl||op?.url||'';
 $('appReference').value=d.reference||'';$('appSubmittedAt').value=d.submittedAt||'';
 $('appNotes').value=d.notes||'';$('appAnswerBank').value=d.answerBank||'';
 appChecklistRender(d);
 $('appWorkspaceFeedback').textContent=data?'تم تحميل ملف هذه المنحة المحفوظ.':'لم تنشئ ملفاً لهذه المنحة بعد؛ احفظه بعد إدخال بياناتك.';
 $('appPreflight').innerHTML='';appUpdateMetrics();
}
function appCollect(){
 const checks={};document.querySelectorAll('[data-app-check]').forEach(x=>checks[x.dataset.appCheck]=x.checked);
 return {stage:$('appStage').value,portalUrl:($('appPortalUrl').value||'').trim(),reference:$('appReference').value.trim(),submittedAt:$('appSubmittedAt').value,notes:$('appNotes').value.trim(),answerBank:$('appAnswerBank').value.trim(),checks,updatedAt:new Date().toISOString()};
}
function appUpdateMetrics(){
 const checks={};document.querySelectorAll('[data-app-check]').forEach(x=>checks[x.dataset.appCheck]=x.checked);
 const done=APP_CHECK_ITEMS.filter(([k])=>checks[k]).length,all=APP_CHECK_ITEMS.length;
 if($('appReadyPercent'))$('appReadyPercent').textContent=Math.round(done/all*100)+'%';
 if($('appMissingCount'))$('appMissingCount').textContent=all-done;
 if($('appSavedCount'))$('appSavedCount').textContent=Object.keys(appStore()).length;
}
function appSaveWorkspace(){
 const id=appCurrentId();if(!id){toast('اختر المنحة أولاً');return;}
 const all=appStore();all[id]={...(all[id]||{}),...appCollect(),opportunityId:id};
 try{if(!put(APP_WORKSPACE_KEY,all))throw new Error('تعذر الحفظ في مساحة المتصفح');$('appWorkspaceFeedback').textContent='تم حفظ ملف التقديم لهذه المنحة.';appUpdateMetrics();toast('تم حفظ ملف التقديم');}
 catch(e){$('appWorkspaceFeedback').textContent='لم يتم الحفظ: '+e.message;toast(e.message);}
}
function appRunPreflight(){
 const id=appCurrentId();if(!id){toast('اختر المنحة أولاً');return;}
 const op=getOpportunities().find(o=>String(o.id)===id),d=appCollect(),done=APP_CHECK_ITEMS.filter(([k])=>d.checks[k]).length;
 const issues=[];
 if(!op)issues.push('لم يتم العثور على بيانات الفرصة الأصلية.');
 if(!d.portalUrl)issues.push('أضف رابط نموذج التقديم الرسمي وتأكد أنه تابع للجهة المانحة.');
 if(done<APP_CHECK_ITEMS.length)issues.push(`لم تكتمل قائمة التجهيز: ${APP_CHECK_ITEMS.length-done} عناصر متبقية.`);
 if(['submitted','interview','accepted','rejected'].includes(d.stage)&&!d.submittedAt)issues.push('مرحلة الطلب تشير إلى أنه أُرسل أو تجاوز الإرسال، لكن تاريخ الإرسال غير مسجل.');
 if(d.stage==='submitted'&&!d.reference)issues.push('أضف رقم الطلب إن كانت الجهة قد زودتك به.');
 if(d.answerBank.length<80)issues.push('بنك الإجابات قصير أو فارغ؛ راجع أسئلة المنحة وإجاباتك قبل الإرسال.');
 const passed=issues.length===0;
 $('appPreflight').innerHTML=`<div class="notice ${passed?'success':'warning'}"><b>${passed?'اجتاز الفحص الأولي':'هناك نقاط تحتاج مراجعة قبل الإرسال'}</b><p>${passed?'اكتملت عناصر القائمة والحقول الأساسية التي يفحصها النظام. هذا لا يثبت صحة المستندات ولا يعني ضمان القبول.':'راجع النقاط التالية:'}</p>${issues.length?'<ul>'+issues.map(x=>'<li>'+cmdEsc(x)+'</li>').join('')+'</ul>':''}<p class="app-hint">الفحص آلي محدود بالحقول والعلامات التي أدخلتها؛ لا يفتح بوابة المنحة ولا يقرأ ملفاتك المرفقة ولا يتحقق من صحة المعلومات الخارجية.</p></div>`;
}
function appExportWorkspace(){
 const id=appCurrentId();if(!id){toast('اختر المنحة أولاً');return;}
 const op=getOpportunities().find(o=>String(o.id)===id),d=appCollect();
 const payload={platform:'Minhati AI',exportedAt:new Date().toISOString(),opportunity:op||{id},application:d};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Minhati-Application-'+String(id).replace(/[^a-zA-Z0-9_-]/g,'_')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function appRefreshOptions(){
 const el=$('appWorkspaceOpp');if(!el)return;
 const old=el.value,opps=getOpportunities();
 el.innerHTML='<option value="">اختر من الفرص المحفوظة</option>'+cmdOpportunityOptions();
 if(opps.some(o=>String(o.id)===old))el.value=old;
 else if(opps.length===1)el.value=String(opps[0].id);
 if(el.value!==old)appLoadWorkspace();else appUpdateMetrics();
}
function commandRefresh(){
 const opps=getOpportunities(), tasks=cmdStore(CMD_TASK_KEY), open=tasks.filter(t=>!t.done).length;
 const docSum=typeof getActiveDocsTrackSummary==='function'?getActiveDocsTrackSummary():{pct:0};
 if($('cmdOppCount'))$('cmdOppCount').textContent=opps.length;
 if($('cmdDocCount'))$('cmdDocCount').textContent=docSum.pct+'%';
 if($('cmdTaskCount'))$('cmdTaskCount').textContent=open;
 if($('cmdMatchCount')&&$('cmdMatches')){const scores=opps.map(o=>Number(o.matchScore)).filter(Number.isFinite);$('cmdMatchCount').textContent=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length)+'%':'—';}
 ['cmdTaskOpp','cmdVerifyOpp'].forEach(id=>{if($(id)){const old=$(id).value;$(id).innerHTML='<option value="">اختر فرصة</option>'+cmdOpportunityOptions();if(opps.some(o=>String(o.id)===old))$(id).value=old;}});
 commandLoadVerification();
 if($('cmdComparePick'))$('cmdComparePick').innerHTML=opps.length?opps.map(o=>`<label><input type="checkbox" value="${cmdEsc(o.id)}" class="cmd-compare-check"> ${cmdEsc(o.name||'فرصة بلا اسم')}</label>`).join(''):'<div class="empty">لا توجد فرص محفوظة بعد.</div>';
 appRefreshOptions();
 if(!appCurrentId())appChecklistRender();
 commandRenderTasks();commandRenderDocs();commandRenderUniversities();commandRenderNotes();commandRenderProgress();
 if($('cmdOfflineStatus'))$('cmdOfflineStatus').textContent=navigator.onLine?'أنت متصل بالإنترنت.':'أنت غير متصل. تتطلب ميزات البحث والذكاء الاصطناعي الاتصال بالإنترنت.';
 if($('cmdHealth'))$('cmdHealth').textContent=`تم تحميل ${opps.length} فرصة و${tasks.length} مهمة.`;
}
function commandProfile(){return get('minhati_profile_v3',{} )||{};}
function commandScore(o,p){let score=0, checks=0, details=[];const add=(label,ok,weight)=>{checks+=weight;if(ok){score+=weight;details.push('مطابق: '+label)}else details.push('؟ '+label)};
 const nat=(o.nationality||'').toLowerCase();add('الجنسية/الإقامة',!nat||/مفتوح|جميع|كل الجنسيات|international|any nationality/.test(nat)||nat.includes((p.nationality||'').toLowerCase()),2);
 const deg=(o.degree||'').toLowerCase(), lvl=(p.level||'').toLowerCase();add('الدرجة الدراسية',!deg||deg.includes(lvl)||/بكالوريوس|undergraduate|bachelor/.test(deg)&&/بكالوريوس/.test(lvl),2);
 const nums=(deg.match(/\d{2,3}(?:\.\d+)?/g)||[]).map(Number).filter(n=>n<=100);const grade=Number(p.grade);add('المعدل الأكاديمي',!nums.length||!Number.isFinite(grade)||grade>=Math.min(...nums),3);
 const lang=(o.language||'').toLowerCase();add('اختبار اللغة',!lang||/لا يطلب|غير مطلوب|بدون|لا يشترط|not required|no ielts/.test(lang)||(/ielts|toefl/.test(lang)&&/لا أملك/.test(p.test||''))?false:true,1);
 add('الموعد النهائي',!!o.deadline&&new Date(o.deadline+'T23:59:00')>=new Date(),2);
 return {score:Math.round(score/checks*100),details};}
function commandMatchAll(){const a=getOpportunities(),p=commandProfile();if(!a.length){$('cmdMatches').innerHTML='<div class="empty">أضف فرصاً أولاً من متابعة الفرص.</div>';return;}const scored=a.map(o=>({...o,...commandScore(o,p)})).sort((x,y)=>y.score-x.score);scored.forEach(x=>{const orig=a.find(o=>o.id===x.id);if(orig)orig.matchScore=x.score;});try{saveOpportunities(a)}catch(e){console.warn(e)}$('cmdMatches').innerHTML=scored.map(o=>`<div class="source"><div style="flex:1"><b>${cmdEsc(o.name)}</b><div class="hint">توافق مبدئي: <b>${o.score}%</b> · ${cmdEsc(o.provider||'الجهة غير محددة')}</div><div class="hint">${o.details.map(cmdEsc).join(' · ')}</div></div><button class="light" onclick="editOpportunity(${jsArg(o.id)});showPage('opportunities')">مراجعة</button></div>`).join('');commandRefresh();}
function commandCompare(){const ids=[...document.querySelectorAll('.cmd-compare-check:checked')].map(x=>x.value),a=getOpportunities().filter(o=>ids.includes(String(o.id)));if(a.length<2){toast('اختر فرصتين على الأقل للمقارنة');return;}const rows=[['الجهة',o=>o.provider],['النوع',o=>o.kind],['الموعد النهائي',o=>o.deadline],['الوقت',o=>o.deadlineTime],['التمويل/الشروط',o=>o.degree],['اللغة',o=>o.language],['الأهلية',o=>o.eligible],['التوافق المبدئي',o=>o.matchScore==null?'لم يحسب':o.matchScore+'%'],['الرابط',o=>o.url]];$('cmdCompareResult').innerHTML='<div class="table-wrap"><table><thead><tr><th>المعيار</th>'+a.map(o=>`<th>${cmdEsc(o.name)}</th>`).join('')+'</tr></thead><tbody>'+rows.map(([k,f])=>'<tr><th>'+k+'</th>'+a.map(o=>'<td>'+cmdEsc(f(o)||'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
function commandAddTask(){
 const id=$('cmdTaskOpp')?.value||'',text=$('cmdTaskText')?.value.trim();
 if(!text){toast('اكتب وصف المهمة أولاً');return;}
 const date=$('cmdTaskDate')?.value||'',category=$('cmdTaskCategory')?.value||'application',priority=$('cmdTaskPriority')?.value||'medium';
 const a=cmdStore(CMD_TASK_KEY);
 a.unshift({id:'task_'+Date.now(),oppId:id||null,text,done:false,createdAt:new Date().toISOString(),dueDate:date,category,priority});
 try{put(CMD_TASK_KEY,a);$('cmdTaskText').value='';if($('cmdTaskDate'))$('cmdTaskDate').value='';commandRefresh();toast('تمت إضافة المهمة إلى خطتك');}catch(e){toast(e.message)}
}
function commandToggleTask(id,done){const a=cmdStore(CMD_TASK_KEY);const t=a.find(x=>x.id===id);if(t)t.done=!!done;try{put(CMD_TASK_KEY,a);commandRefresh()}catch(e){toast(e.message)}}
function commandDeleteTask(id){const a=cmdStore(CMD_TASK_KEY).filter(x=>x.id!==id);try{put(CMD_TASK_KEY,a);commandRefresh()}catch(e){toast(e.message)}}
function commandRenderTasks(){
 const el=$('cmdTasks');if(!el)return;
 const opps=getOpportunities(),a=cmdStore(CMD_TASK_KEY);
 const categoryLabels={research:'بحث واستكشاف',writing:'كتابة وتجهيز',application:'تقديم ومتابعة'};
 const priorityLabels={high:'أولوية عالية',medium:'متوسطة',low:'منخفضة'};
 const today=new Date();today.setHours(0,0,0,0);
 const monday=new Date(today);monday.setDate(today.getDate()-((today.getDay()+6)%7));
 const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const weekTasks=a.filter(t=>t.dueDate&&t.dueDate>=iso(monday)&&t.dueDate<=iso(sunday));
 const rank={high:0,medium:1,low:2};const top=a.filter(t=>!t.done).sort((x,y)=>(rank[x.priority||'medium']??1)-(rank[y.priority||'medium']??1)||String(x.dueDate||'9999').localeCompare(String(y.dueDate||'9999'))).slice(0,3);
 const focus=$('cmdWeeklyFocus');
 if(focus){
  const days=Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i);const key=iso(d),items=weekTasks.filter(t=>t.dueDate===key);return '<div class="cmd-week-day"><b>'+['الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'][i]+' <small>'+key.slice(5)+'</small></b>'+(items.length?items.map(t=>'<div class="cmd-week-item '+(t.done?'is-done':'')+'">'+cmdEsc(t.text)+'</div>').join(''):'<span class="muted">لا توجد مهام</span>')+'</div>'}).join('');
  focus.innerHTML='<div class="cmd-week-summary"><span>مهام هذا الأسبوع: <b>'+weekTasks.length+'</b></span><span>المكتمل: <b>'+weekTasks.filter(t=>t.done).length+'</b></span></div><div class="cmd-week-grid">'+days+'</div><h5>أهم 3 أولويات قادمة</h5>'+(top.length?'<ol class="cmd-top-three">'+top.map(t=>'<li><b>'+cmdEsc(t.text)+'</b><small>'+cmdEsc(categoryLabels[t.category]||'مهمة')+' · '+cmdEsc(priorityLabels[t.priority]||'متوسطة')+(t.dueDate?' · '+cmdEsc(t.dueDate):' · دون موعد')+'</small></li>').join('')+'</ol>':'<div class="empty">أضف مهامك لتظهر أولوياتك هنا.</div>');
 }
 el.innerHTML=a.length?a.map(t=>{const o=opps.find(x=>String(x.id)===String(t.oppId));return '<div class="source"><label style="flex:1"><input type="checkbox" '+(t.done?'checked':'')+' onchange="commandToggleTask('+jsArg(t.id)+',this.checked)"> <span style="'+(t.done?'text-decoration:line-through;opacity:.65':'')+'">'+cmdEsc(t.text)+'</span><small class="muted"> · '+cmdEsc(o?.name||'مهمة عامة')+(t.dueDate?' · '+cmdEsc(t.dueDate):'')+' · '+cmdEsc(categoryLabels[t.category]||'مهمة')+'</small></label><button class="danger-btn" onclick="commandDeleteTask('+jsArg(t.id)+')">حذف</button></div>'}).join(''):'<div class="empty">لا توجد مهام بعد.</div>';
}
function getActiveDocsTrackSummary() {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const track = typeof getDocsTrack === 'function' ? getDocsTrack() : 'bachelor';
  const cfg = (typeof DOCS_TRACK_CONFIG !== 'undefined' && DOCS_TRACK_CONFIG[track]) ? DOCS_TRACK_CONFIG[track] : null;
  if (!cfg) {
    const doneIdx = Array.isArray(get('minhati_docs', [])) ? get('minhati_docs', []) : [];
    const items = (typeof docsList !== 'undefined' ? docsList : []).map((t, i) => ({ title: t, done: doneIdx.includes(i) }));
    const doneCount = items.filter(x => x.done).length;
    return { trackLabel: isEn ? 'Documents' : 'المستندات', items, doneCount, totalCount: items.length, pct: items.length ? Math.round((doneCount / items.length) * 100) : 0 };
  }
  const doneIdx = Array.isArray(get(cfg.storeKey, [])) ? get(cfg.storeKey, []) : [];
  const custom = Array.isArray(get(cfg.customKey, [])) ? get(cfg.customKey, []) : [];
  const items = [
    ...cfg.items.map((item, idx) => ({ title: isEn ? item.en : item.ar, done: doneIdx.includes(idx) })),
    ...custom.map(item => ({ title: item.title, done: !!item.done }))
  ];
  const doneCount = items.filter(x => x.done).length;
  const totalCount = items.length;
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
  return { trackLabel: isEn ? cfg.labelEn : cfg.labelAr, items, doneCount, totalCount, pct };
}
function commandRenderDocs(){
  const el=$('cmdDocsReview');if(!el)return;
  const s=getActiveDocsTrackSummary();
  if($('cmdDocCount'))$('cmdDocCount').textContent=s.pct+'%';
  el.innerHTML=`<div class="cmd-docs-track-badge">${cmdEsc(s.trackLabel)}</div><div class="progress-track"><div style="width:${s.pct}%"></div></div><b>${s.doneCount} من ${s.totalCount} عناصر مكتملة (${s.pct}%)</b><ul>${s.items.map(d=>`<li class="${d.done?'is-done':''}"><span>${cmdEsc(d.title)}</span><span class="doc-status-mark">${d.done?'✓':'○'}</span></li>`).join('')}</ul>`;
}
function commandLoadVerification(){
 const id=$('cmdVerifyOpp')?.value||'';
 const record=cmdStore(CMD_VERIFY_KEY).find(x=>String(x.oppId)===String(id));
 document.querySelectorAll('[data-verify]').forEach(x=>x.checked=!!record?.checks?.[x.dataset.verify]);
 document.querySelectorAll('[data-preflight]').forEach(x=>x.value=record?.preflight?.[x.dataset.preflight]||'unknown');
 if($('cmdVerifyUrl'))$('cmdVerifyUrl').value=record?.url||'';
 if($('cmdVerifyEvidence'))$('cmdVerifyEvidence').value=record?.evidence||'';
 if($('cmdVerifyStatus'))$('cmdVerifyStatus').textContent=record?'تم تحميل آخر تقييم محفوظ لهذه الفرصة.':'لا يوجد تقييم محفوظ لهذه الفرصة بعد.';
}
function commandSaveVerification(){
 const id=$('cmdVerifyOpp').value,o=getOpportunities().find(x=>String(x.id)===id);
 if(!o){toast('اختر فرصة');return;}
 const checks={};document.querySelectorAll('[data-verify]').forEach(x=>checks[x.dataset.verify]=x.checked);
 const preflight={};document.querySelectorAll('[data-preflight]').forEach(x=>preflight[x.dataset.preflight]=x.value||'unknown');
 const evidence=$('cmdVerifyEvidence')?.value.trim()||'';
 const all=cmdStore(CMD_VERIFY_KEY).filter(x=>x.oppId!==id);
 all.push({oppId:id,url:safeUrl($('cmdVerifyUrl').value.trim()),checks,preflight,evidence,updatedAt:new Date().toISOString()});
 try{
  put(CMD_VERIFY_KEY,all);
  const values=Object.values(preflight),confirmed=values.filter(x=>x==='confirmed').length,notMet=values.filter(x=>x==='not_met').length,unknown=values.length-confirmed-notMet;
  $('cmdVerifyStatus').textContent='تم حفظ التقييم اليدوي: '+confirmed+' مؤكدة، '+notMet+' غير مستوفاة، '+unknown+' تحتاج تحققاً. هذا ليس قرار أهلية آلياً.';
  toast('تم حفظ التحقق');
 }catch(e){toast(e.message)}
}
function commandAddUni(){const name=$('cmdUniName').value.trim(),country=$('cmdUniCountry').value.trim();if(!name||!country){toast('أدخل اسم الجامعة والدولة');return;}const url=safeUrl($('cmdUniUrl').value.trim());const a=cmdStore(CMD_UNI_KEY);a.unshift({id:'uni_'+Date.now(),name,country,details:$('cmdUniDetails').value.trim(),url});try{put(CMD_UNI_KEY,a);['cmdUniName','cmdUniCountry','cmdUniDetails','cmdUniUrl'].forEach(id=>$(id).value='');commandRenderUniversities();toast('تم حفظ الجامعة')}catch(e){toast(e.message)}}
function commandRenderUniversities(){const el=$('cmdUniList');if(!el)return;const a=cmdStore(CMD_UNI_KEY);el.innerHTML=a.length?a.map(x=>`<div class="source"><div><b>${cmdEsc(x.name)}</b> · ${cmdEsc(x.country)}<div class="hint">${cmdEsc(x.details)}</div>${x.url?`<a href="${cmdEsc(x.url)}" target="_blank" rel="noopener">الموقع الرسمي</a>`:''}</div><button class="danger-btn" onclick="commandDeleteUni(${jsArg(x.id)})">حذف</button></div>`).join(''):'<div class="empty">لم تضف جامعات بعد.</div>'}
function commandDeleteUni(id){try{put(CMD_UNI_KEY,cmdStore(CMD_UNI_KEY).filter(x=>x.id!==id));commandRenderUniversities()}catch(e){toast(e.message)}}
function commandBuildPlan(){const p=commandProfile(),docs=get('minhati_docs',[]),opps=getOpportunities(),tasks=cmdStore(CMD_TASK_KEY);const gaps=[];if(!p.grade)gaps.push('أدخل معدلك الأكاديمي وتأكد من مطابقته للشهادة.');if(!p.english||/غير محدد/.test(p.english))gaps.push('حدد مستوى اللغة وخطة إثباتها.');if(!p.major1)gaps.push('حدد تخصصك الأساسي والتخصصات البديلة.');if(docs.length<docsList.length)gaps.push(`أكمل قائمة المستندات: تبقى ${docsList.length-docs.length} عناصر.`);if(!opps.length)gaps.push('أضف فرصاً مناسبة إلى متابعة الفرص.');if(tasks.some(t=>!t.done))gaps.push(`أنجز ${tasks.filter(t=>!t.done).length} مهمة مفتوحة.`);if(!gaps.length)gaps.push('ملفك الأساسي مكتمل حسب الحقول المتاحة؛ راجع كل منحة على مصدرها الرسمي وخصص مستنداتك لها.');$('cmdPlan').innerHTML='<b>خطة العمل المقترحة</b><ol>'+gaps.map(x=>'<li>'+cmdEsc(x)+'</li>').join('')+'</ol><small>التوصيات إرشادية وتعتمد على البيانات التي أدخلتها.</small>';}
function commandAskAssistant(){const p=commandProfile(),opps=getOpportunities(),tasks=cmdStore(CMD_TASK_KEY).filter(t=>!t.done);const context=`راجع ملفي الأكاديمي وفرصي المحفوظة ومهامي المفتوحة، ثم حدد أهم 3 أولويات عملية. ملفي: ${JSON.stringify(p)}. الفرص: ${JSON.stringify(opps.map(o=>({name:o.name,deadline:o.deadline,status:o.status,eligible:o.eligible})))}. المهام المفتوحة: ${JSON.stringify(tasks.map(t=>t.text))}. لا تفترض معلومات غير موجودة.`;showPage('assistant');const box=$('chatInput')||$('assistantInput')||$('userMessage');if(box){box.value=context;box.focus();toast('تم تجهيز سياق ملفك؛ أرسل الرسالة للمساعد.')}else toast('افتح المساعد وأدخل سؤالك؛ لم يتم إرسال أي شيء تلقائياً.');}
function commandRenderProgress(){
  const el=$('cmdProgress');if(!el)return;
  const a=getOpportunities(),tasks=cmdStore(CMD_TASK_KEY),done=tasks.filter(t=>t.done).length;
  const soon=a.filter(o=>o.deadline&&new Date(o.deadline+'T23:59:00')>=new Date()).sort((x,y)=>x.deadline.localeCompare(y.deadline)).slice(0,5);
  el.innerHTML=`<p>إنجاز المهام: <b>${done}/${tasks.length}</b></p><div class="progress-track"><div style="width:${tasks.length?done/tasks.length*100:0}%"></div></div><h4>أقرب المواعيد المسجلة</h4>${soon.length?`<ul>${soon.map(o=>`<li><span>${cmdEsc(o.name)}</span><span class="deadline-date-pill">${cmdEsc(o.deadline)}</span></li>`).join('')}</ul>`:'<p class="muted">لا توجد مواعيد مستقبلية مسجلة.</p>'}`;
}
function commandExportCalendar(){const a=getOpportunities().filter(o=>o.deadline);if(!a.length){toast('لا توجد مواعيد محفوظة لتصديرها');return;}const fmt=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Minhati AI//Scholarship Calendar//AR'];a.forEach(o=>{const dt=fmt(o.deadline+'T'+(o.deadlineTime||'23:59')+':00');lines.push('BEGIN:VEVENT','UID:'+String(o.id).replace(/[^a-zA-Z0-9_-]/g,'')+'@minhati-ai','DTSTAMP:'+fmt(new Date().toISOString()),'DTSTART:'+dt,'SUMMARY:'+String('موعد نهائي: '+o.name).replace(/[\\,;]/g,'\\$&').replace(/\n/g,'\\n'),'DESCRIPTION:'+String(o.provider||'موعد تقديم من منحتي AI').replace(/[\\,;]/g,'\\$&'),'END:VEVENT')});lines.push('END:VCALENDAR');const blob=new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='Minhati-AI-Deadlines.ics';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function commandSaveNote(){const value=$('cmdCommunityNote').value.trim();if(!value)return;const a=cmdStore(CMD_NOTE_KEY);a.unshift({id:'note_'+Date.now(),value,at:new Date().toISOString()});try{put(CMD_NOTE_KEY,a);$('cmdCommunityNote').value='';commandRenderNotes();toast('تم حفظ الملاحظة')}catch(e){toast(e.message)}}
function commandRenderNotes(){const el=$('cmdCommunityList');if(!el)return;const a=cmdStore(CMD_NOTE_KEY);el.innerHTML=a.length?a.slice(0,20).map(n=>`<div class="source"><span>${cmdEsc(n.value)}</span><button class="danger-btn" onclick="commandDeleteNote(${jsArg(n.id)})">حذف</button></div>`).join(''):'<div class="empty">لا توجد ملاحظات محفوظة.</div>'}
function commandDeleteNote(id){try{put(CMD_NOTE_KEY,cmdStore(CMD_NOTE_KEY).filter(n=>n.id!==id));commandRenderNotes()}catch(e){toast(e.message)}}
async function commandEnableNotifications(){if(!('Notification'in window)){$('cmdNotifyStatus').textContent='هذا المتصفح لا يدعم إشعارات الويب.';return;}try{const p=await Notification.requestPermission();$('cmdNotifyStatus').textContent=p==='granted'?'تم السماح بالإشعارات أثناء عمل الصفحة.':'لم يتم منح إذن الإشعارات.';if(p==='granted')new Notification('منحتي AI',{body:'تم تفعيل إذن الإشعارات. تذكيرات الخلفية تحتاج إعداداً إضافياً.'});}catch(e){$('cmdNotifyStatus').textContent='تعذر طلب الإذن: '+e.message}}


/* ---------- Professional Email Studio ---------- */
async function generateProfessionalEmail() {
  const $v = id => ($(id)?.value || '').trim();
  const type = $v('proEmailType');
  const language = $v('proEmailLanguage') || 'en';
  const recipient = $v('proEmailRecipient');
  const sender = $v('proEmailSender');
  const program = $v('proEmailProgram');
  const deadline = $v('proEmailDeadline');
  const context = $v('proEmailContext');
  const request = $v('proEmailRequest');
  const attachments = $v('proEmailAttachments');
  const status = $('proEmailStatus');
  const result = $('proEmailResult');
  const btn = $('proEmailGenerate');
  const labels = {
    eligibility:'استفسار عن شرط أو أهلية منحة',
    recommendation:'طلب خطاب توصية',
    followup:'متابعة طلب تقديم',
    clarification:'طلب توضيح من مكتب القبول',
    thanks:'رسالة شكر بعد مقابلة',
    other:'رسالة مهنية أخرى'
  };
  if (!recipient || !sender || !program || !request) {
    toast('أكمل اسم المستلم واسمك والبرنامج والطلب المحدد أولاً.');
    return;
  }
  const data = {type:labels[type] || labels.other, recipient, sender, program, deadline, context, request, attachments};
  btn.disabled = true;
  status.textContent = 'جارٍ إعداد مسودة مهنية من المعلومات التي أدخلتها...';
  result.innerHTML = '<div class="notice info">جارٍ كتابة المسودة ومراجعة اكتمال عناصرها...</div>';
  const lang = language === 'en' ? 'English' : 'Arabic';
  const prompt = `اكتب مسودة بريد إلكتروني مهني باللغة ${lang} اعتماداً حصراً على البيانات التالية:
${JSON.stringify(data)}
يجب أن تتضمن النتيجة بالترتيب:
1. Subject / الموضوع: سطر واضح ومحدد، لا تستخدم كلمة عاجل بلا سبب.
2. Greeting / التحية المناسبة للمستلم.
3. Body / متن مختصر بفقرات قصيرة: عرّف بالمرسل وسبب التواصل والطلب في أول جملتين، ثم أضف فقط التفاصيل اللازمة والموعد أو رقم الطلب إن وُجد.
4. Closing / خاتمة مهذبة وشكر.
5. Signature / توقيع باسم المرسل فقط، ولا تخترع بريداً أو هاتفاً أو رابطاً.
قواعد خاصة:
- لا تخترع أسماء أو أرقام طلبات أو تواريخ أو روابط أو مرفقات أو وقائع.
- إذا كانت معلومة ضرورية غير متاحة، لا تملأها بالتخمين؛ ضع في نهاية المسودة قائمة قصيرة بعنوان "معلومات يجب استكمالها قبل الإرسال".
- إذا كان النوع طلب توصية، اطلبها باحترام واترك للموصي مساحة سهلة للاعتذار، واذكر فقط المواد/المرفقات المدخلة. لا تدّعِ أن الموصي وافق أو يعرف إنجازات غير مذكورة. أضف تذكيراً منفصلاً للمستخدم أن يرسل السيرة الذاتية ورابط البرنامج والموعد وطريقة الإرسال، وأن يرسل تذكيراً مهذباً قبل الموعد بأسبوع إذا لزم.
- إذا كانت متابعة، أشر إلى التواصل السابق فقط إذا ورد في البيانات.
- إذا كانت رسالة شكر، لا تخترع تفاصيل المقابلة.
- أخرج مسودة جاهزة للمراجعة، لا ترسل الرسالة ولا تدّعِ إرسالها.`;
  try {
    const answer = await aiCall([
      {role:'system',content:'أنت مساعد كتابة مراسلات مهنية. الدقة والاختصار واللباقة أهم من الزخرفة. لا تختلق أي معلومة.'},
      {role:'user',content:prompt}
    ],0.25);
    if (!answer || !String(answer).trim()) throw new Error('لم تصل مسودة صالحة.');
    result.innerHTML = '<div class="professional-email-preview">' + renderAiMarkdown(answer) + '</div><div class="toolbar"><button class="light" type="button" data-click="copyProfessionalEmail">نسخ المسودة</button></div>';
    window.minhatiProfessionalEmailDraft = String(answer);
    status.textContent = 'اكتملت المسودة. راجع الاسم والموعد والمرفقات قبل إرسالها يدوياً.';
  } catch (error) {
    result.innerHTML = '<div class="notice danger">' + esc(error.message || 'تعذر إنشاء المسودة.') + '</div>';
    status.textContent = 'تعذر إنشاء المسودة. تحقق من الاتصال ثم أعد المحاولة.';
    toast(status.textContent);
  } finally {
    btn.disabled = false;
  }
}
function copyProfessionalEmail() {
  const draft = String(window.minhatiProfessionalEmailDraft || '');
  if (!draft) { toast('أنشئ المسودة أولاً.'); return; }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(draft).then(() => toast('تم نسخ المسودة')).catch(() => toast('تعذر النسخ؛ حدّد النص وانسخه يدوياً.'));
  else toast('حدّد نص المسودة وانسخه يدوياً.');
}
function clearProfessionalEmail() {
  ['proEmailRecipient','proEmailSender','proEmailProgram','proEmailDeadline','proEmailContext','proEmailRequest','proEmailAttachments'].forEach(id => { if ($(id)) $(id).value=''; });
  if ($('proEmailResult')) $('proEmailResult').innerHTML='';
  if ($('proEmailStatus')) $('proEmailStatus').textContent='المسودة للمراجعة فقط؛ لن تُرسل تلقائياً.';
  window.minhatiProfessionalEmailDraft='';
}

/* ---------- App Initialization ---------- */
function restoreNewTools() {
  for (const [kind, id] of [['interview', 'intOutput'], ['presentation', 'presOutput']]) {
    const saved = get('minhati_tool_' + kind + '_v1', null);
    if (saved?.value && $(id)) { $(id).value = saved.value; const preview = $(id + 'Preview'); if (preview) preview.innerHTML = renderAiMarkdown(saved.value); }
  }
}

/* ---------- Minhati Navigator: unified view over existing local data ---------- */
function renderJourney() {
  const root = $('journey');
  if (!root) return;
  const opps = getOpportunities();
  const docSum = getActiveDocsTrackSummary();
  const remainingDocs = Math.max(0, docSum.totalCount - docSum.doneCount);
  const tasks = cmdStore(CMD_TASK_KEY);
  const workspaces = appStore();
  const pending = tasks.filter(t => !t.done);
  const doneTasks = tasks.length - pending.length;
  const dated = opps
    .filter(o => o.deadline && /^\d{4}-\d{2}-\d{2}$/.test(o.deadline) && !['Submitted', 'Result Out'].includes(o.status) && o.eligible !== 'no')
    .map(o => ({ o, d: calcOppDates(o) }))
    .sort((a, b) => opportunityDeadlineTimestamp(a.o) - opportunityDeadlineTimestamp(b.o));

  const statIco = (a) => a === 'gold' ? '#ico-list-checks' : a === 'teal' ? '#ico-folder-check' : a === 'coral' ? '#ico-clock' : '#ico-bookmark';
  const stat = (value, label, sub, accent) =>
    `<div class="journey-stat"><span class="journey-stat-icon ${accent}"><svg aria-hidden="true" class="icon"><use href="${statIco(accent)}"></use></svg></span><div><b>${value}</b><span>${label}</span><small>${sub}</small></div></div>`;

  if ($('journeyStats')) {
    $('journeyStats').innerHTML =
      stat(opps.length, 'فرصة محفوظة', 'في مسار المتابعة', 'purple') +
      stat(`${docSum.doneCount}/${docSum.totalCount}`, 'مستندات مجهزة', `جاهزية ${docSum.pct}%`, 'teal') +
      stat(pending.length, 'مهمة متبقية', `${doneTasks} مهمة مكتملة`, 'gold') +
      stat(dated.length, 'موعد قادم', 'فرص بتاريخ مسجل', 'coral');
  }

  const appEl = $('journeyApplications');
  if (appEl) {
    if (!opps.length) {
      appEl.innerHTML = '<div class="journey-empty">لم تحفظ فرصًا بعد. ابدأ بإضافة منحة من قسم متابعة الفرص، وستظهر هنا تلقائيًا.</div>';
    } else {
      const stageNames = {
        not_started: 'لم يبدأ', preparing: 'قيد التجهيز', writing: 'كتابة الإجابات',
        review: 'المراجعة النهائية', ready: 'جاهز للمراجعة', submitted: 'تم الإرسال',
        interview: 'مقابلة', accepted: 'قبول', rejected: 'لم يتم القبول', withdrawn: 'انسحاب'
      };
      appEl.innerHTML = opps.slice(0, 8).map(o => {
        const w = workspaces[String(o.id)] || {};
        const checks = w.checks || {};
        const n = APP_CHECK_ITEMS.filter(([k]) => checks[k]).length;
        const percent = Math.round(n / APP_CHECK_ITEMS.length * 100);
        const stage = w.stage || 'not_started';
        return `<div class="journey-app-row">
          <div class="journey-app-info"><b>${cmdEsc(o.name)}</b><small>${cmdEsc(o.provider || 'جهة غير محددة')} · ${cmdEsc(stageNames[stage] || 'قيد المتابعة')}</small></div>
          <div class="journey-app-progress"><div class="journey-progress-track"><i style="width:${percent}%"></i></div><small>${percent}% · ${n}/${APP_CHECK_ITEMS.length}</small></div>
          <button type="button" onclick="showPage('command');setTimeout(()=>{if($('appWorkspaceOpp')){$('appWorkspaceOpp').value=${jsArg(o.id)};appLoadWorkspace();}},80)">متابعة</button>
        </div>`;
      }).join('');
    }
  }

  const actions = [];
  pending.slice(0, 3).forEach(t => {
    const o = opps.find(x => String(x.id) === String(t.oppId));
    actions.push({ title: t.text, sub: o?.name || 'مهمة عامة', label: 'مهمة', page: 'command' });
  });
  const incomplete = opps.filter(o => !workspaces[String(o.id)] || APP_CHECK_ITEMS.some(([k]) => !workspaces[String(o.id)]?.checks?.[k]));
  if (incomplete.length) {
    actions.push({ title: `استكمل ملف التقديم: ${incomplete[0].name}`, sub: 'بعض بنود قائمة التقديم لم تُحدَّد بعد', label: 'تجهيز', page: 'command' });
  }
  if (remainingDocs > 0) {
    actions.push({ title: `جهّز ${remainingDocs} مستندات متبقية`, sub: `ضمن ${docSum.trackLabel}`, label: 'مستندات', page: 'documents' });
  }
  if (!opps.length) {
    actions.push({ title: 'أضف أول فرصة دراسية تهمك', sub: 'سيبدأ Navigator بترتيب رحلتك بعدها', label: 'ابدأ', page: 'opportunities' });
  }
  if ($('journeyActionsList')) {
    $('journeyActionsList').innerHTML = actions.length
      ? actions.slice(0, 5).map(a => `<button type="button" class="journey-action-row" onclick="showPage('${a.page}')"><span class="journey-action-dot"></span><span><b>${cmdEsc(a.title)}</b><small>${cmdEsc(a.sub)}</small></span><em>${a.label}</em></button>`).join('')
      : '<div class="journey-empty">ممتاز! لا توجد مهام عاجلة متبقية حالياً.</div>';
  }

  const dlEl = $('journeyDeadlines');
  if (dlEl) {
    dlEl.innerHTML = dated.length
      ? dated.slice(0, 5).map(({ o, d }) => {
          const dt = new Date(o.deadline + 'T00:00:00');
          const day = Number.isNaN(dt.getTime()) ? '--' : String(dt.getDate()).padStart(2, '0');
          const month = Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('ar', { month: 'short' });
          const daysText = d.days === null ? 'موعد مسجل' : d.days < 0 ? `انتهى منذ ${Math.abs(d.days)} يوم` : d.days === 0 ? 'آخر يوم للتقديم' : `متبقي ${d.days} يوم`;
          return `<div class="journey-deadline"><div class="journey-date"><b>${day}</b><small>${cmdEsc(month)}</small></div><div><b>${cmdEsc(o.name)}</b><small>${cmdEsc(o.deadline)} · ${cmdEsc(daysText)}</small></div></div>`;
        }).join('')
      : '<div class="journey-empty">لا توجد مواعيد قادمة مسجلة حالياً.</div>';
  }
}

/* ---------- Minhati Account & Automatic Cloud Sync ---------- */
const MINHATI_AUTH_TOKEN_KEY = 'minhati_auth_token_v1';
const MINHATI_CACHED_USER_KEY = 'minhati_account_user_v1';
const MINHATI_CLOUD_KEYS = {
  profile: 'minhati_profile_v3',
  formState: 'minhati_form_state_v1',
  sources: 'minhati_sources',
  saved: 'minhati_saved',
  docs: 'minhati_docs',
  docsMaster: 'minhati_docs_master_v1',
  docsJob: 'minhati_docs_job_v1',
  customDocs: 'minhati_custom_docs_v1',
  customDocsMaster: 'minhati_custom_docs_master_v1',
  customDocsJob: 'minhati_custom_docs_job_v1',
  docsTrack: 'minhati_docs_track_v1',
  chatHistory: 'minhati_chat_history_v1',
  analysisText: 'minhati_analysis_text_v1',
  opportunities: 'minhati_opportunities_v1',
  checklists: 'minhati_checklists_v1',
  interviewTool: 'minhati_tool_interview_v1',
  presentationTool: 'minhati_tool_presentation_v1',
  interviewSessions: 'minhati_mock_sessions',
  applicationWorkspaces: 'minhati_application_workspaces_v1',
  commandTasks: 'minhati_cmd_tasks_v1',
  commandVerifications: 'minhati_cmd_verify_v1',
  commandUniversities: 'minhati_cmd_universities_v1',
  commandNotes: 'minhati_cmd_notes_v1'
};
const MINHATI_CLOUD_PENDING_KEY = 'minhati_cloud_pending_v1';
const MINHATI_CLOUD_OWNER_KEY = 'minhati_cloud_owner_v1';
const MINHATI_CLOUD_BACKUP_KEY = 'minhati_cloud_pre_restore_backup_v1';
let accountMode = 'login';
let accountUser = null;
let accountCloudRevision = null;
let accountSyncTimer = null;
let accountSyncInFlight = false;
let accountSyncAgain = false;
let accountSyncSuppressed = false;
let accountDirtyFields = new Set();
let accountSyncStarted = false;

function accountToken() {
  try { return localStorage.getItem(MINHATI_AUTH_TOKEN_KEY) || ''; } catch { return ''; }
}
function accountSetToken(token) {
  try {
    if (token) localStorage.setItem(MINHATI_AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(MINHATI_AUTH_TOKEN_KEY);
  } catch { throw new Error('تعذر حفظ جلسة الدخول في هذا المتصفح.'); }
}
function accountCacheUser(user) {
  try {
    if (user?.email && user?.id) {
      localStorage.setItem(MINHATI_CACHED_USER_KEY, JSON.stringify({ id: String(user.id), email: String(user.email) }));
    } else {
      localStorage.removeItem(MINHATI_CACHED_USER_KEY);
    }
  } catch {}
}
function accountReadCachedUser() {
  try {
    const user = JSON.parse(localStorage.getItem(MINHATI_CACHED_USER_KEY) || 'null');
    return user && typeof user.id === 'string' && typeof user.email === 'string' ? user : null;
  } catch { return null; }
}
function accountSetMode(mode) {
  accountMode = mode === 'register' ? 'register' : 'login';
  $('accountLoginTab')?.classList.toggle('active', accountMode === 'login');
  $('accountRegisterTab')?.classList.toggle('active', accountMode === 'register');
  if ($('accountSubmit')) $('accountSubmit').textContent = accountMode === 'register' ? 'إنشاء حساب' : 'تسجيل الدخول';
  if ($('accountPassword')) $('accountPassword').autocomplete = accountMode === 'register' ? 'new-password' : 'current-password';
  if ($('accountPasswordHint')) $('accountPasswordHint').textContent = accountMode === 'register' ? 'كلمة المرور 12 حرفًا على الأقل، وبحد أقصى 128 حرفًا.' : 'أدخل كلمة المرور المرتبطة بحسابك.';
  if ($('accountPasswordConfirmWrap')) $('accountPasswordConfirmWrap').style.display = accountMode === 'register' ? 'block' : 'none';
  if ($('pwStrengthWrap')) $('pwStrengthWrap').classList.toggle('open', accountMode === 'register' && Boolean($('accountPassword')?.value));
  if ($('accountStatus')) $('accountStatus').textContent = '';
}
function accountSetStatus(message, error = false) {
  const el = $('accountStatus'); if (!el) return;
  el.textContent = message;
  el.style.color = error ? 'var(--danger,#b42318)' : '';
}
function accountSetSyncStatus(message, error = false) {
  const el = $('accountSyncStatus');
  if (!el) return;
  // Never expose the internal cloud revision counter in the account UI.
  const cleanMessage = String(message || '').replace(/\\s*[·،-]?\\s*(?:النسخة|revision)\\s*:\\s*\\d+/gi, '').trim();
  el.textContent = cleanMessage;
  el.style.color = error ? 'var(--danger,#b42318)' : '';
}
function accountOpenLoginFromNotice() {
  if (typeof showPage === 'function') showPage('account');
  else if (typeof toast === 'function') toast(currentUiLang === 'en' ? 'Open My Account to sign in or create an account.' : 'افتح قسم حسابي لتسجيل الدخول أو إنشاء حساب.');
}

function accountRequireWorkspaceAccess(area = 'profile') {
  if (accountUser) return true;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const sectionId = area === 'documents' ? 'documents' : 'profile';
  const notice = $(sectionId + 'AuthNotice');
  const title = isEn ? 'This feature requires an account' : 'هذه الميزة تتطلب تسجيل الدخول';
  const description = isEn
    ? 'You can browse Minhati AI for free. Sign in or create a free account to use this feature and save your work.'
    : 'يمكنك تصفّح منحتي AI مجانًا. سجّل الدخول أو أنشئ حسابًا مجانيًا لاستخدام هذه الميزة وحفظ عملك.';
  const action = isEn ? 'Sign in / Create account' : 'تسجيل الدخول / إنشاء حساب';
  if (notice) {
    notice.style.display = 'block';
    notice.setAttribute('role', 'alert');
    notice.setAttribute('aria-live', 'assertive');
    notice.innerHTML = isEn
      ? '<div class="workspace-auth-icon"><svg aria-hidden="true" class="icon"><use href="#ico-lock"></use></svg></div><div class="workspace-auth-copy"><span class="workspace-auth-label">Account required</span><b>' + title + '</b><p>' + description + '</p></div><button type="button" class="workspace-auth-action" onclick="accountOpenLoginFromNotice()">' + action + ' <svg aria-hidden="true" class="icon icon-sm"><use href="#ico-arrow-left"></use></svg></button>'
      : '<div class="workspace-auth-icon"><svg aria-hidden="true" class="icon"><use href="#ico-lock"></use></svg></div><div class="workspace-auth-copy"><span class="workspace-auth-label">ميزة تتطلب حسابًا</span><b>' + title + '</b><p>' + description + '</p></div><button type="button" class="workspace-auth-action" onclick="accountOpenLoginFromNotice()">' + action + ' <svg aria-hidden="true" class="icon icon-sm"><use href="#ico-arrow-left"></use></svg></button>';
    notice.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const toastEl = $('toast');
  if (toastEl) {
    toastEl.innerHTML = '<span class="auth-toast-icon" aria-hidden="true">🔒</span><span class="auth-toast-copy"><b>' + title + '</b><small>' + description + '</small></span><button type="button" class="auth-toast-action" onclick="accountOpenLoginFromNotice()">' + action + '</button><button type="button" class="auth-toast-close" aria-label="' + (isEn ? 'Dismiss' : 'إغلاق') + '" onclick="this.parentElement.style.display=\'none\'">×</button>';
    toastEl.classList.add('auth-required-toast');
    toastEl.style.display = 'flex';
    toastEl.setAttribute('role', 'alert');
    toastEl.setAttribute('aria-live', 'assertive');
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
      toastEl.style.display = 'none';
      toastEl.classList.remove('auth-required-toast');
      toastEl.textContent = '';
    }, 9000);
  } else {
    toast(title + '. ' + description);
  }
  return false;
}

function accountApplyWorkspaceAccess() {
  const signedIn = !!accountUser;
  ['profile', 'documents'].forEach(id => {
    const section = $(id);
    if (!section) return;
    const notice = $(id + 'AuthNotice');
    if (notice) {
      notice.style.display = signedIn ? 'none' : 'block';
      notice.innerHTML = signedIn
        ? ''
        : (typeof currentUiLang !== 'undefined' && currentUiLang === 'en'
          ? '<div class="workspace-auth-icon"><svg aria-hidden="true" class="icon"><use href="#ico-eye"></use></svg></div><div class="workspace-auth-copy"><span class="workspace-auth-label">Preview mode</span><b>Explore this section before creating an account</b><p>Explore this section. Sign in to save your profile, edit documents and sync your progress.</p></div><button type="button" class="workspace-auth-action" data-nav="account">Sign in / Create account <svg aria-hidden="true" class="icon icon-sm"><use href="#ico-arrow-left"></use></svg></button>'
          : '<div class="workspace-auth-icon"><svg aria-hidden="true" class="icon"><use href="#ico-eye"></use></svg></div><div class="workspace-auth-copy"><span class="workspace-auth-label">وضع المعاينة</span><b>تصفّح القسم قبل إنشاء حسابك</b><p>تصفّح الأدوات بحرية. سجّل الدخول لحفظ ملفك وتعديل مستنداتك ومزامنة تقدمك.</p></div><button type="button" class="workspace-auth-action" data-nav="account">تسجيل الدخول / إنشاء حساب <svg aria-hidden="true" class="icon icon-sm"><use href="#ico-arrow-left"></use></svg></button>');
    }
    section.querySelectorAll('input, textarea').forEach(el => {
      if (id === 'profile') {
        el.readOnly = !signedIn;
        el.setAttribute('aria-readonly', signedIn ? 'false' : 'true');
      } else if (el.id === 'customDocInput') {
        el.readOnly = !signedIn;
      }
    });
    section.querySelectorAll('select').forEach(el => { el.disabled = !signedIn && !(id === 'profile' && el.id === 'studyStage'); });
    if (id === 'profile') {
      section.querySelectorAll('[data-click="saveProfile"], [data-click="exportNotesReport"]').forEach(el => { el.disabled = !signedIn; });
    } else {
      const customInput = section.querySelector('#customDocInput');
      if (customInput) {
        customInput.readOnly = !signedIn;
        customInput.setAttribute('aria-readonly', signedIn ? 'false' : 'true');
        customInput.placeholder = signedIn
          ? 'أضف مستنداً خاصاً بك (مثال: شهادة ميلاد، كشف حساب، شهادة خبرة)...'
          : 'سجّل الدخول لإضافة مستنداتك الخاصة';
      }
      section.querySelectorAll('#docs input[type="checkbox"], #docs .doc-del-btn, #docs .doc-studio-btn, .docs-add-bar button').forEach(el => {
        el.disabled = false;
        el.removeAttribute('aria-disabled');
      });
    }
  });
}

function accountClearSignedOutWorkspace() {
  if (accountUser) return;
  // Strict guest privacy: no personal workspace data or backups remain on this device.
  try {
    for (const key of Object.values(MINHATI_CLOUD_KEYS)) localStorage.removeItem(key);
    [
      MINHATI_CLOUD_PENDING_KEY,
      MINHATI_CLOUD_OWNER_KEY,
      MINHATI_CLOUD_BACKUP_KEY,
      'minhati_remembered_email_v1'
    ].forEach(key => localStorage.removeItem(key));
  } catch {}
  accountDirtyFields = new Set();
  accountCloudRevision = null;
  fields.forEach(k => { if ($(k)) $(k).value = ''; });
  if ($('accountEmail')) $('accountEmail').value = '';
  if ($('accountRememberEmail')) $('accountRememberEmail').checked = false;
  if ($('profileSummary')) $('profileSummary').innerHTML = '';
  if ($('customDocInput')) $('customDocInput').value = '';
  try {
    latestResults = [];
    loadProfile(); loadFormState(); loadChecklists();
    restoreChatHistory(); restoreAnalysisResult(); restoreNewTools();
    renderProfile(); renderDocs(); renderSources(); renderSaved();
    renderOpportunityTracker(); renderDashboardDeadlines(); renderStats();
  } catch {}
}
function accountRender() {
  const signedIn = !!accountUser;
  if ($('accountSignedOut')) $('accountSignedOut').style.display = signedIn ? 'none' : '';
  if ($('accountSignedIn')) $('accountSignedIn').style.display = signedIn ? '' : 'none';
  if ($('accountUserEmail')) $('accountUserEmail').textContent = accountUser?.email || '';
  const topAcc = $('topbarAccountBtn');
  if (topAcc) {
    topAcc.innerHTML = signedIn
      ? '<svg aria-hidden="true" class="icon icon-sm"><use href="#ico-check"></use></svg><span>متصل</span>'
      : '<svg aria-hidden="true" class="icon icon-sm"><use href="#ico-log-in"></use></svg><span>حسابي</span>';
    topAcc.title = signedIn ? ('متصل: ' + (accountUser?.email || '')) : 'حسابي والمزامنة السحابية';
  }
  accountApplyWorkspaceAccess();
  if (typeof renderEligibilityProfileGate === 'function') renderEligibilityProfileGate();
}
async function accountApi(path, options = {}) {
  const token = accountToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const response = await fetchWithTimeout(aiSettings().worker + path, { ...options, headers }, 25000);
  const data = await readJsonResponse(response);
  if (!response.ok || data.ok === false) {
    const error = new Error(data.error || 'تعذر تنفيذ طلب الحساب.');
    error.status = response.status;
    error.payload = data;
    throw error;
  }
  return data;
}
function accountFieldForKey(key) {
  for (const [field, localKey] of Object.entries(MINHATI_CLOUD_KEYS)) if (localKey === key) return field;
  return '';
}
function accountReadPendingFields() {
  try {
    const a = JSON.parse(localStorage.getItem(MINHATI_CLOUD_PENDING_KEY) || '[]');
    return Array.isArray(a) ? a.filter(x => Object.prototype.hasOwnProperty.call(MINHATI_CLOUD_KEYS, x)) : [];
  } catch { return []; }
}
function accountPersistPendingFields() {
  try { localStorage.setItem(MINHATI_CLOUD_PENDING_KEY, JSON.stringify([...accountDirtyFields])); } catch {}
}
function accountClearPendingFields() {
  accountDirtyFields.clear();
  try { localStorage.removeItem(MINHATI_CLOUD_PENDING_KEY); } catch {}
}
function accountMarkLocalChange(key) {
  if (accountSyncSuppressed) return;
  const field = accountFieldForKey(key);
  if (!field) return;
  accountDirtyFields.add(field);
  accountPersistPendingFields();
  if (accountUser) accountScheduleSync();
}
function accountScheduleSync(delay = 1400) {
  if (!accountUser || accountSyncSuppressed) return;
  clearTimeout(accountSyncTimer);
  accountSyncTimer = setTimeout(() => {
    accountSyncTimer = null;
    accountRunSync();
  }, delay);
}
function accountCollectLocalData() {
  const data = {};
  for (const [field, key] of Object.entries(MINHATI_CLOUD_KEYS)) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) data[field] = JSON.parse(raw);
    } catch { throw new Error('تعذر قراءة البيانات المحلية (' + key + '). لم يتم رفع أي شيء.'); }
  }
  return data;
}
function accountHasData(data) { return !!data && typeof data === 'object' && Object.keys(data).length > 0; }
function accountStableStringify(value) {
  const normalize = item => {
    if (Array.isArray(item)) return item.map(normalize);
    if (item && typeof item === 'object') {
      const out = {};
      Object.keys(item).sort().forEach(key => { out[key] = normalize(item[key]); });
      return out;
    }
    return item;
  };
  return JSON.stringify(normalize(value));
}
function accountDataSize(data) { return new TextEncoder().encode(JSON.stringify(data)).byteLength; }
function accountSaveLocalBackup(data, owner = '') {
  if (!accountHasData(data)) return;
  try {
    const backup = { savedAt: new Date().toISOString(), previousAccount: owner || null, data };
    localStorage.setItem(MINHATI_CLOUD_BACKUP_KEY, JSON.stringify(backup));
  } catch (e) {
    console.warn('تعذر إنشاء نسخة احتياطية محلية قبل الاسترجاع', e);
  }
}
function accountClearLocalCloudData() {
  accountSyncSuppressed = true;
  try {
    for (const key of Object.values(MINHATI_CLOUD_KEYS)) localStorage.removeItem(key);
  } finally { accountSyncSuppressed = false; }
}
function accountApplyCloudData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('نسخة الحساب السحابية غير صالحة.');
  // Preserve a local recovery snapshot before any cloud restore can replace fields.
  try {
    const currentLocal = accountCollectLocalData();
    if (accountHasData(currentLocal)) accountSaveLocalBackup(currentLocal, accountGetOwner());
  } catch (backupError) {
    console.warn('تعذر إنشاء نسخة استرداد قبل مزامنة السحابة؛ أُوقفت عملية الاستبدال.', backupError);
    throw new Error('تعذر إنشاء نسخة أمان قبل تحديث بياناتك. لم يتم استبدال بيانات الجهاز.');
  }
  accountSyncSuppressed = true;
  try {
    for (const [field, key] of Object.entries(MINHATI_CLOUD_KEYS)) {
      if (Object.prototype.hasOwnProperty.call(data, field)) put(key, data[field]);
      else localStorage.removeItem(key);
    }
  } finally { accountSyncSuppressed = false; }
  // Refresh the current interface from the restored local records.
  loadProfile(); loadFormState(); loadChecklists();
  latestResults = get('minhati_latest_results_v1', []);
  restoreChatHistory(); restoreAnalysisResult(); restoreNewTools();
  renderProfile(); renderDocs(); renderSources(); renderSaved(); renderOpportunityTracker();
  renderDashboardDeadlines(); renderStats(); commandRefresh(); renderJourney();
}
function accountSetOwner(email) {
  try { localStorage.setItem(MINHATI_CLOUD_OWNER_KEY, String(email || '').trim().toLowerCase()); } catch {}
}
function accountGetOwner() {
  try { return (localStorage.getItem(MINHATI_CLOUD_OWNER_KEY) || '').trim().toLowerCase(); } catch { return ''; }
}
async function accountSyncAfterLogin() {
  if (!accountUser || accountSyncStarted) return;
  accountSyncStarted = true;
  const email = String(accountUser.email || '').trim().toLowerCase();
  const previousOwner = accountGetOwner();
  const sameAccount = previousOwner === email;
  try {
    // Never clear the current workspace until the authenticated cloud record
    // has been fetched successfully. Preserve a recovery copy on account switch.
    if (!sameAccount) {
      try {
        const localSnapshot = accountCollectLocalData();
        if (accountHasData(localSnapshot)) accountSaveLocalBackup(localSnapshot, previousOwner || 'unassigned');
      } catch (backupError) {
        throw new Error('تعذر إنشاء نسخة أمان محلية قبل تبديل الحساب؛ لم يتم مسح أي بيانات.');
      }
    } else {
      accountDirtyFields = new Set(accountReadPendingFields());
    }

    // Fetch first. If this fails, keep the existing workspace and owner untouched.
    const cloud = await accountApi('/api/student/data', { method: 'GET' });
    const revision = Number(cloud.revision || 0);
    const cloudData = cloud.data && typeof cloud.data === 'object' && !Array.isArray(cloud.data) ? cloud.data : {};

    if (revision > 0) {
      accountCloudRevision = revision;
      if (sameAccount && accountDirtyFields.size) {
        accountSetSyncStatus('جارٍ دمج التعديلات غير المتزامنة الخاصة بحسابك...');
        await accountRunSync(true);
      } else {
        accountApplyCloudData(cloudData);
        accountDirtyFields = new Set();
        accountClearPendingFields();
        accountCloudRevision = revision;
        accountSetOwner(email);
        accountSetSyncStatus('تم استرجاع بيانات حسابك ومزامنتها بنجاح.');
      }
    } else if (sameAccount && accountDirtyFields.size) {
      accountCloudRevision = 0;
      await accountRunSync(true);
      accountSetOwner(email);
    } else {
      // Only after a successful GET confirms an empty record may a different
      // account receive a clean workspace. The previous account remains in D1.
      if (!sameAccount) {
        accountClearLocalCloudData();
        accountClearPendingFields();
      }
      accountDirtyFields = new Set();
      accountCloudRevision = 0;
      accountSetOwner(email);
      accountSetSyncStatus('حسابك جاهز. ستُحفَظ بياناتك بعد تسجيل الدخول فقط.');
      loadProfile(); loadFormState(); loadChecklists();
      latestResults = [];
      restoreChatHistory(); restoreAnalysisResult(); restoreNewTools();
      renderProfile(); renderDocs(); renderSources(); renderSaved();
      renderOpportunityTracker(); renderDashboardDeadlines(); renderStats();
    }
  } catch (e) {
    accountSetSyncStatus('تعذرت مزامنة الحساب. احتفظنا بالبيانات الموجودة على الجهاز ولم نمسحها: ' + e.message, true);
  } finally {
    accountSyncStarted = false;
  }
}
async function accountRunSync(force = false) {
  if (!accountUser || (!force && !accountDirtyFields.size)) return;
  if (accountSyncInFlight) { accountSyncAgain = true; return; }
  accountSyncInFlight = true;
  accountSetSyncStatus('جارٍ حفظ التغييرات في حسابك...');
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const cloud = await accountApi('/api/student/data', { method: 'GET' });
      const remoteRevision = Number(cloud.revision || 0);
      if (!accountDirtyFields.size) {
        if (accountCloudRevision === null || remoteRevision !== accountCloudRevision) {
          accountApplyCloudData(cloud.data || {});
          accountCloudRevision = remoteRevision;
          accountClearPendingFields();
          accountSetSyncStatus(remoteRevision ? 'تم تحديث بيانات جهازك من السحابة بنجاح.' : 'لا توجد بيانات سحابية محفوظة بعد.');
        }
        return;
      }
      const localData = accountCollectLocalData();
      let merged = remoteRevision && cloud.data && typeof cloud.data === 'object' ? { ...cloud.data } : {};
      for (const field of accountDirtyFields) {
        if (Object.prototype.hasOwnProperty.call(localData, field)) merged[field] = localData[field];
      }
      // On an empty cloud record, preserve every local field in the initial snapshot.
      if (!remoteRevision && !accountCloudRevision) merged = { ...localData };
      const size = accountDataSize(merged);
      if (size > 400 * 1024) throw new Error('حجم بياناتك يتجاوز حد Worker الحالي (400 كيلوبايت). قلّل حجم السجل أو المحادثات قبل المزامنة.');
      const remoteData = cloud.data && typeof cloud.data === 'object' && !Array.isArray(cloud.data) ? cloud.data : {};
      // A refresh or stale local pending flag must not create a new cloud revision
      // when the effective payload is identical to the already-saved cloud data.
      if (remoteRevision > 0 && accountStableStringify(merged) === accountStableStringify(remoteData)) {
        accountApplyCloudData(remoteData);
        accountCloudRevision = remoteRevision;
        accountClearPendingFields();
        accountSetOwner(accountUser.email);
        accountSetSyncStatus('بياناتك متزامنة بالفعل، ولا توجد تغييرات جديدة للحفظ.');
        return;
      }
      // Bring this device up to date with untouched remote fields while retaining its pending edits.
      accountApplyCloudData(merged);
      try {
        const saved = await accountApi('/api/student/data', {
          method: 'PUT', body: JSON.stringify({ baseRevision: remoteRevision, data: merged })
        });
        accountCloudRevision = Number(saved.revision || remoteRevision + 1);
        accountClearPendingFields();
        accountSetOwner(accountUser.email);
        accountSetSyncStatus('تم حفظ بياناتك ومزامنتها سحابياً بنجاح.');
        return;
      } catch (e) {
        if (e.status === 409 && attempt < 2) continue;
        throw e;
      }
    }
    throw new Error('تغيّرت النسخة السحابية عدة مرات أثناء الحفظ. ستتم إعادة المحاولة لاحقاً.');
  } catch (e) {
    accountSetSyncStatus('تعذرت المزامنة الآن؛ بياناتك ما زالت محفوظة على الجهاز وستُعاد المحاولة: ' + e.message, true);
  } finally {
    accountSyncInFlight = false;
    if (accountSyncAgain) {
      accountSyncAgain = false;
      if (accountUser && accountDirtyFields.size) accountScheduleSync(500);
    }
  }
}
async function accountSubmit() {
  const email = $('accountEmail')?.value.trim() || '';
  const password = $('accountPassword')?.value || '';
  const btn = $('accountSubmit');
  if (!email || !password) { accountSetStatus('أدخل البريد الإلكتروني وكلمة المرور.', true); return; }
  if (accountMode === 'register' && password.length < 12) { accountSetStatus('كلمة المرور يجب أن تكون 12 حرفًا على الأقل.', true); return; }
  if (accountMode === 'register') {
    const confirmPw = $('accountPasswordConfirm')?.value || '';
    if (confirmPw !== password) { accountSetStatus('كلمتا المرور غير متطابقتين.', true); return; }
  }
  if (btn) { btn.disabled = true; btn.textContent = 'جارٍ التنفيذ...'; }
  try {
    const result = await accountApi(accountMode === 'register' ? '/api/auth/register' : '/api/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password })
    });
    if (!result.token || !result.user?.email) throw new Error('استجابة الحساب غير مكتملة.');
    accountSetToken(result.token);
    accountUser = result.user;
    accountCacheUser(accountUser);
    try {
      if ($('accountRememberEmail')?.checked) localStorage.setItem('minhati_remembered_email_v1', email);
      else localStorage.removeItem('minhati_remembered_email_v1');
    } catch {}
    $('accountPassword').value = '';
    accountRender();
    accountSetStatus(accountMode === 'register' ? 'تم إنشاء الحساب وتسجيل الدخول بنجاح.' : 'تم تسجيل الدخول بنجاح.');
    await accountSyncAfterLogin();
    accountRestorePendingWorkspace();
  } catch (e) { accountSetStatus(e.message, true); }
  finally { if (btn) { btn.disabled = false; btn.textContent = accountMode === 'register' ? 'إنشاء حساب' : 'تسجيل الدخول'; } }
}
async function accountRefresh() {
  try {
    const result = await accountApi('/api/auth/me', { method: 'GET' });
    accountUser = result.user || null;
    accountCacheUser(accountUser);
    accountRender();
    accountSetStatus(accountUser ? 'جلسة الحساب صالحة.' : 'تعذر تأكيد جلسة الحساب.');
    if (accountUser) {
      await accountSyncAfterLogin();
      accountRestorePendingWorkspace();
    }
  } catch (e) {
    // Only an explicit 401 from /api/auth/me proves that this session is invalid.
    // Network errors, CORS failures, rate limits and server errors must never erase a valid local token or workspace.
    if (Number(e?.status) === 401) {
      accountUser = null;
      accountSetToken('');
      accountCacheUser(null);
      accountRender();
      // Preserve the local workspace after an expired session; cloud data can be restored after sign-in.
      accountSetStatus('انتهت جلسة الحساب. سجّل الدخول مجدداً لاستعادة بياناتك السحابية. احتفظنا ببيانات هذا الجهاز.', true);
      return;
    }
    if (!accountUser) accountUser = accountReadCachedUser();
    accountRender();
    accountSetStatus('تعذر التحقق من الجلسة مؤقتاً. لم يتم تسجيل خروجك ولم تُحذف بياناتك. سنحاول مجدداً عند عودة الاتصال.', true);
    accountSetSyncStatus('بياناتك وجلسة الدخول محفوظة على هذا الجهاز؛ المزامنة السحابية ستستأنف عند عودة الاتصال.', true);
  }
}
async function accountInit() {
  if (!accountToken()) {
    accountUser = null;
    accountCacheUser(null);
    accountRender();
    // Do not erase a previously saved workspace merely because the auth token is absent.
    return;
  }
  accountUser = accountReadCachedUser();
  accountRender();
  await accountRefresh();
}
async function accountLogout() {
  // Flush every account field before ending the session; never log out after a failed save.
  try {
    if (accountUser) {
      for (const field of Object.keys(MINHATI_CLOUD_KEYS)) accountDirtyFields.add(field);
      accountPersistPendingFields();
      await accountRunSync(true);
      if (accountDirtyFields.size) throw new Error('لم نتأكد من حفظ جميع بياناتك سحابياً. أُوقف تسجيل الخروج لحمايتها.');
    }
    if (accountToken()) await accountApi('/api/auth/logout', { method: 'POST' });
  } catch (e) {
    accountSetStatus('لم يتم تسجيل الخروج حفاظاً على بياناتك: ' + e.message, true);
    accountSetSyncStatus('تعذر تأكيد حفظ جميع بيانات الحساب. ابقَ مسجلاً وحاول المزامنة مجدداً.', true);
    return;
  }
  clearTimeout(accountSyncTimer); accountSyncTimer = null;
  accountSetToken(''); accountCacheUser(null); accountUser = null; accountCloudRevision = null; accountRender(); accountClearSignedOutWorkspace();
  accountSetSyncStatus('تم تسجيل الخروج. بيانات الحساب محفوظة في السحابة ويمكن استرجاعها عند الدخول مجدداً.');
  accountSetStatus('تم تسجيل الخروج. لم تُحذف بيانات الحساب السحابية.');
}
async function accountCheckRemote() {
  if (!accountUser) return;
  if (accountCloudRevision === null) {
    accountSyncStarted = false;
    await accountSyncAfterLogin();
    return;
  }
  if (accountDirtyFields.size) { accountScheduleSync(300); return; }
  try {
    const cloud = await accountApi('/api/student/data', { method: 'GET' });
    const revision = Number(cloud.revision || 0);
    if (revision !== accountCloudRevision) {
      accountApplyCloudData(cloud.data || {});
      accountCloudRevision = revision;
      accountSetSyncStatus('تم استلام تحديثات حسابك من جهاز آخر ومزامنتها.');
    }
  } catch (e) {
    accountSetSyncStatus('تعذر فحص التحديثات السحابية حالياً: ' + e.message, true);
  }
}
window.addEventListener('online', () => { accountCheckRemote(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') accountCheckRemote();
});

function initApp() {
  // Keep local workspace data intact if a session token is temporarily unavailable.
  if (!accountToken()) accountUser = null;
  loadProfile();
  $('studyStage')?.addEventListener('change', () => {
    updateProfileStageFields();
    setDocsTrack($('studyStage').value, false);
    autoSaveProfile();
  });
  loadFormState();
  loadAISettings();
  accountInit();
  loadChecklists();
  latestResults = get('minhati_latest_results_v1', []);
  restoreChatHistory();
  restoreAnalysisResult();
  restoreNewTools();
  updateRecommendationGuide();
  updateMotivationGuide();
  updateRecommendationStats();
  updateCVStats();
  // Start at the required format-choice step; reveal the matching workspace only after selection.
  updateCVTemplateGuide();
  if ($('oppTimezone') && !$('oppTimezone').value) $('oppTimezone').value = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  renderProfile();
  renderDocs();
  accountApplyWorkspaceAccess();
  renderSources();
  renderSaved();
  renderOpportunityTracker();
  renderDashboardDeadlines();
  renderStats();
 
  commandRefresh();
  renderJourney();
  health();
  initVoiceDiagnostics();
}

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
  journey: 'رحلتي نحو المنحة',
  command: 'مركز التطوير الذكي',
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
  try { localStorage.setItem('minhati_sidebar_collapsed_v1', collapsed ? '1' : '0'); } catch {}
}
(function initSaasShell() {
  try {
    if (localStorage.getItem('minhati_sidebar_collapsed_v1') === '1' && window.innerWidth > 1024) {
      document.body.classList.add('sidebar-collapsed');
      const btn = $('sidebarCollapseBtn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  } catch {}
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
  journey: 'My Journey',
  command: 'Command Center',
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
} catch {}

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
            } catch {}
          }));
        }
      } catch {}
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
  const safeCall = fn => { try { if (typeof fn === 'function') fn(); } catch {} };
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
  safeCall(() => { if (typeof journeyRefresh === 'function') journeyRefresh(); });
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
      try { window.syncMinhatiSplashLang(currentUiLang); } catch {}
    }
    try { localStorage.setItem('minhati_ui_lang_v1', currentUiLang); } catch {}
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
  try { localStorage.setItem('minhati_ui_lang_manual_v1', next); } catch {}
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

/* ---------- CV Input Mode Switcher (Structured vs. Improve Existing) ---------- */
function setCVInputMode(mode) {
  const isStruct = mode !== 'upload';
  const hasTemplate = Boolean($('cvChooseATS')?.classList.contains('active') || $('cvChooseEuropass')?.classList.contains('active'));
  $('cvModeBtnStructured')?.classList.toggle('active', isStruct);
  $('cvModeBtnUpload')?.classList.toggle('active', !isStruct);
  $('cvModeBtnStructured')?.setAttribute('aria-selected', isStruct ? 'true' : 'false');
  $('cvModeBtnUpload')?.setAttribute('aria-selected', !isStruct ? 'true' : 'false');
  const structured = $('cvPanelStructured');
  const upload = $('cvPanelUpload');
  if (structured) {
    structured.classList.toggle('active', isStruct);
    structured.hidden = !hasTemplate || !isStruct;
  }
  if (upload) {
    upload.classList.toggle('active', !isStruct);
    upload.hidden = !hasTemplate || isStruct;
  }
  const tabs = document.querySelector('.cv-input-mode-tabs');
  if (tabs) tabs.hidden = !hasTemplate;
  const form = $('cvStructuredForm');
  if (form) form.hidden = !hasTemplate || !isStruct;
  const settings = $('cvStructuredSettings');
  if (settings) settings.hidden = !hasTemplate;
  const generate = $('cvGenerateBar');
  if (generate) generate.hidden = !hasTemplate;
  const output = document.querySelector('.document-output-pane');
  if (output) output.hidden = !hasTemplate;
  try { localStorage.setItem('minhati_cv_input_mode_v1', isStruct ? 'structured' : 'upload'); } catch {}
}
(function initCVInputMode() {
  try {
    const saved = localStorage.getItem('minhati_cv_input_mode_v1');
    if (saved === 'upload') setCVInputMode('upload');
  } catch {}
})();

/* Preserve the user's CV draft when switching between ATS and Europass.
   This is an in-memory UI snapshot only; it does not create guest-device storage. */
let cvDraftSnapshot = Object.create(null);
function captureCVDraft() {
  const roots = ['cvStructuredForm', 'cvStructuredSettings', 'cvPanelUpload'];
  const snapshot = Object.create(null);
  roots.forEach(id => {
    const root = $(id);
    if (!root) return;
    root.querySelectorAll('input[id], textarea[id], select[id]').forEach(el => {
      if (el.type === 'file' || /Output$/.test(el.id)) return;
      snapshot[el.id] = el.type === 'checkbox' || el.type === 'radio'
        ? { type: el.type, checked: el.checked, value: el.value }
        : { type: el.tagName, value: el.value };
    });
  });
  cvDraftSnapshot = snapshot;
  return snapshot;
}
function restoreCVDraft(snapshot = cvDraftSnapshot) {
  Object.entries(snapshot || {}).forEach(([id, saved]) => {
    const el = $(id);
    if (!el || !saved) return;
    if (saved.type === 'checkbox' || saved.type === 'radio') {
      el.checked = !!saved.checked;
    } else if (el.type !== 'file') {
      el.value = String(saved.value ?? '');
    }
  });
}
/* ---------- CV Template System Switcher (ATS vs. Europass CV) ---------- */

function setCVTemplateMode(mode) {
  const tpl = mode === 'europass' ? 'europass' : 'standard';
  // Snapshot before changing any template-dependent controls or visibility.
  const draft = captureCVDraft();
  const select = $('cvTemplate');
  if (select) select.value = tpl;
  const uploadSelect = $('cvTemplateUpload');
  if (uploadSelect) uploadSelect.value = tpl;

  setCVFontOptions();

  $('cvChooseATS')?.classList.toggle('active', tpl === 'standard');
  $('cvChooseEuropass')?.classList.toggle('active', tpl === 'europass');
  $('cvChooseATS')?.setAttribute('aria-pressed', tpl === 'standard' ? 'true' : 'false');
  $('cvChooseEuropass')?.setAttribute('aria-pressed', tpl === 'europass' ? 'true' : 'false');

  const title = $('cvStructuredFieldsTitle');
  if (title) title.textContent = tpl === 'europass'
    ? 'بيانات السيرة وفق أقسام Europass'
    : 'بيانات السيرة وفق نظام ATS';

  // The chosen template controls which complete workspace is visible.
  const activeMode = $('cvModeBtnUpload')?.classList.contains('active') ? 'upload' : 'structured';
  updateCVTemplateGuide();
  setCVInputMode(activeMode);
  applyCVTemplateFields();

  // Restore all typed values after the UI has switched; never clear the draft.
  restoreCVDraft(draft);
  if (typeof updateCVStats === 'function') updateCVStats();
  if (typeof saveFormState === 'function' && accountUser) saveFormState();
}
function applyCVTemplateFields() {
  const tpl = $('cvTemplate')?.value || 'standard';
  const type = $('cvType')?.value || 'bachelor';
  const container = $('cvDynamicFields');
  if (!container) return;
  const eu = tpl === 'europass';
  const order = eu
    ? ['summary','education','experience','volunteering','projects','languages','skills','certificates','research','awards','references']
    : (type === 'job'
      ? ['summary','experience','skills','projects','education','certificates','languages','volunteering','awards','research','references']
      : ['summary','education','projects','skills','certificates','languages','volunteering','experience','awards','research','references']);
  order.forEach((key,index) => {
    const block = container.querySelector('[data-cv-field="' + key + '"]');
    if (block) block.style.order = String(index);
  });
  const refs = container.querySelector('[data-cv-field="references"]');
  if (refs) refs.classList.toggle('is-hidden', !eu);
  const research = container.querySelector('[data-cv-field="research"]');
  if (research) research.classList.toggle('is-hidden', type !== 'master' && !$('cvResearchInterests')?.value.trim());
  const labels = {
    summary: eu ? 'ABOUT ME — نبذة عني' : 'الملخص الشخصي أو الأكاديمي',
    education: eu ? 'EDUCATION AND TRAINING — التعليم والتدريب' : 'التعليم',
    experience: eu ? 'WORK EXPERIENCE — الخبرة العملية (إن وجدت)' : 'الخبرات العملية أو التدريب',
    volunteering: eu ? 'VOLUNTEERING AND ACTIVITIES — التطوع والأنشطة' : 'التطوع والأنشطة والقيادة',
    projects: eu ? 'PROJECTS — المشاريع' : 'المشاريع',
    skills: eu ? 'DIGITAL AND OTHER SKILLS — المهارات الرقمية وغيرها' : 'المهارات',
    certificates: eu ? 'CERTIFICATIONS AND TRAINING — الشهادات والدورات' : 'الشهادات والدورات والتدريب',
    languages: eu ? 'LANGUAGE SKILLS — اللغات ومستوياتها الحقيقية' : 'اللغات ومستوياتها',
    awards: eu ? 'HONOURS AND AWARDS — الجوائز والإنجازات' : 'الجوائز والإنجازات (اختياري)',
    references: 'REFERENCES — المراجع (اختياري)',
    research: 'RESEARCH INTERESTS — الاهتمامات البحثية'
  };
  Object.entries(labels).forEach(([key,label]) => {
    const block = container.querySelector('[data-cv-field="' + key + '"]');
    const el = block?.querySelector('label');
    if (el) el.textContent = label;
  });
}
function updateCVTemplateGuide() {
  const tpl = $('cvTemplate')?.value || 'standard';
  const box = $('cvTemplateGuide');
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (box) {
    if (tpl === 'europass') {
      box.textContent = isEn
        ? 'Europass CV (EU Official Standard): Uses official EU sections (Personal Info, About Me, Education & Training, Experience/Volunteering, Projects, Language Skills with CEFR A1–C2, Digital Skills). Ideal for Erasmus Mundus, DAAD, Stipendium Hungaricum & European universities.'
        : 'نظام أوروبا الرسمي (Europass CV): يعتمد أقسام الاتحاد الأوروبي القياسية (البيانات الشخصية، نبذة عني، التعليم والتدريب بترتيب زمني عكسي، الخبرات والتطوع، المشاريع، اللغات وفق مقياس CEFR من A1 إلى C2، والمهارات الرقمية). مثالي لمنح Erasmus Mundus وDAAD وStipendium Hungaricum والجامعات الأوروبية.';
    } else {
      box.textContent = isEn
        ? 'International / US ATS Standard: Clean single-column layout, no photos or tables, focused on concise impact bullets and opportunity keywords.'
        : 'النظام الدولي (ATS): عمود واحد نظيف، بلا صور أو جداول، يركّز على الإنجازات المختصرة والكلمات المفتاحية للفرصة.';
    }
  }

  applyCVTemplateFields();
  const isEuro = tpl === 'europass';
  const hasTemplate = Boolean($('cvChooseATS')?.classList.contains('active') || $('cvChooseEuropass')?.classList.contains('active'));
  const structuredActive = $('cvModeBtnStructured')?.classList.contains('active') ?? true;
  const tabs = document.querySelector('.cv-input-mode-tabs');
  if (tabs) tabs.hidden = !hasTemplate;
  const structuredPanel = $('cvPanelStructured');
  const uploadPanel = $('cvPanelUpload');
  if (structuredPanel) {
    structuredPanel.classList.toggle('active', structuredActive);
    structuredPanel.hidden = !hasTemplate || !structuredActive;
  }
  if (uploadPanel) {
    uploadPanel.classList.toggle('active', !structuredActive);
    uploadPanel.hidden = !hasTemplate || structuredActive;
  }
  const outputPane = document.querySelector('.document-output-pane');
  if (outputPane) outputPane.hidden = !hasTemplate;
  const structuredForm = $('cvStructuredForm');
  if (structuredForm) structuredForm.hidden = !hasTemplate || !structuredActive;
  const structuredSettings = $('cvStructuredSettings');
  if (structuredSettings) structuredSettings.hidden = !hasTemplate;
  const generateBar = $('cvGenerateBar');
  if (generateBar) generateBar.hidden = !hasTemplate;
  const europassEditor = $('europassStudioV2');
  if (europassEditor) europassEditor.hidden = !isEuro;
  const atsPanel = $('atsAnalysisPanel');
  const euroPanel = $('europassAnalysisPanel');
  if (atsPanel) {
    atsPanel.hidden = isEuro;
    atsPanel.setAttribute('aria-hidden', isEuro ? 'true' : 'false');
  }
  if (euroPanel) {
    euroPanel.hidden = !isEuro;
    euroPanel.setAttribute('aria-hidden', isEuro ? 'false' : 'true');
  }
  const outputHeading = document.querySelector('.document-output-pane .output-pane-heading');
  if (outputHeading && hasTemplate) {
    const kicker = outputHeading.querySelector('.output-kicker');
    const title = outputHeading.querySelector('h3');
    const desc = outputHeading.querySelector('p');
    if (kicker) kicker.textContent = isEuro ? 'EUROPASS CV WORKSPACE' : 'LIVE ATS WORKSPACE';
    if (title) title.textContent = isEuro ? 'معاينة ومخرجات السيرة الأوروبية' : 'معاينة ومخرجات سيرة ATS';
    if (desc) desc.textContent = isEuro ? 'راجع بنية Europass والأقسام والبيانات قبل تصدير سيرتك.' : 'افحص بنية السيرة وقابليتها للقراءة الآلية قبل التصدير.';
  }
  const auditTitle = document.querySelector('.document-output-pane .audit-panel h3');
  if (auditTitle) auditTitle.textContent = isEuro ? 'مراجعة Europass قبل التصدير' : 'التدقيق الذكي قبل التصدير';
  const previewBox = $('cvLivePreview');
  const isOpen = Boolean(previewBox && previewBox.classList.contains('open'));
  const btn = $('cvPreviewBtn');
  if (btn && typeof getCVPreviewButtonLabel === 'function') btn.innerHTML = getCVPreviewButtonLabel(isOpen);
  if (isOpen && typeof renderLiveCVPreview === 'function') renderLiveCVPreview();
}

/* ---------- Motivation & Recommendation Input Mode Switchers ---------- */
function setMotInputMode(mode) {
  const isStruct = mode !== 'upload';
  $('motModeBtnStructured')?.classList.toggle('active', isStruct);
  $('motModeBtnUpload')?.classList.toggle('active', !isStruct);
  $('motModeBtnStructured')?.setAttribute('aria-selected', isStruct ? 'true' : 'false');
  $('motModeBtnUpload')?.setAttribute('aria-selected', !isStruct ? 'true' : 'false');
  $('motPanelStructured')?.classList.toggle('active', isStruct);
  $('motPanelUpload')?.classList.toggle('active', !isStruct);
  try { localStorage.setItem('minhati_mot_input_mode_v1', isStruct ? 'structured' : 'upload'); } catch {}
}
function setRecInputMode(mode) {
  const isStruct = mode !== 'upload';
  $('recModeBtnStructured')?.classList.toggle('active', isStruct);
  $('recModeBtnUpload')?.classList.toggle('active', !isStruct);
  $('recModeBtnStructured')?.setAttribute('aria-selected', isStruct ? 'true' : 'false');
  $('recModeBtnUpload')?.setAttribute('aria-selected', !isStruct ? 'true' : 'false');
  $('recPanelStructured')?.classList.toggle('active', isStruct);
  $('recPanelUpload')?.classList.toggle('active', !isStruct);
  try { localStorage.setItem('minhati_rec_input_mode_v1', isStruct ? 'structured' : 'upload'); } catch {}
}
(function initLetterInputModes() {
  try {
    if (localStorage.getItem('minhati_mot_input_mode_v1') === 'upload') setMotInputMode('upload');
    if (localStorage.getItem('minhati_rec_input_mode_v1') === 'upload') setRecInputMode('upload');
  } catch {}
})();

(function initCVScopeAndOrder() {
  try {
    const savedScope = localStorage.getItem('minhati_cv_scope_v1');
    setCVScope(savedScope === 'opportunity' ? 'opportunity' : 'general');
    reorderCVFieldsForType($('cvType')?.value || 'bachelor');
  } catch {}
})();

/* ---------- Recommendation Type Cards & Scope Switcher ---------- */
function updateRecGenerateLabel() {
  const t = $('recType')?.value || 'scholarship';
  const gen = $('recGenerate');
  if (!gen) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (t === 'academic') gen.textContent = isEn ? 'Generate Academic Recommendation' : 'أنشئ التوصية الأكاديمية للماجستير';
  else if (t === 'professional') gen.textContent = isEn ? 'Generate Professional Recommendation' : 'أنشئ التوصية المهنية للوظائف';
  else gen.textContent = isEn ? 'Generate Scholarship Recommendation' : 'أنشئ توصية البكالوريوس والمنح';
}
function setRecType(type) {
  if (!['scholarship', 'academic', 'professional'].includes(type)) return;
  if ($('recType')) $('recType').value = type;
  document.querySelectorAll('.cv-type-btn[data-rec-type]').forEach(btn => {
    const active = btn.dataset.recType === type;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const roleWrap = $('recApplicantRoleWrap');
  if (roleWrap) {
    const hasRoleText = Boolean($('recApplicantRole')?.value.trim());
    roleWrap.classList.toggle('is-hidden', type !== 'professional' && !hasRoleText);
  }
  const map = {
    scholarship: 'بكالوريوس / منح: 350–450 كلمة · صفحة واحدة. ركّز على الاستعداد الأكاديمي والشخصية والمبادرة مع مثال محدد.',
    academic: 'ماجستير / دراسات عليا: 450–650 كلمة · صفحة إلى 1.5 صفحة. ركّز على القدرة البحثية والتفكير المستقل.',
    professional: 'وظائف / تدريب: 300–400 كلمة · 0.75 إلى صفحة. ركّز على التنفيذ والاعتمادية والأثر المهني.'
  };
  if ($('recModeNote')) $('recModeNote').textContent = map[type];
  updateRecommendationGuide();
  updateRecommendationStats();
  updateRecGenerateLabel();
  saveFormState();
}
function setRecScope(scope) {
  const isOpp = scope === 'opportunity';
  if ($('recScope')) $('recScope').value = isOpp ? 'opportunity' : 'general';
  $('recScopeBtnGeneral')?.classList.toggle('active', !isOpp);
  $('recScopeBtnOpportunity')?.classList.toggle('active', isOpp);
  $('recScopeBtnGeneral')?.setAttribute('aria-selected', !isOpp ? 'true' : 'false');
  $('recScopeBtnOpportunity')?.setAttribute('aria-selected', isOpp ? 'true' : 'false');
  $('recOpportunityBox')?.classList.toggle('open', isOpp);
  try { localStorage.setItem('minhati_rec_scope_v1', isOpp ? 'opportunity' : 'general'); } catch {}
}
(function initRecUnifiedStudio() {
  try {
    const savedScope = localStorage.getItem('minhati_rec_scope_v1');
    setRecScope(savedScope === 'opportunity' ? 'opportunity' : 'general');
    const savedType = $('recType')?.value || 'scholarship';
    setRecType(['scholarship', 'academic', 'professional'].includes(savedType) ? savedType : 'scholarship');
  } catch {}
})();

/* ---------- Motivation Letter Scope Switcher (General vs. Specific) ---------- */
function setMotScope(scope) {
  const isOpp = scope !== 'general';
  if ($('motScope')) $('motScope').value = isOpp ? 'opportunity' : 'general';
  $('motScopeBtnGeneral')?.classList.toggle('active', !isOpp);
  $('motScopeBtnOpportunity')?.classList.toggle('active', isOpp);
  $('motScopeBtnGeneral')?.setAttribute('aria-selected', !isOpp ? 'true' : 'false');
  $('motScopeBtnOpportunity')?.setAttribute('aria-selected', isOpp ? 'true' : 'false');
  $('motOpportunityBox')?.classList.toggle('open', isOpp);
  try { localStorage.setItem('minhati_mot_scope_v1', isOpp ? 'opportunity' : 'general'); } catch {}
}
(function initMotScope() {
  try {
    const saved = localStorage.getItem('minhati_mot_scope_v1');
    setMotScope(saved === 'general' ? 'general' : 'opportunity');
  } catch {}
})();

/* ==========================================================================
   Minhati AI v2.0 — Readiness Bar, Opp Import, Skeletons & Ctrl+K Palette
   ========================================================================== */
function buildSkeletonHtml(label) {
  return `<div class="skeleton-box" aria-busy="true">
    <div class="skeleton-label">${svgIcon('sparkles')}<span>${esc(label)}</span></div>
    <div class="skeleton-line w-90"></div>
    <div class="skeleton-line w-75"></div>
    <div class="skeleton-line w-55"></div>
  </div>`;
}

/* 1. Readiness Progress Bar */
function renderReadinessBar() {
  const fill = $('readinessFill'), pctEl = $('readinessPct'), subEl = $('readinessNextText'), btn = $('readinessActionBtn'), bar = $('readinessBar');
  if (!fill || !pctEl) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const p = profile();
  const coreKeys = ['nationality', 'level', 'currentQualification', 'grade', 'major1', 'english', 'funding'];
  const filledCore = coreKeys.filter(k => String(p[k] || '').trim() !== '').length;
  const profileScore = Math.round((filledCore / coreKeys.length) * 45);
  const docsReady = get('minhati_docs', []).length;
  const docsScore = Math.round((docsReady / Math.max(1, docsList.length)) * 35);
  const oppsCount = getOpportunities().length;
  const oppScore = oppsCount > 0 ? 20 : 0;
  const total = Math.min(100, profileScore + docsScore + oppScore);

  fill.style.width = total + '%';
  pctEl.textContent = total + '%';
  if (bar) bar.setAttribute('aria-valuenow', String(total));

  if (filledCore < 4) {
    if (subEl) subEl.textContent = isEn ? 'Complete your Academic Profile first for accurate eligibility checks.' : 'أكمل خانات ملفك الأكاديمي الأساسية لتفعيل التحليل والبحث بدقة.';
    if (btn) { btn.textContent = isEn ? 'Complete Profile' : 'إكمال الملف الأكاديمي'; btn.onclick = () => showPage('profile'); }
  } else if (oppsCount === 0) {
    if (subEl) subEl.textContent = isEn ? 'Add your first target scholarship to unlock reverse deadline planning.' : 'أضف أول منحة مستهدفة لتفعيل التخطيط العكسي وتنبيهات المواعيد.';
    if (btn) { btn.textContent = isEn ? 'Add Opportunity' : 'إضافة أول فرصة'; btn.onclick = () => showPage('opportunities'); }
  } else if (docsReady < 4) {
    if (subEl) subEl.textContent = isEn ? `You have ${docsReady}/${docsList.length} core documents ready. Review your checklist.` : `جهّزت ${docsReady} من ${docsList.length} مستندات أساسية. راجع قائمة التجهيز.`;
    if (btn) { btn.textContent = isEn ? 'Documents Checklist' : 'تجهيز المستندات'; btn.onclick = () => showPage('documents'); }
  } else {
    if (subEl) subEl.textContent = isEn ? 'Great progress! Tailor your CV, letters, or practice in the Interview Lab.' : 'تقدّم ممتاز! يمكنك الآن تخصيص سيرتك الذاتية ورسائلك أو التدرب في مختبر المقابلات.';
    if (btn) { btn.textContent = isEn ? 'Open CV Studio' : 'استوديو السيرة الذاتية'; btn.onclick = () => showPage('cv'); }
  }
}

/* 2. Sync Tracked Opportunities into Studio Import Dropdowns */
function populateStudioOppImports() {
  const opps = getOpportunities();
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const placeholder = isEn ? '— Pick a tracked opportunity to auto-fill —' : '— اختر فرصة لتعبئة الحقول تلقائياً —';
  const emptyMsg = isEn ? '— No tracked opportunities yet —' : '— لا توجد فرص مسجلة بعد في متابعة الفرص —';
  ['cvOppImport', 'motOppImport', 'recOppImport'].forEach(selId => {
    const sel = $(selId);
    if (!sel) return;
    if (!opps.length) {
      sel.innerHTML = `<option value="">${emptyMsg}</option>`;
      return;
    }
    sel.innerHTML = `<option value="">${placeholder}</option>` + opps.map(o =>
      `<option value="${esc(o.id)}">${esc(o.name)}${o.provider ? ' — ' + esc(o.provider) : ''}</option>`
    ).join('');
  });
}

function importTrackedOppToStudio(prefix, oppId) {
  if (!oppId) return;
  const opp = getOpportunities().find(o => String(o.id) === String(oppId));
  if (!opp) return;
  const reqSummary = [
    opp.nationality ? 'الجنسية/الإقامة: ' + opp.nationality : '',
    opp.degree ? 'المؤهل والمعدل: ' + opp.degree : '',
    opp.language ? 'اللغة: ' + opp.language : '',
    opp.documents ? 'المستندات المطلوبة: ' + opp.documents : '',
    opp.notes ? 'ملاحظات: ' + opp.notes : ''
  ].filter(Boolean).join('\n');

  if (prefix === 'cv' || prefix === 'mot') {
    if ($(prefix + 'Scholarship')) $(prefix + 'Scholarship').value = opp.name || '';
    if ($(prefix + 'University')) $(prefix + 'University').value = opp.provider || '';
    if ($(prefix + 'OfficialUrl')) $(prefix + 'OfficialUrl').value = opp.url || '';
    if ($(prefix + 'Requirements') && reqSummary) $(prefix + 'Requirements').value = reqSummary;
  } else if (prefix === 'rec') {
    if ($('recTarget')) $('recTarget').value = [opp.name, opp.provider].filter(Boolean).join(' — ');
    if ($('recOfficialUrl')) $('recOfficialUrl').value = opp.url || '';
    if ($('recRequirements') && reqSummary) $('recRequirements').value = reqSummary;
  }
  saveFormState();
  toast(typeof currentUiLang !== 'undefined' && currentUiLang === 'en'
    ? 'Opportunity details imported successfully.'
    : 'تم استيراد بيانات الفرصة إلى الحقول تلقائياً.');
}

/* 3. Command Palette (Ctrl + K) */
const CMDK_TOOLS = [
  { id: 'dashboard', ar: 'لوحة التحكم', en: 'Dashboard', icon: 'home', cat: 'المتابعة' },
  { id: 'opportunities', ar: 'متابعة الفرص والتخطيط العكسي', en: 'Opportunity Tracker', icon: 'clock', cat: 'المتابعة' },
  { id: 'search', ar: 'محرك البحث العالمي', en: 'Global Search', icon: 'search', cat: 'المتابعة' },
  { id: 'journey', ar: 'رحلتي نحو المنحة', en: 'My Journey', icon: 'route', cat: 'المتابعة' },
  { id: 'command', ar: 'مركز التطوير الذكي', en: 'Command Center', icon: 'sparkles', cat: 'المتابعة' },
  { id: 'cv', ar: 'استوديو السيرة الذاتية (ATS & Europass)', en: 'CV Studio (ATS & Europass)', icon: 'file-text', cat: 'المستندات' },
  { id: 'motivation', ar: 'استوديو الرسائل (الدافع / SOP / التغطية)', en: 'Letters Studio', icon: 'pen', cat: 'المستندات' },
  { id: 'recommendation', ar: 'استوديو رسالة التوصية', en: 'Recommendation Letter', icon: 'mail', cat: 'المستندات' },
  { id: 'matches', ar: 'تحليل الأهلية', en: 'Eligibility Analyzer', icon: 'check-circle', cat: 'الذكاء' },
  { id: 'assistant', ar: 'المساعد الذكي', en: 'AI Assistant', icon: 'bot', cat: 'الذكاء' },
  { id: 'interview', ar: 'مختبر المقابلات ومحلل 90 ثانية', en: 'Interview Lab', icon: 'mic', cat: 'الذكاء' },
  { id: 'presentation', ar: 'استوديو العروض التقديمية', en: 'Presentation Studio', icon: 'presentation', cat: 'الذكاء' },
  { id: 'profile', ar: 'ملفي الأكاديمي', en: 'Academic Profile', icon: 'user', cat: 'الملف' },
  { id: 'documents', ar: 'قائمة تجهيز المستندات', en: 'Documents Checklist', icon: 'folder-check', cat: 'الملف' },
  { id: 'sources', ar: 'مصادري الرسمية', en: 'Trusted Sources', icon: 'globe', cat: 'المصادر' },
  { id: 'quality', ar: 'دليل الجودة التنفيذي', en: 'Quality Playbook', icon: 'award', cat: 'الملف' },
  { id: 'account', ar: 'حسابي السحابي', en: 'Cloud Account', icon: 'shield', cat: 'الملف' }
];

function openCommandPalette() {
  const modal = $('cmdkModal'), input = $('cmdkInput');
  if (!modal || !input) return;
  modal.classList.add('open');
  input.value = '';
  renderCommandPaletteList('');
  setTimeout(() => input.focus(), 40);
}
function closeCommandPalette() {
  $('cmdkModal')?.classList.remove('open');
}
function renderCommandPaletteList(q) {
  const list = $('cmdkList');
  if (!list) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const needle = String(q || '').trim().toLowerCase();
  const matchedTools = CMDK_TOOLS.filter(t => !needle || t.ar.toLowerCase().includes(needle) || t.en.toLowerCase().includes(needle) || t.id.includes(needle));
  const matchedOpps = getOpportunities().filter(o => !needle || String(o.name || '').toLowerCase().includes(needle) || String(o.provider || '').toLowerCase().includes(needle)).slice(0, 5);

  let out = '';
  if (matchedTools.length) {
    out += `<div class="cmdk-group-title">${isEn ? 'Tools & Workspaces' : 'الأدوات ومساحات العمل'}</div>`;
    out += matchedTools.map(t => `<button type="button" class="cmdk-item" onclick="closeCommandPalette(); showPage('${t.id}')">
      <span class="cmdk-item-left">${svgIcon(t.icon)}<span>${esc(isEn ? t.en : t.ar)}</span></span>
      <span class="cmdk-item-meta">${esc(t.cat)}</span>
    </button>`).join('');
  }
  if (matchedOpps.length) {
    out += `<div class="cmdk-group-title">${isEn ? 'Tracked Opportunities' : 'فرصك المسجلة'}</div>`;
    out += matchedOpps.map(o => `<button type="button" class="cmdk-item" onclick="closeCommandPalette(); showPage('opportunities')">
      <span class="cmdk-item-left">${svgIcon('clock')}<span>${esc(o.name)}</span></span>
      <span class="cmdk-item-meta">${esc(o.deadline || o.provider || '')}</span>
    </button>`).join('');
  }
  if (!out) {
    out = `<div class="empty" style="margin:8px">${isEn ? 'No matching tools or opportunities.' : 'لا توجد أدوات أو فرص مطابقة.'}</div>`;
  }
  list.innerHTML = out;
}

function openQuickSearchFocus() { openCommandPalette(); }
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if ($('cmdkModal')?.classList.contains('open')) closeCommandPalette();
    else openCommandPalette();
  } else if (e.key === 'Escape') {
    if ($('cmdkModal')?.classList.contains('open')) closeCommandPalette();
    else if ($('mobileSheet')?.classList.contains('open')) toggleMobileSheet(false);
  }
});

/* ==========================================================================
   Minhati AI v2.2 — Google Sign-In (GIS), Password Strength & Remember Email
   ========================================================================== */
// ضع هنا Google OAuth Client ID الخاص بك من Google Cloud Console لتفعيل الدخول الفوري بـ Google
const GOOGLE_CLIENT_ID = '189604080337-lp2t0nc9n5ogu28da2ikqedlfv04bm5h.apps.googleusercontent.com';

function updatePasswordStrength() {
  const wrap = $('pwStrengthWrap'), fill = $('pwStrengthFill'), scoreEl = $('pwStrengthScore');
  if (!wrap || !fill || !scoreEl) return;
  const pw = $('accountPassword')?.value || '';
  if (typeof accountMode === 'undefined' || accountMode !== 'register' || !pw) {
    wrap.classList.remove('open');
    return;
  }
  wrap.classList.add('open');
  let score = 0;
  if (pw.length >= 12) score += 2;
  else if (pw.length >= 8) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;

  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const levels = [
    { pct: '25%', color: '#DC2626', ar: 'ضعيفة', en: 'Weak' },
    { pct: '50%', color: '#D97706', ar: 'متوسطة', en: 'Fair' },
    { pct: '78%', color: '#2563EB', ar: 'قوية', en: 'Strong' },
    { pct: '100%', color: '#059669', ar: 'ممتازة', en: 'Excellent' }
  ];
  const idx = score <= 1 ? 0 : score === 2 ? 1 : score <= 4 ? 2 : 3;
  fill.style.width = levels[idx].pct;
  fill.style.backgroundColor = levels[idx].color;
  scoreEl.textContent = isEn ? levels[idx].en : levels[idx].ar;
  scoreEl.style.color = levels[idx].color;
}

async function handleGoogleCredentialResponse(response) {
  const idToken = response?.credential;
  const btn = $('googleSignInBtn');
  if (!idToken) {
    accountSetStatus('لم يتم استلام تأكيد الحساب من Google. حاول اختيار الحساب مرة أخرى.', true);
    return;
  }
  if (btn) { btn.setAttribute('aria-busy', 'true'); btn.classList.add('is-verifying'); }
  accountSetStatus('تم اختيار الحساب؛ جارٍ التحقق الآمن وإنشاء الجلسة...');
  try {
    const result = await accountApi('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken })
    });
    if (!result.token || !result.user?.email) throw new Error('استجابة خادم Google غير مكتملة.');
    accountSetToken(result.token);
    accountUser = result.user;
    accountCacheUser(accountUser);
    accountRender();
    accountSetStatus('تم تسجيل الدخول عبر Google بنجاح.');
    toast('مرحباً بك! تم تسجيل الدخول عبر Google');
    if (typeof accountSyncAfterLogin === 'function') await accountSyncAfterLogin();
    accountRestorePendingWorkspace();
  } catch (e) {
    accountSetStatus('تعذر تسجيل الدخول عبر Google: ' + e.message, true);
  } finally {
    if (btn) { btn.removeAttribute('aria-busy'); btn.classList.remove('is-verifying'); }
  }
}

let googleIdentityInitPromise = null;
let googleIdentityInitialized = false;
let googleButtonRendered = false;

function waitForGoogleIdentityServices(timeoutMs = 15000) {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (googleIdentityInitPromise) return googleIdentityInitPromise;
  googleIdentityInitPromise = new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (window.google?.accounts?.id) {
        clearInterval(timer);
        resolve(window.google.accounts.id);
      } else if (Date.now() - started >= timeoutMs) {
        clearInterval(timer);
        reject(new Error('تعذر تحميل خدمة Google. تحقق من اتصال الإنترنت أو إعدادات المتصفح، ثم أعد تحميل الصفحة.'));
      }
    }, 100);
  }).catch(error => {
    googleIdentityInitPromise = null;
    throw error;
  });
  return googleIdentityInitPromise;
}

async function initGoogleSignInButton() {
  const mount = $('googleSignInBtn');
  if (!mount || googleButtonRendered) return;
  try {
    if (!GOOGLE_CLIENT_ID) throw new Error('إعداد تسجيل الدخول باستخدام Google غير مكتمل.');
    const googleId = await waitForGoogleIdentityServices();
    if (!googleIdentityInitialized) {
      googleId.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
        itp_support: true
      });
      googleIdentityInitialized = true;
    }
    const availableWidth = mount.parentElement ? mount.parentElement.getBoundingClientRect().width : mount.getBoundingClientRect().width;
    const width = Math.max(220, Math.min(400, Math.floor(availableWidth || 400)));
    mount.innerHTML = '';
    googleId.renderButton(mount, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      logo_alignment: 'left',
      width
    });
    googleButtonRendered = true;
    mount.setAttribute('aria-label', 'المتابعة باستخدام حساب Google');
    accountSetStatus('اختر حساب Google للمتابعة.');
  } catch (error) {
    mount.innerHTML = '<span class="google-auth-loading">تعذر تجهيز زر Google. أعد تحميل الصفحة أو استخدم البريد الإلكتروني.</span>';
    accountSetStatus(error.message, true);
  }
}

function triggerGoogleSignIn() {
  // Kept as a compatibility entry point for older cached markup.
  return initGoogleSignInButton();
}

setTimeout(initGoogleSignInButton, 0);
window.addEventListener('pageshow', () => {
  if (!googleButtonRendered) initGoogleSignInButton();
});

(function initAuthV22() {
  try {
    const remembered = localStorage.getItem('minhati_remembered_email_v1');
    if (remembered && $('accountEmail') && !$('accountEmail').value) {
      $('accountEmail').value = remembered;
    }
  } catch {}
})();

/* ==========================================================================
   Minhati AI v2.5 — Dynamic CV Preview Label (ATS/Europass) & Letter Previews
   ========================================================================== */
function getCVPreviewButtonLabel(isOpen) {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (isOpen) return `${svgIcon('x')}${isEn ? 'Hide Preview' : 'إخفاء المعاينة'}`;
  const isEuro = ($('cvTemplate')?.value || 'standard') === 'europass';
  if (isEuro) return `${svgIcon('eye')}${isEn ? 'Preview Europass Layout' : 'معاينة قالب Europass'}`;
  return `${svgIcon('eye')}${isEn ? 'Preview ATS Layout' : 'معاينة القالب (ATS)'}`;
}

function getLetterPreviewButtonLabel(kind, isOpen) {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (isOpen) return `${svgIcon('x')}${isEn ? 'Hide Preview' : 'إخفاء المعاينة'}`;
  if (kind === 'rec') return `${svgIcon('eye')}${isEn ? 'Preview Recommendation' : 'معاينة رسالة التوصية'}`;
  const motType = $('motType')?.value || 'bachelor';
  if (motType === 'master') return `${svgIcon('eye')}${isEn ? 'Preview Statement (SOP)' : 'معاينة بيان الغرض (SOP)'}`;
  if (motType === 'job') return `${svgIcon('eye')}${isEn ? 'Preview Cover Letter' : 'معاينة خطاب التغطية'}`;
  return `${svgIcon('eye')}${isEn ? 'Preview Motivation Letter' : 'معاينة رسالة الدافع'}`;
}

function renderLiveLetterPreview(kind) {
  const isRec = kind === 'rec';
  const box = $(isRec ? 'recLivePreview' : 'motLivePreview');
  const out = $(isRec ? 'recOutput' : 'motOutput');
  if (!box || !out) return;
  const text = out.value.trim();
  const isEnUi = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (!text) {
    box.innerHTML = `<div class="empty">${isEnUi ? 'Generate or paste the letter first to preview its formal layout.' : 'أنشئ الرسالة أو الصق نصها أولاً لمعاينة تنسيقها الرسمي.'}</div>`;
    return;
  }
  const lang = $(isRec ? 'recLanguage' : 'motLanguage')?.value || 'en';
  const isRtl = lang === 'ar' || (/[\u0600-\u06FF]/.test(text) && !/[A-Za-z]{4,}/.test(text));
  let badge = '';
  if (isRec) {
    const rType = $('recType')?.value || 'scholarship';
    badge = isRtl
      ? (rType === 'academic' ? 'خطاب توصية أكاديمي' : rType === 'professional' ? 'خطاب توصية مهني' : 'خطاب توصية للمنح والقبول')
      : (rType === 'academic' ? 'ACADEMIC RECOMMENDATION LETTER' : rType === 'professional' ? 'PROFESSIONAL RECOMMENDATION LETTER' : 'SCHOLARSHIP RECOMMENDATION LETTER');
  } else {
    const mType = $('motType')?.value || 'bachelor';
    badge = isRtl
      ? (mType === 'master' ? 'بيان الغرض من الدراسة (SOP)' : mType === 'job' ? 'خطاب التغطية الوظيفي' : 'رسالة الدافع (Motivation Letter)')
      : (mType === 'master' ? 'STATEMENT OF PURPOSE (SOP)' : mType === 'job' ? 'COVER LETTER' : 'MOTIVATION LETTER');
  }
  const words = text.split(/\s+/).filter(Boolean).length;
  const metaText = isRtl ? `${words} كلمة · معاينة جاهزة للطباعة` : `${words} words · Print-Ready Preview`;
  const paragraphs = text.split(/\r?\n\s*\r?\n+/).map(p => `<p>${esc(p.trim())}</p>`).join('');
  box.innerHTML = `
    <div class="letter-paper ${isRtl ? 'is-rtl' : ''} ${isRec ? 'is-rec' : ''}">
      <div class="letter-paper-head">
        <span class="letter-paper-badge">${badge}</span>
        <span class="letter-paper-meta">${metaText}</span>
      </div>
      <div class="letter-paper-body">${paragraphs}</div>
    </div>`;
}

function toggleLetterPreview(kind) {
  const isRec = kind === 'rec';
  const box = $(isRec ? 'recLivePreview' : 'motLivePreview');
  const btn = $(isRec ? 'recPreviewBtn' : 'motPreviewBtn');
  if (!box) return;
  const open = !box.classList.contains('open');
  box.classList.toggle('open', open);
  if (btn) btn.innerHTML = getLetterPreviewButtonLabel(kind, open);
  if (open) renderLiveLetterPreview(kind);
}

/* ==========================================================================
   Minhati AI v2.5.3 — Search Quick Chips & Clear Filters Helpers
   ========================================================================== */
async function applySearchChip(text) {
  const inp = $('query');
  if (!inp) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (isEn && /[\u0600-\u06FF]/.test(text)) {
    let en = getSessionEn(text);
    if (!en) {
      await fetchLiveEnBatch([text], trSessionId);
      en = getSessionEn(text) || text;
    }
    inp.value = en;
  } else {
    inp.value = text;
  }
  inp.focus();
  toast(isEn ? 'Query filled — click Search' : 'تمت تعبئة العبارة — اضغط على زر البحث');
}

function clearSearchFilters() {
  if ($('query')) $('query').value = '';
  if ($('applicantNationality')) $('applicantNationality').value = '';
  if ($('country')) $('country').value = '';
  if ($('searchLang')) $('searchLang').value = 'ar';
  if ($('searchScope')) $('searchScope').value = 'all';
  if ($('freshness')) $('freshness').value = '';
  if ($('searchStage')) $('searchStage').value = '';
  if ($('searchCombineToggle')) { $('searchCombineToggle').checked = false; setSearchMode(activeSearchMode); }
  toast((typeof currentUiLang !== 'undefined' && currentUiLang === 'en') ? 'Search filters cleared' : 'تم مسح جميع فلاتر البحث');
}

/* ==========================================================================
   Minhati AI v2.5.5 — Auto-Collapse Opportunity Form & Auto-Open on Edit
   ========================================================================== */
function syncOppFormFold() {
  const fold = $('oppFormFold');
  if (!fold) return;
  const hasOpps = (typeof getOpportunities === 'function' ? getOpportunities().length : 0) > 0;
  if (!hasOpps) fold.open = true;
  else if (!editingOpportunityId) fold.open = false;
}

/* ==========================================================================
   Minhati AI v2.5.7 — Clean Duplicate Leading Numbering in Interview Plan Preview
   ========================================================================== */
function cleanInterviewPlanPreview() {
  const box = $('intOutputPreview');
  if (!box) return;
  box.querySelectorAll('.ai-rich h1, .ai-rich h2, .ai-rich h3, .ai-rich h4, .ai-rich li').forEach(el => {
    el.innerHTML = el.innerHTML.replace(/^(\s*(?:<[^>]+>)*)(\d+)\.\s+\2\.\s+/, '$1$2. ');
  });
}

/* ==========================================================================
   Minhati AI v2.6.0 — Presentation Checklist Progress Counter
   ========================================================================== */
function updatePresChecklistBadge() {
  const badge = $('presCheckBadge');
  if (!badge) return;
  const boxes = document.querySelectorAll('#presentationChecks input[type="checkbox"]');
  const total = boxes.length || 8;
  const checked = Array.from(boxes).filter(b => b.checked).length;
  badge.textContent = `${checked} / ${total}`;
  badge.className = checked === total ? 'tag good' : 'tag';
}

/* ==========================================================================
   Minhati AI v2.6.3 — Preserve Active Page Across Desktop/Mobile Mode Reloads
   ========================================================================== */

window.addEventListener('pageshow', () => {
  const savedPage = getPersistedPageId();
  if (savedPage) {
    showPage(savedPage, { instantScroll: true, skipHash: false });
  }
});

/* ==========================================================================
   Minhati AI v2.6.4 — Final Quality Checklist Progress Counter
   ========================================================================== */
function updateQualChecklistBadge() {
  const badge = $('qualCheckBadge');
  if (!badge) return;
  const boxes = document.querySelectorAll('#finalQualityChecks input[type="checkbox"]');
  const total = boxes.length || 6;
  const checked = Array.from(boxes).filter(b => b.checked).length;
  badge.textContent = `${checked} / ${total}`;
  badge.className = checked === total ? 'tag good' : 'tag';
}

/* ==========================================================================
   Minhati AI v2.6.6 — Sync Quality Playbook Active Tab Badge
   ========================================================================== */
function syncQualityActiveBadge() {
  const lbl = $('qualityActiveLabel');
  if (!lbl) return;
  const activeBtn = document.querySelector('#quality .q-tab.active');
  if (!activeBtn) return;
  const rawText = activeBtn.querySelector('div')?.firstChild?.textContent || activeBtn.textContent || '';
  lbl.textContent = rawText.trim();
}

/* ==========================================================================
   Minhati AI v2.6.7 — Quality Playbook Search & Expand/Collapse Logic
   ========================================================================== */
function filterQualityItems(suffix = '') {
  const activePanel = document.querySelector('#quality .q-panel.active') || document.getElementById('quality');
  const input = (suffix && $('qualitySearchInput_' + suffix)) || activePanel?.querySelector('input[type="search"]');
  const statusEl = (suffix && $('qualitySearchStatus_' + suffix)) || activePanel?.querySelector('[id^="qualitySearchStatus_"]');
  if (!input) return;
  const q = String(input.value || '').trim().toLowerCase();

  const stickers = document.querySelectorAll('#quality .sticker');
  const cards = document.querySelectorAll('#quality .prompt-card');

  if (!q) {
    stickers.forEach(s => s.classList.remove('q-hidden'));
    cards.forEach(c => c.classList.remove('q-hidden'));
    if (statusEl) {
      statusEl.style.display = 'none';
      statusEl.textContent = '';
    }
    return;
  }

  let matchedStickers = 0;
  let matchedCards = 0;

  stickers.forEach(s => {
    const txt = String(s.textContent || '').toLowerCase();
    const hit = txt.includes(q);
    s.classList.toggle('q-hidden', !hit);
    if (hit) matchedStickers++;
  });

  cards.forEach(c => {
    const txt = String(c.textContent || '').toLowerCase();
    const hit = txt.includes(q);
    c.classList.toggle('q-hidden', !hit);
    if (hit) matchedCards++;
  });

  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.textContent = `نتائج البحث عن «${input.value.trim()}»: ${matchedStickers} بطاقة قاعدة و ${matchedCards} برومبت في الدليل.`;
  }
}

function clearQualitySearch(suffix = '') {
  const activePanel = document.querySelector('#quality .q-panel.active') || document.getElementById('quality');
  const input = (suffix && $('qualitySearchInput_' + suffix)) || activePanel?.querySelector('input[type="search"]');
  if (input) input.value = '';
  filterQualityItems(suffix);
}

function toggleAllQualityPrompts(expand) {
  const activePanel = document.querySelector('#quality .q-panel.active') || document.getElementById('quality');
  if (!activePanel) return;
  const cards = activePanel.querySelectorAll('.prompt-card:not(.q-hidden)');
  cards.forEach(c => {
    c.open = !!expand;
  });
  toast(expand ? 'تم فتح برومبتات القسم الحالي' : 'تم طي برومبتات القسم الحالي');
}

/* ==========================================================================
   Minhati AI v2.7.3 — Full EN/AR Sync (UI + AI Outputs) & Eligibility Profile Gate
   ========================================================================== */
function hasAcademicProfileForAnalysis() {
  if (!accountUser) return false;
  const p = profile();
  // Eligibility analysis is specifically for scholarship applicants, not employment profiles.
  if (!['bachelor','master'].includes(p.studyStage)) return false;
  const coreFields = [p.nationality, p.level, p.major1 || p.majors, p.grade, p.currentQualification || p.currentQualificationMaster];
  const filledCount = coreFields.filter(v => String(v ?? '').trim() !== '').length;
  return filledCount >= 2;
}

function renderEligibilityProfileGate() {
  const box = $('analysisProfileGate');
  if (!box) return;
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  if (!accountUser) {
    box.className = 'notice warning';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? '<b>Sign in required:</b> Sign in or create an account to use your saved Academic Profile for eligibility analysis.'
      : '<b>يلزم تسجيل الدخول:</b> سجّل الدخول أو أنشئ حساباً لاستخدام ملفك الأكاديمي في تحليل الأهلية.';
    return;
  }
  const selectedProfile = profile();
  if (selectedProfile.studyStage === 'job') {
    box.className = 'notice info';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? '<b>Employment profile selected:</b> This analyzer checks scholarship eligibility only. Your employment profile is used by the CV, cover-letter, professional-reference and job-document tools.'
      : '<b>مسار التوظيف محدد:</b> أداة تحليل الأهلية مخصصة لشروط المنح الدراسية فقط. ملف التوظيف مرتبط باستوديو السيرة الذاتية وخطاب التغطية والتوصية المهنية ومستندات العمل.';
    return;
  }
  const ready = hasAcademicProfileForAnalysis();
  if (ready) {
    box.className = 'notice info';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? `<b>Academic Profile Connected:</b> Eligibility analysis will compare the pasted requirements strictly against your saved Academic Profile.`
      : `<b>ملفك الأكاديمي جاهز للتحليل:</b> سيتم مقارنة شروط الإعلان الملصق بدقة مع بيانات ملفك الأكاديمي المحفوظة.`;
  } else {
    box.className = 'notice warning';
    box.style.display = 'block';
    box.innerHTML = isEn
      ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <span><b>Complete your Academic Profile first:</b> Eligibility analysis is locked until you enter at least 2 core details (such as Nationality, Target Degree, Major, or GPA) in «My Profile» so the AI can evaluate your actual eligibility accurately.</span>
          <button type="button" class="primary" onclick="showPage('profile')" style="min-height:34px;padding:6px 12px;font-size:12px">Complete My Profile</button>
        </div>`
      : `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <span><b>يجب إكمال ملفك الشخصي أولاً:</b> لا يعمل تحليل الأهلية قبل إدخال بياناتك الأساسية (مثل الجنسية، المرحلة المطلوبة، التخصص، أو المعدل) في «ملفي الشخصي» ليتمكن النظام من التحليل بدقة حسب ملفك.</span>
          <button type="button" class="primary" onclick="showPage('profile')" style="min-height:34px;padding:6px 12px;font-size:12px">إكمال ملفي الشخصي</button>
        </div>`;
  }
}

// Sync all Search Mode cards, notes, labels & context previews to English/Arabic
function syncSearchModeTranslations() {
  const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
  const cards = {
    global:  isEn ? ['Open Global Search', 'By search query only'] : ['بحث عالمي مفتوح', 'بعبارة البحث فقط'],
    profile: isEn ? ['By My Profile', 'From your academic data'] : ['حسب ملفي الشخصي', 'من بياناتك الأكاديمية'],
    filters: isEn ? ['By Custom Filters', 'Country, nationality & level'] : ['حسب الاختيارات', 'الدولة والجنسية والمرحلة'],
    sources: isEn ? ['My Trusted Sources', 'Added domains only'] : ['ضمن مصادري', 'المواقع المضافة فقط']
  };
  document.querySelectorAll('.search-mode-btn').forEach(btn => {
    const m = btn.dataset.searchMode;
    if (cards[m]) {
      const b = btn.querySelector('b'), sm = btn.querySelector('small');
      if (b) b.textContent = cards[m][0];
      if (sm) sm.textContent = cards[m][1];
    }
  });

  const cfgEn = {
    global:  { note: 'Searches the open global web using your query only, without mixing your profile or other filters.', qLabel: 'Global Search Query', qPh: 'e.g., Fully funded undergraduate scholarships in Software Engineering', btnText: 'Search Globally', btnIcon: 'globe' },
    profile: { note: 'Automatically searches based on your saved Academic Profile (degree, major, nationality, funding, prep year).', qLabel: 'Extra keywords on top of your profile (optional)', qPh: 'Optional: add a year like 2027 or a country, or leave blank...', btnText: 'Search by My Profile', btnIcon: 'user' },
    filters: { note: 'Searches using your query combined with the filters you choose below (nationality, destination, stage, freshness).', qLabel: 'Search Query (optional with filters)', qPh: 'e.g., Fully funded scholarships, internship, or job...', btnText: 'Search by Filters', btnIcon: 'search' },
    sources: { note: 'Restricts search strictly to the official domains added in «My Sources».', qLabel: 'What are you looking for inside your sources?', qPh: 'e.g., Bachelor scholarships, prep year, Master...', btnText: 'Search My Sources', btnIcon: 'bookmark' }
  };

  if (isEn) {
    const combined = typeof isProfileSourcesCombined === 'function' && isProfileSourcesCombined();
    let c = cfgEn[activeSearchMode] || cfgEn.global;
    if (combined) {
      c = {
        note: 'Automatically searches using your Academic Profile (degree, major, nationality, funding, prep year) strictly inside your added «My Sources» domains.',
        qLabel: 'Extra keywords on top of your profile & sources (optional)',
        qPh: 'Optional: add a year like 2027 or a country, or leave blank to match your profile inside your sources...',
        btnText: 'Search My Sources by Profile',
        btnIcon: 'sparkles'
      };
    }
    if ($('searchModeNote')) $('searchModeNote').textContent = c.note;
    if ($('searchQueryLabel')) $('searchQueryLabel').textContent = c.qLabel;
    if ($('query')) $('query').placeholder = c.qPh;
    if ($('searchCombineTitle')) {
      $('searchCombineTitle').textContent = activeSearchMode === 'profile'
        ? 'Restrict profile search to «My Sources» only'
        : 'Match «My Sources» search with my Academic Profile';
    }
    if ($('searchCombineSub')) {
      $('searchCombineSub').textContent = activeSearchMode === 'profile'
        ? 'Searches using your academic profile strictly inside the domains added in My Sources.'
        : 'Finds opportunities inside your added sources that match your degree, major, nationality, and funding.';
    }
    if ($('searchCombineBadge')) $('searchCombineBadge').textContent = 'Active';
    const btn = $('searchBtn');
    if (btn && !btn.disabled) btn.innerHTML = `${svgIcon(c.btnIcon)}<span>${c.btnText}</span>`;
    const clr = $('searchClearBtn');
    if (clr) clr.innerHTML = `${svgIcon('refresh')}<span>Clear Fields</span>`;
    // Translate profile & sources preview headers if visible
    const profBox = $('searchProfilePreview');
    if (profBox) {
      const p = profile();
      const items = [
        ['Degree', p.level], ['Major', p.major1 || p.majors], ['Nationality', p.nationality],
        ['Funding', p.funding], ['Prep Year', p.prep], ['Intake', p.intake], ['GPA', p.grade ? `${p.grade}%` : '']
      ].filter(([, v]) => String(v || '').trim() !== '');
      if (items.length) {
        profBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('user')}Your Academic Profile Data Used for Search</b><button type="button" class="light" onclick="showPage('profile')" style="min-height:30px;padding:4px 10px;font-size:12px">Edit Profile</button></div><div class="search-context-pills">${items.map(([k, v]) => `<span class="tag">${esc(k)}: ${esc(v)}</span>`).join('')}</div>`;
      } else {
        profBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('alert')}Your Academic Profile is Empty</b><button type="button" class="teal-btn" onclick="showPage('profile')" style="min-height:30px;padding:4px 10px;font-size:12px">Complete Profile Now</button></div><div class="muted">Add your degree, major, and nationality in «My Profile» so the engine can search accurately for you.</div>`;
      }
    }
    const srcBox = $('searchSourcesPreview');
    if (srcBox) {
      const sources = get('minhati_sources', []);
      if (sources.length) {
        srcBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('bookmark')}Added Sources (${sources.length})</b><button type="button" class="light" onclick="showPage('sources')" style="min-height:30px;padding:4px 10px;font-size:12px">Manage Sources</button></div><div class="search-context-pills">${sources.map(s => `<span class="tag good">${esc(s.name || hostOf(s.url))}</span>`).join('')}</div>`;
      } else {
        srcBox.innerHTML = `<div class="search-context-head"><b>${svgIcon('alert')}No Sources Added Yet</b><button type="button" class="teal-btn" onclick="showPage('sources')" style="min-height:30px;padding:4px 10px;font-size:12px">Add Sources Now</button></div><div class="muted">Add official university or scholarship domains in «My Sources» to restrict search to them.</div>`;
      }
    }
  } else {
    const clr = $('searchClearBtn');
    if (clr) clr.innerHTML = `${svgIcon('refresh')}<span>مسح الحقول</span>`;
  }
}

// Live-translate PDF exports when UI is set to English
(function initLivePdfTranslationHooks() {

  // Live-translate PDF Progress Summary (exportNotesReport) into clean LTR English when in English mode
  const _origExportNotes = window.exportNotesReport;
  if (typeof _origExportNotes === 'function') {
    window.exportNotesReport = async function() {
      if (!accountRequireWorkspaceAccess('profile')) return;
      if (currentUiLang !== 'en') return _origExportNotes.apply(this, arguments);

      const p = profile();
      const opportunities = getOpportunities();
      const saved = get('minhati_saved', []);
      const docSummary = (typeof getActiveDocsTrackSummary === 'function')
        ? getActiveDocsTrackSummary()
        : { items: (typeof docsList !== 'undefined' ? docsList : []).map((t, i) => ({ title: t, done: get('minhati_docs', []).includes(i) })), doneCount: get('minhati_docs', []).length, totalCount: (typeof docsList !== 'undefined' ? docsList.length : 8) };
      const analysis = String(get('minhati_analysis_text_v1', '') || '').trim();

      const profilePairsRaw = [
        ['Full Name', $('cvFullName')?.value.trim() || p.name || p.fullName],
        ['Nationality', p.nationality],
        ['Current Residence', p.residence],
        ['Origin / City', p.origin],
        ['Current Qualification', p.currentQualification],
        ['Academic Track', p.branch],
        ['GPA / Percentage', p.grade ? `${p.grade}%` : ''],
        ['High School Cohort', p.cohort],
        ['Certificate Issue Year', p.gradyear],
        ['Target Degree', p.level],
        ['Primary Major', p.major1],
        ['Alternative Majors', p.majors],
        ['English Level', p.english],
        ['Language Test', p.test],
        ['SAT', p.sat],
        ['Funding Needed', p.funding],
        ['Target Intake', p.intake],
        ['Prep Language Year', p.prep],
        ['Certificate Note', p.certificateNote],
        ['Additional Notes', p.extra]
      ].filter(([, val]) => String(val ?? '').trim() !== '');

      const hasAnyData = profilePairsRaw.length > 0 || opportunities.length > 0 || saved.length > 0 || docSummary.doneCount > 0 || analysis.length > 0;
      if (!hasAnyData) {
        toast('Enter your academic profile or add at least one opportunity before generating your PDF summary.');
        return;
      }

      const toTr = [];
      profilePairsRaw.forEach(([, v]) => { if (/[\u0600-\u06FF]/.test(String(v))) toTr.push(String(v)); });
      opportunities.forEach(o => {
        [o.name, o.provider, o.eligibilityNote, o.missing, o.notes].forEach(v => {
          if (v && /[\u0600-\u06FF]/.test(String(v))) toTr.push(String(v));
        });
      });
      saved.forEach(s => {
        [s.title, s.provider, s.country, s.funding, s.deadline].forEach(v => {
          if (v && /[\u0600-\u06FF]/.test(String(v))) toTr.push(String(v));
        });
      });
      docSummary.items.forEach(it => {
        if (it.title && /[\u0600-\u06FF]/.test(it.title)) toTr.push(it.title);
      });

      if (toTr.length) {
        toast('Preparing your English PDF summary...');
        await fetchLiveEnBatch(toTr, trSessionId);
      }
      const trVal = v => {
        const s = String(v ?? '').trim();
        if (!s || !/[\u0600-\u06FF]/.test(s)) return s;
        return getSessionEn(s) || s;
      };

      const now = new Date();
      const stamp = now.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
      const urgentCount = opportunities.filter(o => !['Submitted', 'Result Out'].includes(o.status) && o.eligible !== 'no' && (() => {
        const d = calcOppDates(o).days; return d !== null && d >= 0 && d <= 7;
      })()).length;

      const kpis = [];
      if (opportunities.length) kpis.push({ num: opportunities.length, label: 'Tracked Opportunities', tone: 'blue' });
      if (urgentCount) kpis.push({ num: urgentCount, label: 'Urgent (≤7d)', tone: 'danger' });
      if (docSummary.doneCount) kpis.push({ num: `${docSummary.doneCount}/${docSummary.totalCount}`, label: 'Ready Documents', tone: 'teal' });
      if (saved.length) kpis.push({ num: saved.length, label: 'Saved Listings', tone: 'gold' });

      let htmlBlocks = '';
      if (kpis.length) {
        htmlBlocks += `<div class="kpi-strip">${kpis.map(k => `<div class="kpi ${k.tone}"><b>${esc(k.num)}</b><span>${esc(k.label)}</span></div>`).join('')}</div>`;
      }
      if (profilePairsRaw.length) {
        htmlBlocks += `<section class="sec"><h2>Academic Profile Summary</h2><div class="kv-grid">${profilePairsRaw.map(([k, v]) => `<div class="kv-item"><span class="kv-k">${esc(k)}</span><span class="kv-v">${esc(trVal(v))}</span></div>`).join('')}</div></section>`;
      }
      if (opportunities.length) {
        const oppCards = opportunities.map((o, idx) => {
          const dates = calcOppDates(o);
          const badgeTone = o.eligible === 'yes' ? 'good' : o.eligible === 'no' ? 'bad' : 'warn';
          const eligLabel = o.eligible === 'yes' ? 'Eligible' : o.eligible === 'no' ? 'Not Eligible' : 'Needs Check';
          const url = safeUrl(o.url || '');
          const details = [
            ['Provider', trVal(o.provider)],
            ['Deadline', [o.deadline, o.deadlineTime].filter(Boolean).join(' · ')],
            ['Recommended Start', dates.startDate && dates.startDate !== 'غير محدد' ? dates.startDate : ''],
            ['Status', o.status],
            ['Eligibility Note', trVal(o.eligibilityNote)],
            ['Missing / Gaps', trVal(o.missing)],
            ['Notes', trVal(o.notes)]
          ].filter(([, v]) => String(v ?? '').trim() !== '');
          return `<div class="opp-item"><div class="opp-head"><div><b>${idx + 1}. ${esc(trVal(o.name))}</b>${url ? `<div class="opp-url">${esc(hostOf(url))}</div>` : ''}</div><span class="pill ${badgeTone}">${esc(eligLabel)}</span></div><div class="opp-details">${details.map(([k, v]) => `<div><strong>${esc(k)}:</strong> ${esc(v)}</div>`).join('')}</div></div>`;
        }).join('');
        htmlBlocks += `<section class="sec"><h2>Tracked Opportunities (${opportunities.length})</h2>${oppCards}</section>`;
      }
      if (docSummary.doneCount) {
        const doneItems = docSummary.items.filter(x => x.done);
        htmlBlocks += `<section class="sec"><h2>Ready Documents (${docSummary.doneCount}/${docSummary.totalCount})</h2><ul class="doc-list">${doneItems.map(it => `<li>✓ ${esc(trVal(it.title))}</li>`).join('')}</ul></section>`;
      }
      if (saved.length) {
        htmlBlocks += `<section class="sec"><h2>Saved Listings (${saved.length})</h2><ul class="doc-list">${saved.slice(0, 12).map(s => `<li><b>${esc(trVal(s.title))}</b>${s.country ? ` — ${esc(trVal(s.country))}` : ''}${s.deadline ? ` (Deadline: ${esc(trVal(s.deadline))})` : ''}</li>`).join('')}</ul></section>`;
      }

      const docHtml = `<!DOCTYPE html><html lang="en" dir="ltr"><head><meta charset="utf-8"><title>Minhati AI — Progress Summary</title><style>
        *{box-sizing:border-box} body{margin:0;padding:28px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0F172A;background:#fff;line-height:1.6}
        .hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0F172A;padding-bottom:14px;margin-bottom:20px}
        .hdr h1{margin:0;font-size:22px;color:#0F172A} .hdr small{color:#64748B;font-size:12px}
        .brand{font-weight:800;color:#D97706;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
        .kpi-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:20px}
        .kpi{border:1px solid #E2E8F0;border-radius:10px;padding:12px;background:#F8FAFC}
        .kpi b{display:block;font-size:20px;color:#0F172A} .kpi span{font-size:11.5px;color:#64748B}
        .kpi.danger b{color:#DC2626} .kpi.teal b{color:#059669} .kpi.gold b{color:#B45309}
        .sec{margin-bottom:22px;page-break-inside:avoid} .sec h2{font-size:15px;margin:0 0 10px;padding-bottom:6px;border-bottom:1px solid #E2E8F0;color:#0F172A}
        .kv-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 16px}
        .kv-item{padding:7px 10px;border:1px solid #E2E8F0;border-radius:8px;background:#F8FAFC}
        .kv-k{display:block;font-size:11px;color:#64748B;font-weight:700} .kv-v{font-size:13px;color:#0F172A;font-weight:600}
        .opp-item{border:1px solid #E2E8F0;border-radius:10px;padding:12px;margin-bottom:10px}
        .opp-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}
        .opp-url{font-size:11px;color:#2563EB}
        .pill{padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700}
        .pill.good{background:#ECFDF5;color:#059669} .pill.warn{background:#FFFBEB;color:#B45309} .pill.bad{background:#FEF2F2;color:#DC2626}
        .opp-details{font-size:12.5px;color:#334155;display:grid;gap:3px}
        .doc-list{margin:0;padding-left:18px;font-size:13px;color:#334155} .doc-list li{margin:4px 0}
        .ftr{margin-top:26px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;display:flex;justify-content:space-between}
        @media print{body{padding:0}}
      </style></head><body>
        <div class="hdr"><div><div class="brand">MINHATI AI · PERSONAL WORKSPACE</div><h1>Scholarship Progress Summary</h1></div><small>Generated: ${esc(stamp)}</small></div>
        ${htmlBlocks}
        <div class="ftr"><span>Minhati AI — Personal Scholarship Tracker</span><span>Always verify requirements on official portals</span></div>
        <script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script>
      </body></html>`;

      const win = window.open('', '_blank', 'width=920,height=780');
      if (win) { win.document.open(); win.document.write(docHtml); win.document.close(); }
      else toast('Please allow pop-ups to print or save your English PDF summary.');
    };
  }

  // Live-translate exportTextPDF headers/content if triggered in English mode
  const _origExportTextPDF = window.exportTextPDF;
  if (typeof _origExportTextPDF === 'function') {
    window.exportTextPDF = async function(outputId, title, subtitle) {
      if (currentUiLang === 'en') {
        const items = [title, subtitle].filter(s => s && /[\u0600-\u06FF]/.test(s));
        if (items.length) await fetchLiveEnBatch(items, trSessionId);
        title = getSessionEn(title) || title;
        subtitle = getSessionEn(subtitle) || subtitle;
      }
      return _origExportTextPDF.call(this, outputId, title, subtitle);
    };
  }

})();

/* ==========================================================================
   Minhati AI v2.8.0 — Smart Input Quality Guard & Token-Saving Protection
   (Zero-Token Client-Side Anti-Gibberish + Semantic AI Guard)
   ========================================================================== */
const KEYBOARD_SMASH_SEQS = [
  'ضصثق', 'صثقف', 'ثقفغ', 'قفغع', 'فغعه', 'غعهخ', 'عهخح', 'هخحج',
  'شسيب', 'سيبل', 'يبلا', 'بلات', 'لاتن', 'اتنم', 'تنمك', 'نمكط',
  'ئءؤر', 'ءؤرل', 'ؤرلا', 'رلاى', 'لاىة', 'اىةو', 'ىةوز', 'ةوزظ',
  'qwer', 'wert', 'erty', 'rtyu', 'tyui', 'yuio', 'uiop',
  'asdf', 'sdfg', 'dfgh', 'fghj', 'ghjk', 'hjkl',
  'zxcv', 'xcvb', 'cvbn', 'vbnm'
];

function flagInvalidField(el, msg) {
  if (el) {
    el.classList.remove('input-guard-error');
    void el.offsetWidth;
    el.classList.add('input-guard-error');
    try { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch {}
    setTimeout(() => { el.classList.remove('input-guard-error'); }, 3200);
  }
  toast(msg);
}

/**
 * Inspects user input for gibberish, repeated letters/words, keyboard mashing,
 * or insufficient detail before spending any AI / search tokens.
 * Returns { ok: true } or { ok: false, reasonAr: string, reasonEn: string }
 */
function checkSmartTextQuality(rawText, opts = {}) {
  const {
    fieldAr = 'هذا الحقل',
    fieldEn = 'this field',
    minChars = 3,
    minWords = 1,
    allowShortEntity = false
  } = opts;

  const text = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!text) {
    return {
      ok: false,
      reasonAr: `يرجى ملء خانة «${fieldAr}» بمعلومات حقيقية أولاً.`,
      reasonEn: `Please fill in «${fieldEn}» with real information first.`
    };
  }

  // Strip URLs before checking letter/word patterns
  const noUrls = text.replace(/https?:\/\/\S+/gi, ' ').replace(/\s+/g, ' ').trim();
  const lettersOnly = noUrls.replace(/[^\u0600-\u06FFa-zA-Z]/g, '');

  // Must contain actual letters (not just numbers or symbols)
  if (lettersOnly.length < Math.min(2, minChars)) {
    return {
      ok: false,
      reasonAr: `النص في «${fieldAr}» لا يحتوي على كلمات مفهومة — أدخل معلومات حقيقية.`,
      reasonEn: `Input in «${fieldEn}» does not contain meaningful words — please enter real details.`
    };
  }

  // Detect repeated single character spam (e.g. بببببب, aaaaaa, هههههه)
  if (/(.)\1{3,}/u.test(noUrls)) {
    return {
      ok: false,
      reasonAr: `تم رصد تكرار عشوائي للأحرف في «${fieldAr}». أدخل نصاً حقيقياً ومفهوماً لتجنّب إهدار التوكن.`,
      reasonEn: `Repeated character spam detected in «${fieldEn}». Please enter real, meaningful details.`
    };
  }

  // Detect keyboard smash sequences
  const lowerNoUrls = noUrls.toLowerCase();
  // Match complete tokens only; substring checks can reject legitimate words
  // that happen to contain a keyboard-row sequence.
  const keyboardTokens = lowerNoUrls.match(/[\u0600-\u06FFa-z]+/g) || [];
  const hasKeyboardMash = keyboardTokens.some(token => {
    if (/[\u0600-\u06FF]/.test(token)) {
      // Arabic sequences are rejected only as a whole token, never inside a word.
      return KEYBOARD_SMASH_SEQS.some(seq => token === seq);
    }
    // Latin keyboard-row runs are recognizable even when typed as a longer
    // uninterrupted run (e.g. qwertyuiop / asdfghjkl / zxcvbnm).
    return token.length >= 5 && token.length <= 14 &&
      /(?:qwertyuiop|asdfghjkl|zxcvbnm|qwerty|asdfgh|zxcvbn)/.test(token);
  });
  if (hasKeyboardMash) {
    return {
      ok: false,
      reasonAr: `النص في «${fieldAr}» يبدو كضغط عشوائي على لوحة المفاتيح. أدخل معلومات حقيقية واضحة.`,
      reasonEn: `Input in «${fieldEn}» looks like random keyboard mashing. Please enter real details.`
    };
  }

  // Detect single-letter dominance (e.g. "ب ب ب ب ب" or "با با با با")
  if (lettersOnly.length >= 6) {
    const freq = {};
    for (const ch of lettersOnly.toLowerCase()) freq[ch] = (freq[ch] || 0) + 1;
    const uniqueLetters = Object.keys(freq).length;
    const maxCount = Math.max(...Object.values(freq));
    if (uniqueLetters <= 2 || (maxCount / lettersOnly.length) > 0.58) {
      return {
        ok: false,
        reasonAr: `النص في «${fieldAr}» يحتوي على تكرار غير مفهوم للأحرف. اكتب تفاصيل حقيقية ليستطيع النظام مساعدتك بدقة.`,
        reasonEn: `Input in «${fieldEn}» contains repetitive nonsense characters. Please provide real details.`
      };
    }
  }

  // Tokenize words
  const words = noUrls.split(/\s+/).filter(w => /[\u0600-\u06FFa-zA-Z0-9]/.test(w));

  // Detect consecutive repeated word spam (e.g. "با با با", "تست تست تست", "bla bla bla")
  if (/(?:^|\s)([^\s]{1,15})(?:\s+\1){2,}(?=\s|$)/iu.test(noUrls)) {
    return {
      ok: false,
      reasonAr: `تم رصد تكرار عشوائي للكلمات في «${fieldAr}». أدخل وصفاً حقيقياً بدلاً من الكلمات المكررة.`,
      reasonEn: `Repeated word spam detected in «${fieldEn}». Please enter genuine details.`
    };
  }

  // Detect low unique-word diversity on multi-word inputs
  if (words.length >= 4) {
    const normWords = words.map(w => w.toLowerCase().replace(/[^\u0600-\u06FFa-z0-9]/g, '')).filter(Boolean);
    const uniqueWords = new Set(normWords).size;
    if (normWords.length >= 4 && (uniqueWords / normWords.length) < 0.42) {
      return {
        ok: false,
        reasonAr: `النص في «${fieldAr}» مكرر وغير مفيد للتحليل. اكتب معلومات حقيقية ومتنوعة.`,
        reasonEn: `Input in «${fieldEn}» is overly repetitive. Please write real, specific details.`
      };
    }
    // Detect noise made mostly of 1-2 character fragments (e.g. "با تا ثا جا حا")
    const shortTokens = normWords.filter(w => w.length <= 2).length;
    // Arabic naturally uses many short particles (في، من، على، مع، لا).
    // Only flag short-fragment noise when it dominates a sufficiently long,
    // highly fragmented input rather than ordinary connected prose.
    if (normWords.length >= 8 && shortTokens >= 6 && (shortTokens / normWords.length) > 0.78) {
      return {
        ok: false,
        reasonAr: `النص في «${fieldAr}» يبدو كمقاطع أو أحرف متفرقة غير مفهومة. اكتب جملاً واضحة.`,
        reasonEn: `Input in «${fieldEn}» looks like random short fragments. Please write clear sentences.`
      };
    }
  }

  // Detect only clearly abnormal, very long unspaced strings.
  // Arabic compounds and text extracted from documents can contain long words.
  if (words.some(w => w.replace(/[^\u0600-\u06FFa-zA-Z]/g, '').length >= 36)) {
    return {
      ok: false,
      reasonAr: `النص في «${fieldAr}» يحتوي على سلسلة أحرف متلاصقة غير مفهومة. اكتب كلمات واضحة.`,
      reasonEn: `Input in «${fieldEn}» contains an unreadable unspaced string. Please write clear words.`
    };
  }

  // Length & word-count checks (skip strict word count for short entity names like DAAD / MIT / كيا)
  if (!allowShortEntity) {
    if (text.length < minChars || words.length < minWords) {
      return {
        ok: false,
        reasonAr: `المعلومات في «${fieldAr}» قصيرة جداً (${words.length} كلمة). اكتب على الأقل ${minWords} كلمات حقيقية حتى يبني النظام مخرجاً دقيقاً دون هدر للتوكن.`,
        reasonEn: `Details in «${fieldEn}» are too brief (${words.length} words). Please provide at least ${minWords} meaningful words.`
      };
    }
  } else if (text.length < minChars) {
    return {
      ok: false,
      reasonAr: `أدخل اسماً واضحاً في خانة «${fieldAr}».`,
      reasonEn: `Please enter a clear name in «${fieldEn}».`
    };
  }

  return { ok: true };
}

function guardField(elOrId, opts) {
  const el = typeof elOrId === 'string' ? $(elOrId) : elOrId;
  const val = el ? el.value : '';
  const res = checkSmartTextQuality(val, opts);
  if (!res.ok) {
    const isEn = typeof currentUiLang !== 'undefined' && currentUiLang === 'en';
    flagInvalidField(el, isEn ? res.reasonEn : res.reasonAr);
    return false;
  }
  return true;
}

/* ==========================================================================
   Minhati AI v2.8.1 — Dynamic PWA Manifest & Full JSON Backup / Restore
   ========================================================================== */
(function initDynamicPwaManifest() {
  try {
    const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><path d="M256 104l36.8 107.2L400 248l-107.2 36.8L256 392l-36.8-107.2L112 248l107.2-36.8z" fill="#F59E0B"/><circle cx="384" cy="128" r="24" fill="#10B981"/></svg>`;
    const iconUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg);
    const startUrl = window.location.href.split('#')[0];
    const manifestObj = {
      name: 'منحتي AI | مساحة العمل الذكية للمنح',
      short_name: 'منحتي AI',
      description: 'مساحة عمل ذكية للبحث العالمي عن المنح الدراسية الممولة ومتابعة المواعيد وبناء السيرة الذاتية والرسائل.',
      start_url: startUrl,
      scope: './',
      display: 'standalone',
      orientation: 'any',
      background_color: '#0F172A',
      theme_color: '#0F172A',
      dir: 'rtl',
      lang: 'ar',
      icons: [
        { src: iconUrl, sizes: '192x192', type: 'image/svg+xml', purpose: 'any maskable' },
        { src: iconUrl, sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' }
      ]
    };
    const blob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
    const url = URL.createObjectURL(blob);
    const link = $('pwaManifestLink');
    if (link) link.setAttribute('href', url);
  } catch {}
})();

/* ==========================================================================
   Minhati AI v3.1 — Bilingual Device-Aware Cinema Engine + Bezier Comets
   ========================================================================== */
(function initMinhatiEntrySplashV31() {
  const splash = document.getElementById('minhatiSplash');
  if (!splash) return;

  const SPLASH_I18N = {
    ar: {
      dir: 'rtl',
      dialogLabel: 'مرحباً بك في منحتي AI',
      topBadge: 'منحتي AI · محرك المنح الذكي',
      cvTitle: 'السيرة الذاتية',
      cvSub: 'معايير ATS العالمية',
      motTitle: 'خطاب الدافع',
      motSub: 'رؤية وأهداف مقنعة',
      recTitle: 'رسالة التوصية',
      recSub: 'توثيق أكاديمي ومهني',
      hubTitle: 'المقابلة',
      hubSub: 'بوابة القبول',
      winBadge: 'الحصول على منحة',
      brandHtml: 'منحتي <span>AI</span>',
      pipCV: 'السيرة',
      pipMot: 'الدافع',
      pipRec: 'التوصية',
      pipWin: 'المنحة',
      headlineInit: 'كل مستند متقن يقودك نحو المقابلة… ومنها إلى منحتك',
      headlineBurst: 'ملفك متكامل… مرحباً بك في مساحة عمل منحتي AI',
      stepInit: 'تهيئة بوابة التقديم الذكية',
      stepCV: 'السيرة الذاتية تصنع الانطباع الأول',
      stepMot: 'خطاب الدافع يثبت أهليتك ورؤيتك',
      stepRec: 'رسالة التوصية توثّق جاهزيتك للمقابلة',
      stepCharge: 'دمج المسارات في ملف تقديم متكامل…',
      stepBurst: 'الحصول على منحة · أهلاً بك في منحتي AI',
      stepLaunch: 'انطلاق منصة منحتي AI',
      enterBtn: 'الدخول المباشر للمنصة',
      enterArrow: '←'
    },
    en: {
      dir: 'ltr',
      dialogLabel: 'Welcome to Minhati AI',
      topBadge: 'MINHATI AI · SCHOLARSHIP ENGINE',
      cvTitle: 'Resume / CV',
      cvSub: 'ATS & Europass Ready',
      motTitle: 'Motivation Letter',
      motSub: 'SOP & Vision',
      recTitle: 'Recommendation',
      recSub: 'Academic & Pro',
      hubTitle: 'Interview',
      hubSub: 'Acceptance Gate',
      winBadge: 'Scholarship Unlocked',
      brandHtml: 'Minhati <span>AI</span>',
      pipCV: 'CV',
      pipMot: 'Motivation',
      pipRec: 'Reference',
      pipWin: 'Scholarship',
      headlineInit: 'Every polished document leads to the interview… and your scholarship',
      headlineBurst: 'Your application is unified… Welcome to Minhati AI',
      stepInit: 'Initializing smart scholarship workspace',
      stepCV: 'Your CV builds a standout first impression',
      stepMot: 'Your motivation letter proves vision & fit',
      stepRec: 'Your recommendation validates interview readiness',
      stepCharge: 'Unifying your application streams…',
      stepBurst: 'Scholarship Unlocked · Welcome to Minhati AI',
      stepLaunch: 'Launching Minhati AI Workspace',
      enterBtn: 'Enter Workspace Directly',
      enterArrow: '→'
    }
  };

  function getActiveSplashLang() {
    if (typeof currentUiLang === 'string' && (currentUiLang === 'en' || currentUiLang === 'ar')) {
      return currentUiLang;
    }
    if (typeof window.getMinhatiPreferredLang === 'function') {
      return window.getMinhatiPreferredLang();
    }
    return document.documentElement.lang === 'en' ? 'en' : 'ar';
  }

  let splashLang = getActiveSplashLang();

  function applySplashLocale(lang) {
    splashLang = lang === 'en' ? 'en' : 'ar';
    const L = SPLASH_I18N[splashLang];
    splash.setAttribute('aria-label', L.dialogLabel);

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const setDir = (id, d) => { const el = document.getElementById(id); if (el) el.setAttribute('dir', d); };

    setDir('splashTopMark', L.dir);
    setDir('splashPillCV', L.dir);
    setDir('splashPillMot', L.dir);
    setDir('splashPillRec', L.dir);
    setDir('splashHub', L.dir);
    setDir('splashCinemaHud', L.dir);

    setText('splashTopBadgeText', L.topBadge);
    setText('splashNodeCVTitle', L.cvTitle);
    setText('splashNodeCVSub', L.cvSub);
    setText('splashNodeMotTitle', L.motTitle);
    setText('splashNodeMotSub', L.motSub);
    setText('splashNodeRecTitle', L.recTitle);
    setText('splashNodeRecSub', L.recSub);
    setText('splashHubTitle', L.hubTitle);
    setText('splashHubSub', L.hubSub);
    setText('splashHubBadge', L.winBadge);
    const brandEl = document.getElementById('splashHubBrand');
    if (brandEl) brandEl.innerHTML = L.brandHtml;

    setText('splashPipCV', L.pipCV);
    setText('splashPipMot', L.pipMot);
    setText('splashPipRec', L.pipRec);
    setText('splashPipWin', L.pipWin);
    setText('splashEnterText', L.enterBtn);
    setText('splashEnterArrow', L.enterArrow);
  }

  window.syncMinhatiSplashLang = function(lang) {
    applySplashLocale(lang || getActiveSplashLang());
    if (!dismissed) layoutSplashConduits();
  };

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fillEl = document.getElementById('splashProgressFill');
  const pctEl = document.getElementById('splashPctLabel');
  const stepEl = document.getElementById('splashStepLabel');
  const headlineEl = document.getElementById('splashHeadline');
  const hubEl = document.getElementById('splashHub');
  const canvas = document.getElementById('splashParticlesCanvas');

  let dismissed = false;
  let rafId = null;
  let lastTime = 0;
  let seqStartTs = 0;
  const seqTotalMs = 4750;
  let timers = [];
  let audioCtx = null;

  let ambientStars = [];
  let burstSparks = [];
  let glitterEmbers = [];
  let canvasRings = [];
  let comets = [];
  let flashAlpha = 0;
  let burstRaysAlpha = 0;
  let burstRaysAngle = 0;
  let ctx = null;
  let W = window.innerWidth;
  let H = window.innerHeight;
  let hubCenter = { x: W / 2, y: H * 0.44 };
  let conduitGeom = {};

  function ensureAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  ensureAudio();
  ['pointerdown', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => { ensureAudio(); }, { once: true, passive: true });
  });

  function playTone(freq, duration, type, vol) {
    try {
      const ac = ensureAudio();
      if (!ac || ac.state === 'suspended') return;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(0.0008, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(vol || 0.06, ac.currentTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + (duration || 0.28));
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + (duration || 0.28) + 0.02);
    } catch (_) {}
  }

  function playBurstChord() {
    playTone(523.25, 0.55, 'sine', 0.065);
    setTimeout(() => playTone(659.25, 0.55, 'sine', 0.055), 45);
    setTimeout(() => playTone(783.99, 0.65, 'triangle', 0.055), 90);
    setTimeout(() => playTone(1046.5, 0.78, 'sine', 0.045), 140);
  }

  function updateHubCenter() {
    const arena = document.getElementById('splashConstellation');
    if (arena) {
      const aRect = arena.getBoundingClientRect();
      if (aRect.width > 0 && aRect.height > 0) {
        hubCenter = { x: aRect.left + aRect.width / 2, y: aRect.top + aRect.height / 2 };
        return;
      }
    }
    hubCenter = { x: W / 2, y: H * 0.44 };
  }

  function layoutSplashConduits() {
    const arena = document.getElementById('splashConstellation');
    const svg = document.getElementById('splashConduitsSvg');
    const slotCV = document.getElementById('slotCV');
    const slotMot = document.getElementById('slotMot');
    const slotRec = document.getElementById('slotRec');
    if (!arena || !svg || !hubEl || !slotCV || !slotMot || !slotRec) return;

    const aw = arena.clientWidth;
    const ah = arena.clientHeight;
    if (!aw || !ah) return;

    svg.setAttribute('viewBox', `0 0 ${aw} ${ah}`);
    const aRect = arena.getBoundingClientRect();

    const cx = aw / 2;
    const cy = ah / 2;
    const ringPad = W < 680 ? 12 : 16;
    const r = (hubEl.offsetWidth / 2) + ringPad;

    const setPathSet = (key, d, tipAngleDeg, p0, cp, p2) => {
      ['rail', 'glow', 'beam', 'pulse'].forEach(prefix => {
        const el = document.getElementById(prefix + key);
        if (el) el.setAttribute('d', d);
      });
      const tip = document.getElementById('tip' + key);
      if (tip) tip.setAttribute('transform', `translate(${p2.x.toFixed(1)}, ${p2.y.toFixed(1)}) rotate(${tipAngleDeg.toFixed(1)})`);
      conduitGeom[key] = {
        p0: { x: aRect.left + p0.x, y: aRect.top + p0.y },
        cp: { x: aRect.left + cp.x, y: aRect.top + cp.y },
        p2: { x: aRect.left + p2.x, y: aRect.top + p2.y }
      };
    };

    // 1. Top-Center (CV) -> vertical beam
    const cvP0 = { x: cx, y: slotCV.offsetHeight + 6 };
    const cvP2 = { x: cx, y: cy - r };
    const cvCp = { x: cx, y: (cvP0.y + cvP2.y) / 2 };
    setPathSet('CV', `M ${cvP0.x.toFixed(1)} ${cvP0.y.toFixed(1)} L ${cvP2.x.toFixed(1)} ${cvP2.y.toFixed(1)}`, 90, cvP0, cvCp, cvP2);

    // 2. Bottom-Right (Motivation) -> sweeping inward Bezier curve
    const motP0 = { x: slotMot.offsetLeft + slotMot.offsetWidth * 0.5, y: slotMot.offsetTop - 6 };
    const motRad = 36 * Math.PI / 180;
    const motP2 = { x: cx + Math.cos(motRad) * r, y: cy + Math.sin(motRad) * r };
    const motCp = {
      x: motP0.x - (motP0.x - motP2.x) * 0.14,
      y: motP2.y + (motP0.y - motP2.y) * 0.22
    };
    const motAngle = Math.atan2(motP2.y - motCp.y, motP2.x - motCp.x) * 180 / Math.PI;
    setPathSet('Mot', `M ${motP0.x.toFixed(1)} ${motP0.y.toFixed(1)} Q ${motCp.x.toFixed(1)} ${motCp.y.toFixed(1)} ${motP2.x.toFixed(1)} ${motP2.y.toFixed(1)}`, motAngle, motP0, motCp, motP2);

    // 3. Bottom-Left (Recommendation) -> mirrored Bezier curve
    const recP0 = { x: slotRec.offsetLeft + slotRec.offsetWidth * 0.5, y: slotRec.offsetTop - 6 };
    const recRad = 144 * Math.PI / 180;
    const recP2 = { x: cx + Math.cos(recRad) * r, y: cy + Math.sin(recRad) * r };
    const recCp = {
      x: recP0.x + (recP2.x - recP0.x) * 0.14,
      y: recP2.y + (recP0.y - recP2.y) * 0.22
    };
    const recAngle = Math.atan2(recP2.y - recCp.y, recP2.x - recCp.x) * 180 / Math.PI;
    setPathSet('Rec', `M ${recP0.x.toFixed(1)} ${recP0.y.toFixed(1)} Q ${recCp.x.toFixed(1)} ${recCp.y.toFixed(1)} ${recP2.x.toFixed(1)} ${recP2.y.toFixed(1)}`, recAngle, recP0, recCp, recP2);
  }

  function spawnCometAlong(key, rgbStr, speed) {
    if (!canvas || reduced) return;
    const g = conduitGeom[key];
    if (!g) return;
    comets.push({
      p0: g.p0, cp: g.cp, p2: g.p2,
      t: 0,
      speed: speed || 0.042,
      color: rgbStr,
      trail: []
    });
  }

  function setStepText(label, headline, animateHeadline) {
    if (stepEl && label) stepEl.textContent = label;
    if (headlineEl && headline) {
      headlineEl.textContent = headline;
      if (animateHeadline) {
        headlineEl.classList.remove('is-burst-text');
        void headlineEl.offsetWidth;
        headlineEl.classList.add('is-burst-text');
      }
    }
  }

  function pulseHubImpact(rgbStr, freq, key) {
    if (reduced) return;
    updateHubCenter();
    if (hubEl) {
      hubEl.classList.remove('is-hit');
      void hubEl.offsetWidth;
      hubEl.classList.add('is-hit');
    }
    canvasRings.push({
      x: hubCenter.x,
      y: hubCenter.y,
      r: W < 680 ? 58 : 96,
      maxR: W < 680 ? 158 : 260,
      speed: W < 680 ? 4.4 : 6.2,
      alpha: 0.82,
      width: 2.2,
      color: rgbStr
    });
    const g = key && conduitGeom[key];
    const origin = g ? g.p2 : hubCenter;
    spawnSparksAt(origin.x, origin.y, 16, [rgbStr, '255,255,255'], 0.74, 2.0);
    if (freq) playTone(freq, 0.24, 'sine', 0.058);
  }

  function spawnSparksAt(ox, oy, count, palette, speedMul, trailLen) {
    if (!canvas || reduced) return;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = (2.1 + Math.random() * 5.6) * (speedMul || 1);
      burstSparks.push({
        x: ox, y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.3 + Math.random() * 2.2,
        alpha: 1,
        decay: 0.015 + Math.random() * 0.014,
        trail: trailLen || 2.1,
        color: palette[i % palette.length]
      });
    }
  }

  function spawnGlitterEmbers(count, palette) {
    if (!canvas || reduced) return;
    updateHubCenter();
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 4.4;
      glitterEmbers.push({
        x: hubCenter.x + (Math.random() - 0.5) * 16,
        y: hubCenter.y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.2 + Math.random() * 2.2,
        alpha: 1,
        decay: 0.009 + Math.random() * 0.008,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length]
      });
    }
  }

  function triggerSeamlessHandoff() {
    const hero = document.querySelector('#dashboard .hero-smart');
    if (!hero || reduced) return;
    hero.classList.remove('splash-handoff-glow');
    void hero.offsetWidth;
    hero.classList.add('splash-handoff-glow');
    setTimeout(() => hero.classList.remove('splash-handoff-glow'), 1200);
  }

  window.dismissMinhatiSplash = function(instantSkip) {
    try { localStorage.setItem(SPLASH_SEEN_KEY, '1'); } catch {}
    if (dismissed) return;
    dismissed = true;
    timers.forEach(id => clearTimeout(id));
    timers = [];

    const L = SPLASH_I18N[splashLang];
    if (fillEl) fillEl.style.width = '100%';
    if (pctEl) pctEl.textContent = '100%';
    setStepText(L.stepLaunch);

    document.body.classList.remove('splash-is-open');
    document.body.classList.add('splash-revealing-app');
    triggerSeamlessHandoff();

    if (instantSkip || reduced) {
      splash.classList.add('is-leaving');
      setTimeout(() => {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        splash.classList.add('is-hidden');
        splash.classList.remove('is-leaving');
        document.body.classList.remove('splash-revealing-app');
      }, 360);
      return;
    }

    splash.classList.add('is-leaving');
    setTimeout(() => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      splash.classList.add('is-hidden');
      splash.classList.remove('is-leaving');
      document.body.classList.remove('splash-revealing-app');
    }, 780);
  };

  function resizeCanvas() {
    if (!canvas) return;
    W = window.innerWidth;
    H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateHubCenter();
    layoutSplashConduits();
  }

  function seedAmbientStars() {
    ambientStars = [];
    const count = W < 700 ? 22 : 40;
    const starPalette = ['253,224,71', '52,211,153', '196,181,253', '255,255,255'];
    for (let i = 0; i < count; i++) {
      ambientStars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.9 + Math.random() * 1.6,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.14 - Math.random() * 0.3,
        color: starPalette[i % starPalette.length],
        alpha: 0.18 + Math.random() * 0.44,
        twinkle: Math.random() * Math.PI * 2
      });
    }
  }

  function evalQuadBezier(p0, cp, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * cp.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * cp.y + t * t * p2.y
    };
  }

  function animateScene(now) {
    const dt = lastTime ? Math.min((now - lastTime) / 16.667, 2.2) : 1;
    lastTime = now;

    if (!dismissed && seqStartTs) {
      const ratio = Math.min(1, (now - seqStartTs) / seqTotalMs);
      const pct = Math.round(ratio * 100);
      if (fillEl) fillEl.style.width = (ratio * 100).toFixed(1) + '%';
      if (pctEl) pctEl.textContent = pct + '%';
    }

    if (ctx && canvas) {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';

      for (let i = 0; i < ambientStars.length; i++) {
        const p = ambientStars[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.twinkle += 0.04 * dt;
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;
        const a = p.alpha * (0.65 + 0.35 * Math.sin(p.twinkle));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color},${a.toFixed(2)})`;
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'lighter';

      // Traveling optical plasma comets along curved Bezier paths
      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        c.t += c.speed * dt;
        if (c.t >= 1.04) {
          comets.splice(i, 1);
          continue;
        }
        const tc = Math.min(1, c.t);
        const pt = evalQuadBezier(c.p0, c.cp, c.p2, tc);
        c.trail.push(pt);
        if (c.trail.length > 9) c.trail.shift();

        for (let j = 1; j < c.trail.length; j++) {
          const frac = j / c.trail.length;
          ctx.beginPath();
          ctx.moveTo(c.trail[j - 1].x, c.trail[j - 1].y);
          ctx.lineTo(c.trail[j].x, c.trail[j].y);
          ctx.lineWidth = 1.5 + frac * 3.8;
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(${c.color},${(frac * 0.72).toFixed(2)})`;
          ctx.stroke();
        }
        // Bright comet head
        const cg = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, 11);
        cg.addColorStop(0, 'rgba(255,255,255,0.98)');
        cg.addColorStop(0.4, `rgba(${c.color},0.78)`);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft luxury golden rays (refined opacity so logo stays crisp)
      if (burstRaysAlpha > 0.01) {
        burstRaysAngle += 0.006 * dt;
        const rayLen = Math.max(W, H) * 0.54;
        ctx.save();
        ctx.translate(hubCenter.x, hubCenter.y);
        ctx.rotate(burstRaysAngle);
        const rayCount = 12;
        for (let r = 0; r < rayCount; r++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const rg = ctx.createLinearGradient(0, 0, rayLen, 0);
          rg.addColorStop(0, `rgba(254,240,138,${burstRaysAlpha.toFixed(2)})`);
          rg.addColorStop(0.45, `rgba(52,211,153,${(burstRaysAlpha * 0.3).toFixed(2)})`);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(rayLen, -15);
          ctx.lineTo(rayLen, 15);
          ctx.closePath();
          ctx.fillStyle = rg;
          ctx.fill();
        }
        ctx.restore();
        burstRaysAlpha *= Math.pow(0.986, dt);
      }

      if (flashAlpha > 0.01) {
        const grad = ctx.createRadialGradient(hubCenter.x, hubCenter.y, 10, hubCenter.x, hubCenter.y, Math.max(W, H) * 0.56);
        grad.addColorStop(0, `rgba(255,251,235,${flashAlpha.toFixed(2)})`);
        grad.addColorStop(0.32, `rgba(253,224,71,${(flashAlpha * 0.55).toFixed(2)})`);
        grad.addColorStop(0.68, `rgba(52,211,153,${(flashAlpha * 0.22).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        flashAlpha *= Math.pow(0.925, dt);
      }

      for (let i = canvasRings.length - 1; i >= 0; i--) {
        const ring = canvasRings[i];
        ring.r += ring.speed * dt;
        ring.speed *= Math.pow(0.978, dt);
        ring.alpha -= 0.016 * dt;
        if (ring.alpha <= 0.01 || ring.r >= ring.maxR) {
          canvasRings.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.lineWidth = ring.width;
        ctx.strokeStyle = `rgba(${ring.color},${ring.alpha.toFixed(2)})`;
        ctx.stroke();
      }

      for (let i = burstSparks.length - 1; i >= 0; i--) {
        const s = burstSparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const drag = Math.pow(0.962, dt);
        s.vx *= drag;
        s.vy *= drag;
        s.alpha -= s.decay * dt;
        if (s.alpha <= 0.02) {
          burstSparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * s.trail, s.y - s.vy * s.trail);
        ctx.lineWidth = s.r;
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${s.color},${s.alpha.toFixed(2)})`;
        ctx.stroke();
      }

      for (let i = glitterEmbers.length - 1; i >= 0; i--) {
        const e = glitterEmbers[i];
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const drag = Math.pow(0.972, dt);
        e.vx *= drag;
        e.vy = e.vy * drag + 0.024 * dt;
        e.phase += 0.2 * dt;
        e.alpha -= e.decay * dt;
        if (e.alpha <= 0.02) {
          glitterEmbers.splice(i, 1);
          continue;
        }
        const tw = e.alpha * (0.5 + 0.5 * Math.sin(e.phase));
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${e.color},${tw.toFixed(2)})`;
        ctx.fill();
      }
    }
    rafId = requestAnimationFrame(animateScene);
  }

  function triggerSupernovaBurst() {
    const L = SPLASH_I18N[splashLang];
    splash.classList.add('step-burst');
    setStepText(L.stepBurst, L.headlineBurst, true);
    updateHubCenter();
    flashAlpha = 0.52;
    burstRaysAlpha = 0.22;
    playBurstChord();

    const maxRad = Math.max(W, H) * 0.82;
    canvasRings.push({
      x: hubCenter.x, y: hubCenter.y,
      r: W < 680 ? 54 : 96, maxR: maxRad,
      speed: W < 680 ? 11.2 : 15.5, alpha: 0.94, width: 3.2, color: '254,240,138'
    });
    canvasRings.push({
      x: hubCenter.x, y: hubCenter.y,
      r: W < 680 ? 36 : 70, maxR: maxRad * 1.05,
      speed: W < 680 ? 9.0 : 12.8, alpha: 0.82, width: 2.3, color: '52,211,153'
    });
    canvasRings.push({
      x: hubCenter.x, y: hubCenter.y,
      r: W < 680 ? 22 : 46, maxR: maxRad * 1.1,
      speed: W < 680 ? 7.2 : 10.4, alpha: 0.72, width: 1.9, color: '196,181,253'
    });

    const burstColors = ['254,240,138', '245,158,11', '52,211,153', '196,181,253', '56,189,248', '255,255,255'];
    spawnSparksAt(hubCenter.x, hubCenter.y, W < 700 ? 34 : 56, burstColors, 1.38, 2.9);
    spawnGlitterEmbers(W < 700 ? 24 : 42, burstColors);
  }

  function runSplashSequence() {
    timers.forEach(id => clearTimeout(id));
    timers = [];
    dismissed = false;
    burstSparks = [];
    glitterEmbers = [];
    canvasRings = [];
    comets = [];
    flashAlpha = 0;
    burstRaysAlpha = 0;
    lastTime = 0;
    seqStartTs = performance.now();
    ensureAudio();

    applySplashLocale(getActiveSplashLang());
    const L = SPLASH_I18N[splashLang];

    document.body.classList.remove('splash-revealing-app');
    document.body.classList.add('splash-is-open');

    splash.classList.remove('is-hidden', 'is-leaving', 'is-ready', 'step-cv', 'step-mot', 'step-rec', 'step-charge', 'step-burst');
    if (fillEl) fillEl.style.width = '0%';
    if (pctEl) pctEl.textContent = '0%';
    setStepText(L.stepInit, L.headlineInit);

    if (canvas && canvas.getContext && !reduced) {
      if (!ctx) ctx = canvas.getContext('2d', { alpha: true });
      resizeCanvas();
      seedAmbientStars();
      if (!rafId) rafId = requestAnimationFrame(animateScene);
    } else {
      layoutSplashConduits();
    }

    requestAnimationFrame(() => {
      layoutSplashConduits();
      splash.classList.add('is-ready');
    });

    if (reduced) {
      splash.classList.add('step-cv', 'step-mot', 'step-rec', 'step-charge', 'step-burst');
      timers.push(setTimeout(() => window.dismissMinhatiSplash(true), 220));
      return;
    }

    // Stage 1: CV drops from Top-Center + Golden Comet
    timers.push(setTimeout(() => {
      if (dismissed) return;
      layoutSplashConduits();
      splash.classList.add('step-cv');
      setStepText(SPLASH_I18N[splashLang].stepCV);
      spawnCometAlong('CV', '253,224,71', 0.044);
      timers.push(setTimeout(() => {
        if (!dismissed) pulseHubImpact('253,224,71', 440, 'CV');
      }, 370));
    }, 300));

    // Stage 2: Motivation Letter sweeps in from Bottom-Right + Emerald Comet
    timers.push(setTimeout(() => {
      if (dismissed) return;
      splash.classList.add('step-mot');
      setStepText(SPLASH_I18N[splashLang].stepMot);
      spawnCometAlong('Mot', '52,211,153', 0.044);
      timers.push(setTimeout(() => {
        if (!dismissed) pulseHubImpact('52,211,153', 523.25, 'Mot');
      }, 370));
    }, 1160));

    // Stage 3: Recommendation completes the triangle from Bottom-Left + Violet Comet
    timers.push(setTimeout(() => {
      if (dismissed) return;
      splash.classList.add('step-rec');
      setStepText(SPLASH_I18N[splashLang].stepRec);
      spawnCometAlong('Rec', '167,139,250', 0.044);
      timers.push(setTimeout(() => {
        if (!dismissed) pulseHubImpact('196,181,253', 659.25, 'Rec');
      }, 370));
    }, 2020));

    // Stage 4: Triple Energy Surge & Convergence into the Core
    timers.push(setTimeout(() => {
      if (dismissed) return;
      splash.classList.add('step-charge');
      setStepText(SPLASH_I18N[splashLang].stepCharge);
      spawnCometAlong('CV', '253,224,71', 0.075);
      spawnCometAlong('Mot', '52,211,153', 0.075);
      spawnCometAlong('Rec', '167,139,250', 0.075);
    }, 2880));

    // Stage 5: Refined Luxury Supernova Reveal (Minhati AI)
    timers.push(setTimeout(() => {
      if (dismissed) return;
      triggerSupernovaBurst();
    }, 3240));

    // Stage 6: Silky Portal Entry into Platform
    timers.push(setTimeout(() => {
      window.dismissMinhatiSplash(false);
    }, 4760));

    timers.push(setTimeout(() => window.dismissMinhatiSplash(true), 7000));
  }

  const SPLASH_SEEN_KEY = 'minhati_splash_seen_v1';

  window.replayMinhatiSplash = function() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    runSplashSequence();
  };

  window.addEventListener('resize', resizeCanvas, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!dismissed && (e.key === 'Escape' || e.key === 'Enter')) {
      window.dismissMinhatiSplash(true);
    }
  });

  let alreadySeenSplash = false;
  try { alreadySeenSplash = localStorage.getItem(SPLASH_SEEN_KEY) === '1'; } catch {}
  if (alreadySeenSplash) {
    dismissed = true;
    splash.classList.add('is-hidden');
    document.body.classList.remove('splash-is-open', 'splash-revealing-app');
  } else {
    runSplashSequence();
  }
})();

/* ==========================================================================
   Minhati AI v5.3 — Zero-Eval Delegated Event Dispatcher & Unified Bootstrap
   ========================================================================== */
(function initDelegatedEventsAndBootstrap() {
  // Zero-eval delegated click dispatcher for all static UI controls
  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-nav], [data-page], [data-mnav], [data-click], [data-action]');
    if (!el) return;
    // Avoid double-firing if a JS module dynamically attached an element-level .onclick handler
    if (typeof el.onclick === 'function') return;

    const action = el.dataset.action;
    if (action) {
      if (action === 'closeCmdkBackdrop') {
        if (event.target === el && typeof closeCommandPalette === 'function') closeCommandPalette();
      } else if (action === 'scrollTop') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'downloadMotDocx') {
        if (typeof downloadLetterDocx === 'function' && typeof letterFilename === 'function') {
          downloadLetterDocx('motOutput', letterFilename().replace(/\.txt$/i, '.docx'), 'motLanguage');
        }
      } else if (action === 'printMotLetter') {
        if (typeof printLetter === 'function' && typeof letterFilename === 'function') {
          printLetter('motOutput', letterFilename().replace(/\.txt$/i, ''), 'motLanguage');
        }
      } else if (action === 'testAI') {
        if (typeof testAI === 'function') testAI(el);
      }
      return;
    }

    if (el.dataset.nav) {
      if (typeof showPage === 'function') showPage(el.dataset.nav);
      return;
    }

    // Legacy sidebar buttons use data-page; route them through the same page controller.
    if (el.dataset.page) {
      if (typeof showPage === 'function') showPage(el.dataset.page);
      return;
    }

    if (el.dataset.mnav) {
      if (typeof mobileGo === 'function') mobileGo(el.dataset.mnav);
      return;
    }

    const fnName = el.dataset.click;
    if (fnName && typeof window[fnName] === 'function') {
      let args = [];
      if (el.dataset.args) {
        try { args = JSON.parse(el.dataset.args); } catch { args = []; }
      }
      window[fnName].apply(window, args);
    }
  });

  // Sync initial active state
  const activeSec = document.querySelector('.section.active');
  if (activeSec) syncNavigationState(activeSec.id);
})();

/* ==========================================================================
   Minhati AI v5.3 — Single Unified Startup & UI Binding Pipeline
   ========================================================================== */
(function bootstrapMinhatiUI() {
  function runStartup() {
    try { setSearchMode('global'); } catch {}
    try { updateCVTemplateGuide(); } catch {}
    try { renderReadinessBar(); } catch {}
    try { populateStudioOppImports(); } catch {}
    try { renderDocs(); } catch {}
    try { commandRefresh(); } catch {}
    try { syncOppFormFold(); } catch {}

    // Live preview bindings for Motivation & Recommendation studios
    ['motOutput', 'recOutput'].forEach(id => {
      const el = $(id);
      if (!el) return;
      const kind = id === 'recOutput' ? 'rec' : 'mot';
      el.addEventListener('input', () => {
        const box = $(kind + 'LivePreview');
        if (box && box.classList.contains('open')) renderLiveLetterPreview(kind);
      });
    });
    ['motLanguage', 'recLanguage'].forEach(id => {
      const el = $(id);
      if (!el) return;
      const kind = id === 'recLanguage' ? 'rec' : 'mot';
      el.addEventListener('change', () => {
        const box = $(kind + 'LivePreview');
        if (box && box.classList.contains('open')) renderLiveLetterPreview(kind);
      });
    });

    // Clean any restored duplicate numbering in Interview Lab preview
    const rawInt = $('intOutput');
    if (rawInt && rawInt.value.trim()) cleanInterviewPlanPreview();

    // Checklist progress badges
    updatePresChecklistBadge();
    document.querySelectorAll('#presentationChecks input[type="checkbox"]').forEach(b => {
      b.addEventListener('change', updatePresChecklistBadge);
    });
    updateQualChecklistBadge();
    document.querySelectorAll('#finalQualityChecks input[type="checkbox"]').forEach(b => {
      b.addEventListener('change', updateQualChecklistBadge);
    });

    // Quality Playbook active tab badge sync
    syncQualityActiveBadge();
    document.querySelectorAll('#quality .q-tab').forEach(btn => {
      btn.addEventListener('click', () => setTimeout(syncQualityActiveBadge, 20));
    });

    // Restore persisted active section across reloads
    const savedPage = getPersistedPageId();
    if (savedPage && savedPage !== 'dashboard') {
      showPage(savedPage, { instantScroll: true, skipHash: false });
      if (savedPage === 'assistant' && typeof restoreChatHistory === 'function') {
        restoreChatHistory();
      }
    } else {
      try {
        const curHash = String(window.location.hash || '');
        if (!curHash.startsWith('#page=')) history.replaceState(null, '', '#page=dashboard');
      } catch {}
    }

    // Apply preferred UI language (device language unless manually toggled)
    try {
      const preferred = (typeof window.getMinhatiPreferredLang === 'function')
        ? window.getMinhatiPreferredLang()
        : 'ar';
      if (preferred === 'en') {
        applyAppLanguage('en');
      } else {
        currentUiLang = 'ar';
        if (typeof window.syncMinhatiSplashLang === 'function') window.syncMinhatiSplashLang('ar');
        renderEligibilityProfileGate();
      }
    } catch {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runStartup, { once: true });
  } else {
    runStartup();
  }
})();

/* ---------- Unified Documents Workspace: same preview before and after sign-in ---------- */
(function installUnifiedDocumentsWorkspace() {
  const validTracks = new Set(['bachelor', 'master', 'job']);
  let guestTrack = 'bachelor';

  getDocsTrack = function() {
    if (!accountUser) return guestTrack;
    try {
      const saved = get('minhati_docs_track_v1', 'bachelor');
      return validTracks.has(saved) ? saved : 'bachelor';
    } catch { return 'bachelor'; }
  };

  setDocsTrack = function(track, syncProfile = false, refresh = true) {
    if (!validTracks.has(track)) return;
    if (!accountUser) {
      // Guest selection is temporary UI state only; never write it to browser storage.
      guestTrack = track;
    } else {
      try { put('minhati_docs_track_v1', track); }
      catch (e) { toast(e.message); return; }
    }
    if (refresh !== false) {
      renderDocs();
      if (typeof commandRenderDocs === 'function') commandRenderDocs();
    } else {
      document.querySelectorAll('[data-docs-track]').forEach(btn => {
        const active = btn.dataset.docsTrack === track;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
  };

  // Keep the original full checklist renderer for every visitor.
  // Only the write actions are protected by accountRequireWorkspaceAccess().
  const unifiedRenderDocs = renderDocs;
  renderDocs = function() {
    unifiedRenderDocs();
    if (typeof accountApplyWorkspaceAccess === 'function') accountApplyWorkspaceAccess();
  };
  renderDocs();
})();

/* ---------- Europass CV Template Presentation & Shared Mode Support ---------- */
(function installEuropassCVModeSupport() {
  const baseGuide = updateCVTemplateGuide;
  const baseBuilder = buildCVTemplate;
  updateCVTemplateGuide = function() {
    baseGuide.apply(this, arguments);
    const isEuro = ($('cvTemplate')?.value || 'standard') === 'europass';
    const isEn = currentUiLang === 'en';
    const modeMark = $('cvModeMark');
    if (modeMark) { modeMark.hidden = !isEuro; modeMark.textContent = isEuro ? 'EU' : 'ATS'; modeMark.setAttribute('aria-label', isEuro ? 'Europass' : 'ATS'); }
    const kicker = document.querySelector('#cv .output-kicker');
    const heading = document.querySelector('#cv .output-pane-heading h3');
    const description = document.querySelector('#cv .output-pane-heading p');
    const previewButton = $('cvPreviewBtn');
    const previewOpen = $('cvLivePreview')?.classList.contains('open') || false;
    if (kicker) kicker.textContent = isEuro ? 'EUROPASS CV WORKSPACE' : 'LIVE ATS WORKSPACE';
    if (heading) heading.textContent = isEuro
      ? (isEn ? 'Europass CV Preview & Export' : 'معاينة وتصدير السيرة الأوروبية')
      : (isEn ? 'ATS CV Preview & Export' : 'معاينة وتصدير السيرة المتوافقة مع ATS');
    if (description) description.textContent = isEuro
      ? (isEn ? 'Review the European CV structure, then export your finished document.' : 'راجع بنية السيرة الأوروبية ثم صدّر نسختك النهائية.')
      : (isEn ? 'Review your ATS-friendly CV, then export your finished document.' : 'راجع سيرتك المتوافقة مع ATS ثم صدّر نسختك النهائية.');
    if (previewButton && typeof getCVPreviewButtonLabel === 'function') {
      previewButton.innerHTML = getCVPreviewButtonLabel(previewOpen);
    }
    if (previewOpen && typeof renderLiveCVPreview === 'function') renderLiveCVPreview();
  };
  buildCVTemplate = function(text, outputLanguage) {
    return baseBuilder.call(this, text, outputLanguage);
  };
  updateCVTemplateGuide();
})();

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
    row.innerHTML='<div class="euro-custom-head"><input class="euro-custom-title" maxlength="70" placeholder="'+tr('عنوان القسم، مثل العضويات والجوائز','Section title, e.g. Memberships & Awards')+'"><div class="euro-custom-actions"><button type="button" data-move="-1" aria-label="Move up">↑</button><button type="button" data-move="1" aria-label="Move down">↓</button><button type="button" data-remove>'+tr('حذف','Remove')+'</button></div></div><textarea class="euro-custom-content" rows="3" placeholder="'+tr('أدخل المعلومات الحقيقية والتواريخ والأدوار والنتائج...','Enter factual details, dates, roles and outcomes...')+'"></textarea>';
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
