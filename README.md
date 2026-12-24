# سيرتي | Siraty

منصة مصرية وعربية ثنائية اللغة (**عربي RTL + English LTR**) لإنشاء صفحات **Bio Link** و**CV / Portfolio** بالذكاء الاصطناعي، مربوطة بـ **Supabase** مع توليد **رابط مميز + QR Code + صورة جاهزة لمشاركة واتساب + ملف حفظ جهة الاتصال (vCard)**.

---

## المميزات الأساسية
- **3 أوضاع في صفحة واحدة:** `Bio Link` أو `CV / Portfolio` أو `الاتنين معًا (Hybrid)` بتبديل سلس.
- **ذكاء اصطناعي لبناء الصفحة:** ارفع ملف CV / Portfolio (`PDF` / `TXT` / `MD`) أو الصق النص، ودالة **Supabase Edge Function (`parse-cv`)** تحلله باستخدام **Gemini API** وتبني الصفحة تلقائيًا (مع محلل ذكي مدمج يعمل فورًا حتى قبل إضافة مفتاح Gemini).
- **اختصارات مصرية جاهزة:** واتساب، **InstaPay**، **Vodafone Cash**، Google Maps، وكل منصات السوشيال ميديا.
- **8 ثيمات وتصميمات احترافية:** `Nile Emerald`، `Cairo Midnight`، `Zamalek Minimal`، `Alexandria Sky`، `Sand & Ink`، `Khan Gold`، `Studio Coral`، `Tech Matrix` مع خطوط عربية وإنجليزية (`Cairo`, `Tajawal`, `IBM Plex Arabic`, `Inter`, `Space Grotesk`).
- **مشاركة وتصدير متكامل:**
  - رابط مباشر (`yoursite.com/username`)
  - **QR Code** بجودة عالية (`PNG` و`SVG`) بألوان مخصصة
  - **صورة واتساب جاهزة للشير** بـ 3 مقاسات: مربع (`1080×1080`)، ستوري واتساب (`1080×1920`)، وكارت عرضي (`1200×630`)
  - حفظ جهة الاتصال **vCard (`.vcf`)** + طباعة الـ **CV كـ PDF**
- **قاعدة بيانات Supabase كاملة:** تسجيل دخول آمن، جدول `accounts`، `siraty_pages`، `page_events` (إحصائيات حقيقية)، `upgrade_requests` (طلبات ترقية Pro عبر InstaPay/Vodafone Cash)، سياسات **RLS**، وStorage bucket للصور.

---

## التشغيل المحلي

```bash
npm install
npm run dev
```

افتح `http://localhost:5173`. ستعمل المنصة فورًا في **وضع المعاينة المحلي** إذا لم تضف مفاتيح Supabase بعد، ويمكنك تجربة الأمثلة الحية:
- `/ahmed-hassan`
- `/salma-design`
- `/karim-coach`

---

## ربط مشروع Supabase الحقيقي

1. أنشئ مشروعًا جديدًا على [supabase.com](https://supabase.com).
2. افتح **SQL Editor** وشغّل محتوى الملف [`supabase/schema.sql`](./supabase/schema.sql).
   إذا كان المشروع موجودًا بالفعل، شغّل النسخة المحدّثة من الملف لإضافة حماية صفحات الحظر وحدود تحليل السيرة.
3. لتفعيل صفحات المتاجر، شغّل [`supabase/migrations/20261224160000_store_commerce.sql`](./supabase/migrations/20261224160000_store_commerce.sql) بعد المخطط الأساسي. تضيف الترحيلة المنتجات والطلبات وسياسات RLS ومساحة إيصالات خاصة؛ لا تنشر هذه الميزات قبل تطبيقها.
   لتفعيل عدّادات الزيارات بأمان مع قيود استحقاق Pro، شغّل أيضًا [`supabase/migrations/20261224170000_allow_validated_page_analytics.sql`](./supabase/migrations/20261224170000_allow_validated_page_analytics.sql).
4. انسخ `.env.example` إلى `.env` وأضف بيانات مشروعك:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   VITE_SITE_URL=http://localhost:5173
   ```
5. *(اختياري لتفعيل Gemini AI الفعلي على PDF)* انشر دالة Supabase Edge Function:
   ```bash
   supabase functions deploy parse-cv
   supabase secrets set GEMINI_API_KEY=your_gemini_api_key
   ```
   مفتاح Gemini يظل داخل Supabase ولا يوضع في متغيرات `VITE_*`. التحليل السحابي يتطلب تسجيل الدخول، ويدعم محاولة واحدة للحساب المجاني مع حدود تمنع الطلبات المتكررة.

---

## النشر (Vercel / Netlify)
ملفات `vercel.json` و`public/_redirects` جاهزة لتعمل روابط الصفحات العامة (`/:username`) مباشرة بدون أخطاء 404.

## صفحة الملف العام والنسخ الاحتياطي
- صفحة الملف العام متجاوبة مع العربية والإنجليزية، وتعرض وضع Bio أو CV أو Hybrid، وتضم روابط التواصل، الأعمال، الخبرات، التعليم، المهارات والشهادات بحسب البيانات المتاحة.
- يمكن إنشاء صفحة شخصية أو متجر من لوحة التحكم. المتجر يدعم منتجات مادية ورقمية، والدفع عند الاستلام أو InstaPay/Vodafone Cash مع رفع إيصال خاص؛ لا يوجد دفع بالبطاقات بعد، والتسليم الرقمي يدوي.
- تظهر طلبات المتجر لصاحب الصفحة فقط في لوحة الطلبات، مع تحديث الحالة وإيصال التحويل وفاتورة طلب قابلة للطباعة (وليست فاتورة ضريبية).
- تشمل إجراءات واتساب، الاتصال والبريد، تنزيل جهة اتصال vCard، عرض QR وبطاقات المشاركة، وشريط إجراءات سريع على الهاتف. وضع الطباعة يعرض نسخة CV نظيفة بدل عناصر التصفح.
- يمكن تنزيل نسخة JSON من بطاقة الصفحة في لوحة المستخدم. يحتوي الملف على بيانات الصفحة وإعدادات التصميم، ولا يتضمن معرّف الحساب، إحصاءات الزيارات/النقرات، أو بيانات الحظر الداخلية.
- تبديل اللغة يبدّل واجهة العرض واتجاهها؛ لا يترجم تلقائيًا النصوص التي أدخلها صاحب الصفحة. يلزم حفظ ترجمتَي المحتوى لإظهار الاسم والنبذة والخبرات بلغة مختارة.

## حدود المعاينات والميزات التي تحتاج إعدادًا خلفيًا
- على Vercel، تُوجّه قواعد `vercel.json` روبوتات WhatsApp وLinkedIn وX إلى [`api/og.ts`](./api/og.ts)، الذي يعيد metadata خاصة بالصفحة قبل تشغيل JavaScript. يجب ضبط `SUPABASE_URL` و`SUPABASE_ANON_KEY` في إعدادات Vercel؛ يُستخدم مفتاح anon للقراءة العامة فقط، وتُستبعد المسودات والصفحات المحظورة. صورة المعاينة تستخدم الغلاف أو الصورة الشخصية بصيغة HTTPS، وقد تحتفظ منصات التواصل بنسخة مخبأة من معاينة سابقة.
- إعداد معاينات HTML هذا خاص بـ Vercel؛ نشر Netlify ما زال يحتاج Edge Function مكافئة.
- استقبال طلبات التواصل (Lead Capture) والإبلاغ عن إساءة الاستخدام يحتاج وجهة استقبال وخدمة خلفية مع حماية من الإغراق؛ لا يتم إرسال هذه البيانات أو حفظها حاليًا.
- إحصاء تنزيل QR متاح، أما معرفة أن شخصًا مسح الرمز فتحتاج رابط تحويل قابلًا للقياس؛ تنزيل صورة QR وحده لا يكشف عمليات المسح.

## أساسيات الحماية
- مصادقة Supabase تستخدم PKCE، جلسة المتصفح عبر `sessionStorage`، وتجاوز جميع رسائل فشل تسجيل الدخول إلى رسالة عامة تمنع enumeration.
- الجلسات المحلية لا تتضمن مفاتيح خدمة أو مفاتيح Gemini. رمز anon فقط مناسب للمتصفح، بينما مفاتيح Gemini وservice-role تبقى في أسرار Supabase/Vercel ولا تستخدم في `VITE_*`.
- نشر الصفحات يتطلب تأكيد البريد، وتمنع قاعدة البيانات نشر الصفحة أو إخفاء العلامة للمستخدمين غير المؤهلين حتى لو أُرسل طلب من الواجهة.
- حدثي وواتساب وvCard وQR وخبطات المشاركة مسجلة عبر RPC محدد، مع حد خادم لاختبارات الإدخال المتكررة.
- المخطط يضيف RLS للجداول الحساسة مثل leads وabuse_reports وsecurity_audit_log وprofile_backups، ويعزل سجل الإيصالات في bucket خاص.
- موافقات الترقيات تتم عبر RPC ذري قفل request ولا يقبل موافقة مكررة، ولا يعتمد على القيم المدفوعة من المتصفح.
- ملفات CV تخضع لحدود الحجم والنوع والسياق، ومخرجات Gemini تُفحص حسب مخطط ضيق وتُنظف قبل الوصول للواجهة.
- المحتوى الخارجي يُقبل فقط عبر القيم، والروابط تخضع للتحقق، وملفات vCard يتم هروب CRLF والفواصل ويفصل حقول الهاتف.
- أضيفت GitHub Secret Scan workflow، ويجب ألا تُرفع ملفات `.env` أو المفاتيح الحقيقية.

إجراءات تشغيل إلزامية قبل الإنتاج:
1. نفّذ محتوى `supabase/schema.sql` المحدّث في بيئة staging أولًا ثم راجع أخطاء RLS والصلاحيات يدويًا.
2. ضع `SUPABASE_URL` و`SUPABASE_ANON_KEY` و`ALLOWED_APP_ORIGINS` و`ALLOWED_PUBLIC_HOSTS` في أسرار بيئة النشر، وضع GEMINI_API_KEY وSUPABASE_SERVICE_ROLE_KEY في أسرار Edge Function فقط.
3. فعّل Email Confirmations وOAuth PKCE وMFA للـ admin، وراجع مفتاح Turnstile في Supabase أو Vercel عند تفعيل التسجيل.
4. فعّل PITR وBackup في Supabase، واختبر استرجاعًا دوريًا، وشغّل مراجعة دورية لـ `npm audit` وDependabot.
# Siraty operational notes

- Production builds intentionally isolate the print/PDF engine in a lazy `pdf-vendor` chunk. It is loaded only when Print Studio opens.
- The Wallet view exports a wallet preview payload and QR for the user's profile.
- Print Studio renders dual-sided CR80 cards through Canvas at high resolution for PNG/PDF export. Field selections are stored per page draft in local browser storage.

## Google sign-in setup

Enable Google in Supabase Dashboard → Authentication → Providers, add the Google OAuth Client ID/secret, and add
`https://siraty-five.vercel.app/auth` as an allowed redirect URL (plus the custom production domain once configured).
Users who choose Google are returned to `/auth`, the callback is exchanged for a session, and the account row is created through the existing auth trigger.

## Google Wallet server setup


Deploy `supabase/functions/google-wallet-pass` only after configuring a Google Wallet issuer/service account.
Set Edge Function secrets with `supabase secrets set`, not `VITE_*` variables:

- `GOOGLE_WALLET_ISSUER_ID`
- `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL`
- `GOOGLE_WALLET_PRIVATE_KEY`
- `ALLOWED_APP_ORIGINS`

The client contains no Google Wallet secrets or private keys.

## Apple Wallet server setup

Apple pass signing requires a server-side signing service with Apple Developer/WWDR certificates.
Configure Edge Function secrets only:

- `APPLE_WALLET_SIGNING_SERVICE_URL`
- `APPLE_WALLET_SIGNING_SERVICE_TOKEN`
- `ALLOWED_APP_ORIGINS`

The signing service should accept HTTPS JSON payloads and return `{ "pkpassBase64": "...", "fileName": "..." }`.
Certificates and private keys must remain with the signing service and must never be placed in `src/`, `VITE_*`, or this repository.
