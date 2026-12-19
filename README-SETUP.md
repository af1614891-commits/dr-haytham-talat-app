# مكتبة د. هيثم طلعت — الإصدار 1.0.3 (جاهز مباشرة لـ GitHub Actions)

تم ترتيب الملفات داخل هذا الـ ZIP بنفس هيكل المستودع المطلوب تماماً:
- الملف **`build-apk.yml`** موضوع بالفعل داخل المسار الصحيح: **`.github/workflows/build-apk.yml`**.
- باقي الملفات في المجلد الرئيسي (Root) بدون مجلد خارجي يغلّف الأرشيف.
- ملف **`firebase-config.js`** غير موجود داخل الـ ZIP حتى يظل ملفك الحالي كما هو دون حذف أو استبدال.

## تحذير مهم قبل الرفع من الموبايل
- بعض مديري الملفات على الموبايل تُخفي المجلدات التي تبدأ بنقطة مثل **`.github`**. تأكد من تفعيل خيار **إظهار الملفات المخفية (Show hidden files)** بعد فك الضغط حتى ترى مجلد `.github/workflows/build-apk.yml`.
- احذف أي نسخة قديمة من `build-apk.yml` كانت مرفوعة في المجلد الرئيسي (Root) للمستودع.
- تأكد من تفعيل صلاحيات البناء في GitHub: **Settings ← Actions ← General ← Workflow permissions ← Read and write permissions**.

## عزل البيانات على نفس مشروع Firebase (`dr-ahmed-yahia-app`)
- جميع المجموعات معزولة ببادئة `ht_`: `ht_users`, `ht_courses`, `ht_videos`, `ht_books`, `ht_appMeta`.
- افتح **Firebase Console** → مشروع `dr-ahmed-yahia-app` → **Firestore Database** → **Rules**، واترك القواعد القديمة كما هي، وألصق محتوى `firestore.rules` **داخل** `match /databases/{database}/documents { ... }` (وقبل أي قاعدة `match /{document=**}` إن وُجدت)، ثم اضغط **Publish**.
