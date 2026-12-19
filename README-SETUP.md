# مكتبة د. هيثم طلعت — الإصدار 1.0.3 (ZIP مسطّح بالكامل)

جميع الـ 11 ملفاً داخل هذا الأرشيف **مسطّحة في المستوى الأول بدون أي مجلدات فرعية أو مخفية**، ولا يحتوي الأرشيف على `firebase-config.js` حتى يظل ملفك الحالي كما هو دون استبدال.

## خطوات الرفع إلى GitHub
1. ارفع الملفات التالية مباشرة إلى المجلد الرئيسي (**Root**) في المستودع:
   - `index.html`, `styles.css`, `app.js`, `version.json`, `MainActivity.kt`, `AndroidManifest.xml`, `app-icon.png` (ويمكنك ترك `firestore.rules` و`firebase-config.example.js` و`README-SETUP.md` كمرجع).
   - **لا تحذف ولا تعدّل `firebase-config.js` الموجود في مستودعك.**
2. **مهم جداً لتشغيل البناء (GitHub Actions):**
   - GitHub لا يقرأ ملف البناء إلا داخل المسار **`.github/workflows/build-apk.yml`**.
   - إذا رفعت `build-apk.yml` في المجلد الرئيسي، افتحه على GitHub واضغط أيقونة القلم (Edit) واكتب في خانة اسم الملف في الأعلى: `.github/workflows/build-apk.yml` ثم اضغط **Commit changes** (أو استخدم **Add file → Create new file** وألصق محتواه في نفس المسار).
3. **إعدادات Actions:** تأكد من **Settings ← Actions ← General** أن الخيار **Allow all actions and reusable workflows** مفعّل، وتحت **Workflow permissions** اختر **Read and write permissions** ثم **Save**.

## عزل البيانات على نفس مشروع Firebase (`dr-ahmed-yahia-app`)
- جميع المجموعات معزولة ببادئة `ht_`: `ht_users`, `ht_courses`, `ht_videos`, `ht_books`, `ht_appMeta`.
- افتح **Firebase Console** → مشروع `dr-ahmed-yahia-app` → **Firestore Database** → **Rules**.
- اترك القواعد القديمة لتطبيق د. أحمد يحيى كما هي، وألصق محتوى `firestore.rules` **داخل** `match /databases/{database}/documents { ... }` (وقبل أي قاعدة `match /{document=**}` إن وُجدت)، ثم اضغط **Publish**.
