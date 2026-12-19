/**
 * إعدادات التطبيق و Firebase
 * -------------------------
 * 1) طالما القيم التالية ما زالت تحتوي على YOUR_ ، يعمل التطبيق تلقائياً في
 *    "وضع المعاينة التجريبي" على الجهاز حتى تتمكن من تجربة كل الشاشات فوراً.
 * 2) عند لصق بيانات مشروع Firebase الحقيقي هنا، ينتقل التطبيق تلقائياً
 *    إلى الوضع السحابي الكامل (حسابات حقيقية + دورات + أدمن + رسائل إشراف).
 */
window.APP_CONFIG = {
  appName: "مكتبة د. أحمد يحيى إسماعيل",
  shortName: "د. أحمد يحيى إسماعيل",
  memorialLine: "رحمه الله وغفر له — علمٌ يُنتفع به",

  // ضع هنا إيميلك الحقيقي الذي سيحصل تلقائياً على صلاحية المالك (super_admin)
  ownerEmail: "YOUR_OWNER_EMAIL@gmail.com",

  // رابط ملف release-version.json على GitHub Releases للفحص التلقائي للتحديثات
  // مثال: "https://github.com/USERNAME/REPO/releases/latest/download/release-version.json"
  defaultUpdateJsonUrl: "",

  // بيانات تطبيق الويب من Firebase Console -> Project Settings -> Your Apps
  firebase: {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
  }
};

window.isFirebaseConfigured = function () {
  var cfg = window.APP_CONFIG && window.APP_CONFIG.firebase;
  if (!cfg) return false;
  return Boolean(
    cfg.apiKey &&
    cfg.projectId &&
    cfg.appId &&
    cfg.apiKey.indexOf("YOUR_") === -1 &&
    cfg.projectId.indexOf("YOUR_") === -1
  );
};
