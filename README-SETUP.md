# مكتبة د. هيثم طلعت — الإصدار 1.0.4 (ZIP مسطّح بالكامل + إصلاح بناء Gradle)

جميع الـ 11 ملفاً داخل هذا الأرشيف **مسطّحة في المستوى الأول بدون أي مجلدات فرعية**، ولا يحتوي الأرشيف على `firebase-config.js` حتى يظل ملفك الحالي كما هو دون استبدال.

## أبرز ما تم إصلاحه في `1.0.4` (`Build 5`)
- **إصلاح فشل Build Android APK (`receiver type mismatch`):** تم تحويل توليد ملفات Gradle من Kotlin DSL (`.kts`) إلى **Groovy DSL** (`settings.gradle`, `build.gradle`, `app/build.gradle`) مع إضافة `--stacktrace` وطباعة `settings.gradle` في السجل.
- **عزل البيانات على نفس مشروع Firebase (`dr-ahmed-yahia-app`):** جميع المجموعات معزولة ببادئة `ht_`: `ht_users`, `ht_courses`, `ht_videos`, `ht_books`, `ht_appMeta`.
- **دعم `window.APP_CONFIG` و`super_admin` و`ownerEmail`** مع تجاهل الاسم والنعي ورابط التحديث القديم تلقائياً.

## خطوات الرفع
1. **لا تحذف ولا تعدّل `firebase-config.js` الموجود في المستودع.**
2. ارفع الملفات التالية إلى **Root** المستودع: `index.html`, `styles.css`, `app.js`, `version.json`, `MainActivity.kt`, `AndroidManifest.xml`, `app-icon.png` (ويمكنك ترك `firestore.rules` و`firebase-config.example.js` و`README-SETUP.md`).
3. **استبدل ملف `.github/workflows/build-apk.yml` بملف `build-apk.yml` الجديد** (بعد رفعه افتحه → Edit → اكتب اسمه `.github/workflows/build-apk.yml` ثم احذف النسخة القديمة في الرئيسية لو كانت موجودة).
4. **قواعد Firestore (مرة واحدة، إضافة فقط دون مسح القواعد القديمة):**
   افتح **Firebase Console** → مشروع `dr-ahmed-yahia-app` → **Firestore Database** → **Rules**، وألصق محتوى `firestore.rules` **داخل** `match /databases/{database}/documents { ... }` ثم اضغط **Publish**.
