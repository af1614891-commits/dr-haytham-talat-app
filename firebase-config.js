/**
 * إعدادات التطبيق و Firebase
 * -------------------------
 * مربوط بمشروع Firebase الفعلي (dr-ahmed-yahia-app)
 * وتحديثات GitHub Releases التلقائية.
 */
window.APP_CONFIG = {
  appName: "مكتبة د. أحمد يحيى إسماعيل",
  shortName: "د. أحمد يحيى إسماعيل",
  memorialLine: "رحمه الله وغفر له — علمٌ يُنتفع به",

  // إيميل المالك (super_admin) مطابق لما في firestore.rules
  ownerEmail: "af1614891@gmail.com",

  // رابط ملف release-version.json على GitHub Releases للفحص التلقائي للتحديثات
  defaultUpdateJsonUrl: "https://github.com/af1614891-commits/dr-ahmed-yahya-app/releases/latest/download/release-version.json",

  // بيانات تطبيق الويب من Firebase Console -> Project Settings -> Your Apps
  firebase: {
    apiKey: "AIzaSyC6Q63GiPa0EEsGbPx_aM4JdgjU3XQqxws",
    authDomain: "dr-ahmed-yahia-app.firebaseapp.com",
    projectId: "dr-ahmed-yahia-app",
    storageBucket: "dr-ahmed-yahia-app.firebasestorage.app",
    messagingSenderId: "920604594431",
    appId: "1:920604594431:web:0a96570c2a30b9d07b3cca"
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
