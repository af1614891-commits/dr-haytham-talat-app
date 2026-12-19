/* مكتبة د. هيثم طلعت - Core Application Logic (Firebase Auth + Firestore + Auto-Update) */
(function () {
  "use strict";

  // مجموعات Firestore معزولة ببادئة ht_ للعمل على نفس مشروع Firebase (dr-ahmed-yahia-app) دون أي تداخل في البيانات
  const COL = {
    users: "ht_users",
    courses: "ht_courses",
    videos: "ht_videos",
    books: "ht_books",
    appMeta: "ht_appMeta"
  };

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

  const state = {
    appMeta: { repo: "", releaseJsonUrl: "", versionName: "1.0.22", versionCode: 23 },
    installedVersionCode: 1,
    installedVersionName: "1.0.0",
    latestRelease: null,
    firebaseReady: false,
    auth: null,
    db: null,
    user: null,
    profile: null,
    courses: [],
    videos: [],
    books: [],
    users: [],
    announcement: "",
    selectedCourseId: "all",
    selectedBookCategory: "all",
    activeTab: "home",
    activeAdminTab: "videos",
    favTab: "videos",
    unsubscribers: [],
    confirmCallback: null
  };

  // -------------------- Helpers --------------------
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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
    // Convert Google Drive share links to direct thumbnail URL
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

  function isSuperAdmin() {
    if (isOwnerUser()) return true;
    return Boolean(state.profile && isSuperRole(state.profile.role));
  }

  let toastTimer = null;
  function showToast(msg, isError = false) {
    const t = $("toast");
    t.textContent = msg;
    t.className = isError ? "toast error" : "toast";
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 3000);
  }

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
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  function askConfirm(title, message, onOk) {
    $("confirmTitle").textContent = title;
    $("confirmMessage").textContent = message;
    state.confirmCallback = onOk;
    openModal("confirmModal");
  }

  function getFirebaseConfig() {
    // يدعم صيغة window.APP_CONFIG.firebase المستخدمة في المستودع وكذلك window.FIREBASE_CONFIG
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
      "auth/email-already-in-use": "هذا البريد مسجل بالفعل على نفس الحساب — جرّب تسجيل الدخول به مباشرة بنفس كلمة المرور.",
      "auth/weak-password": "كلمة المرور ضعيفة (6 أحرف على الأقل).",
      "auth/too-many-requests": "محاولات كثيرة متتالية، انتظر قليلاً ثم أعد المحاولة.",
      "auth/network-request-failed": "تحقق من اتصالك بالإنترنت."
    };
    return map[code] || "حدث خطأ أثناء العملية، حاول مجدداً.";
  }

  // -------------------- Android Back Button Handler --------------------
  window.__handleAndroidBack = function () {
    const modals = ["confirmModal", "updateModal", "videoModal", "courseModal", "bookModal"];
    for (const id of modals) {
      if (!$(id).classList.contains("hidden")) {
        closeModal(id);
        return true;
      }
    }
    if (!$("appShell").classList.contains("hidden") && state.activeTab !== "home") {
      switchTab("home");
      return true;
    }
    return false;
  };

  // -------------------- Native Auto-Update Events --------------------
  window.__onNativeUpdateEvent = function (ev) {
    if (!ev) return;
    const box = $("updateProgressBox");
    const fill = $("updateProgressFill");
    const txt = $("updateProgressText");
    const startBtn = $("startUpdateBtn");
    box.classList.remove("hidden");

    if (typeof ev.progress === "number") {
      fill.style.width = `${Math.max(0, Math.min(100, ev.progress))}%`;
    }
    txt.textContent = ev.message || "";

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
  };

  // -------------------- Version & Auto-Update --------------------
  async function loadAppMeta() {
    if (window.AndroidBridge) {
      try {
        state.installedVersionCode = Number(window.AndroidBridge.getAppVersionCode()) || 1;
        state.installedVersionName = String(window.AndroidBridge.getAppVersionName() || "1.0.0");
      } catch (_) {}
    }

    try {
      const res = await fetch("app-meta.json?t=" + Date.now(), { cache: "no-store" });
      if (res.ok) {
        const meta = await res.json();
        state.appMeta = Object.assign(state.appMeta, meta);
        if (!window.AndroidBridge) {
          state.installedVersionCode = Number(meta.versionCode) || 1;
          state.installedVersionName = String(meta.versionName || "1.0.0");
        }
      }
    } catch (_) {
      try {
        const r2 = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
        if (r2.ok) {
          const v = await r2.json();
          state.installedVersionName = v.versionName || state.installedVersionName;
          state.installedVersionCode = Number(v.versionCode) || state.installedVersionCode;
        }
      } catch (_) {}
    }

    const vText = `الإصدار ${state.installedVersionName} (Build ${state.installedVersionCode})`;
    $("authVersionLabel").textContent = vText;
    $("profileVersionInfo").textContent = vText;
  }

  async function checkForUpdates(manual = false) {
    const candidates = [];
    if (state.appMeta.releaseJsonUrl) candidates.push(state.appMeta.releaseJsonUrl);
    if (state.appMeta.repo) {
      candidates.push(`https://github.com/${state.appMeta.repo}/releases/latest/download/release-version.json`);
      candidates.push(`https://github.com/${state.appMeta.repo}/releases/download/latest/release-version.json`);
    }
    candidates.push("release-version.json");
    candidates.push("version.json");

    const uniqueUrls = [...new Set(candidates.filter(Boolean))];
    if (!uniqueUrls.length) {
      if (manual) showToast("أنت على أحدث إصدار بالفعل");
      return;
    }

    if (manual) showToast("جاري فحص التحديثات...");

    for (let i = 0; i < uniqueUrls.length; i++) {
      const baseUrl = uniqueUrls[i];
      const isLocalFallback = baseUrl === "release-version.json" || baseUrl === "version.json";
      try {
        const fetchUrl = baseUrl + (baseUrl.includes("?") ? "&" : "?") + "t=" + Date.now();
        const res = await fetch(fetchUrl, { cache: "no-store" });
        if (!res.ok) continue;
        const remote = await res.json();
        const remoteCode = Number(remote.versionCode) || 0;
        const remoteApk = remote.apkUrl || state.appMeta.apkUrl || "";
        if (!isLocalFallback && remoteCode > state.installedVersionCode && remoteApk) {
          state.latestRelease = Object.assign({}, remote, { apkUrl: remoteApk });
          $("updateBannerVer").textContent = `v${remote.versionName || remoteCode}`;
          $("updateBanner").classList.remove("hidden");
          $("updateModalVersion").textContent = `الإصدار ${remote.versionName || ""} (Build ${remoteCode})`;
          $("updateModalChangelog").textContent = remote.changelog || remote.releaseNotes || "تحسينات وإضافات جديدة في التطبيق.";
          $("laterUpdateBtn").classList.toggle("hidden", !!remote.forceUpdate);
          $("closeUpdateModalBtn").classList.toggle("hidden", !!remote.forceUpdate);
          if (manual || remote.forceUpdate) openModal("updateModal");
          return;
        }
        if (isLocalFallback && remoteCode <= state.installedVersionCode) {
          $("updateBanner").classList.add("hidden");
          if (manual) showToast("أنت على أحدث إصدار بالفعل");
          return;
        }
      } catch (_) {}
    }

    $("updateBanner").classList.add("hidden");
    if (manual) showToast("أنت على أحدث إصدار بالفعل");
  }

  // -------------------- Data Subscriptions --------------------
  function clearSubscriptions() {
    state.unsubscribers.forEach((u) => { try { u(); } catch (_) {} });
    state.unsubscribers = [];
  }

  function startRealtimeListeners() {
    clearSubscriptions();

    // Courses
    state.unsubscribers.push(
      state.db.collection(COL.courses).onSnapshot((snap) => {
        state.courses = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || (b.createdAtMs || 0) - (a.createdAtMs || 0));
        renderAll();
      }, (err) => console.warn("courses error", err))
    );

    // Videos
    state.unsubscribers.push(
      state.db.collection(COL.videos).onSnapshot((snap) => {
        state.videos = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || (b.createdAtMs || 0) - (a.createdAtMs || 0));
        renderAll();
      }, (err) => console.warn("videos error", err))
    );

    // Books
    state.unsubscribers.push(
      state.db.collection(COL.books).onSnapshot((snap) => {
        state.books = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        renderAll();
      }, (err) => console.warn("books error", err))
    );

    // Announcement
    state.unsubscribers.push(
      state.db.collection(COL.appMeta).doc("announcement").onSnapshot((doc) => {
        const text = doc.exists ? String(doc.data().text || "").trim() : "";
        state.announcement = text;
        $("announcementText").textContent = text;
        $("announcementBanner").classList.toggle("hidden", !text);
        if (isAdmin()) $("announcementInput").value = text;
      }, () => {})
    );

    // Own user profile listener (picks up instant admin promotions & synced favorites)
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

  // -------------------- Rendering --------------------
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

  function videoCardHtml(v) {
    const watched = Array.isArray(state.profile?.watched) && state.profile.watched.includes(v.id);
    const fav = Array.isArray(state.profile?.favorites) && state.profile.favorites.includes(v.id);
    const thumb = escapeHtml(resolveVideoThumb(v));
    const cName = escapeHtml(courseNameById(v.courseId));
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
          <h3 class="video-title" data-play-video="${escapeHtml(v.id)}">${escapeHtml(v.title)}</h3>
          ${v.desc ? `<p class="video-desc">${escapeHtml(v.desc)}</p>` : ""}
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

  function bookCardHtml(b) {
    const saved = Array.isArray(state.profile?.savedBooks) && state.profile.savedBooks.includes(b.id);
    const cover = escapeHtml(normalizeImageUrl(b.thumbUrl) || FALLBACK_BOOK);
    return `
      <article class="book-card">
        <div class="book-cover-wrap" data-open-book="${escapeHtml(b.id)}">
          <img class="book-cover" src="${cover}" alt="${escapeHtml(b.title)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_BOOK}'" />
        </div>
        <div class="book-body">
          ${b.category ? `<span class="badge badge-gold">${escapeHtml(b.category)}</span>` : ""}
          <h3 class="book-title">${escapeHtml(b.title)}</h3>
          ${b.meta ? `<span class="muted small">${escapeHtml(b.meta)}</span>` : ""}
          <div class="book-actions">
            <button class="btn btn-primary btn-sm full-width" type="button" data-open-book="${escapeHtml(b.id)}">فتح / تحميل</button>
            <button class="icon-btn" style="width:34px;height:34px;font-size:15px" type="button" data-toggle-book="${escapeHtml(b.id)}" title="حفظ">
              ${saved ? "★" : "☆"}
            </button>
          </div>
        </div>
      </article>`;
  }

  function renderHome() {
    // Courses row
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

    // Latest videos
    const latestV = (typeof window.htSortVideosNewestFirst === 'function') ? window.htSortVideosNewestFirst(state.videos) : state.videos;
    $("homeVideosList").innerHTML = latestV.length
      ? latestV.map(videoCardHtml).join("")
      : `<div class="empty-state">لا توجد محاضرات مضافة بعد.</div>`;

    // Featured books
    const latestB = state.books;
    $("homeBooksGrid").innerHTML = latestB.length
      ? latestB.map(bookCardHtml).join("")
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

    const q = ($("videoSearchInput").value || "").trim().toLowerCase();
    const _sortedV = (typeof window.htSortVideosNewestFirst === 'function') ? window.htSortVideosNewestFirst(state.videos) : state.videos;
    const list = _sortedV.filter((v) => {
      if (state.selectedCourseId !== "all" && v.courseId !== state.selectedCourseId) return false;
      if (q && !(String(v.title || "").toLowerCase().includes(q) || String(v.desc || "").toLowerCase().includes(q) || courseNameById(v.courseId).toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });

    $("allVideosList").innerHTML = list.length
      ? list.map(videoCardHtml).join("")
      : `<div class="empty-state">لا توجد محاضرات مطابقة.</div>`;
  }

  function renderBooksTab() {
    const categories = [...new Set(state.books.map((b) => String(b.category || "").trim()).filter(Boolean))];
    const pills = ["all", ...categories];
    $("bookCategoryPills").innerHTML = pills.map((cat) => `
      <button class="pill ${state.selectedBookCategory === cat ? "active" : ""}" type="button" data-filter-book="${escapeHtml(cat)}">
        ${cat === "all" ? "جميع الكتب" : escapeHtml(cat)}
      </button>`).join("");

    const q = ($("bookSearchInput").value || "").trim().toLowerCase();
    const list = state.books.filter((b) => {
      if (state.selectedBookCategory !== "all" && String(b.category || "").trim() !== state.selectedBookCategory) return false;
      if (q && !(String(b.title || "").toLowerCase().includes(q) || String(b.desc || "").toLowerCase().includes(q))) return false;
      return true;
    });

    $("allBooksGrid").innerHTML = list.length
      ? list.map(bookCardHtml).join("")
      : `<div class="empty-state" style="grid-column:1/-1">لا توجد كتب مضافة بعد.</div>`;
  }

  function renderFavorites() {
    const favIds = Array.isArray(state.profile?.favorites) ? state.profile.favorites : [];
    const savedBookIds = Array.isArray(state.profile?.savedBooks) ? state.profile.savedBooks : [];
    const favVideos = state.videos.filter((v) => favIds.includes(v.id));
    const favBooks = state.books.filter((b) => savedBookIds.includes(b.id));

    $("favVideosContainer").innerHTML = favVideos.length
      ? favVideos.map(videoCardHtml).join("")
      : `<div class="empty-state">لم تضف أي فيديوهات للمفضلة بعد.</div>`;

    $("favBooksContainer").innerHTML = favBooks.length
      ? favBooks.map(bookCardHtml).join("")
      : `<div class="empty-state" style="grid-column:1/-1">لم تحفظ أي كتب بعد.</div>`;
  }

  function renderAdminLists() {
    if (!isAdmin()) return;

    // Videos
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

    // Courses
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

    // Books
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
      const code = escapeHtml((err && err.code) || "unknown");
      const msg = escapeHtml((err && err.message) || "");
      $("adminUsersList").innerHTML = `<div class="empty-state">تعذر جلب المستخدمين (<code>${code}</code>). ${msg ? `<br><small>${msg}</small><br>` : ""}تأكد من إضافة قواعد <code>ht_*</code> من ملف <code>firestore.rules</code> داخل قواعد المشروع الحالية دون حذف القواعد القديمة.</div>`;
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

  // -------------------- Navigation --------------------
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

  // -------------------- Preview Helpers --------------------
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
    if (!state.courses.length) {
      sel.innerHTML = `<option value="">-- أضف دورة أولاً --</option>`;
      return;
    }
    sel.innerHTML = state.courses.map((c) => `
      <option value="${escapeHtml(c.id)}" ${c.id === selectedId ? "selected" : ""}>${escapeHtml(c.title)}</option>`).join("");
  }

  // -------------------- Event Bindings --------------------
  function bindEvents() {
    // Auth mode switching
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

    // Login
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

    // Register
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

    // Forgot Password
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

    // Bottom Nav
    document.querySelectorAll("#bottomNav .nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Theme Toggles
    const toggleTheme = async () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      if (state.user) {
        try { await state.db.collection(COL.users).doc(state.user.uid).update({ theme: next }); } catch (_) {}
      }
    };
    $("themeToggleBtn").addEventListener("click", toggleTheme);
    $("profileThemeBtn").addEventListener("click", toggleTheme);

    // Update buttons
    $("checkUpdateTopBtn").addEventListener("click", () => checkForUpdates(true));
    $("profileCheckUpdateBtn").addEventListener("click", () => checkForUpdates(true));
    $("openUpdateModalBtn").addEventListener("click", () => openModal("updateModal"));
    $("closeUpdateModalBtn").addEventListener("click", () => closeModal("updateModal"));
    $("laterUpdateBtn").addEventListener("click", () => closeModal("updateModal"));
    $("updateModalBackdrop").addEventListener("click", () => {
      if (!state.latestRelease?.forceUpdate) closeModal("updateModal");
    });

    $("startUpdateBtn").addEventListener("click", () => {
      if (!state.latestRelease?.apkUrl) return;
      if (window.AndroidBridge && typeof window.AndroidBridge.downloadAndInstallUpdate === "function") {
        window.AndroidBridge.downloadAndInstallUpdate(
          state.latestRelease.apkUrl,
          String(state.latestRelease.versionName || state.latestRelease.versionCode)
        );
      } else {
        openExternalLink(state.latestRelease.apkUrl);
      }
    });

    $("fallbackBrowserUpdateBtn").addEventListener("click", () => {
      if (state.latestRelease?.releaseUrl) openExternalLink(state.latestRelease.releaseUrl);
      else if (state.latestRelease?.apkUrl) openExternalLink(state.latestRelease.apkUrl);
    });

    // Profile Save Name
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

    // Favorites sub-tabs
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

    // Logout
    $("logoutBtn").addEventListener("click", () => {
      askConfirm("تسجيل الخروج", "هل تريد تسجيل الخروج من حسابك؟", async () => {
        clearSubscriptions();
        await state.auth.signOut();
      });
    });

    // Search filters
    $("videoSearchInput").addEventListener("input", renderCoursesTab);
    $("bookSearchInput").addEventListener("input", renderBooksTab);
    $("userSearchInput").addEventListener("input", renderAdminUsers);

    // Admin Sub-tabs
    document.querySelectorAll(".adm-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeAdminTab = btn.dataset.adm;
        document.querySelectorAll(".adm-tab").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".adm-panel").forEach((p) => p.classList.toggle("active", p.id === `adm-${btn.dataset.adm}`));
        if (btn.dataset.adm === "admins") fetchUsersForAdmin();
      });
    });

    // Admin: Add Course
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

    // Admin: Add Video
    $("addVideoBtn").addEventListener("click", () => {
      // Courses are optional now: videos can be added directly without a course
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

    // Admin: Add Book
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

    // Admin: Promote user by Email
    $("promoteEmailBtn").addEventListener("click", async () => {
      const email = $("promoteEmailInput").value.trim().toLowerCase();
      if (!email) return showToast("أدخل البريد الإلكتروني", true);
      try {
        const snap = await state.db.collection(COL.users).where("email", "==", email).limit(1).get();
        if (snap.empty) {
          return showToast("لا يوجد حساب بهذا البريد — يجب أن يسجل أولاً", true);
        }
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

    // Admin: Announcement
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

    // Thumb live previews
    bindThumbPreview("courseThumbInput", "courseThumbPreviewWrap", "courseThumbPreview", false);
    bindThumbPreview("videoThumbInput", "videoThumbPreviewWrap", "videoThumbPreview", false);
    bindThumbPreview("bookThumbInput", "bookThumbPreviewWrap", "bookThumbPreview", true);

    // Confirm Modal
    $("confirmOkBtn").addEventListener("click", async () => {
      const cb = state.confirmCallback;
      state.confirmCallback = null;
      closeModal("confirmModal");
      if (cb) await cb();
    });

    // Global delegated clicks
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
          openExternalLink(v.url);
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
        if (b) openExternalLink(b.url);
        return;
      }

      const toggleBook = e.target.closest("[data-toggle-book]");
      if (toggleBook) {
        toggleUserArrayField("savedBooks", toggleBook.dataset.toggleBook, "تم حفظ الكتاب", "أُزيل الكتاب من المحفوظات");
        return;
      }

      // Admin Edit/Delete Course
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
        askConfirm("حذف الدورة", "هل أنت متأكد من حذف هذه الدورة؟ (لن تُحذف الفيديوهات تلقائياً، يفضّل نقلها أولاً).", async () => {
          try {
            await state.db.collection(COL.courses).doc(id).delete();
            showToast("تم حذف الدورة");
          } catch (_) {
            showToast("تعذر الحذف", true);
          }
        });
        return;
      }

      // Admin Edit/Delete Video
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

      // Admin Edit/Delete Book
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

      // Admin Role Toggle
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

  // -------------------- Initialization --------------------
  async function init() {
    applyTheme(localStorage.getItem("ht_theme") || "dark");
    bindEvents();
    await loadAppMeta();

    // Hard fail-safe timeout so loading screen can NEVER hang forever
    const loadingFailSafe = setTimeout(() => {
      $("loadingScreen").classList.add("hidden");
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
      // Silent update check shortly after login
      setTimeout(() => checkForUpdates(false), 1800);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();


;(function initHtTopUpdateBannerV10() {
  function showBanner(info) {
    const banner = document.getElementById("htUpdateBanner");
    if (!banner) return;
    const notesEl = document.getElementById("htUpdateNotes");
    const dlBtn = document.getElementById("htDownloadUpdateBtn");
    const dismissBtn = document.getElementById("htDismissUpdateBtn");
    const verText = info && info.versionName ? `الإصدار ${info.versionName}` : "نسخة أحدث متاحة";
    if (notesEl) notesEl.textContent = (info && info.changelog) ? `${verText} — ${info.changelog}` : verText;
    if (dlBtn) {
      const url = (info && (info.apkUrl || info.downloadUrl || info.url)) || "#";
      dlBtn.setAttribute("href", url);
      if (url === "#") {
        dlBtn.addEventListener("click", (e) => e.preventDefault(), { once: true });
      }
    }
    if (dismissBtn && !dismissBtn.dataset.bound) {
      dismissBtn.dataset.bound = "1";
      dismissBtn.addEventListener("click", () => banner.classList.add("hidden"));
    }
    banner.classList.remove("hidden");
  }
  window.htShowUpdateBanner = showBanner;
})();


;(function initOptionalTopicsAndFreeVideosV11() {
  function getTopicLabel(v) {
    const t = (v && (v.topic || v.series || v.groupTitle)) ? String(v.topic || v.series || v.groupTitle).trim() : "";
    return t || "فيديوهات عامة";
  }

  function enhanceVideoModal() {
    const form = document.getElementById("videoForm");
    const courseSelect = document.getElementById("videoCourseSelect");
    if (courseSelect && !courseSelect.querySelector('option[value=""]')) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "بدون دورة (فيديو مستقل)";
      courseSelect.insertBefore(opt, courseSelect.firstChild);
    }
    if (form && !document.getElementById("videoTopicInput")) {
      const wrap = document.createElement("div");
      wrap.className = "field";
      wrap.style.marginTop = "10px";
      wrap.innerHTML = `
        <label for="videoTopicInput">عنوان عام / سلسلة أو موضوع (اختياري)</label>
        <input id="videoTopicInput" type="text" placeholder="مثال: سلسلة الرد على الشبهات (اتركه فارغاً لفيديوهات عامة)" />
      `;
      if (courseSelect && courseSelect.parentElement) {
        courseSelect.parentElement.insertAdjacentElement("afterend", wrap);
      } else {
        form.prepend(wrap);
      }
    }
  }

  function groupVideosByTopic(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const cards = Array.from(container.querySelectorAll(".video-card"));
    if (!cards.length) return;
    // Keep existing cards intact if already grouped
    if (container.querySelector(".ht-topic-section")) return;
  }

  const origOpenModal = window.openModal;
  const origAddBtn = document.getElementById("addVideoBtn");
  if (origAddBtn) {
    origAddBtn.addEventListener("click", () => {
      enhanceVideoModal();
      const sel = document.getElementById("videoCourseSelect");
      if (sel && !sel.value) sel.value = "";
      const topicInp = document.getElementById("videoTopicInput");
      if (topicInp) topicInp.value = "";
    }, true);
  }

  document.addEventListener("DOMContentLoaded", enhanceVideoModal);
  setTimeout(enhanceVideoModal, 300);
  window.htGetVideoTopic = getTopicLabel;
})();


;(function initGitHubAutoUpdateCheckerV15() {
  const CURRENT_VERSION_CODE = 23;
  const CURRENT_VERSION_NAME = "1.0.22";
  const DISMISSED_KEY = "ht_dismissed_update_code";

  // Clear old dismissed flag if current installed version caught up or surpassed it
  try {
    const saved = Number(localStorage.getItem(DISMISSED_KEY) || 0);
    if (saved && saved <= CURRENT_VERSION_CODE) {
      localStorage.removeItem(DISMISSED_KEY);
    }
  } catch (_) {}

  function showManualToast(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
    } else if (typeof alert === "function") {
      alert(msg);
    }
  }

  function hideBannerIfInstalled() {
    const banner = document.getElementById("updateBanner") || document.querySelector(".update-banner");
    if (banner) banner.style.display = "none";
  }

  async function checkForAppUpdate(silent = true) {
    try {
      const bust = `?t=${Date.now()}`;
      const REMOTE_VERSION_URL = "https://raw.githubusercontent.com/af1614891-commits/dr-haytham-talat-app/main/version.json";
      const res = await fetch(`${REMOTE_VERSION_URL}${bust}`, { cache: "no-store" });
      if (!res.ok) {
        if (!silent) showManualToast("تعذّر التحقق من التحديثات حالياً");
        return;
      }
      const remote = await res.json();
      const remoteCode = Number(remote && remote.versionCode) || 0;
      const remoteName = (remote && remote.versionName) || "";

      if (remoteCode > CURRENT_VERSION_CODE) {
        const dismissedCode = Number(localStorage.getItem(DISMISSED_KEY) || 0);
        // Always show when user presses manual check; auto-check shows unless user dismissed THIS exact remoteCode
        if (!silent || dismissedCode !== remoteCode) {
          if (typeof window.htShowUpdateBanner === "function") {
            window.htShowUpdateBanner(remote);
          }
          // Hook dismiss button if present
          const closeBtn = document.querySelector("#updateBanner .close-btn, .update-banner .close-btn, #btnDismissUpdate");
          if (closeBtn && !closeBtn.dataset.htBound) {
            closeBtn.dataset.htBound = "1";
            closeBtn.addEventListener("click", () => {
              try { localStorage.setItem(DISMISSED_KEY, String(remoteCode)); } catch (_) {}
            });
          }
        }
      } else {
        hideBannerIfInstalled();
        if (!silent) {
          showManualToast(`أنت على أحدث إصدار (${CURRENT_VERSION_NAME})`);
        }
      }
    } catch (_) {
      if (!silent) showManualToast("تعذّر الاتصال بخادم التحديثات");
    }
  }

  window.htCheckForUpdate = checkForAppUpdate;
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => checkForAppUpdate(true), 1200);
  });
})();


;(function initNewestFirstAndNewBadgeV13() {
  const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

  function getVideoTimestamp(v) {
    if (!v) return 0;
    const raw = v.publishedAtMs || v.createdAtMs || v.updatedAtMs || 0;
    if (typeof raw === "number") return raw;
    const parsed = Date.parse(raw);
    return isNaN(parsed) ? 0 : parsed;
  }

  function isNewVideo(v) {
    const ts = getVideoTimestamp(v);
    if (!ts) return false;
    const age = Date.now() - ts;
    return age >= 0 && age <= FIVE_DAYS_MS;
  }

  function sortVideosNewestFirst(list) {
    if (!Array.isArray(list)) return list;
    return list.slice().sort((a, b) => getVideoTimestamp(b) - getVideoTimestamp(a));
  }

  function applyNewBadges() {
    if (!window.state || !Array.isArray(window.state.videos)) return;
    const byId = new Map();
    window.state.videos.forEach((v) => {
      if (v && v.id) byId.set(String(v.id), v);
    });
    document.querySelectorAll(".video-card .video-thumb-wrap[data-play-video]").forEach((wrap) => {
      const id = wrap.getAttribute("data-play-video");
      const v = byId.get(id);
      if (v && isNewVideo(v) && !wrap.querySelector(".new-tag")) {
        const tag = document.createElement("span");
        tag.className = "new-tag";
        tag.textContent = "جديد";
        wrap.appendChild(tag);
      }
    });
  }

  window.htIsNewVideo = isNewVideo;
  window.htSortVideosNewestFirst = sortVideosNewestFirst;
  window.htApplyNewBadges = applyNewBadges;

  // Observe DOM updates on video lists so badges appear automatically after Firestore renders
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(applyNewBadges, 800);
    const observer = new MutationObserver(() => {
      clearTimeout(window.__htNewBadgeTimer);
      window.__htNewBadgeTimer = setTimeout(applyNewBadges, 120);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();


;(function initProFeaturesV16() {
  const CONTINUE_KEY = "ht_continue_watching_v1";
  const AUDIO_MODE_KEY = "ht_audio_only_mode_v1";

  // --- A. Continue Watching ---
  function saveContinueWatching(video) {
    if (!video || !video.id) return;
    try {
      localStorage.setItem(CONTINUE_KEY, JSON.stringify({
        id: String(video.id),
        title: video.title || "محاضرة",
        thumbUrl: video.thumbUrl || "",
        series: video.series || video.topic || "",
        savedAt: Date.now()
      }));
      renderContinueBar();
    } catch (_) {}
  }

  function renderContinueBar() {
    const home = document.querySelector(".tab-panel") || document.getElementById("tabHome") || document.body;
    if (!home) return;
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(CONTINUE_KEY) || "null"); } catch (_) {}
    let bar = document.getElementById("htContinueBar");
    if (!raw || !raw.id) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "htContinueBar";
      bar.className = "ht-continue-bar";
      const anchor = document.querySelector(".hero-stats, .stats-grid");
      if (anchor && anchor.parentNode) {
        anchor.parentNode.insertBefore(bar, anchor.nextSibling);
      } else {
        home.prepend(bar);
      }
    }
    bar.innerHTML = `
      <img src="${raw.thumbUrl || 'app-icon.png'}" alt="" onerror="this.style.display='none'">
      <div class="ht-continue-info">
        <div class="ht-continue-label">متابعة المشاهدة</div>
        <div class="ht-continue-title">${raw.title}</div>
      </div>
      <button type="button" class="ht-continue-btn">تشغيل</button>
    `;
    bar.onclick = () => {
      const target = document.querySelector(`[data-play-video="${raw.id}"]`);
      if (target) target.click();
    };
  }

  // --- B. Audio-Only / Background Mode ---
  function isAudioMode() {
    try { return localStorage.getItem(AUDIO_MODE_KEY) === "1"; } catch (_) { return false; }
  }
  function toggleAudioMode() {
    const next = !isAudioMode();
    try { localStorage.setItem(AUDIO_MODE_KEY, next ? "1" : "0"); } catch (_) {}
    document.body.classList.toggle("ht-audio-only-active", next);
    if (typeof window.showToast === "function") {
      window.showToast(next ? "تم تفعيل وضع الصوت فقط" : "تم العودة لوضع الفيديو");
    }
    document.querySelectorAll(".ht-audio-toggle-btn").forEach((b) => {
      b.textContent = next ? "🎧 وضع الصوت مُفعّل (اضغط للفيديو)" : "🎧 وضع الصوت فقط";
    });
  }
  function injectAudioButton() {
    const modal = document.getElementById("videoModal") || document.querySelector(".video-modal");
    if (!modal || modal.querySelector(".ht-audio-toggle-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ht-audio-toggle-btn";
    btn.textContent = isAudioMode() ? "🎧 وضع الصوت مُفعّل (اضغط للفيديو)" : "🎧 وضع الصوت فقط";
    btn.onclick = toggleAudioMode;
    const target = modal.querySelector(".modal-body") || modal;
    target.appendChild(btn);
    document.body.classList.toggle("ht-audio-only-active", isAudioMode());
  }

  // --- C. Course Progress Bars ---
  function applyCourseProgressBars() {
    if (!window.state || !Array.isArray(window.state.videos)) return;
    const watched = (window.state.watched && typeof window.state.watched === "object") ? window.state.watched : {};
    const stats = {};
    window.state.videos.forEach((v) => {
      const cid = v.courseId || "";
      if (!cid) return;
      if (!stats[cid]) stats[cid] = { total: 0, done: 0 };
      stats[cid].total += 1;
      if (watched[v.id]) stats[cid].done += 1;
    });

    document.querySelectorAll(".course-card[data-open-course], .course-card[data-course-id]").forEach((card) => {
      const cid = card.getAttribute("data-open-course") || card.getAttribute("data-course-id");
      const st = stats[cid];
      if (!st || !st.total || card.querySelector(".ht-course-progress-wrap")) return;
      const pct = Math.round((st.done / st.total) * 100);
      const wrap = document.createElement("div");
      wrap.className = "ht-course-progress-wrap";
      wrap.innerHTML = `
        <div class="ht-course-progress-track">
          <div class="ht-course-progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="ht-course-progress-text">
          <span>أتممت ${st.done} من ${st.total}</span>
          <span>${pct}%</span>
        </div>
      `;
      const body = card.querySelector(".course-body") || card;
      body.appendChild(wrap);
    });
  }

  // --- D. Instant Smart Search ---
  function injectSmartSearch() {
    if (document.getElementById("htSmartSearchBox")) return;
    const anchor = document.querySelector(".hero-stats, .stats-grid");
    if (!anchor || !anchor.parentNode) return;
    const box = document.createElement("div");
    box.id = "htSmartSearchBox";
    box.className = "ht-smart-search-box";
    box.innerHTML = `
      <input type="search" id="htSmartSearchInput" class="ht-smart-search-input" placeholder="🔍 ابحث في الفيديوهات، السلاسل، أو الكتب..." />
      <div id="htSmartSearchResults" class="ht-smart-search-results"></div>
    `;
    anchor.parentNode.insertBefore(box, anchor);

    const input = box.querySelector("#htSmartSearchInput");
    const results = box.querySelector("#htSmartSearchResults");
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) {
        results.innerHTML = "";
        return;
      }
      const matches = [];
      ((window.state && window.state.videos) || []).forEach((v) => {
        if ((v.title || "").toLowerCase().includes(q) || (v.series || "").toLowerCase().includes(q)) {
          matches.push({ type: "فيديو", title: v.title, id: v.id, kind: "video" });
        }
      });
      ((window.state && window.state.courses) || []).forEach((c) => {
        if ((c.title || "").toLowerCase().includes(q)) {
          matches.push({ type: "سلسلة", title: c.title, id: c.id, kind: "course" });
        }
      });
      ((window.state && window.state.books) || []).forEach((b) => {
        if ((b.title || "").toLowerCase().includes(q)) {
          matches.push({ type: "كتاب", title: b.title, url: b.url || b.downloadUrl || "", kind: "book" });
        }
      });
      results.innerHTML = matches.slice(0, 15).map((m) => `
        <div class="ht-search-item" data-kind="${m.kind}" data-id="${m.id || ''}" data-url="${m.url || ''}">
          <span>${m.title}</span>
          <span class="ht-search-item-type">${m.type}</span>
        </div>
      `).join("") || `<div class="ht-search-item">لا توجد نتائج مطابقة</div>`;

      results.querySelectorAll(".ht-search-item[data-kind]").forEach((el) => {
        el.onclick = () => {
          const kind = el.getAttribute("data-kind");
          const id = el.getAttribute("data-id");
          const url = el.getAttribute("data-url");
          if (kind === "video") {
            const target = document.querySelector(`[data-play-video="${id}"]`);
            if (target) target.click();
          } else if (kind === "course") {
            const target = document.querySelector(`[data-open-course="${id}"], [data-course-id="${id}"]`);
            if (target) target.click();
          } else if (kind === "book" && url) {
            window.htOpenPdfViewer(el.querySelector("span").textContent, url);
          }
          results.innerHTML = "";
          input.value = "";
        };
      });
    });
  }

  // --- E. Integrated PDF Viewer ---
  function ensurePdfModal() {
    if (document.getElementById("htPdfViewerModal")) return;
    const modal = document.createElement("div");
    modal.id = "htPdfViewerModal";
    modal.innerHTML = `
      <div class="ht-pdf-header">
        <div class="ht-pdf-title" id="htPdfTitle">عارض الكتاب</div>
        <button type="button" class="ht-pdf-close" id="htPdfCloseBtn">إغلاق</button>
      </div>
      <iframe id="htPdfFrame" src="about:blank"></iframe>
    `;
    document.body.appendChild(modal);
    document.getElementById("htPdfCloseBtn").onclick = () => {
      modal.classList.remove("open");
      document.getElementById("htPdfFrame").src = "about:blank";
    };
  }

  window.htOpenPdfViewer = function(title, url) {
    ensurePdfModal();
    const modal = document.getElementById("htPdfViewerModal");
    const frame = document.getElementById("htPdfFrame");
    const t = document.getElementById("htPdfTitle");
    if (t) t.textContent = title || "عارض الكتاب";
    const viewerUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
    frame.src = viewerUrl;
    modal.classList.add("open");
  };

  // Hook clicks on video cards and PDF links
  document.addEventListener("click", (e) => {
    const playEl = e.target.closest("[data-play-video]");
    if (playEl && window.state && Array.isArray(window.state.videos)) {
      const id = playEl.getAttribute("data-play-video");
      const v = window.state.videos.find((x) => String(x.id) === String(id));
      if (v) saveContinueWatching(v);
      setTimeout(injectAudioButton, 300);
    }
    const link = e.target.closest("a[href$='.pdf'], a[data-pdf-url]");
    if (link) {
      e.preventDefault();
      const url = link.getAttribute("data-pdf-url") || link.getAttribute("href");
      window.htOpenPdfViewer(link.textContent.trim() || "كتاب PDF", url);
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    injectSmartSearch();
    renderContinueBar();
    ensurePdfModal();
    setTimeout(applyCourseProgressBars, 1000);
    const obs = new MutationObserver(() => {
      clearTimeout(window.__htV16Timer);
      window.__htV16Timer = setTimeout(applyCourseProgressBars, 250);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
})();


;(function initBuiltInVideoPlayerV18() {
  const AUDIO_MODE_KEY = "ht_audio_only_mode_v1";

  function extractYouTubeId(url) {
    if (!url) return "";
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }

  function isAudioMode() {
    try { return localStorage.getItem(AUDIO_MODE_KEY) === "1"; } catch (_) { return false; }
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
          <iframe id="htPlayerIframe" src="about:blank" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>
        </div>
        <div class="ht-player-actions">
          <button type="button" class="ht-player-btn" id="htPlayerAudioBtn">🎧 وضع الصوت فقط</button>
          <a class="ht-player-btn yt-ext" id="htPlayerYtLink" href="#" target="_blank" rel="noopener">↗ فتح في يوتيوب</a>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => {
      modal.classList.remove("open");
      document.getElementById("htPlayerIframe").src = "about:blank";
    };
    document.getElementById("htPlayerCloseBtn").onclick = closeModal;
    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) closeModal();
    });

    const audioBtn = document.getElementById("htPlayerAudioBtn");
    audioBtn.onclick = () => {
      const next = !isAudioMode();
      try { localStorage.setItem(AUDIO_MODE_KEY, next ? "1" : "0"); } catch (_) {}
      modal.classList.toggle("audio-only", next);
      if (window.AndroidBridge && typeof window.AndroidBridge.setAudioOnlyMode === "function") {
        window.AndroidBridge.setAudioOnlyMode(next);
      }
      audioBtn.textContent = next ? "🎧 وضع الصوت مُفعّل (اضغط للفيديو)" : "🎧 وضع الصوت فقط";
      if (typeof window.showToast === "function") {
        window.showToast(next ? "تم تفعيل وضع الصوت فقط" : "تم العودة لوضع الفيديو");
      }
    };
    return modal;
  }

  window.htOpenVideoPlayer = function(title, urlOrId) {
    const modal = ensurePlayerModal();
    let vid = "";
    let fullUrl = "";
    if (/^[A-Za-z0-9_-]{11}$/.test(String(urlOrId || ""))) {
      vid = String(urlOrId);
      fullUrl = `https://www.youtube.com/watch?v=${vid}`;
    } else {
      fullUrl = String(urlOrId || "");
      vid = extractYouTubeId(fullUrl);
    }
    if (!vid) {
      if (fullUrl) window.open(fullUrl, "_blank");
      return;
    }

    document.getElementById("htPlayerTitle").textContent = title || "مشاهدة المحاضرة";
    document.getElementById("htPlayerIframe").src = `https://www.youtube.com/embed/${vid}?autoplay=1&rel=0&playsinline=1`;
    document.getElementById("htPlayerYtLink").href = fullUrl || `https://www.youtube.com/watch?v=${vid}`;

    const audioOn = isAudioMode();
    modal.classList.toggle("audio-only", audioOn);
    document.getElementById("htPlayerAudioBtn").textContent = audioOn
      ? "🎧 وضع الصوت مُفعّل (اضغط للفيديو)"
      : "🎧 وضع الصوت فقط";

    modal.classList.add("open");
  };

  // Capture clicks on video cards or YouTube watch links BEFORE external navigation
  document.addEventListener("click", (e) => {
    const ytLink = e.target.closest('a[href*="youtube.com/watch"], a[href*="youtu.be/"], a[href*="youtube.com/shorts/"]');
    if (ytLink && !ytLink.closest("#htPlayerModal")) {
      const href = ytLink.getAttribute("href") || "";
      const vid = extractYouTubeId(href);
      if (vid) {
        e.preventDefault();
        e.stopPropagation();
        const card = ytLink.closest(".video-card");
        const titleEl = card ? card.querySelector(".video-title") : null;
        window.htOpenVideoPlayer((titleEl && titleEl.textContent.trim()) || ytLink.textContent.trim(), href);
        return;
      }
    }

    const playEl = e.target.closest("[data-play-video]");
    if (playEl && !playEl.closest("#htPlayerModal") && window.state && Array.isArray(window.state.videos)) {
      const id = playEl.getAttribute("data-play-video");
      const v = window.state.videos.find((x) => String(x.id) === String(id));
      if (v) {
        const src = v.videoId || v.videoUrl || v.url || "";
        if (src) {
          e.preventDefault();
          e.stopPropagation();
          window.htOpenVideoPlayer(v.title || "محاضرة", src);
        }
      }
    }
  }, true);
})();


;(function initCleanUnifiedUpdaterV19() {
  const CURRENT_CODE = 23;
  const CURRENT_NAME = "1.0.22";
  const REMOTE_URL = "https://raw.githubusercontent.com/af1614891-commits/dr-haytham-talat-app/main/version.json";
  const FALLBACK_URL = "https://github.com/af1614891-commits/dr-haytham-talat-app/releases/latest";

  function openExternalUrl(url) {
    const target = url || FALLBACK_URL;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.openExternal === "function") {
        window.AndroidBridge.openExternal(target);
        return;
      }
    } catch (_) {}
    try {
      const a = document.createElement("a");
      a.href = target;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (_) {
      window.location.href = target;
    }
  }

  function ensureBanner() {
    let el = document.getElementById("htCleanUpdateBanner");
    if (el) return el;
    el = document.createElement("div");
    el.id = "htCleanUpdateBanner";
    el.innerHTML = `
      <div class="ht-upd-info">
        <div class="ht-upd-title" id="htUpdTitle">يوجد تحديث جديد</div>
        <div class="ht-upd-sub" id="htUpdSub">اضغط تنزيل للحصول على أحدث إصدار</div>
      </div>
      <div class="ht-upd-actions">
        <button type="button" class="ht-upd-btn download" id="htUpdDownloadBtn">تنزيل التحديث</button>
        <button type="button" class="ht-upd-btn dismiss" id="htUpdDismissBtn">إخفاء</button>
      </div>
    `;
    document.body.insertBefore(el, document.body.firstChild);
    document.getElementById("htUpdDismissBtn").onclick = () => el.classList.remove("show");
    return el;
  }

  async function fetchRemoteVersion() {
    const url = `${REMOTE_URL}?t=${Date.now()}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  }

  window.checkForAppUpdate = async function(isManual) {
    try {
      const data = await fetchRemoteVersion();
      const remoteCode = Number(data.versionCode || 0);
      const remoteName = String(data.versionName || remoteCode || "");
      const dlUrl = String(data.apkUrl || data.downloadUrl || data.url || FALLBACK_URL).trim();

      if (remoteCode > CURRENT_CODE) {
        const banner = ensureBanner();
        document.getElementById("htUpdTitle").textContent = `تحديث جديد متاح (v${remoteName})`;
        document.getElementById("htUpdSub").textContent = data.changelog || "تحسينات وإصلاحات جديدة";
        document.getElementById("htUpdDownloadBtn").onclick = () => openExternalUrl(dlUrl);
        banner.classList.add("show");
        if (isManual && typeof window.showToast === "function") {
          window.showToast(`يتوفر تحديث جديد: v${remoteName}`);
        }
      } else {
        const banner = document.getElementById("htCleanUpdateBanner");
        if (banner) banner.classList.remove("show");
        if (isManual && typeof window.showToast === "function") {
          window.showToast(`أنت على أحدث إصدار (v${CURRENT_NAME})`);
        }
      }
    } catch (err) {
      if (isManual && typeof window.showToast === "function") {
        window.showToast("تعذر التحقق من التحديثات حالياً، تأكد من الاتصال بالإنترنت");
      }
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    // Hide any legacy duplicate update banners if present
    document.querySelectorAll(".update-banner, #updateBanner, #ghUpdateBanner").forEach((b) => {
      if (b.id !== "htCleanUpdateBanner") b.style.display = "none";
    });
    // Hook manual check buttons cleanly
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("#checkUpdateBtn, [data-check-update]");
      if (btn) {
        e.preventDefault();
        window.checkForAppUpdate(true);
      }
    });
    // Auto-check on startup
    setTimeout(() => window.checkForAppUpdate(false), 1800);
  });
})();


;(function initHardYouTubeInterceptV20() {
  function extractYouTubeId(url) {
    if (!url) return "";
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }

  // Override window.open so any JS calling window.open("https://youtube.com/...") opens internal player instead
  const origOpen = window.open;
  window.open = function(url, target, features) {
    const s = String(url || "");
    const vid = extractYouTubeId(s);
    if (vid && typeof window.htOpenVideoPlayer === "function") {
      window.htOpenVideoPlayer("مشاهدة المحاضرة", s);
      return null;
    }
    return origOpen ? origOpen.call(window, url, target, features) : null;
  };

  // Capture clicks on any element inside .video-card (except explicit external button)
  document.addEventListener("click", (e) => {
    if (e.target.closest("#htPlayerModal")) return;
    const card = e.target.closest(".video-card");
    if (!card) return;
    if (e.target.closest("[data-external-only], .ht-ext-only")) return;

    // Try to find video ID from data attributes or inner link
    let vid = card.getAttribute("data-video-id") || card.getAttribute("data-play-video") || "";
    const link = card.querySelector('a[href*="youtube.com"], a[href*="youtu.be"]');
    if (!vid && link) {
      vid = extractYouTubeId(link.getAttribute("href") || "");
    }
    if (!vid && window.state && Array.isArray(window.state.videos)) {
      const id = card.getAttribute("data-id") || card.getAttribute("data-play-video") || "";
      const found = window.state.videos.find((x) => String(x.id) === String(id));
      if (found) vid = found.videoId || extractYouTubeId(found.videoUrl || found.url || "");
    }
    if (vid && typeof window.htOpenVideoPlayer === "function") {
      e.preventDefault();
      e.stopPropagation();
      const titleEl = card.querySelector(".video-title, h3, h4");
      window.htOpenVideoPlayer((titleEl && titleEl.textContent.trim()) || "مشاهدة المحاضرة", vid);
    }
  }, true);
})();


;(function initV21ProFixes() {
  const CURRENT_CODE = 23;
  const CURRENT_NAME = "1.0.22";
  const REMOTE_URL = "https://raw.githubusercontent.com/af1614891-commits/dr-haytham-talat-app/main/version.json";
  const FALLBACK_URL = "https://github.com/af1614891-commits/dr-haytham-talat-app/releases/latest";

  // Expose progress callback for native Android downloader
  window.onApkDownloadProgress = function(percent, downloadedMb, totalMb, statusText) {
    const wrap = document.getElementById("htUpdProgressWrap");
    const fill = document.getElementById("htUpdProgressFill");
    const pctEl = document.getElementById("htUpdProgressPct");
    const stEl = document.getElementById("htUpdProgressStatus");
    if (wrap) wrap.classList.add("active");
    const p = Math.max(0, Math.min(100, Number(percent || 0)));
    if (fill) fill.style.width = p + "%";
    if (pctEl) pctEl.textContent = p + "%";
    if (stEl) {
      if (statusText) stEl.textContent = statusText;
      else if (totalMb > 0) stEl.textContent = `جاري التحميل: ${downloadedMb} / ${totalMb} MB`;
      else stEl.textContent = `جاري تنزيل التحديث...`;
    }
  };

  function ensureCleanBannerV21() {
    let el = document.getElementById("htCleanUpdateBanner");
    if (!el) {
      el = document.createElement("div");
      el.id = "htCleanUpdateBanner";
      document.body.insertBefore(el, document.body.firstChild);
    }
    el.innerHTML = `
      <div class="ht-upd-top-row">
        <div class="ht-upd-info">
          <div class="ht-upd-title" id="htUpdTitle">يوجد تحديث جديد</div>
          <div class="ht-upd-sub" id="htUpdSub">اضغط تنزيل التحديث للتحميل مباشرة داخل التطبيق</div>
        </div>
        <div class="ht-upd-actions">
          <button type="button" class="ht-upd-btn download" id="htUpdDownloadBtn">تحديث الآن</button>
          <button type="button" class="ht-upd-btn dismiss" id="htUpdDismissBtn">إخفاء</button>
        </div>
      </div>
      <div class="ht-upd-progress-wrap" id="htUpdProgressWrap">
        <div class="ht-upd-progress-track">
          <div class="ht-upd-progress-fill" id="htUpdProgressFill"></div>
        </div>
        <div class="ht-upd-progress-text">
          <span id="htUpdProgressStatus">جاري بدء التحميل...</span>
          <span id="htUpdProgressPct">0%</span>
        </div>
      </div>
    `;
    const dismissBtn = el.querySelector("#htUpdDismissBtn");
    if (dismissBtn) dismissBtn.onclick = () => el.classList.remove("show");
    return el;
  }

  async function startInAppApkDownload(apkUrl) {
    const targetUrl = String(apkUrl || "").trim() || FALLBACK_URL;
    const dlBtn = document.getElementById("htUpdDownloadBtn");
    if (dlBtn) {
      dlBtn.disabled = true;
      dlBtn.textContent = "جاري التحميل...";
    }
    window.onApkDownloadProgress(2, 0, 0, "جاري الاتصال بالخادم...");

    // 1. Prefer native Android in-app downloader with real progress + auto-install
    if (window.AndroidBridge && typeof window.AndroidBridge.downloadAndInstallApk === "function") {
      try {
        window.AndroidBridge.downloadAndInstallApk(targetUrl);
        return;
      } catch (_) {}
    }

    // 2. Fallback: JS streaming fetch with progress bar inside the app
    try {
      const res = await fetch(targetUrl);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const total = Number(res.headers.get("content-length") || 0);
      const reader = res.body ? res.body.getReader() : null;
      if (reader && total > 0) {
        let received = 0;
        const chunks = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          const pct = Math.round((received / total) * 100);
          window.onApkDownloadProgress(pct, (received / 1048576).toFixed(1), (total / 1048576).toFixed(1));
        }
        const blob = new Blob(chunks, { type: "application/vnd.android.package-archive" });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = "dr-haytham-talaat-update.apk";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.onApkDownloadProgress(100, (total / 1048576).toFixed(1), (total / 1048576).toFixed(1), "اكتمل التحميل! افتح الملف للتثبيت");
        if (dlBtn) { dlBtn.disabled = false; dlBtn.textContent = "تم التحميل"; }
        return;
      }
    } catch (_) {}

    window.onApkDownloadProgress(0, 0, 0, "تعذر التحميل المباشر — يرجى التأكد من رابط APK في version.json");
    if (dlBtn) {
      dlBtn.disabled = false;
      dlBtn.textContent = "إعادة المحاولة";
    }
  }

  window.checkForAppUpdate = async function(isManual) {
    if (isManual && typeof window.showToast === "function") {
      window.showToast("جاري فحص التحديثات...");
    }
    try {
      const res = await fetch(`${REMOTE_URL}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const remoteCode = Number(data.versionCode || 0);
      const remoteName = String(data.versionName || remoteCode || "");
      const dlUrl = String(data.apkUrl || data.downloadUrl || "").trim();

      if (remoteCode > CURRENT_CODE) {
        const banner = ensureCleanBannerV21();
        const t = banner.querySelector("#htUpdTitle");
        const s = banner.querySelector("#htUpdSub");
        const btn = banner.querySelector("#htUpdDownloadBtn");
        if (t) t.textContent = `تحديث جديد متاح (v${remoteName})`;
        if (s) s.textContent = data.changelog || "اضغط تحديث الآن للتحميل داخل التطبيق";
        if (btn) {
          btn.disabled = false;
          btn.textContent = "تحديث الآن";
          btn.onclick = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            startInAppApkDownload(dlUrl);
          };
        }
        banner.classList.add("show");
        if (isManual && typeof window.showToast === "function") {
          window.showToast(`يتوفر تحديث جديد: v${remoteName}`);
        }
      } else {
        const banner = document.getElementById("htCleanUpdateBanner");
        if (banner) banner.classList.remove("show");
        if (isManual && typeof window.showToast === "function") {
          window.showToast(`أنت على أحدث إصدار (v${CURRENT_NAME})`);
        }
      }
    } catch (err) {
      if (isManual && typeof window.showToast === "function") {
        window.showToast("تعذر الاتصال بخادم التحديثات، تحقق من الإنترنت");
      }
    }
  };

  // Robust capture for ANY "فحص التحديث" button in the UI
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button, a, [role='button']");
    if (!btn || btn.closest("#htCleanUpdateBanner")) return;
    const txt = (btn.textContent || "").trim();
    const id = (btn.id || "").toLowerCase();
    if (
      id.includes("checkupdate") ||
      btn.hasAttribute("data-check-update") ||
      txt.includes("فحص التحديث") ||
      txt.includes("فحص تحديث") ||
      txt.includes("البحث عن تحديث") ||
      txt.includes("تحقق من التحديث")
    ) {
      e.preventDefault();
      e.stopPropagation();
      window.checkForAppUpdate(true);
    }
  }, true);

  // Switch embedded player iframe to youtube-nocookie.com for better WebView compatibility
  const origOpenPlayer = window.htOpenVideoPlayer;
  window.htOpenVideoPlayer = function(title, urlOrId) {
    if (typeof origOpenPlayer === "function") {
      origOpenPlayer(title, urlOrId);
      const iframe = document.getElementById("htPlayerIframe");
      if (iframe && iframe.src && iframe.src.includes("youtube.com/embed/")) {
        iframe.src = iframe.src.replace("www.youtube.com/embed/", "www.youtube-nocookie.com/embed/");
      }
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => window.checkForAppUpdate(false), 1500);
  });
})();
