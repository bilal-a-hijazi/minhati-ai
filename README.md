# منحتي AI | Minhati AI

<div align="center">

**مساعدك الشخصي لاكتشاف المنح وتحليل الأهلية**

منصة ثنائية اللغة (العربية والإنجليزية) تساعد الطلاب والباحثين عن الفرص على اكتشاف المنح، فهم شروطها، وتنظيم رحلة التقديم من مساحة عمل واحدة.

[فتح المنصة](https://bilal-a-hijazi.github.io/minhati-ai/) · [الإبلاغ عن مشكلة](https://github.com/bilal-a-hijazi/minhati-ai/issues) · [الخصوصية](https://bilal-a-hijazi.github.io/minhati-ai/privacy.html)

[![Validation](https://github.com/bilal-a-hijazi/minhati-ai/actions/workflows/validate-js.yml/badge.svg?branch=main)](https://github.com/bilal-a-hijazi/minhati-ai/actions/workflows/validate-js.yml)

</div>

![منحتي AI](og-cover.png)

---

## نبذة | Overview

**منحتي AI** مشروع ويب يهدف إلى جعل البحث عن الفرص الأكاديمية والمهنية وإدارة طلبات التقديم أكثر تنظيماً ووضوحاً. يجمع المشروع أدوات البحث، تحليل الأهلية، إعداد المستندات، ومساعداً ذكياً ضمن واجهة واحدة.

Minhati AI is a bilingual scholarship and opportunity workspace. It brings opportunity discovery, eligibility support, application-document tools, and an AI assistant together in one web application.

## لقطات | Screenshots

| سطح المكتب · Desktop | الهاتف · Mobile |
| --- | --- |
| <img src="docs/desktop.png" width="600" alt="لوحة التحكم على سطح المكتب"> | <img src="docs/mobile.png" width="220" alt="لوحة التحكم على الهاتف"> |

## المزايا الرئيسية | Core Features

- **اكتشاف الفرص:** البحث عن المنح والفرص الأكاديمية والمهنية.
- **تحليل الأهلية:** تنظيم متطلبات الفرصة ومقارنتها ببيانات المتقدم.
- **مساحة المستندات:** أدوات مساعدة للسيرة الذاتية ورسائل الدافع والتوصية.
- **مركز الجودة:** أدوات مراجعة وتحسين مستندات التقديم.
- **المساعد الذكي:** مساعدة تفاعلية في فهم الفرص وتجهيز الطلبات.
- **واجهة ثنائية اللغة:** العربية أصلية، والإنجليزية بترجمة آلية مباشرة، مع دعم RTL وLTR.
- **تصميم متجاوب:** تجربة مهيأة للهاتف وسطح المكتب.

> ملاحظة: نتائج البحث وتحليل الأهلية أدوات مساعدة وليست ضماناً للقبول أو بديلاً عن مراجعة شروط الجهة المانحة ومصدر الإعلان الأصلي.

## البنية التقنية | Technology

المشروع مبني حالياً كتطبيق ويب ثابت من دون خطوة بناء Front-end إلزامية:

- HTML5 للأقسام والواجهات.
- CSS للأنماط والتصميم المتجاوب.
- JavaScript لوظائف التطبيق.
- Cloudflare Worker لواجهات API الخلفية (كوده غير موجود في هذا المستودع).
- GitHub Pages لاستضافة الواجهة.
- GitHub Actions لفحوصات التحقق والاختبارات.

## تنظيم المستودع | Repository Structure

```text
.
├── index.html
├── styles.css
├── styles-workspaces.css
├── countries-data.js         # بيانات الدول والجنسيات
├── intro.js                  # شاشة الافتتاح
├── app.js
├── pg-*.js / pg-*.css       # طبقات تحسين الواجهة والاستوديوهات
├── pipeline-board.js        # لوحة متابعة الفرص
├── privacy.html             # سياسة الخصوصية
├── og-cover.png             # صورة المشاركة
├── app-experience.js
├── app-extended.js
├── europass-studio.js
├── startup-recovery.js
├── html-sections-loader.js
├── sections/                 # واجهات وأقسام المنصة
├── database/                 # بذور البيانات وترحيلات قاعدة المعرفة
├── tests/                    # اختبارات العقود والمتصفح وWorker
├── .github/workflows/         # فحوصات GitHub Actions
├── README.md
├── CONTRIBUTING.md
├── SECURITY.md
└── .gitignore
```

## التشغيل محلياً | Run Locally

1. انسخ المستودع:

   ```bash
   git clone https://github.com/bilal-a-hijazi/minhati-ai.git
   cd minhati-ai
   ```

2. شغّل خادماً محلياً ثابتاً من مجلد المشروع، مثلاً:

   ```bash
   python -m http.server 8000
   ```

3. افتح `http://localhost:8000` في المتصفح.

يجب تشغيل المشروع عبر خادم HTTP محلي، وليس فتح `index.html` مباشرة، لأن التطبيق يحمّل أقسام HTML من ملفات منفصلة ويستخدم واجهات API خارجية.

## الاختبارات | Tests

يتضمن المستودع فحوصات آلية عبر GitHub Actions:

- فحص صياغة JavaScript.
- اختبارات عقود ووجود الميزات الأساسية.
- اختبارات سلامة واجهات Worker.
- اختبار متصفح لتشغيل الواجهة والتنقل على شاشة هاتف.

يتم تشغيلها عند الدفع إلى `main` وعند فتح Pull Request. راجع تبويب **Actions** لمعرفة نتيجة آخر تشغيل.

## المطوّر | Author

**بلال أيمن حجازي** · [LinkedIn](https://www.linkedin.com/in/bilal-a-hijazi) · [Portfolio](https://bilal-a-hijazi.github.io/bilal-portfolio/)

## الأمان والخصوصية | Security

- لا تضع مفاتيح API أو كلمات المرور أو الرموز السرية داخل ملفات الواجهة أو المستودع.
- تحفظ أسرار الخدمات الخلفية في إعدادات البيئة الآمنة لدى مزود الخدمة.
- ماذا يُرسل إلى الخدمات الخارجية: [سياسة الخصوصية](privacy.html).
- راجع [سياسة الإبلاغ عن الثغرات](SECURITY.md) قبل مشاركة تفاصيل مشكلة أمنية.

## المساهمة | Contributing

راجع [CONTRIBUTING.md](CONTRIBUTING.md) قبل اقتراح تغييرات. يرجى وصف المشكلة وخطوات إعادة إنتاجها، والحفاظ على توافق الهاتف والعربية والإنجليزية، وتشغيل الاختبارات قبل إرسال التغيير.

## الترخيص | License

لم يُضف ترخيص مفتوح المصدر إلى هذا المستودع حتى الآن. ما لم يضف مالك المشروع ترخيصاً صريحاً، لا تفترض أن إعادة استخدام الكود أو توزيعه مسموحة.

---

<div align="center">

**منحتي AI — من البحث عن الفرصة إلى الاستعداد للتقديم.**

Built with care for students and opportunity seekers.

</div>
