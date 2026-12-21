/* مكتبة د. هيثم طلعت - Core Application Logic (v1.0.25) */
(function () {
  "use strict";

  const COL = {
    users: "ht_users",
    courses: "ht_courses",
    videos: "ht_videos",
    books: "ht_books",
    appMeta: "ht_appMeta"
  };

  const REMOTE_VERSION_URL = "https://raw.githubusercontent.com/af1614891-commits/dr-haytham-talat-app/main/version.json";
  const TRANSCRIPTS_URL = "https://raw.githubusercontent.com/af1614891-commits/dr-haytham-talat-app/main/transcripts_full%20(1)%20(1).json";
  const TRANSCRIPTS_FALLBACK_URL = "./transcripts_full (1) (1).json";
  const AUDIO_MODE_KEY = "ht_audio_only_mode_v1";

  const FALLBACK_THUMB = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f766e"/><stop offset="100%" stop-color="#0b1120"/></linearGradient></defs>' +
    '<rect width="640" height="360" fill="url(#g)"/>' +
    '<circle cx="320" cy="180" r="44" fill="rgba(16,185,129,0.28)" stroke="#f59e0b" stroke-width="3"/>' +
    '<polygon points="308,160 308,200 344,180" fill="#f8fafc"/>' +
    '</svg>'
  );

  const FALLBACK_BOOK = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 360 480">' +
    '<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#115e59"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs>' +
    '<rect width="360" height="480" fill="url(#b)"/>' +
    '<rect x="52" y="68" width="256" height="344" rx="14" fill="none" stroke="rgba(245,194,77,0.45)" stroke-width="4"/>' +
    '<text x="180" y="232" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="24" font-weight="bold">كتاب</text>' +
    '<text x="180" y="270" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="16">د. هيثم طلعت</text>' +
    '</svg>'
  );

  
  const DEFAULT_BOOKS = [
  {
    "id": "noor_basaer",
    "title": "بصائر ¦ أكبر مشروع فكري في نقد الإلحاد",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A8%D8%B5%D8%A7%D8%A6%D8%B1-%C2%A6-%D8%A3%D9%83%D8%A8%D8%B1-%D9%85%D8%B4%D8%B1%D9%88%D8%B9-%D9%81%D9%83%D8%B1%D9%8A-%D9%81%D9%8A-%D9%86%D9%82%D8%AF-%D8%A7%D9%84%D8%A5%D9%84%D8%AD%D8%A7%D8%AF-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A8%D8%B5%D8%A7%D8%A6%D8%B1-%C2%A6-%D8%A3%D9%83%D8%A8%D8%B1-%D9%85%D8%B4%D8%B1%D9%88%D8%B9-%D9%81%D9%83%D8%B1%D9%8A-%D9%81%D9%8A-%D9%86%D9%82%D8%AF-%D8%A7%D9%84%D8%A5%D9%84%D8%AD%D8%A7%D8%AF-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A8%D8%B5%D8%A7%D8%A6%D8%B1-%C2%A6-%D8%A3%D9%83%D8%A8%D8%B1-%D9%85%D8%B4%D8%B1%D9%88%D8%B9-%D9%81%D9%83%D8%B1%D9%8A-%D9%81%D9%8A-%D9%86%D9%82%D8%AF-%D8%A7%D9%84%D8%A5%D9%84%D8%AD%D8%A7%D8%AF-pdf"
  },
  {
    "id": "noor_islam_atheism_qa",
    "title": "الإسلام والإلحاد وجهاً لوجه (سؤال وجواب)",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-%D9%88%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D9%88%D8%AC%D9%87%D8%A7-%D9%84%D9%88%D8%AC%D9%87-%D8%B3%D8%A4%D8%A7%D9%84-%D9%88%D8%AC%D9%88%D8%A7%D8%A8-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-%D9%88%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D9%88%D8%AC%D9%87%D8%A7-%D9%84%D9%88%D8%AC%D9%87-%D8%B3%D8%A4%D8%A7%D9%84-%D9%88%D8%AC%D9%88%D8%A7%D8%A8-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-%D9%88%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D9%88%D8%AC%D9%87%D8%A7-%D9%84%D9%88%D8%AC%D9%87-%D8%B3%D8%A4%D8%A7%D9%84-%D9%88%D8%AC%D9%88%D8%A7%D8%A8-pdf"
  },
  {
    "id": "noor_munkiru_sunnah",
    "title": "منكرو السنة: المذهب الضال عن القرآن",
    "category": "الرد على الشبهات",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%85%D9%86%D9%83%D8%B1%D9%88-%D8%A7%D9%84%D8%B3%D9%86%D9%87-%D8%A7%D9%84%D9%85%D8%B0%D9%87%D8%A8-%D8%A7%D9%84%D8%B6%D8%A7%D9%84-%D8%B9%D9%86-%D8%A7%D9%84%D9%82%D8%B1%D8%A7%D9%86-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%85%D9%86%D9%83%D8%B1%D9%88-%D8%A7%D9%84%D8%B3%D9%86%D9%87-%D8%A7%D9%84%D9%85%D8%B0%D9%87%D8%A8-%D8%A7%D9%84%D8%B6%D8%A7%D9%84-%D8%B9%D9%86-%D8%A7%D9%84%D9%82%D8%B1%D8%A7%D9%86-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%85%D9%86%D9%83%D8%B1%D9%88-%D8%A7%D9%84%D8%B3%D9%86%D9%87-%D8%A7%D9%84%D9%85%D8%B0%D9%87%D8%A8-%D8%A7%D9%84%D8%B6%D8%A7%D9%84-%D8%B9%D9%86-%D8%A7%D9%84%D9%82%D8%B1%D8%A7%D9%86-pdf"
  },
  {
    "id": "noor_rasul_ummiyeen",
    "title": "رسول الأميين",
    "category": "السيرة والنبوة",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%B1%D8%B3%D9%88%D9%84-%D8%A7%D9%84%D8%A7%D9%85%D9%8A%D9%8A%D9%86-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%B1%D8%B3%D9%88%D9%84-%D8%A7%D9%84%D8%A7%D9%85%D9%8A%D9%8A%D9%86-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%B1%D8%B3%D9%88%D9%84-%D8%A7%D9%84%D8%A7%D9%85%D9%8A%D9%8A%D9%86-pdf"
  },
  {
    "id": "noor_ilhad_ruhi",
    "title": "الإلحاد الروحي",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D8%A7%D9%84%D8%B1%D9%88%D8%AD%D9%8A-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D8%A7%D9%84%D8%B1%D9%88%D8%AD%D9%8A-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D8%A7%D9%84%D8%B1%D9%88%D8%AD%D9%8A-pdf"
  },
  {
    "id": "noor_40_errors_evolution",
    "title": "40 خطأ في نظرية التطور (أخطاء لا يريدونك أن تعرفها)",
    "category": "العلم والإيمان",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%A4%D9%A0-%D8%AE%D8%B7%D8%A7-%D9%81%D9%8A-%D9%86%D8%B8%D8%B1%D9%8A%D9%87-%D8%A7%D9%84%D8%AA%D8%B7%D9%88%D8%B1-%D8%A7%D8%AE%D8%B7%D8%A7%D8%A1-%D9%84%D8%A7-%D9%8A%D8%B1%D9%8A%D8%AF%D9%88%D9%86%D9%83-%D8%A7%D9%86-%D8%AA%D8%B9%D8%B1%D9%81%D9%87%D8%A7-%D8%AF-%D9%87%D9%8A%D8%AB%D9%85-%D8%B7%D9%84%D8%B9%D8%AA-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%A4%D9%A0-%D8%AE%D8%B7%D8%A7-%D9%81%D9%8A-%D9%86%D8%B8%D8%B1%D9%8A%D9%87-%D8%A7%D9%84%D8%AA%D8%B7%D9%88%D8%B1-%D8%A7%D8%AE%D8%B7%D8%A7%D8%A1-%D9%84%D8%A7-%D9%8A%D8%B1%D9%8A%D8%AF%D9%88%D9%86%D9%83-%D8%A7%D9%86-%D8%AA%D8%B9%D8%B1%D9%81%D9%87%D8%A7-%D8%AF-%D9%87%D9%8A%D8%AB%D9%85-%D8%B7%D9%84%D8%B9%D8%AA-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%A4%D9%A0-%D8%AE%D8%B7%D8%A7-%D9%81%D9%8A-%D9%86%D8%B8%D8%B1%D9%8A%D9%87-%D8%A7%D9%84%D8%AA%D8%B7%D9%88%D8%B1-%D8%A7%D8%AE%D8%B7%D8%A7%D8%A1-%D9%84%D8%A7-%D9%8A%D8%B1%D9%8A%D8%AF%D9%88%D9%86%D9%83-%D8%A7%D9%86-%D8%AA%D8%B9%D8%B1%D9%81%D9%87%D8%A7-%D8%AF-%D9%87%D9%8A%D8%AB%D9%85-%D8%B7%D9%84%D8%B9%D8%AA-pdf"
  },
  {
    "id": "noor_hinduism",
    "title": "الهندوسية",
    "category": "مقارنة الأديان",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D9%87%D9%86%D8%AF%D9%88%D8%B3%D9%8A%D8%A9-pdf-1653073704",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D9%87%D9%86%D8%AF%D9%88%D8%B3%D9%8A%D8%A9-pdf-1653073704",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D9%87%D9%86%D8%AF%D9%88%D8%B3%D9%8A%D8%A9-pdf-1653073704"
  },
  {
    "id": "noor_how_to_invite",
    "title": "كيف تدعو ملحداً بوذياً هندوسياً كتابياً إلى الإسلام (سؤال وجواب)",
    "category": "مقارنة الأديان",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%83%D9%8A%D9%81-%D8%AA%D8%AF%D8%B9%D9%88-%D9%85%D9%84%D8%AD%D8%AF%D8%A7-%D8%A8%D9%88%D8%B0%D9%8A%D8%A7-%D9%87%D9%86%D8%AF%D9%88%D8%B3%D9%8A%D8%A7-%D9%83%D8%AA%D8%A7%D8%A8%D9%8A%D8%A7-%D8%A7%D9%84%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-%D8%B3%D8%A4%D8%A7%D9%84-%D9%88%D8%AC%D9%88%D8%A7%D8%A8-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%83%D9%8A%D9%81-%D8%AA%D8%AF%D8%B9%D9%88-%D9%85%D9%84%D8%AD%D8%AF%D8%A7-%D8%A8%D9%88%D8%B0%D9%8A%D8%A7-%D9%87%D9%86%D8%AF%D9%88%D8%B3%D9%8A%D8%A7-%D9%83%D8%AA%D8%A7%D8%A8%D9%8A%D8%A7-%D8%A7%D9%84%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-%D8%B3%D8%A4%D8%A7%D9%84-%D9%88%D8%AC%D9%88%D8%A7%D8%A8-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%83%D9%8A%D9%81-%D8%AA%D8%AF%D8%B9%D9%88-%D9%85%D9%84%D8%AD%D8%AF%D8%A7-%D8%A8%D9%88%D8%B0%D9%8A%D8%A7-%D9%87%D9%86%D8%AF%D9%88%D8%B3%D9%8A%D8%A7-%D9%83%D8%AA%D8%A7%D8%A8%D9%8A%D8%A7-%D8%A7%D9%84%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-%D8%B3%D8%A4%D8%A7%D9%84-%D9%88%D8%AC%D9%88%D8%A7%D8%A8-pdf"
  },
  {
    "id": "noor_losous_alakhira",
    "title": "لصوص الآخرة: تفنيد آراء الملحدين في الكون والحياة",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%84%D8%B5%D9%88%D8%B5-%D8%A7%D9%84%D8%A2%D8%AE%D8%B1%D8%A9-%D8%AA%D9%81%D9%86%D9%8A%D8%AF-%D8%A2%D8%B1%D8%A7%D8%A1-%D8%A7%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-%D9%81%D9%8A-%D8%A7%D9%84%D9%83%D9%88%D9%86-%D9%88%D8%A7%D9%84%D8%AD%D9%8A%D8%A7%D8%A9-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%84%D8%B5%D9%88%D8%B5-%D8%A7%D9%84%D8%A2%D8%AE%D8%B1%D8%A9-%D8%AA%D9%81%D9%86%D9%8A%D8%AF-%D8%A2%D8%B1%D8%A7%D8%A1-%D8%A7%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-%D9%81%D9%8A-%D8%A7%D9%84%D9%83%D9%88%D9%86-%D9%88%D8%A7%D9%84%D8%AD%D9%8A%D8%A7%D8%A9-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%84%D8%B5%D9%88%D8%B5-%D8%A7%D9%84%D8%A2%D8%AE%D8%B1%D8%A9-%D8%AA%D9%81%D9%86%D9%8A%D8%AF-%D8%A2%D8%B1%D8%A7%D8%A1-%D8%A7%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-%D9%81%D9%8A-%D8%A7%D9%84%D9%83%D9%88%D9%86-%D9%88%D8%A7%D9%84%D8%AD%D9%8A%D8%A7%D8%A9-pdf"
  },
  {
    "id": "noor_shifa_sudur",
    "title": "شفاء لما في الصدور: هداية للملحدين",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%B4%D9%81%D8%A7%D8%A1-%D9%84%D9%85%D8%A7-%D9%81%D9%8A-%D8%A7%D9%84%D8%B5%D8%AF%D9%88%D8%B1-%D9%87%D8%AF%D8%A7%D9%8A%D9%87-%D9%84%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%B4%D9%81%D8%A7%D8%A1-%D9%84%D9%85%D8%A7-%D9%81%D9%8A-%D8%A7%D9%84%D8%B5%D8%AF%D9%88%D8%B1-%D9%87%D8%AF%D8%A7%D9%8A%D9%87-%D9%84%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%B4%D9%81%D8%A7%D8%A1-%D9%84%D9%85%D8%A7-%D9%81%D9%8A-%D8%A7%D9%84%D8%B5%D8%AF%D9%88%D8%B1-%D9%87%D8%AF%D8%A7%D9%8A%D9%87-%D9%84%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-pdf"
  },
  {
    "id": "noor_faith_or_chaos",
    "title": "إما الإيمان أو الفوضى",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%85%D8%A7-%D8%A7%D9%84%D8%A7%D9%8A%D9%85%D8%A7%D9%86-%D8%A7%D9%88-%D8%A7%D9%84%D9%81%D9%88%D8%B6%D9%8A-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%85%D8%A7-%D8%A7%D9%84%D8%A7%D9%8A%D9%85%D8%A7%D9%86-%D8%A7%D9%88-%D8%A7%D9%84%D9%81%D9%88%D8%B6%D9%8A-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%85%D8%A7-%D8%A7%D9%84%D8%A7%D9%8A%D9%85%D8%A7%D9%86-%D8%A7%D9%88-%D8%A7%D9%84%D9%81%D9%88%D8%B6%D9%8A-pdf"
  },
  {
    "id": "noor_polygamy",
    "title": "التعدد في الإسلام",
    "category": "الرد على الشبهات",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%AA%D8%B9%D8%AF%D8%AF-%D9%81%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%AA%D8%B9%D8%AF%D8%AF-%D9%81%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D8%A7%D9%84%D8%AA%D8%B9%D8%AF%D8%AF-%D9%81%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85-pdf"
  },
  {
    "id": "noor_debating_atheists",
    "title": "مناظرة الملحدين",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%85%D9%86%D8%A7%D8%B8%D8%B1%D9%87-%D8%A7%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%85%D9%86%D8%A7%D8%B8%D8%B1%D9%87-%D8%A7%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%85%D9%86%D8%A7%D8%B8%D8%B1%D9%87-%D8%A7%D9%84%D9%85%D9%84%D8%AD%D8%AF%D9%8A%D9%86-pdf"
  },
  {
    "id": "noor_priesthood_new_atheism",
    "title": "كهنة الإلحاد الجديد",
    "category": "نقد الإلحاد",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%83%D9%87%D9%86%D9%87-%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF-pdf",
    "downloadUrl": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%83%D9%87%D9%86%D9%87-%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF-pdf",
    "url": "https://www.noor-book.com/%D9%83%D8%AA%D8%A7%D8%A8-%D9%83%D9%87%D9%86%D9%87-%D8%A7%D9%84%D8%A7%D9%84%D8%AD%D8%A7%D8%AF-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF-pdf"
  },
  {
    "id": "noor_book_265086",
    "title": "كتاب د. هيثم طلعت (مكتبة نور #265086)",
    "category": "كتب د. هيثم طلعت",
    "author": "د. هيثم طلعت",
    "thumbUrl": "",
    "pdfUrl": "https://www.noor-book.com/book/review/265086",
    "downloadUrl": "https://www.noor-book.com/book/review/265086",
    "url": "https://www.noor-book.com/book/review/265086"
  }
];

  const state = {
    appMeta: { repo: "af1614891-commits/dr-haytham-talat-app", releaseJsonUrl: REMOTE_VERSION_URL, versionName: "1.0.30", versionCode: 31 },
    installedVersionCode: 31,
    installedVersionName: "1.0.30",
    latestRelease: null,
    firebaseReady: false,
    auth: null,
    db: null,
    user: null,
    profile: null,
    courses: [],
    videos: [],
    books: DEFAULT_BOOKS.slice(),
    users: [],
    transcripts: [],
    announcement: "",
    selectedCourseId: "all",
    selectedBookCategory: "all",
    activeTab: "home",
    activeAdminTab: "videos",
    favTab: "videos",
    unsubscribers: [],
    confirmCallback: null
  };
  window.state = state;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function highlightText(text, query) {
    const safe = escapeHtml(text);
    const q = String(query || "").trim();
    if (!q) return safe;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const flexible = escaped
      .replace(/[أإآا]/g, "[أإآا]")
      .replace(/[ةه]/g, "[ةه]")
      .replace(/[يى]/g, "[يى]");
    try {
      const regex = new RegExp(`(${flexible})`, "gi");
      return safe.replace(regex, '<mark class="search-hl">$1</mark>');
    } catch (_) {
      return safe;
    }
  }

  const DB_NAME = "HaithamAppDB";
  const STORE_NAME = "cache";

  function openCacheDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadTranscriptsOfflineFirst() {
    if (Array.isArray(state.transcripts) && state.transcripts.length > 0) return state.transcripts;

    let cached = null;
    try {
      const db = await openCacheDB();
      const tx = db.transaction(STORE_NAME, "readonly");
      cached = await new Promise((resolve) => {
        const req = tx.objectStore(STORE_NAME).get("transcripts");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
      if (Array.isArray(cached) && cached.length > 0) {
        state.transcripts = cached;
        return cached;
      }
    } catch (_) {}

    const tryFetch = async (url) => {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) throw new Error("Empty transcripts");
      return data;
    };

    const urls = [
      TRANSCRIPTS_FALLBACK_URL,
      "transcripts_full (1) (1).json",
      TRANSCRIPTS_URL,
      "https://raw.githubusercontent.com/af1614891-commits/dr-haytham-talat-app/main/transcripts.json"
    ];

    for (const u of urls) {
      try {
        const freshData = await tryFetch(u);
        state.transcripts = freshData;
        try {
          const db = await openCacheDB();
          const wtx = db.transaction(STORE_NAME, "readwrite");
          wtx.objectStore(STORE_NAME).put(freshData, "transcripts");
        } catch (_) {}
        return freshData;
      } catch (_) {}
    }
    return state.transcripts || [];
  }

  function getBookPage(bookId) {
    return parseInt(localStorage.getItem(`ht_pdf_page_${bookId}`) || "1", 10);
  }
  function saveBookPage(bookId, page) {
    const p = Math.max(1, parseInt(page || "1", 10));
    localStorage.setItem(`ht_pdf_page_${bookId}`, String(p));
    return p;
  }

  function safeUrl(url) {
    const raw = String(url ?? "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    return "";
  }

  function normalizeImageUrl(url) {
    const clean = safeUrl(url);
    if (!clean) return "";
    const driveMatch = clean.match(/drive\.google\.com\/file\/d\/([^/]+)/i) || clean.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (clean.includes("drive.google.com") && driveMatch && driveMatch[1]) {
      return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w800`;
    }
    return clean;
  }

  function extractYouTubeId(url) {
    const s = String(url ?? "").trim();
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/i,
      /[?&]v=([a-zA-Z0-9_-]{11})/i
    ];
    for (const p of patterns) {
      const m = s.match(p);
      if (m && m[1]) return m[1];
    }
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    return "";
  }

  function resolveVideoThumb(video) {
    if (video.thumbUrl) return normalizeImageUrl(video.thumbUrl);
    const ytId = extractYouTubeId(video.url);
    if (ytId) return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    return FALLBACK_THUMB;
  }

  function getOwnerEmail() {
    return String((window.APP_CONFIG && window.APP_CONFIG.ownerEmail) || "").trim().toLowerCase();
  }

  function isOwnerUser() {
    const owner = getOwnerEmail();
    const email = String((state.user && state.user.email) || (state.profile && state.profile.email) || "").trim().toLowerCase();
    return Boolean(owner && email && owner === email);
  }

  function isSuperRole(role) {
    return role === "super_admin" || role === "superadmin";
  }

  function isAdmin() {
    if (isOwnerUser()) return true;
    return Boolean(state.profile && (state.profile.role === "admin" || isSuperRole(state.profile.role)));
  }

  let toastTimer = null;
  function showToast(msg, isError = false) {
    const t = $("toast");
    if (!t) {
      if (window.AndroidBridge && typeof window.AndroidBridge.toast === "function") {
        window.AndroidBridge.toast(String(msg || ""));
      }
      return;
    }
    t.textContent = msg;
    t.className = isError ? "toast error" : "toast";
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 3000);
  }
  window.showToast = showToast;

  function openExternalLink(url) {
    const clean = safeUrl(url);
    if (!clean) {
      showToast("الرابط غير صالح", true);
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternal === "function") {
      window.AndroidBridge.openExternal(clean);
    } else {
      window.open(clean, "_blank", "noopener");
    }
  }

  function openModal(id) {
    const el = $(id);
    if (el) el.classList.remove("hidden");
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add("hidden");
  }

  function askConfirm(title, message, onOk) {
    $("confirmTitle").textContent = title;
    $("confirmMessage").textContent = message;
    state.confirmCallback = onOk;
    openModal("confirmModal");
  }

  function getFirebaseConfig() {
    const appCfg = window.APP_CONFIG && window.APP_CONFIG.firebase ? window.APP_CONFIG.firebase : null;
    const c = appCfg || window.FIREBASE_CONFIG || window.firebaseConfig || (typeof firebaseConfig !== "undefined" ? firebaseConfig : null);
    if (!c || !c.apiKey || !c.projectId) return null;
    if (String(c.apiKey).includes("YOUR_") || String(c.projectId).includes("YOUR_")) return null;
    return c;
  }

  function applyTheme(theme) {
    const mode = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", mode);
    localStorage.setItem("ht_theme", mode);
    const lbl = $("profileThemeLabel");
    if (lbl) lbl.textContent = mode === "dark" ? "الوضع الداكن" : "الوضع الفاتح";
    if (window.AndroidBridge && typeof window.AndroidBridge.setSystemBars === "function") {
      window.AndroidBridge.setSystemBars(mode === "dark");
    }
  }

  function mapAuthError(code) {
    const map = {
      "auth/invalid-email": "صيغة البريد الإلكتروني غير صحيحة.",
      "auth/user-disabled": "تم إيقاف هذا الحساب.",
      "auth/user-not-found": "لا يوجد حساب مسجل بهذا البريد.",
      "auth/wrong-password": "كلمة المرور غير صحيحة.",
      "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
      "auth/email-already-in-use": "هذا البريد مسجل بالفعل — جرّب تسجيل الدخول به مباشرة.",
      "auth/weak-password": "كلمة المرور ضعيفة (6 أحرف على الأقل).",
      "auth/too-many-requests": "محاولات كثيرة متتالية، انتظر قليلاً ثم أعد المحاولة.",
      "auth/network-request-failed": "تحقق من اتصالك بالإنترنت."
    };
    return map[code] || "حدث خطأ أثناء العملية، حاول مجدداً.";
  }

  function isAudioMode() {
    try { return localStorage.getItem(AUDIO_MODE_KEY) === "1"; } catch (_) { return false; }
  }

  function updateMediaSession(title, vid) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || "محاضرة",
        artist: "د. هيثم طلعت",
        album: "مكتبة د. هيثم طلعت",
        artwork: vid ? [{ src: `https://img.youtube.com/vi/${vid}/hqdefault.jpg`, sizes: "480x360", type: "image/jpeg" }] : []
      });
    } catch (_) {}
  }

  function ensurePlayerModal() {
    let modal = document.getElementById("htPlayerModal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "htPlayerModal";
    modal.innerHTML = `
      <div class="ht-player-sheet">
        <div class="ht-player-header">
          <div class="ht-player-title" id="htPlayerTitle">مشاهدة المحاضرة</div>
          <button type="button" class="ht-player-close" id="htPlayerCloseBtn">إغلاق</button>
        </div>
        <div class="ht-player-frame-wrap">
          <iframe id="htPlayerIframe" src="about:blank" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
        </div>
        <div class="ht-player-actions">
          <button type="button" class="ht-player-btn" id="htPlayerAudioBtn">🎧 وضع الصوت فقط</button>
          <button type="button" class="ht-player-btn yt-ext" id="htPlayerYtBtn">↗ فتح في يوتيوب</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closePlayer = () => {
      modal.classList.remove("open");
      const iframe = document.getElementById("htPlayerIframe");
      if (iframe) iframe.src = "about:blank";
      if (window.AndroidBridge && typeof window.AndroidBridge.setAudioOnlyMode === "function") {
        window.AndroidBridge.setAudioOnlyMode(false);
      }
    };
    modal.querySelector("#htPlayerCloseBtn").onclick = closePlayer;
    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) closePlayer();
    });

    const audioBtn = modal.querySelector("#htPlayerAudioBtn");
    audioBtn.onclick = () => {
      const next = !isAudioMode();
      try { localStorage.setItem(AUDIO_MODE_KEY, next ? "1" : "0"); } catch (_) {}
      modal.classList.toggle("audio-only", next);
      if (window.AndroidBridge && typeof window.AndroidBridge.setAudioOnlyMode === "function") {
        window.AndroidBridge.setAudioOnlyMode(next);
      }
      audioBtn.textContent = next ? "🎧 وضع الصوت مُفعّل (اضغط للفيديو)" : "🎧 وضع الصوت فقط";
      showToast(next ? "تم تفعيل وضع الصوت فقط في الخلفية" : "تم العودة لوضع الفيديو");
    };

    modal.querySelector("#htPlayerYtBtn").onclick = () => {
      const url = modal.dataset.ytUrl || "";
      if (url) openExternalLink(url);
    };

    return modal;
  }

  function openBuiltInVideoPlayer(title, urlOrId, startSeconds) {
    const vid = extractYouTubeId(urlOrId);
    const _s = parseInt(startSeconds, 10) || 0;
    const fullUrl = vid ? `https://www.youtube.com/watch?v=${vid}${_s > 0 ? "&t=" + _s + "s" : ""}` : safeUrl(urlOrId);
    if (!vid) {
      if (fullUrl) openExternalLink(fullUrl);
      else showToast("رابط الفيديو غير صالح", true);
      return;
    }

    const modal = ensurePlayerModal();
    modal.dataset.ytUrl = fullUrl;
    modal.querySelector("#htPlayerTitle").textContent = title || "مشاهدة المحاضرة";
    const startSec = Math.max(0, Math.floor(Number(String(startSeconds || 0).replace(/[^0-9.]/g, "")) || 0));
    const iframe = modal.querySelector("#htPlayerIframe");
    const embedUrl = `https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0&playsinline=1&start=${startSec}&t=${startSec}&enablejsapi=1`;
    iframe.src = "about:blank";
    setTimeout(() => { iframe.src = embedUrl; }, 60);
    updateMediaSession(title, vid);

    const audioOn = isAudioMode();
    modal.classList.toggle("audio-only", audioOn);
    if (window.AndroidBridge && typeof window.AndroidBridge.setAudioOnlyMode === "function") {
      window.AndroidBridge.setAudioOnlyMode(audioOn);
    }
    modal.querySelector("#htPlayerAudioBtn").textContent = audioOn
      ? "🎧 وضع الصوت مُفعّل (اضغط للفيديو)"
      : "🎧 وضع الصوت فقط";

    modal.classList.add("open");
  }
  window.htOpenVideoPlayer = openBuiltInVideoPlayer;

  function ensurePdfModal() {
    let modal = document.getElementById("htPdfViewerModal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "htPdfViewerModal";
    modal.innerHTML = `
      <div class="ht-pdf-header">
        <div class="ht-pdf-title" id="htPdfTitle">قارئ الكتاب</div>
        <button type="button" class="ht-pdf-close" id="htPdfCloseBtn">إغلاق</button>
      </div>
      <div class="ht-pdf-toolbar">
        <div class="ht-pdf-bookmark-wrap">
          <span>🔖 علامة الصفحة:</span>
          <input type="number" min="1" id="htPdfPageInput" class="ht-pdf-page-input" value="1" />
          <button type="button" class="ht-pdf-btn" id="htPdfSavePageBtn">حفظ</button>
        </div>
        <button type="button" class="ht-pdf-btn" id="htPdfOpenExtBtn">↗ فتح/تحميل</button>
      </div>
      <iframe id="htPdfFrame" src="about:blank"></iframe>
    `;
    document.body.appendChild(modal);

    modal.querySelector("#htPdfCloseBtn").onclick = () => {
      modal.classList.remove("open");
      const frame = modal.querySelector("#htPdfFrame");
      if (frame) frame.src = "about:blank";
    };
    modal.querySelector("#htPdfSavePageBtn").onclick = () => {
      const bid = modal.dataset.bookId || "";
      if (!bid) return;
      const saved = saveBookPage(bid, modal.querySelector("#htPdfPageInput").value);
      showToast(`تم حفظ العلامة المرجعية عند صفحة ${saved}`);
    };
    modal.querySelector("#htPdfOpenExtBtn").onclick = () => {
      const rawUrl = modal.dataset.bookUrl || "";
      if (rawUrl) openExternalLink(rawUrl);
    };
    return modal;
  }

  function openBuiltInPdfReader(book) {
    const rawUrl = safeUrl(book.url || book.pdfUrl || book.downloadUrl || "");
    if (!rawUrl) {
      showToast("رابط الكتاب غير صالح", true);
      return;
    }
    const modal = ensurePdfModal();
    const savedPage = getBookPage(book.id);
    modal.dataset.bookId = book.id;
    modal.dataset.bookUrl = rawUrl;
    modal.querySelector("#htPdfTitle").textContent = book.title || "قارئ الكتاب";
    modal.querySelector("#htPdfPageInput").value = String(savedPage);

    const driveMatch = rawUrl.match(/drive\.google\.com\/file\/d\/([^/]+)/i) || rawUrl.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    let viewerUrl = "";
    if (rawUrl.includes("drive.google.com") && driveMatch && driveMatch[1]) {
      viewerUrl = `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
    } else {
      viewerUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(rawUrl)}`;
    }
    modal.querySelector("#htPdfFrame").src = viewerUrl;
    modal.classList.add("open");
    if (savedPage > 1) {
      showToast(`آخر صفحة وقفت عندها: صفحة ${savedPage}`);
    }
  }

  window.__handleAndroidBack = function () {
    const pdf = document.getElementById("htPdfViewerModal");
    if (pdf && pdf.classList.contains("open")) {
      pdf.classList.remove("open");
      const frame = document.getElementById("htPdfFrame");
      if (frame) frame.src = "about:blank";
      return true;
    }
    const player = document.getElementById("htPlayerModal");
    if (player && player.classList.contains("open")) {
      player.classList.remove("open");
      const iframe = document.getElementById("htPlayerIframe");
      if (iframe) iframe.src = "about:blank";
      if (window.AndroidBridge && typeof window.AndroidBridge.setAudioOnlyMode === "function") {
        window.AndroidBridge.setAudioOnlyMode(false);
      }
      return true;
    }
    const modals = ["confirmModal", "updateModal", "videoModal", "courseModal", "bookModal"];
    for (const id of modals) {
      if ($(id) && !$(id).classList.contains("hidden")) {
        closeModal(id);
        return true;
      }
    }
    if ($("appShell") && !$("appShell").classList.contains("hidden") && state.activeTab !== "home") {
      switchTab("home");
      return true;
    }
    return false;
  };

  window.__onNativeUpdateEvent = function (ev) {
    if (!ev) return;
    const box = $("updateProgressBox");
    const fill = $("updateProgressFill");
    const txt = $("updateProgressText");
    const startBtn = $("startUpdateBtn");
    if (box) box.classList.remove("hidden");
    if (fill && typeof ev.progress === "number") {
      fill.style.width = `${Math.max(0, Math.min(100, ev.progress))}%`;
    }
    if (txt) txt.textContent = ev.message || "";
    if (startBtn) {
      if (ev.status === "error") {
        startBtn.disabled = false;
        startBtn.textContent = "إعادة المحاولة";
        showToast(ev.message || "فشل التحديث", true);
      } else if (ev.status === "ready" || ev.status === "permission") {
        startBtn.disabled = false;
        startBtn.textContent = "فتح التثبيت مجدداً";
      } else {
        startBtn.disabled = true;
        startBtn.textContent = "جاري التحميل...";
      }
    }
  };

  async function loadAppMeta() {
    if (window.AndroidBridge) {
      try {
        state.installedVersionCode = Number(window.AndroidBridge.getAppVersionCode()) || state.installedVersionCode;
        state.installedVersionName = String(window.AndroidBridge.getAppVersionName() || state.installedVersionName);
      } catch (_) {}
    }
    const vText = `الإصدار ${state.installedVersionName} (Build ${state.installedVersionCode})`;
    if ($("authVersionLabel")) $("authVersionLabel").textContent = vText;
    if ($("profileVersionInfo")) $("profileVersionInfo").textContent = vText;
  }

  async function checkForUpdates(manual = false) {
    if (manual) showToast("جاري فحص التحديثات...");
    try {
      let remote = null;
      let remoteApk = "";
      let releasePageUrl = "https://github.com/af1614891-commits/dr-haytham-talat-app/releases/latest";

      // 1) Try version.json first
      try {
        const res = await fetch(`${REMOTE_VERSION_URL}?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) remote = await res.json();
      } catch (_) {}

      // 2) Try GitHub Releases API to guarantee a real, existing APK URL (fixes 404!)
      let latestApi = null;
      try {
        const ghRes = await fetch("https://api.github.com/repos/af1614891-commits/dr-haytham-talat-app/releases/latest", {
          headers: { Accept: "application/vnd.github+json" },
          cache: "no-store"
        });
        if (ghRes.ok) {
          latestApi = await ghRes.json();
          if (latestApi.html_url) releasePageUrl = latestApi.html_url;
          const apkAsset = (latestApi.assets || []).find((a) => String(a.name || "").toLowerCase().endsWith(".apk"));
          if (apkAsset && apkAsset.browser_download_url) {
            remoteApk = apkAsset.browser_download_url;
          }
        }
      } catch (_) {}

      if (!remote && !latestApi) throw new Error("No update source reachable");

      const remoteCode = Number(remote?.versionCode) || 0;
      const remoteTag = String(latestApi?.tag_name || "").replace(/^v/i, "");
      const remoteName = String(remote?.versionName || remoteTag || remoteCode || "");
      const jsonApk = String(remote?.apkUrl || remote?.downloadUrl || "").trim();

      // Prefer real asset URL from GitHub API to prevent 404 errors
      if (!remoteApk) {
        remoteApk = jsonApk || "https://github.com/af1614891-commits/dr-haytham-talat-app/releases/latest/download/app-debug.apk";
      }

      const localCode = (window.AndroidBridge && typeof window.AndroidBridge.getVersionCode === "function")
        ? Number(window.AndroidBridge.getVersionCode()) || state.installedVersionCode
        : state.installedVersionCode;

      function compareSemver(a, b) {
        const pa = String(a || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
        const pb = String(b || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
          const da = pa[i] || 0, db = pb[i] || 0;
          if (da > db) return 1;
          if (da < db) return -1;
        }
        return 0;
      }
      const hasNewer = (remoteCode > 0 && localCode > 0)
        ? (remoteCode > localCode)
        : (remoteTag && compareSemver(remoteTag, state.installedVersionName) > 0);

      if (hasNewer) {
        state.latestRelease = Object.assign({}, remote || {}, {
          versionName: remoteName,
          versionCode: remoteCode || localCode + 1,
          apkUrl: remoteApk,
          releaseUrl: releasePageUrl,
          changelog: remote?.changelog || remote?.releaseNotes || latestApi?.body || "تحسينات وإضافات جديدة."
        });
        if ($("updateBannerVer")) $("updateBannerVer").textContent = `v${remoteName}`;
        if ($("updateBanner")) $("updateBanner").classList.remove("hidden");
        if ($("updateModalVersion")) $("updateModalVersion").textContent = `الإصدار ${remoteName}${remoteCode ? " (Build " + remoteCode + ")" : ""}`;
        if ($("updateModalChangelog")) $("updateModalChangelog").textContent = state.latestRelease.changelog;
        if ($("laterUpdateBtn")) $("laterUpdateBtn").classList.toggle("hidden", !!remote?.forceUpdate);
        if ($("closeUpdateModalBtn")) $("closeUpdateModalBtn").classList.toggle("hidden", !!remote?.forceUpdate);
        if (manual || remote?.forceUpdate) openModal("updateModal");
      } else {
        if ($("updateBanner")) $("updateBanner").classList.add("hidden");
        if (manual) showToast(`أنت على أحدث إصدار (${state.installedVersionName})`);
      }
    } catch (_) {
      if (manual) showToast("تعذر الاتصال بخادم التحديثات، تحقق من الإنترنت", true);
    }
  }
  window.checkForAppUpdate = checkForUpdates;

  function renderSkeletons() {
    const skel = `<div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div>`;
    if ($("homeVideosList") && !state.videos.length) $("homeVideosList").innerHTML = skel;
    if ($("allVideosList") && !state.videos.length) $("allVideosList").innerHTML = skel;
  }

  function clearSubscriptions() {
    state.unsubscribers.forEach((u) => { try { u(); } catch (_) {} });
    state.unsubscribers = [];
  }

  function startRealtimeListeners() {
    clearSubscriptions();
    renderSkeletons();

    state.unsubscribers.push(
      state.db.collection(COL.courses).onSnapshot((snap) => {
        state.courses = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || (b.createdAtMs || 0) - (a.createdAtMs || 0));
        renderAll();
      }, (err) => console.warn("courses error", err))
    );

    state.unsubscribers.push(
      state.db.collection(COL.videos).onSnapshot((snap) => {
        state.videos = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.publishedAtMs || b.createdAtMs || 0) - (a.publishedAtMs || a.createdAtMs || 0));
        renderAll();
      }, (err) => console.warn("videos error", err))
    );

    state.unsubscribers.push(
      state.db.collection(COL.books).onSnapshot((snap) => {
        const fbBooks = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        const existingIds = new Set(fbBooks.map((b) => b.id));
        state.books = [...fbBooks, ...DEFAULT_BOOKS.filter((b) => !existingIds.has(b.id))];
        renderAll();
      }, (err) => console.warn("books error", err))
    );

    state.unsubscribers.push(
      state.db.collection(COL.appMeta).doc("announcement").onSnapshot((doc) => {
        const text = doc.exists ? String(doc.data().text || "").trim() : "";
        state.announcement = text;
        if ($("announcementText")) $("announcementText").textContent = text;
        if ($("announcementBanner")) $("announcementBanner").classList.toggle("hidden", !text);
        if (isAdmin() && $("announcementInput")) $("announcementInput").value = text;
      }, () => {})
    );

    state.unsubscribers.push(
      state.db.collection(COL.users).doc(state.user.uid).onSnapshot((doc) => {
        if (doc.exists) {
          state.profile = { uid: doc.id, ...doc.data() };
          if (state.profile.theme) applyTheme(state.profile.theme);
          renderProfileHeader();
          renderAdminVisibility();
          renderAll();
        }
      }, () => {})
    );
  }

  async function ensureUserProfile(user, suggestedName = "") {
    const ref = state.db.collection(COL.users).doc(user.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      const profile = {
        name: suggestedName || user.displayName || (user.email ? user.email.split("@")[0] : "مستخدم"),
        email: String(user.email || "").trim().toLowerCase(),
        role: isOwnerUser() ? "super_admin" : "user",
        favorites: [],
        watched: [],
        savedBooks: [],
        theme: localStorage.getItem("ht_theme") || "dark",
        createdAtMs: Date.now()
      };
      await ref.set(profile);
      state.profile = { uid: user.uid, ...profile };
    } else {
      state.profile = { uid: user.uid, ...snap.data() };
    }
  }

  async function toggleUserArrayField(field, itemId, labelOn, labelOff) {
    if (!state.user || !state.profile) return;
    const arr = Array.isArray(state.profile[field]) ? [...state.profile[field]] : [];
    const idx = arr.indexOf(itemId);
    const isAdding = idx === -1;
    if (isAdding) arr.push(itemId); else arr.splice(idx, 1);

    state.profile[field] = arr;
    renderAll();

    try {
      await state.db.collection(COL.users).doc(state.user.uid).update({ [field]: arr });
      showToast(isAdding ? labelOn : labelOff);
    } catch (_) {
      showToast("تعذر حفظ التغيير", true);
    }
  }

  async function markVideoWatched(videoId) {
    if (!state.user || !state.profile) return;
    const watched = Array.isArray(state.profile.watched) ? state.profile.watched : [];
    if (watched.includes(videoId)) return;
    const next = [...watched, videoId];
    state.profile.watched = next;
    try {
      await state.db.collection(COL.users).doc(state.user.uid).update({ watched: next });
    } catch (_) {}
    renderAll();
  }

  function renderProfileHeader() {
    if (!state.profile) return;
    const name = state.profile.name || "مستخدم";
    $("topbarSubtitle").textContent = `أهلاً ${name}`;
    $("profileName").textContent = name;
    $("profileEmail").textContent = state.profile.email || "";
    $("profileAvatar").textContent = name.trim().charAt(0) || "م";
    $("editNameInput").value = name;

    const badge = $("profileRoleBadge");
    if (isOwnerUser() || isSuperRole(state.profile.role)) {
      badge.textContent = "مالك التطبيق (Super Admin)";
      badge.className = "badge badge-gold";
    } else if (state.profile.role === "admin") {
      badge.textContent = "أدمن";
      badge.className = "badge badge-accent";
    } else {
      badge.textContent = "عضو";
      badge.className = "badge";
    }
  }

  function renderAdminVisibility() {
    const show = isAdmin();
    $("adminNavItem").classList.toggle("hidden", !show);
    if (!show && state.activeTab === "admin") {
      switchTab("home");
    }
  }

  function courseNameById(id) {
    if (!id) return "فيديوهات عامة";
    const c = state.courses.find((item) => item.id === id);
    return c ? c.title : "فيديوهات عامة";
  }

  function renderStats() {
    const watched = Array.isArray(state.profile?.watched) ? state.profile.watched : [];
    const totalV = state.videos.length;
    const watchedValid = watched.filter((id) => state.videos.some((v) => v.id === id)).length;
    const pct = totalV > 0 ? Math.round((watchedValid / totalV) * 100) : 0;

    $("statVideos").textContent = totalV;
    $("statCourses").textContent = state.courses.length;
    $("statBooks").textContent = state.books.length;
    $("statProgress").textContent = `${pct}%`;
  }

  function videoCardHtml(v, query = "") {
    const watched = Array.isArray(state.profile?.watched) && state.profile.watched.includes(v.id);
    const fav = Array.isArray(state.profile?.favorites) && state.profile.favorites.includes(v.id);
    const thumb = escapeHtml(resolveVideoThumb(v));
    const cName = highlightText(courseNameById(v.courseId), query);
    return `
      <article class="video-card ${watched ? "watched" : ""}">
        <div class="video-thumb-wrap" data-play-video="${escapeHtml(v.id)}">
          <img class="video-thumb" src="${thumb}" alt="${escapeHtml(v.title)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'" />
          <div class="play-overlay">
            <div class="play-circle">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><polygon points="8 5 19 12 8 19 8 5"/></svg>
            </div>
          </div>
          ${v.duration ? `<span class="duration-tag">${escapeHtml(v.duration)}</span>` : ""}
          ${watched ? `<span class="watched-tag">تمت المشاهدة</span>` : ""}
        </div>
        <div class="video-body">
          <span class="badge badge-accent">${cName}</span>
          <h3 class="video-title" data-play-video="${escapeHtml(v.id)}">${highlightText(v.title, query)}</h3>
          ${v.desc ? `<p class="video-desc">${highlightText(v.desc, query)}</p>` : ""}
          <div class="video-actions">
            <button class="chip-action ${watched ? "active" : ""}" type="button" data-toggle-watched="${escapeHtml(v.id)}">
              ${watched ? "مُشاهد ✓" : "تحديد كمُشاهد"}
            </button>
            <button class="chip-action ${fav ? "fav-active" : ""}" type="button" data-toggle-fav="${escapeHtml(v.id)}">
              ${fav ? "★ في المفضلة" : "☆ مفضلة"}
            </button>
          </div>
        </div>
      </article>`;
  }

  function bookCardHtml(b, query = "") {
    const saved = Array.isArray(state.profile?.savedBooks) && state.profile.savedBooks.includes(b.id);
    const cover = escapeHtml(normalizeImageUrl(b.thumbUrl) || FALLBACK_BOOK);
    const bm = getBookPage(b.id);
    return `
      <article class="book-card">
        <div class="book-cover-wrap" data-open-book="${escapeHtml(b.id)}">
          <img class="book-cover" src="${cover}" alt="${escapeHtml(b.title)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_BOOK}'" />
        </div>
        <div class="book-body">
          ${b.category ? `<span class="badge badge-gold">${escapeHtml(b.category)}</span>` : ""}
          <h3 class="book-title">${highlightText(b.title, query)}</h3>
          ${b.meta ? `<span class="muted small">${escapeHtml(b.meta)}${bm > 1 ? ` • 🔖 ص${bm}` : ""}</span>` : (bm > 1 ? `<span class="muted small">🔖 صفحة ${bm}</span>` : "")}
          <div class="book-actions">
            <button class="btn btn-primary btn-sm full-width" type="button" data-open-book="${escapeHtml(b.id)}">قراءة / تحميل</button>
            <button class="icon-btn" style="width:34px;height:34px;font-size:15px" type="button" data-toggle-book="${escapeHtml(b.id)}" title="حفظ">
              ${saved ? "★" : "☆"}
            </button>
          </div>
        </div>
      </article>`;
  }

  function renderHome() {
    const cRow = $("homeCoursesRow");
    if (!state.courses.length) {
      cRow.innerHTML = `<div class="empty-state" style="min-width:100%">لا توجد دورات مضافة بعد${isAdmin() ? " — يمكنك إضافتها من تبويب الإدارة." : "."}</div>`;
    } else {
      cRow.innerHTML = state.courses.map((c) => {
        const count = state.videos.filter((v) => v.courseId === c.id).length;
        const thumb = escapeHtml(normalizeImageUrl(c.thumbUrl) || FALLBACK_THUMB);
        return `
          <div class="course-chip-card" data-open-course="${escapeHtml(c.id)}">
            <img class="course-chip-thumb" src="${thumb}" alt="${escapeHtml(c.title)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'" />
            <div class="course-chip-body">
              <span class="badge badge-accent">${escapeHtml(c.tag || "دورة")} • ${count} فيديو</span>
              <h3>${escapeHtml(c.title)}</h3>
            </div>
          </div>`;
      }).join("");
    }

    $("homeVideosList").innerHTML = state.videos.length
      ? state.videos.map((v) => videoCardHtml(v)).join("")
      : `<div class="empty-state">لا توجد محاضرات مضافة بعد.</div>`;

    $("homeBooksGrid").innerHTML = state.books.length
      ? state.books.map((b) => bookCardHtml(b)).join("")
      : `<div class="empty-state" style="grid-column:1/-1">لا توجد كتب مضافة بعد.</div>`;
  }

  function renderCoursesTab() {
    const pills = [{ id: "all", title: "الكل" }, ...state.courses];
    $("courseFilterPills").innerHTML = pills.map((c) => `
      <button class="pill ${state.selectedCourseId === c.id ? "active" : ""}" type="button" data-filter-course="${escapeHtml(c.id)}">
        ${escapeHtml(c.title)}
      </button>`).join("");

    const selectedCourse = state.courses.find((c) => c.id === state.selectedCourseId);
    const banner = $("selectedCourseBanner");
    if (selectedCourse) {
      const courseVideos = state.videos.filter((v) => v.courseId === selectedCourse.id);
      const watched = Array.isArray(state.profile?.watched) ? state.profile.watched : [];
      const done = courseVideos.filter((v) => watched.includes(v.id)).length;
      const pct = courseVideos.length ? Math.round((done / courseVideos.length) * 100) : 0;
      $("scTitle").textContent = selectedCourse.title;
      $("scDesc").textContent = selectedCourse.desc || "";
      $("scBadge").textContent = `${done} / ${courseVideos.length} (${pct}%)`;
      $("scProgressFill").style.width = `${pct}%`;
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }

    const rawQ = ($("videoSearchInput").value || "").trim();
    const q = rawQ.toLowerCase();
    const list = state.videos.filter((v) => {
      if (state.selectedCourseId !== "all" && v.courseId !== state.selectedCourseId) return false;
      if (q && !(String(v.title || "").toLowerCase().includes(q) || String(v.desc || "").toLowerCase().includes(q) || courseNameById(v.courseId).toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });

    $("allVideosList").innerHTML = list.length
      ? list.map((v) => videoCardHtml(v, rawQ)).join("")
      : `<div class="empty-state">لا توجد محاضرات مطابقة.</div>`;
  }

  function renderBooksTab() {
    const categories = [...new Set(state.books.map((b) => String(b.category || "").trim()).filter(Boolean))];
    const pills = ["all", ...categories];
    $("bookCategoryPills").innerHTML = pills.map((cat) => `
      <button class="pill ${state.selectedBookCategory === cat ? "active" : ""}" type="button" data-filter-book="${escapeHtml(cat)}">
        ${cat === "all" ? "جميع الكتب" : escapeHtml(cat)}
      </button>`).join("");

    const rawQ = ($("bookSearchInput").value || "").trim();
    const q = rawQ.toLowerCase();
    const list = state.books.filter((b) => {
      if (state.selectedBookCategory !== "all" && String(b.category || "").trim() !== state.selectedBookCategory) return false;
      if (q && !(String(b.title || "").toLowerCase().includes(q) || String(b.desc || "").toLowerCase().includes(q))) return false;
      return true;
    });

    $("allBooksGrid").innerHTML = list.length
      ? list.map((b) => bookCardHtml(b, rawQ)).join("")
      : `<div class="empty-state" style="grid-column:1/-1">لا توجد كتب مضافة بعد.</div>`;
  }

  function renderFavorites() {
    const favIds = Array.isArray(state.profile?.favorites) ? state.profile.favorites : [];
    const savedBookIds = Array.isArray(state.profile?.savedBooks) ? state.profile.savedBooks : [];
    const favVideos = state.videos.filter((v) => favIds.includes(v.id));
    const favBooks = state.books.filter((b) => savedBookIds.includes(b.id));

    $("favVideosContainer").innerHTML = favVideos.length
      ? favVideos.map((v) => videoCardHtml(v)).join("")
      : `<div class="empty-state">لم تضف أي فيديوهات للمفضلة بعد.</div>`;

    $("favBooksContainer").innerHTML = favBooks.length
      ? favBooks.map((b) => bookCardHtml(b)).join("")
      : `<div class="empty-state" style="grid-column:1/-1">لم تحفظ أي كتب بعد.</div>`;
  }

  function renderAdminLists() {
    if (!isAdmin()) return;

    $("adminVideosList").innerHTML = state.videos.length
      ? state.videos.map((v) => `
          <div class="admin-item">
            <img class="admin-item-thumb" src="${escapeHtml(resolveVideoThumb(v))}" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'" alt="" />
            <div class="admin-item-main">
              <h4>${escapeHtml(v.title)}</h4>
              <p>${escapeHtml(courseNameById(v.courseId))}</p>
            </div>
            <div class="admin-item-btns">
              <button class="btn btn-outline btn-sm" type="button" data-edit-video="${escapeHtml(v.id)}">تعديل</button>
              <button class="btn btn-danger btn-sm" type="button" data-del-video="${escapeHtml(v.id)}">حذف</button>
            </div>
          </div>`).join("")
      : `<div class="empty-state">لا توجد فيديوهات بعد. اضغط "+ إضافة فيديو".</div>`;

    $("adminCoursesList").innerHTML = state.courses.length
      ? state.courses.map((c) => {
          const cnt = state.videos.filter((v) => v.courseId === c.id).length;
          return `
            <div class="admin-item">
              <img class="admin-item-thumb" src="${escapeHtml(normalizeImageUrl(c.thumbUrl) || FALLBACK_THUMB)}" onerror="this.onerror=null;this.src='${FALLBACK_THUMB}'" alt="" />
              <div class="admin-item-main">
                <h4>${escapeHtml(c.title)}</h4>
                <p>${cnt} فيديو • ترتيب ${Number(c.order) || 0}</p>
              </div>
              <div class="admin-item-btns">
                <button class="btn btn-outline btn-sm" type="button" data-edit-course="${escapeHtml(c.id)}">تعديل</button>
                <button class="btn btn-danger btn-sm" type="button" data-del-course="${escapeHtml(c.id)}">حذف</button>
              </div>
            </div>`;
        }).join("")
      : `<div class="empty-state">لا توجد دورات بعد. اضغط "+ إضافة دورة".</div>`;

    $("adminBooksList").innerHTML = state.books.length
      ? state.books.map((b) => `
          <div class="admin-item">
            <img class="admin-item-thumb book" src="${escapeHtml(normalizeImageUrl(b.thumbUrl) || FALLBACK_BOOK)}" onerror="this.onerror=null;this.src='${FALLBACK_BOOK}'" alt="" />
            <div class="admin-item-main">
              <h4>${escapeHtml(b.title)}</h4>
              <p>${escapeHtml(b.category || "عام")} ${b.meta ? "• " + escapeHtml(b.meta) : ""}</p>
            </div>
            <div class="admin-item-btns">
              <button class="btn btn-outline btn-sm" type="button" data-edit-book="${escapeHtml(b.id)}">تعديل</button>
              <button class="btn btn-danger btn-sm" type="button" data-del-book="${escapeHtml(b.id)}">حذف</button>
            </div>
          </div>`).join("")
      : `<div class="empty-state">لا توجد كتب بعد. اضغط "+ إضافة كتاب".</div>`;

    renderAdminUsers();
  }

  function renderAdminUsers() {
    const q = ($("userSearchInput").value || "").trim().toLowerCase();
    const list = state.users.filter((u) => {
      if (!q) return true;
      return String(u.name || "").toLowerCase().includes(q) || String(u.email || "").toLowerCase().includes(q);
    });

    if (!list.length) {
      $("adminUsersList").innerHTML = `<div class="empty-state">اضغط "تحديث القائمة" لجلب المستخدمين المسجلين.</div>`;
      return;
    }

    const ownerEmail = getOwnerEmail();
    $("adminUsersList").innerHTML = list.map((u) => {
      const role = u.role || "user";
      const uEmail = String(u.email || "").trim().toLowerCase();
      const isTargetSuper = isSuperRole(role) || Boolean(ownerEmail && uEmail === ownerEmail);
      const isSelf = state.user && u.uid === state.user.uid;
      const badgeCls = isTargetSuper ? "badge-gold" : role === "admin" ? "badge-accent" : "";
      const roleLbl = isTargetSuper ? "مالك" : role === "admin" ? "أدمن" : "عضو";
      const canToggle = !isSelf && !isTargetSuper;
      return `
        <div class="admin-item">
          <div class="admin-item-main">
            <h4>${escapeHtml(u.name || "بدون اسم")} <span class="badge ${badgeCls}">${roleLbl}</span></h4>
            <p>${escapeHtml(u.email || "")}</p>
          </div>
          <div class="admin-item-btns">
            ${canToggle ? `
              <button class="btn ${role === "admin" ? "btn-danger" : "btn-primary"} btn-sm" type="button"
                data-toggle-admin="${escapeHtml(u.uid)}" data-next-role="${role === "admin" ? "user" : "admin"}">
                ${role === "admin" ? "إزالة الأدمن" : "ترقية لأدمن"}
              </button>` : ""}
          </div>
        </div>`;
    }).join("");
  }

  async function fetchUsersForAdmin() {
    if (!isAdmin()) return;
    try {
      const snap = await state.db.collection(COL.users).get();
      state.users = snap.docs
        .map((d) => ({ uid: d.id, ...d.data() }))
        .sort((a, b) => {
          const score = (r) => (isSuperRole(r) ? 0 : r === "admin" ? 1 : 2);
          return score(a.role) - score(b.role) || (b.createdAtMs || 0) - (a.createdAtMs || 0);
        });
      renderAdminUsers();
    } catch (err) {
      $("adminUsersList").innerHTML = `<div class="empty-state">تعذر جلب المستخدمين.</div>`;
    }
  }

  function renderAll() {
    if (!state.user) return;
    renderStats();
    renderHome();
    renderCoursesTab();
    renderBooksTab();
    renderFavorites();
    renderAdminLists();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".tab-panel").forEach((el) => el.classList.remove("active"));
    const panel = $(`tab-${tab}`);
    if (panel) panel.classList.add("active");

    document.querySelectorAll("#bottomNav .nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });

    const titles = {
      home: "مكتبة د. هيثم طلعت",
      courses: "الدورات والمحاضرات",
      books: "كتب د. هيثم طلعت",
      profile: "حسابي والمفضلة",
      admin: "لوحة الإدارة"
    };
    $("topbarTitle").textContent = titles[tab] || "مكتبة د. هيثم طلعت";
    window.scrollTo({ top: 0, behavior: "instant" });

    if (tab === "admin" && state.activeAdminTab === "admins" && !state.users.length) {
      fetchUsersForAdmin();
    }
  }

  function bindThumbPreview(inputId, wrapId, imgId, isBook = false) {
    $(inputId).addEventListener("input", () => {
      const val = normalizeImageUrl($(inputId).value);
      if (val) {
        $(imgId).src = val;
        $(imgId).onerror = () => { $(imgId).src = isBook ? FALLBACK_BOOK : FALLBACK_THUMB; };
        $(wrapId).classList.remove("hidden");
      } else {
        $(wrapId).classList.add("hidden");
      }
    });
  }

  function populateCourseSelect(selectedId = "") {
    const sel = $("videoCourseSelect");
    const opts = [`<option value="">بدون دورة (فيديو مستقل)</option>`];
    state.courses.forEach((c) => {
      opts.push(`<option value="${escapeHtml(c.id)}" ${c.id === selectedId ? "selected" : ""}>${escapeHtml(c.title)}</option>`);
    });
    sel.innerHTML = opts.join("");
  }

  function bindEvents() {
    $("tabLoginBtn").addEventListener("click", () => {
      $("tabLoginBtn").classList.add("active");
      $("tabRegisterBtn").classList.remove("active");
      $("loginForm").classList.remove("hidden");
      $("registerForm").classList.add("hidden");
      $("authMessage").classList.add("hidden");
    });

    $("tabRegisterBtn").addEventListener("click", () => {
      $("tabRegisterBtn").classList.add("active");
      $("tabLoginBtn").classList.remove("active");
      $("registerForm").classList.remove("hidden");
      $("loginForm").classList.add("hidden");
      $("authMessage").classList.add("hidden");
    });

    function showAuthMsg(msg, isSuccess = false) {
      const box = $("authMessage");
      box.textContent = msg;
      box.className = isSuccess ? "inline-alert success" : "inline-alert";
      box.classList.remove("hidden");
    }

    $("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = $("loginEmail").value.trim().toLowerCase();
      const pass = $("loginPassword").value;
      const btn = $("loginSubmitBtn");
      btn.disabled = true;
      btn.textContent = "جاري الدخول...";
      $("authMessage").classList.add("hidden");
      try {
        await state.auth.signInWithEmailAndPassword(email, pass);
      } catch (err) {
        showAuthMsg(mapAuthError(err.code));
      } finally {
        btn.disabled = false;
        btn.textContent = "دخول";
      }
    });

    $("registerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("regName").value.trim();
      const email = $("regEmail").value.trim().toLowerCase();
      const pass = $("regPassword").value;
      const confirm = $("regPasswordConfirm").value;
      if (pass !== confirm) {
        showAuthMsg("كلمتا المرور غير متطابقتين.");
        return;
      }
      const btn = $("registerSubmitBtn");
      btn.disabled = true;
      btn.textContent = "جاري إنشاء الحساب...";
      $("authMessage").classList.add("hidden");
      try {
        const cred = await state.auth.createUserWithEmailAndPassword(email, pass);
        await cred.user.updateProfile({ displayName: name });
        await ensureUserProfile(cred.user, name);
      } catch (err) {
        showAuthMsg(mapAuthError(err.code));
      } finally {
        btn.disabled = false;
        btn.textContent = "إنشاء حساب جديد";
      }
    });

    $("forgotPassBtn").addEventListener("click", async () => {
      const email = $("loginEmail").value.trim().toLowerCase();
      if (!email) {
        showAuthMsg("اكتب بريدك الإلكتروني أولاً ثم اضغط نسيت كلمة المرور.");
        return;
      }
      try {
        await state.auth.sendPasswordResetEmail(email);
        showAuthMsg("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك.", true);
      } catch (err) {
        showAuthMsg(mapAuthError(err.code));
      }
    });

    $("retryInitBtn").addEventListener("click", () => location.reload());

    document.querySelectorAll("#bottomNav .nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    const toggleTheme = async () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      if (state.user) {
        try { await state.db.collection(COL.users).doc(state.user.uid).update({ theme: next }); } catch (_) {}
      }
    };
    $("themeToggleBtn").addEventListener("click", toggleTheme);
    $("profileThemeBtn").addEventListener("click", toggleTheme);

    if ($("checkUpdateTopBtn")) $("checkUpdateTopBtn").addEventListener("click", () => checkForUpdates(true));
    if ($("profileCheckUpdateBtn")) $("profileCheckUpdateBtn").addEventListener("click", () => checkForUpdates(true));
    if ($("openUpdateModalBtn")) $("openUpdateModalBtn").addEventListener("click", () => openModal("updateModal"));
    if ($("closeUpdateModalBtn")) $("closeUpdateModalBtn").addEventListener("click", () => closeModal("updateModal"));
    if ($("laterUpdateBtn")) $("laterUpdateBtn").addEventListener("click", () => closeModal("updateModal"));
    if ($("updateModalBackdrop")) {
      $("updateModalBackdrop").addEventListener("click", () => {
        if (!state.latestRelease?.forceUpdate) closeModal("updateModal");
      });
    }

    if ($("startUpdateBtn")) {
      $("startUpdateBtn").addEventListener("click", () => {
        if (!state.latestRelease?.apkUrl) {
          showToast("رابط ملف التحديث غير متوفر في version.json", true);
          return;
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.downloadAndInstallUpdate === "function") {
          window.AndroidBridge.downloadAndInstallUpdate(
            state.latestRelease.apkUrl,
            String(state.latestRelease.versionName || state.latestRelease.versionCode)
          );
        } else {
          openExternalLink(state.latestRelease.apkUrl);
        }
      });
    }

    if ($("fallbackBrowserUpdateBtn")) {
      $("fallbackBrowserUpdateBtn").addEventListener("click", () => {
        if (state.latestRelease?.releaseUrl) openExternalLink(state.latestRelease.releaseUrl);
        else if (state.latestRelease?.apkUrl) openExternalLink(state.latestRelease.apkUrl);
      });
    }

    $("saveNameBtn").addEventListener("click", async () => {
      const name = $("editNameInput").value.trim();
      if (!name) return showToast("أدخل اسماً صحيحاً", true);
      try {
        await state.db.collection(COL.users).doc(state.user.uid).update({ name });
        showToast("تم تحديث الاسم");
      } catch (_) {
        showToast("تعذر حفظ الاسم", true);
      }
    });

    $("favVideosTabBtn").addEventListener("click", () => {
      $("favVideosTabBtn").classList.add("active");
      $("favBooksTabBtn").classList.remove("active");
      $("favVideosContainer").classList.remove("hidden");
      $("favBooksContainer").classList.add("hidden");
    });
    $("favBooksTabBtn").addEventListener("click", () => {
      $("favBooksTabBtn").classList.add("active");
      $("favVideosTabBtn").classList.remove("active");
      $("favBooksContainer").classList.remove("hidden");
      $("favVideosContainer").classList.add("hidden");
    });

    $("logoutBtn").addEventListener("click", () => {
      askConfirm("تسجيل الخروج", "هل تريد تسجيل الخروج من حسابك؟", async () => {
        clearSubscriptions();
        await state.auth.signOut();
      });
    });

    $("videoSearchInput").addEventListener("input", renderCoursesTab);
    $("bookSearchInput").addEventListener("input", renderBooksTab);
    $("userSearchInput").addEventListener("input", renderAdminUsers);

    document.querySelectorAll(".adm-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeAdminTab = btn.dataset.adm;
        document.querySelectorAll(".adm-tab").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".adm-panel").forEach((p) => p.classList.toggle("active", p.id === `adm-${btn.dataset.adm}`));
        if (btn.dataset.adm === "admins") fetchUsersForAdmin();
      });
    });

    $("addCourseBtn").addEventListener("click", () => {
      $("courseModalTitle").textContent = "إضافة دورة";
      $("courseIdInput").value = "";
      $("courseTitleInput").value = "";
      $("courseTagInput").value = "";
      $("courseDescInput").value = "";
      $("courseThumbInput").value = "";
      $("courseOrderInput").value = state.courses.length + 1;
      $("courseThumbPreviewWrap").classList.add("hidden");
      openModal("courseModal");
    });

    $("courseForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("courseIdInput").value;
      const data = {
        title: $("courseTitleInput").value.trim(),
        tag: $("courseTagInput").value.trim(),
        desc: $("courseDescInput").value.trim(),
        thumbUrl: $("courseThumbInput").value.trim(),
        order: Number($("courseOrderInput").value) || 0,
        updatedAtMs: Date.now()
      };
      try {
        if (id) {
          await state.db.collection(COL.courses).doc(id).update(data);
          showToast("تم تعديل الدورة");
        } else {
          data.createdAtMs = Date.now();
          await state.db.collection(COL.courses).add(data);
          showToast("تمت إضافة الدورة");
        }
        closeModal("courseModal");
      } catch (_) {
        showToast("تعذر حفظ الدورة — تأكد من الصلاحيات", true);
      }
    });

    $("addVideoBtn").addEventListener("click", () => {
      $("videoModalTitle").textContent = "إضافة فيديو / محاضرة";
      $("videoIdInput").value = "";
      populateCourseSelect();
      $("videoTitleInput").value = "";
      $("videoUrlInput").value = "";
      $("videoThumbInput").value = "";
      $("videoDurationInput").value = "";
      $("videoOrderInput").value = state.videos.length + 1;
      $("videoDescInput").value = "";
      $("videoThumbPreviewWrap").classList.add("hidden");
      openModal("videoModal");
    });

    const autoFillYtThumb = () => {
      const ytId = extractYouTubeId($("videoUrlInput").value);
      if (ytId) {
        const url = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
        $("videoThumbInput").value = url;
        $("videoThumbPreview").src = url;
        $("videoThumbPreviewWrap").classList.remove("hidden");
        showToast("تم جلب صورة يوتيوب المصغرة");
      } else {
        showToast("لم يتم التعرف على رابط يوتيوب — أضف رابط الصورة يدوياً", true);
      }
    };
    $("autoThumbBtn").addEventListener("click", autoFillYtThumb);
    $("videoUrlInput").addEventListener("change", () => {
      if (!$("videoThumbInput").value.trim() && extractYouTubeId($("videoUrlInput").value)) {
        autoFillYtThumb();
      }
    });

    $("videoForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("videoIdInput").value;
      const url = $("videoUrlInput").value.trim();
      const ytId = extractYouTubeId(url);
      let thumbUrl = $("videoThumbInput").value.trim();
      if (!thumbUrl && ytId) thumbUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;

      const data = {
        courseId: $("videoCourseSelect").value,
        title: $("videoTitleInput").value.trim(),
        url,
        thumbUrl,
        duration: $("videoDurationInput").value.trim(),
        order: Number($("videoOrderInput").value) || 0,
        desc: $("videoDescInput").value.trim(),
        updatedAtMs: Date.now()
      };
      try {
        if (id) {
          await state.db.collection(COL.videos).doc(id).update(data);
          showToast("تم تعديل الفيديو");
        } else {
          data.createdAtMs = Date.now();
          await state.db.collection(COL.videos).add(data);
          showToast("تمت إضافة الفيديو");
        }
        closeModal("videoModal");
      } catch (_) {
        showToast("تعذر حفظ الفيديو — تأكد من الصلاحيات", true);
      }
    });

    $("addBookBtn").addEventListener("click", () => {
      $("bookModalTitle").textContent = "إضافة كتاب";
      $("bookIdInput").value = "";
      $("bookTitleInput").value = "";
      $("bookCategoryInput").value = "";
      $("bookMetaInput").value = "";
      $("bookUrlInput").value = "";
      $("bookThumbInput").value = "";
      $("bookDescInput").value = "";
      $("bookThumbPreviewWrap").classList.add("hidden");
      openModal("bookModal");
    });

    $("bookForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = $("bookIdInput").value;
      const data = {
        title: $("bookTitleInput").value.trim(),
        category: $("bookCategoryInput").value.trim(),
        meta: $("bookMetaInput").value.trim(),
        url: $("bookUrlInput").value.trim(),
        thumbUrl: $("bookThumbInput").value.trim(),
        desc: $("bookDescInput").value.trim(),
        updatedAtMs: Date.now()
      };
      try {
        if (id) {
          await state.db.collection(COL.books).doc(id).update(data);
          showToast("تم تعديل الكتاب");
        } else {
          data.createdAtMs = Date.now();
          await state.db.collection(COL.books).add(data);
          showToast("تمت إضافة الكتاب");
        }
        closeModal("bookModal");
      } catch (_) {
        showToast("تعذر حفظ الكتاب — تأكد من الصلاحيات", true);
      }
    });

    $("promoteEmailBtn").addEventListener("click", async () => {
      const email = $("promoteEmailInput").value.trim().toLowerCase();
      if (!email) return showToast("أدخل البريد الإلكتروني", true);
      try {
        const snap = await state.db.collection(COL.users).where("email", "==", email).limit(1).get();
        if (snap.empty) return showToast("لا يوجد حساب بهذا البريد", true);
        const doc = snap.docs[0];
        if (isSuperRole(doc.data().role) || (getOwnerEmail() && email === getOwnerEmail())) {
          return showToast("هذا الحساب هو مالك التطبيق بالفعل");
        }
        await doc.ref.update({ role: "admin" });
        $("promoteEmailInput").value = "";
        showToast("تمت ترقية المستخدم إلى أدمن بنجاح");
        fetchUsersForAdmin();
      } catch (_) {
        showToast("تعذر الترقية — تأكد من قواعد Firestore", true);
      }
    });

    $("refreshUsersBtn").addEventListener("click", fetchUsersForAdmin);

    $("saveAnnouncementBtn").addEventListener("click", async () => {
      const text = $("announcementInput").value.trim();
      try {
        await state.db.collection(COL.appMeta).doc("announcement").set({ text, updatedAtMs: Date.now() });
        showToast("تم حفظ التنبيه");
      } catch (_) {
        showToast("تعذر حفظ التنبيه", true);
      }
    });
    $("clearAnnouncementBtn").addEventListener("click", async () => {
      try {
        await state.db.collection(COL.appMeta).doc("announcement").set({ text: "", updatedAtMs: Date.now() });
        $("announcementInput").value = "";
        showToast("تم إخفاء التنبيه");
      } catch (_) {}
    });

    bindThumbPreview("courseThumbInput", "courseThumbPreviewWrap", "courseThumbPreview", false);
    bindThumbPreview("videoThumbInput", "videoThumbPreviewWrap", "videoThumbPreview", false);
    bindThumbPreview("bookThumbInput", "bookThumbPreviewWrap", "bookThumbPreview", true);

    $("confirmOkBtn").addEventListener("click", async () => {
      const cb = state.confirmCallback;
      state.confirmCallback = null;
      closeModal("confirmModal");
      if (cb) await cb();
    });

    document.addEventListener("click", async (e) => {
      const closeTarget = e.target.closest("[data-close]");
      if (closeTarget) {
        closeModal(closeTarget.dataset.close);
        return;
      }

      const goTab = e.target.closest("[data-go-tab]");
      if (goTab) {
        switchTab(goTab.dataset.goTab);
        return;
      }

      const openCourse = e.target.closest("[data-open-course]");
      if (openCourse) {
        state.selectedCourseId = openCourse.dataset.openCourse;
        switchTab("courses");
        renderCoursesTab();
        return;
      }

      const filterCourse = e.target.closest("[data-filter-course]");
      if (filterCourse) {
        state.selectedCourseId = filterCourse.dataset.filterCourse;
        renderCoursesTab();
        return;
      }

      const filterBook = e.target.closest("[data-filter-book]");
      if (filterBook) {
        state.selectedBookCategory = filterBook.dataset.filterBook;
        renderBooksTab();
        return;
      }

      const playVideo = e.target.closest("[data-play-video]");
      if (playVideo) {
        const v = state.videos.find((x) => x.id === playVideo.dataset.playVideo);
        if (v) {
          markVideoWatched(v.id);
          openBuiltInVideoPlayer(v.title || "محاضرة", v.url || v.videoUrl || v.videoId || "");
        }
        return;
      }

      const toggleWatched = e.target.closest("[data-toggle-watched]");
      if (toggleWatched) {
        toggleUserArrayField("watched", toggleWatched.dataset.toggleWatched, "تم التحديد كمُشاهد", "تم إلغاء التحديد");
        return;
      }

      const toggleFav = e.target.closest("[data-toggle-fav]");
      if (toggleFav) {
        toggleUserArrayField("favorites", toggleFav.dataset.toggleFav, "أُضيف إلى المفضلة", "أُزيل من المفضلة");
        return;
      }

      const openBook = e.target.closest("[data-open-book]");
      if (openBook) {
        const b = state.books.find((x) => x.id === openBook.dataset.openBook);
        if (b) openBuiltInPdfReader(b);
        return;
      }

      const toggleBook = e.target.closest("[data-toggle-book]");
      if (toggleBook) {
        toggleUserArrayField("savedBooks", toggleBook.dataset.toggleBook, "تم حفظ الكتاب", "أُزيل الكتاب من المحفوظات");
        return;
      }

      const editCourse = e.target.closest("[data-edit-course]");
      if (editCourse) {
        const c = state.courses.find((x) => x.id === editCourse.dataset.editCourse);
        if (c) {
          $("courseModalTitle").textContent = "تعديل الدورة";
          $("courseIdInput").value = c.id;
          $("courseTitleInput").value = c.title || "";
          $("courseTagInput").value = c.tag || "";
          $("courseDescInput").value = c.desc || "";
          $("courseThumbInput").value = c.thumbUrl || "";
          $("courseOrderInput").value = Number(c.order) || 0;
          if (c.thumbUrl) {
            $("courseThumbPreview").src = normalizeImageUrl(c.thumbUrl);
            $("courseThumbPreviewWrap").classList.remove("hidden");
          } else {
            $("courseThumbPreviewWrap").classList.add("hidden");
          }
          openModal("courseModal");
        }
        return;
      }

      const delCourse = e.target.closest("[data-del-course]");
      if (delCourse) {
        const id = delCourse.dataset.delCourse;
        askConfirm("حذف الدورة", "هل أنت متأكد من حذف هذه الدورة؟", async () => {
          try {
            await state.db.collection(COL.courses).doc(id).delete();
            showToast("تم حذف الدورة");
          } catch (_) {
            showToast("تعذر الحذف", true);
          }
        });
        return;
      }

      const editVideo = e.target.closest("[data-edit-video]");
      if (editVideo) {
        const v = state.videos.find((x) => x.id === editVideo.dataset.editVideo);
        if (v) {
          $("videoModalTitle").textContent = "تعديل الفيديو";
          $("videoIdInput").value = v.id;
          populateCourseSelect(v.courseId);
          $("videoTitleInput").value = v.title || "";
          $("videoUrlInput").value = v.url || "";
          $("videoThumbInput").value = v.thumbUrl || "";
          $("videoDurationInput").value = v.duration || "";
          $("videoOrderInput").value = Number(v.order) || 0;
          $("videoDescInput").value = v.desc || "";
          const pv = resolveVideoThumb(v);
          if (pv && pv !== FALLBACK_THUMB) {
            $("videoThumbPreview").src = pv;
            $("videoThumbPreviewWrap").classList.remove("hidden");
          } else {
            $("videoThumbPreviewWrap").classList.add("hidden");
          }
          openModal("videoModal");
        }
        return;
      }

      const delVideo = e.target.closest("[data-del-video]");
      if (delVideo) {
        const id = delVideo.dataset.delVideo;
        askConfirm("حذف الفيديو", "هل تريد حذف هذه المحاضرة نهائياً؟", async () => {
          try {
            await state.db.collection(COL.videos).doc(id).delete();
            showToast("تم حذف الفيديو");
          } catch (_) {
            showToast("تعذر الحذف", true);
          }
        });
        return;
      }

      const editBook = e.target.closest("[data-edit-book]");
      if (editBook) {
        const b = state.books.find((x) => x.id === editBook.dataset.editBook);
        if (b) {
          $("bookModalTitle").textContent = "تعديل الكتاب";
          $("bookIdInput").value = b.id;
          $("bookTitleInput").value = b.title || "";
          $("bookCategoryInput").value = b.category || "";
          $("bookMetaInput").value = b.meta || "";
          $("bookUrlInput").value = b.url || "";
          $("bookThumbInput").value = b.thumbUrl || "";
          $("bookDescInput").value = b.desc || "";
          if (b.thumbUrl) {
            $("bookThumbPreview").src = normalizeImageUrl(b.thumbUrl);
            $("bookThumbPreviewWrap").classList.remove("hidden");
          } else {
            $("bookThumbPreviewWrap").classList.add("hidden");
          }
          openModal("bookModal");
        }
        return;
      }

      const delBook = e.target.closest("[data-del-book]");
      if (delBook) {
        const id = delBook.dataset.delBook;
        askConfirm("حذف الكتاب", "هل تريد حذف هذا الكتاب نهائياً؟", async () => {
          try {
            await state.db.collection(COL.books).doc(id).delete();
            showToast("تم حذف الكتاب");
          } catch (_) {
            showToast("تعذر الحذف", true);
          }
        });
        return;
      }

      const toggleAdminBtn = e.target.closest("[data-toggle-admin]");
      if (toggleAdminBtn) {
        const uid = toggleAdminBtn.dataset.toggleAdmin;
        const nextRole = toggleAdminBtn.dataset.nextRole;
        try {
          await state.db.collection(COL.users).doc(uid).update({ role: nextRole });
          showToast(nextRole === "admin" ? "تمت الترقية إلى أدمن" : "تمت إزالة صلاحية الأدمن");
          fetchUsersForAdmin();
        } catch (_) {
          showToast("تعذر تغيير الصلاحية", true);
        }
      }
    });
  }

  async function init() {
    applyTheme(localStorage.getItem("ht_theme") || "dark");
    bindEvents();
    await loadAppMeta();
    loadTranscriptsOfflineFirst();

    const loadingFailSafe = setTimeout(() => {
      if ($("loadingScreen")) $("loadingScreen").classList.add("hidden");
    }, 6500);

    const cfg = getFirebaseConfig();
    if (!cfg || typeof firebase === "undefined") {
      clearTimeout(loadingFailSafe);
      $("loadingScreen").classList.add("hidden");
      $("configErrorScreen").classList.remove("hidden");
      return;
    }

    try {
      if (!firebase.apps.length) firebase.initializeApp(cfg);
      state.auth = firebase.auth();
      state.db = firebase.firestore();
      try {
        await state.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      } catch (_) {}
      state.firebaseReady = true;
    } catch (err) {
      clearTimeout(loadingFailSafe);
      $("loadingScreen").classList.add("hidden");
      $("configErrorScreen").classList.remove("hidden");
      return;
    }

    state.auth.onAuthStateChanged(async (user) => {
      clearTimeout(loadingFailSafe);
      $("loadingScreen").classList.add("hidden");

      if (!user) {
        state.user = null;
        state.profile = null;
        clearSubscriptions();
        $("appShell").classList.add("hidden");
        $("authView").classList.remove("hidden");
        return;
      }

      state.user = user;
      $("authView").classList.add("hidden");
      $("appShell").classList.remove("hidden");

      try {
        await ensureUserProfile(user);
      } catch (_) {
        state.profile = {
          uid: user.uid,
          name: user.displayName || (user.email ? user.email.split("@")[0] : "مستخدم"),
          email: String(user.email || "").trim().toLowerCase(),
          role: isOwnerUser() ? "super_admin" : "user",
          favorites: [],
          watched: [],
          savedBooks: []
        };
      }

      renderProfileHeader();
      renderAdminVisibility();
      startRealtimeListeners();
      setTimeout(() => checkForUpdates(false), 1800);
    });
  }

  document.addEventListener("DOMContentLoaded", init);


  /* === v1.0.26 Draggable Floating Smart Assistant (Custom Icon + Timestamp Search) === */
  function formatSecondsToTs(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const mm = String(m).padStart(2, "0");
    const rr = String(r).padStart(2, "0");
    return h > 0 ? `${h}:${mm}:${rr}` : `${mm}:${rr}`;
  }

  function normalizeAr(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .trim();
  }

  function getVideoTitleById(videoId) {
    if (!videoId) return "محاضرة للدكتور هيثم طلعت";
    const found = (state.videos || []).find((v) => extractYouTubeId(v.url || v.videoUrl || v.id || "") === videoId);
    return found ? (found.title || "محاضرة للدكتور هيثم طلعت") : "محاضرة للدكتور هيثم طلعت";
  }

  function initFloatingSmartAssistant() {
    if (document.getElementById("htSmartFabWrap")) return;

    const wrap = document.createElement("div");
    wrap.id = "htSmartFabWrap";
    wrap.className = "ht-smart-fab-wrap";
    wrap.innerHTML = `
      <div id="htSmartWelcomeBubble" class="ht-smart-welcome-bubble hidden" role="dialog" aria-label="ترحيب بالمساعد الذكي">
        <button type="button" id="htSmartBubbleClose" class="ht-smart-bubble-close" aria-label="إغلاق">×</button>
        <div class="ht-smart-bubble-title">✨ المساعد الذكي</div>
        <p class="ht-smart-bubble-text">ابحث عن أي شبهة أو فكرة، وهجيب لك الفيديو اللي الدكتور رد فيها عليها <strong>بالثانية بالظبط</strong>! (ويمكنك سحب الدائرة لأي مكان في الشاشة)</p>
        <button type="button" id="htSmartBubbleTry" class="ht-smart-bubble-cta">جرّب البحث الآن</button>
      </div>
      <button type="button" id="htSmartFabBtn" class="ht-smart-fab-btn" aria-label="فتح المساعد الذكي" title="اسحب لتحريك المساعد أو اضغط للبحث">
        <span class="ht-smart-fab-pulse"></span>
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
          <defs>
            <linearGradient id="htAiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fef3c7"/>
              <stop offset="100%" stop-color="#ffffff"/>
            </linearGradient>
          </defs>
          <path d="M16 3.5l2.1 6.4L24.5 12l-6.4 2.1L16 20.5l-2.1-6.4L7.5 12l6.4-2.1L16 3.5z" fill="url(#htAiGrad)"/>
          <circle cx="24.2" cy="7.4" r="1.8" fill="#fef08a"/>
          <path d="M9.2 21.8l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9.9-2.4z" fill="#d1fae5"/>
          <circle cx="23.5" cy="23" r="3.4" fill="none" stroke="#fef3c7" stroke-width="2"/>
          <line x1="26" y1="25.5" x2="28.5" y2="28" stroke="#fef3c7" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </button>
    `;
    document.body.appendChild(wrap);

    // Restore saved position if any
    const posKey = "ht_smart_fab_pos_v1";
    const clampPos = (x, y) => {
      const btnSize = 60;
      const maxX = Math.max(8, window.innerWidth - btnSize - 8);
      const maxY = Math.max(8, window.innerHeight - btnSize - 12);
      return { x: Math.min(maxX, Math.max(8, x)), y: Math.min(maxY, Math.max(8, y)) };
    };
    const applyPos = (x, y) => {
      const p = clampPos(x, y);
      wrap.style.left = p.x + "px";
      wrap.style.top = p.y + "px";
      wrap.style.bottom = "auto";
      wrap.style.right = "auto";
    };
    try {
      const saved = JSON.parse(localStorage.getItem(posKey) || "null");
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
        applyPos(saved.x, saved.y);
      }
    } catch (_) {}

    // Drag & Drop (pointer events cover both touch and mouse)
    const fabBtn = $("htSmartFabBtn");
    let isDragging = false;
    let moved = false;
    let startX = 0, startY = 0, origLeft = 0, origTop = 0;

    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      isDragging = true;
      moved = false;
      const pt = e.touches ? e.touches[0] : e;
      const rect = wrap.getBoundingClientRect();
      origLeft = rect.left;
      origTop = rect.top;
      startX = pt.clientX;
      startY = pt.clientY;
      wrap.classList.add("dragging");
    };
    const onMove = (e) => {
      if (!isDragging) return;
      const pt = e.touches ? e.touches[0] : e;
      const dx = pt.clientX - startX;
      const dy = pt.clientY - startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
      if (moved) {
        applyPos(origLeft + dx, origTop + dy);
        if (e.cancelable) e.preventDefault();
      }
    };
    const onUp = () => {
      if (!isDragging) return;
      isDragging = false;
      wrap.classList.remove("dragging");
      if (moved) {
        const rect = wrap.getBoundingClientRect();
        try { localStorage.setItem(posKey, JSON.stringify({ x: Math.round(rect.left), y: Math.round(rect.top) })); } catch (_) {}
      }
    };

    fabBtn.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    // Assistant Search Modal
    const modal = document.createElement("div");
    modal.id = "htSmartModal";
    modal.className = "ht-smart-modal hidden";
    modal.innerHTML = `
      <div class="ht-smart-modal-backdrop" id="htSmartModalBackdrop"></div>
      <div class="ht-smart-modal-sheet">
        <div class="ht-smart-modal-head">
          <div>
            <h3>✨ المساعد الذكي (البحث بالثانية)</h3>
            <p class="ht-smart-sub">ابحث داخل تفريغات المحاضرات وانتقل لنفس الثانية مباشرة</p>
          </div>
          <button type="button" id="htSmartModalClose" class="ht-smart-close-btn">×</button>
        </div>
        <div class="ht-smart-search-row">
          <input type="search" id="htSmartSearchInput" class="ht-smart-input" placeholder="مثال: التطور، البخاري، الحرية، الإلحاد..." autocomplete="off" />
          <button type="button" id="htSmartSearchBtn" class="ht-smart-go-btn">بحث</button>
        </div>
        <div id="htSmartStatus" class="ht-smart-status"></div>
        <div id="htSmartResults" class="ht-smart-results">
          <div class="ht-smart-empty">اكتب كلمة أو شبهة وسأظهر لك المقاطع التي ذُكرت فيها مع الدقيقة والثانية.</div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const bubble = $("htSmartWelcomeBubble");
    const openSmart = () => {
      modal.classList.remove("hidden");
      if (bubble) bubble.classList.add("hidden");
      localStorage.setItem("ht_smart_assistant_seen_v1", "1");
      setTimeout(() => { const inp = $("htSmartSearchInput"); if (inp) inp.focus(); }, 150);
    };
    const closeSmart = () => modal.classList.add("hidden");

    fabBtn.addEventListener("click", (e) => {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
      openSmart();
    });
    $("htSmartBubbleTry").addEventListener("click", openSmart);
    $("htSmartBubbleClose").addEventListener("click", () => {
      bubble.classList.add("hidden");
      localStorage.setItem("ht_smart_assistant_seen_v1", "1");
    });
    $("htSmartModalClose").addEventListener("click", closeSmart);
    $("htSmartModalBackdrop").addEventListener("click", closeSmart);

    if (!localStorage.getItem("ht_smart_assistant_seen_v1")) {
      setTimeout(() => {
        if (bubble && modal.classList.contains("hidden")) {
          bubble.classList.remove("hidden");
        }
      }, 2200);
    }

    async function runSmartSearch() {
      const inp = $("htSmartSearchInput");
      const status = $("htSmartStatus");
      const resultsEl = $("htSmartResults");
      const qRaw = (inp.value || "").trim();
      const qNorm = normalizeAr(qRaw);

      if (qNorm.length < 2) {
        resultsEl.innerHTML = `<div class="ht-smart-empty">اكتب كلمتين أو حرفين على الأقل للبحث.</div>`;
        status.textContent = "";
        return;
      }

      resultsEl.innerHTML = `
        <div class="skeleton ht-smart-skel"></div>
        <div class="skeleton ht-smart-skel"></div>
        <div class="skeleton ht-smart-skel"></div>
      `;

      if (!Array.isArray(state.transcripts) || !state.transcripts.length) {
        status.textContent = "جاري تحميل قاعدة التفريغات...";
        await loadTranscriptsOfflineFirst();
      }

      const data = Array.isArray(state.transcripts) ? state.transcripts : [];
      if (!data.length) {
        status.textContent = "";
        resultsEl.innerHTML = `<div class="ht-smart-empty">تعذر تحميل ملف التفريغات حالياً، تأكد من الاتصال بالإنترنت أو وجود الملف في المستودع.</div>`;
        return;
      }

      const tokens = qNorm.split(/\s+/).filter(Boolean);
      const matches = [];
      for (let i = 0; i < data.length; i++) {
        const item = data[i];
        const tNorm = normalizeAr(item.text || "");
        if (!tNorm) continue;
        if (tokens.every((tk) => tNorm.includes(tk))) {
          matches.push(item);
          if (matches.length >= 40) break;
        }
      }

      if (!matches.length) {
        status.textContent = `0 نتيجة للبحث عن "${qRaw}"`;
        resultsEl.innerHTML = `<div class="ht-smart-empty">لم يتم العثور على مطابقات دقيقة. جرّب كلمات أقصر أو مختلفة.</div>`;
        return;
      }

      status.textContent = `تم العثور على ${matches.length} مقطع${matches.length === 40 ? "+" : ""} (مرتبطة بالثانية)`;
      resultsEl.innerHTML = matches.map((m) => {
        const vid = String(m.videoId || "");
        let startSec = 0;
        if (typeof m.start === "number") startSec = Math.floor(m.start);
        else if (typeof m.start === "string" && m.start.includes(":")) {
          const parts = m.start.split(":").map((n) => parseInt(n, 10) || 0);
          startSec = parts.length === 3 ? parts[0]*3600 + parts[1]*60 + parts[2] : parts[0]*60 + (parts[1] || 0);
        } else {
          startSec = parseInt(m.start, 10) || 0;
        }
        if (!startSec && m.timestamp && String(m.timestamp).includes(":")) {
          const parts = String(m.timestamp).split(":").map((n) => parseInt(n, 10) || 0);
          startSec = parts.length === 3 ? parts[0]*3600 + parts[1]*60 + parts[2] : parts[0]*60 + (parts[1] || 0);
        }
        const ts = m.timestamp || formatSecondsToTs(startSec);
        const title = getVideoTitleById(vid);
        const snippet = String(m.text || "").slice(0, 220);
        const safeQ = qRaw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const hlSnippet = escapeHtml(snippet).replace(
          new RegExp(`(${safeQ})`, "gi"),
          '<mark class="search-hl">$1</mark>'
        );
        return `
          <div class="ht-smart-result-card">
            <div class="ht-smart-res-top">
              <span class="ht-smart-ts-badge">⏱ ${escapeHtml(ts)}</span>
              <span class="ht-smart-vid-title">${escapeHtml(title)}</span>
            </div>
            <p class="ht-smart-res-snippet">...${hlSnippet}...</p>
            <div class="ht-smart-res-actions">
              <button type="button" class="ht-smart-play-btn" data-smart-vid="${escapeHtml(vid)}" data-smart-start="${startSec}" data-smart-title="${escapeHtml(title)}">
                ▶ تشغيل من الثانية ${escapeHtml(ts)}
              </button>
              ${vid ? `<a class="ht-smart-yt-link" href="https://www.youtube.com/watch?v=${encodeURIComponent(vid)}&t=${startSec}s" target="_blank" rel="noopener">يوتيوب ↗</a>` : ""}
            </div>
          </div>
        `;
      }).join("");

      resultsEl.querySelectorAll("[data-smart-vid]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const vid = btn.getAttribute("data-smart-vid");
          const start = parseInt(btn.getAttribute("data-smart-start"), 10) || 0;
          const title = btn.getAttribute("data-smart-title") || "محاضرة للدكتور هيثم طلعت";
          closeSmart();
          openBuiltInVideoPlayer(title, vid, start);
        });
      });
    }

    $("htSmartSearchBtn").addEventListener("click", runSmartSearch);
    $("htSmartSearchInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runSmartSearch();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFloatingSmartAssistant);
  } else {
    setTimeout(initFloatingSmartAssistant, 200);
  }

})();
