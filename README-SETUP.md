# مكتبة د. هيثم طلعت — الإصدار 1.0.2 (على نفس مشروع Firebase الحالي)

جميع ملفات الأرشيف **مسطّحة بدون مجلدات فرعية**، ولا يحتوي الـ ZIP على `firebase-config.js` حتى يظل ملفك الحالي كما هو دون تعديل.

## كيف يعمل التطبيقان معاً على `dr-ahmed-yahia-app` بدون تداخل؟
- **البيانات والمستخدمون والأدمن معزولون بالكامل** داخل مجموعات خاصة بتطبيق د. هيثم طلعت:
  - `ht_users` (الحسابات، الأدوار/الأدمن، المفضلة، المشاهدات، الكتب المحفوظة)
  - `ht_courses` (الدورات والسلاسل)
  - `ht_videos` (المحاضرات والفيديوهات)
  - `ht_books` (الكتب)
  - `ht_appMeta` (التنبيه العام)
- **الحزمة (Package ID) مستقلة** (`com.drhaithamtalaat.academy`)، فيمكن تثبيت التطبيقين معاً على نفس الهاتف.
- **التحديثات التلقائية مستقلة:** تُقرأ من مستودع GitHub الحالي عبر `app-meta.json` مع تجاهل `defaultUpdateJsonUrl` والاسم والنعي الموجودين داخل `firebase-config.js`.
- **ملاحظة حول تسجيل الدخول (Firebase Auth):** حسابات البريد الإلكتروني مشتركة في نفس مشروع Firebase؛ أي مستخدم لديه حساب بالفعل في تطبيق د. أحمد يحيى يمكنه تسجيل الدخول مباشرة بنفس البريد وكلمة المرور في تطبيق د. هيثم طلعت (ومحفوظاته ومشاهداته وصلاحيات الأدمن ستظل منفصلة تماماً لكل تطبيق).

## خطوات الرفع (مرة واحدة)
1. **لا تحذف ولا تعدّل `firebase-config.js` الموجود في مستودعك.**
2. ارفع الملفات من الأرشيف إلى GitHub:
   - إلى المجلد الرئيسي (Root): `index.html`, `styles.css`, `app.js`, `version.json`, `MainActivity.kt`, `AndroidManifest.xml`, `app-icon.png`.
   - إلى المسار `.github/workflows/build-apk.yml`: ملف `build-apk.yml`.
3. **خطوة مهمة جداً — إضافة قواعد Firestore دون حذف القواعد القديمة:**
   - افتح **Firebase Console** → مشروع `dr-ahmed-yahia-app` → **Firestore Database** → **Rules**.
   - **لا تمسح القواعد القديمة.** فقط انسخ محتوى ملف `firestore.rules` والصقه **داخل** `match /databases/{database}/documents { ... }` (وقبل أي قاعدة `match /{document=**}` إن وُجدت)، ثم اضغط **Publish**.
   - تم وضع البادئة `ht` أمام جميع الدوال (`htIsSignedIn`, `htIsAdmin`, `htIsOwnerEmail`...) لمنع أي تعارض مع دوال القواعد القديمة.
4. **مفتاح التوقيع الدائم (للتحديث فوق النسخة السابقة دون حذف):**
   ```bash
   keytool -genkey -v -keystore release.jks -alias htkey -keyalg RSA -keysize 2048 -validity 10000
   base64 -w 0 release.jks > keystore.b64
   ```
   أضف الأسرار الأربعة في `Settings → Secrets and variables → Actions`:
   `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.

## طريقة إرسال تحديث جديد مستقبلاً
1. عدّل الملفات المطلوبة وارفعها.
2. افتح `version.json` وارفع `versionCode` (مثلاً من `3` إلى `4`) وحدّث `versionName` و`changelog`.
3. بعد نجاح البناء على GitHub Actions سيظهر التحديث تلقائياً لجميع المستخدمين داخل التطبيق.
