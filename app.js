(function () {
  "use strict";

  var ds = window.DataService;

  var state = {
    user: null,
    courses: [],
    videos: [],
    users: [],
    tickets: [],
    appConfig: null,
    appInfo: { versionCode: 1, versionName: "1.0.0", platform: "web" },
    availableUpdate: null,
    updateProgress: { percent: 0, status: "idle", message: "" },

    authMode: "login",
    activeTab: "home",
    selectedCourseId: null,
    searchQuery: "",
    selectedCategory: "الكل",

    savedSubtab: "favorites",
    adminSubtab: "courses",
    adminCourseFilter: "",
    adminUserSearch: "",
    supportFilter: "all",
    supportMode: "inbox", // 'inbox' or 'mine' for admins
    activeTicketId: null,
    activeTicketMessages: [],

    modalOpen: false
  };

  var unsubs = [];
  var msgUnsub = null;
  var toastTimer = null;

  // ========== HELPERS ==========
  function $(id) { return document.getElementById(id); }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isSafeUrl(url) {
    var s = String(url || "").trim().toLowerCase();
    return s.startsWith("https://") || s.startsWith("http://") || s.startsWith("tg://") || s.startsWith("vnd.youtube:");
  }

  function extractYouTubeId(url) {
    if (!url) return null;
    var s = String(url).trim();
    var patterns = [
      /(?:youtube\.com\/watch\?.*?v=)([A-Za-z0-9_-]{11})/,
      /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/
    ];
    for (var i = 0; i < patterns.length; i++) {
      var m = s.match(patterns[i]);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function getVideoThumbnail(video) {
    if (video && video.thumbnailUrl && isSafeUrl(video.thumbnailUrl)) {
      return video.thumbnailUrl.trim();
    }
    var ytId = extractYouTubeId(video && video.url);
    if (ytId) {
      return "https://img.youtube.com/vi/" + ytId + "/hqdefault.jpg";
    }
    return "";
  }

  function detectPlatform(url) {
    var s = String(url || "").toLowerCase();
    if (s.includes("youtube.com") || s.includes("youtu.be")) return "يوتيوب";
    if (s.includes("drive.google.com")) return "جوجل درايف";
    if (s.includes("t.me") || s.includes("telegram")) return "تليجرام";
    if (s.includes("vimeo.com")) return "فيميو";
    if (s.includes("zoom.us")) return "زوم";
    if (s.includes("facebook.com") || s.includes("fb.watch")) return "فيسبوك";
    return "رابط فيديو";
  }

  function formatDate(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      return d.toLocaleDateString("ar-EG", { day: "numeric", month: "short" }) + " • " +
        d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return "";
    }
  }

  function isAdmin() {
    return state.user && (state.user.role === "admin" || state.user.role === "super_admin");
  }

  function isSuperAdmin() {
    return state.user && state.user.role === "super_admin";
  }

  function roleLabel(role) {
    if (role === "super_admin") return "مالك";
    if (role === "admin") return "أدمن";
    return "عضو";
  }

  function roleClass(role) {
    if (role === "super_admin") return "role-super";
    if (role === "admin") return "role-admin";
    return "role-user";
  }

  function statusLabel(status) {
    if (status === "answered") return "تم الرد";
    if (status === "closed") return "مغلقة";
    return "مفتوحة";
  }

  function showToast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2800);
  }

  function openExternalVideo(url) {
    if (!isSafeUrl(url)) {
      showToast("الرابط غير صالح.");
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === "function") {
      window.AndroidBridge.openExternalUrl(url);
      showToast("جاري فتح الفيديو...");
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  function applyTheme(theme) {
    var isDark = theme !== "light";
    document.body.classList.toggle("light-theme", !isDark);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#0B1117" : "#F4F7FA");
    if (window.AndroidBridge && typeof window.AndroidBridge.setThemeBars === "function") {
      window.AndroidBridge.setThemeBars(isDark);
    }
  }

  function loadNativeAppInfo() {
    if (window.AndroidBridge && typeof window.AndroidBridge.getAppInfo === "function") {
      try {
        var info = JSON.parse(window.AndroidBridge.getAppInfo());
        state.appInfo = {
          versionCode: Number(info.versionCode) || 1,
          versionName: String(info.versionName || "1.0.0"),
          platform: "android"
        };
      } catch (e) {}
    }
  }

  // ========== MODAL ==========
  function openModal(title, htmlContent, onBind) {
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = htmlContent;
    $("modal-backdrop").classList.remove("hidden");
    state.modalOpen = true;
    if (onBind) onBind($("modal-body"));
  }

  function closeModal() {
    $("modal-backdrop").classList.add("hidden");
    $("modal-body").innerHTML = "";
    state.modalOpen = false;
  }

  // Hardware back button handler invoked by MainActivity.java
  window.__handleBackButton = function () {
    if (state.modalOpen) {
      closeModal();
      return true;
    }
    if (state.activeTicketId) {
      closeTicketChat();
      return true;
    }
    if (state.selectedCourseId) {
      state.selectedCourseId = null;
      renderApp();
      return true;
    }
    if (state.activeTab !== "home") {
      switchTab("home");
      return true;
    }
    return false;
  };

  // ========== AUTO-UPDATER ==========
  function evaluateUpdateCandidate(candidate) {
    if (!candidate) return;
    var vc = Number(candidate.versionCode || candidate.latestVersionCode || 0);
    var vn = String(candidate.versionName || candidate.latestVersionName || "");
    var apkUrl = String(candidate.apkUrl || "").trim();
    if (vc > state.appInfo.versionCode) {
      var prevVc = state.availableUpdate ? state.availableUpdate.versionCode : 0;
      if (vc >= prevVc) {
        state.availableUpdate = {
          versionCode: vc,
          versionName: vn || ("build " + vc),
          apkUrl: apkUrl,
          releaseNotes: candidate.releaseNotes || "تحديث جديد يتضمن تحسينات وإصلاحات.",
          forceUpdate: Boolean(candidate.forceUpdate)
        };
        renderUpdateBanner();
      }
    }
  }

  function checkForUpdates(manual) {
    var tasks = [];
    if (state.appConfig) {
      evaluateUpdateCandidate(state.appConfig);
    }
    var jsonUrl = (state.appConfig && state.appConfig.githubVersionJsonUrl) ||
      (window.APP_CONFIG && window.APP_CONFIG.defaultUpdateJsonUrl) || "";
    if (jsonUrl && isSafeUrl(jsonUrl)) {
      tasks.push(
        ds.fetchRemoteText(jsonUrl)
          .then(function (txt) {
            var data = JSON.parse(txt);
            evaluateUpdateCandidate(data);
          })
          .catch(function () {})
      );
    }
    Promise.all(tasks).then(function () {
      if (manual) {
        if (state.availableUpdate && state.availableUpdate.versionCode > state.appInfo.versionCode) {
          openUpdateModal();
        } else {
          showToast("أنت تستخدم أحدث إصدار حالياً (v" + state.appInfo.versionName + ")");
        }
      } else {
        maybeAutoShowUpdateModal();
      }
    });
  }

  
  function maybeAutoShowUpdateModal() {
    var u = state.availableUpdate;
    if (!u || !state.appInfo || Number(u.versionCode) <= Number(state.appInfo.versionCode)) return;
    var key = "auto_update_shown_vc_" + String(u.versionCode);
    if (sessionStorage.getItem(key) === "1") return;
    sessionStorage.setItem(key, "1");
    setTimeout(function () {
      if (typeof openUpdateModal === "function") {
        openUpdateModal();
      }
    }, 650);
  }

  function renderUpdateBanner() {
    var banner = $("update-banner");
    if (state.availableUpdate && state.availableUpdate.versionCode > state.appInfo.versionCode) {
      $("update-banner-text").textContent = "الإصدار v" + state.availableUpdate.versionName + " متاح الآن";
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }
  }

  function openUpdateModal() {
    var u = state.availableUpdate;
    if (!u) return;
    var hasApk = u.apkUrl && isSafeUrl(u.apkUrl);
    var html =
      '<div style="text-align:center;margin-bottom:14px;">' +
      '<div class="memorial-pill" style="margin-bottom:8px;">الإصدار الحالي: v' + escapeHtml(state.appInfo.versionName) + ' (' + state.appInfo.versionCode + ') ← الجديد: v' + escapeHtml(u.versionName) + ' (' + u.versionCode + ')</div>' +
      '</div>' +
      '<div class="card" style="background:var(--surface-2);white-space:pre-wrap;font-size:0.86rem;">' + escapeHtml(u.releaseNotes || "") + '</div>' +
      '<div id="update-progress-wrap" class="hidden" style="margin:12px 0;">' +
      '<div class="progress-bar" style="height:10px;"><div id="update-progress-fill" class="progress-fill" style="width:0%;"></div></div>' +
      '<div id="update-progress-msg" style="font-size:0.8rem;color:var(--text-muted);margin-top:6px;text-align:center;"></div>' +
      '</div>' +
      (hasApk
        ? '<button id="btn-start-apk-update" type="button" class="btn btn-primary btn-block">تحميل وتثبيت التحديث الآن (بدون حذف التطبيق)</button>'
        : '<div class="error-box">لم يتم تعيين رابط ملف APK المباشر بعد في إعدادات التحديث أو GitHub Releases.</div>') +
      '<p style="font-size:0.76rem;color:var(--text-subtle);margin:10px 0 0;text-align:center;">ستبقى حساباتك ودوراتك وبياناتك محفوظة بالكامل عند التحديث.</p>';

    openModal("تحديث التطبيق", html, function (root) {
      var btn = root.querySelector("#btn-start-apk-update");
      if (btn) {
        btn.addEventListener("click", function () {
          if (window.AndroidBridge && typeof window.AndroidBridge.downloadAndInstallApk === "function") {
            btn.disabled = true;
            root.querySelector("#update-progress-wrap").classList.remove("hidden");
            window.AndroidBridge.downloadAndInstallApk(u.apkUrl, u.versionName);
          } else {
            openExternalVideo(u.apkUrl);
          }
        });
      }
    });
  }

  window.__onUpdateProgress = function (payload) {
    state.updateProgress = payload || { percent: 0, status: "idle", message: "" };
    var wrap = document.getElementById("update-progress-wrap");
    var fill = document.getElementById("update-progress-fill");
    var msg = document.getElementById("update-progress-msg");
    var btn = document.getElementById("btn-start-apk-update");
    if (wrap) wrap.classList.remove("hidden");
    if (fill) fill.style.width = (payload.percent || 0) + "%";
    if (msg) msg.textContent = payload.message || "";
    if (payload.status === "error" && btn) {
      btn.disabled = false;
      showToast(payload.message || "حدث خطأ أثناء التحديث");
    } else if (payload.status === "ready") {
      showToast("تم تحميل التحديث بنجاح");
    }
  };

  // ========== DATA SUBSCRIPTIONS ==========
  function clearSubscriptions() {
    unsubs.forEach(function (u) { try { u(); } catch (e) {} });
    unsubs = [];
    if (msgUnsub) { try { msgUnsub(); } catch (e) {} msgUnsub = null; }
  }

  function startDataSubscriptions() {
    clearSubscriptions();
    if (!state.user) return;

    unsubs.push(ds.subscribeCourses(function (list) {
      state.courses = list;
      if (!state.adminCourseFilter && list.length) {
        state.adminCourseFilter = list[0].id;
      }
      renderApp();
    }));

    unsubs.push(ds.subscribeVideos(function (list) {
      state.videos = list;
      renderApp();
    }));

    unsubs.push(ds.subscribeAppUpdateConfig(function (cfg) {
      state.appConfig = cfg;
      if (cfg) evaluateUpdateCandidate(cfg);
      if (state.activeTab === "admin" && state.adminSubtab === "updates") {
        renderAdminView();
      }
    }));

    unsubs.push(ds.subscribeTickets(state.user, isAdmin(), function (list) {
      state.tickets = list;
      updateSupportBadge();
      if (state.activeTab === "support" && !state.activeTicketId) {
        renderSupportView();
      }
    }));

    if (isAdmin()) {
      unsubs.push(ds.subscribeUsers(function (list) {
        state.users = list;
        if (state.activeTab === "admin" && state.adminSubtab === "users") {
          renderAdminView();
        }
      }));
    }

    // Automatic silent update check
    checkForUpdates(false);
  }

  function updateSupportBadge() {
    var badge = $("nav-support-badge");
    var count = 0;
    if (isAdmin()) {
      count = state.tickets.filter(function (t) { return t.unreadByAdmin; }).length;
    } else {
      count = state.tickets.filter(function (t) { return t.unreadByUser; }).length;
    }
    if (count > 0) {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  // ========== NAVIGATION ==========
  function switchTab(tab) {
    state.activeTab = tab;
    state.selectedCourseId = null;
    if (tab !== "support") {
      state.activeTicketId = null;
      if (msgUnsub) { try { msgUnsub(); } catch (e) {} msgUnsub = null; }
    }
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tab);
    });
    renderApp();
    window.scrollTo(0, 0);
  }

  function renderApp() {
    if (!state.user) return;

    $("nav-admin-btn").classList.toggle("hidden", !isAdmin());
    if (!isAdmin() && state.activeTab === "admin") {
      state.activeTab = "home";
    }

    var views = ["home", "course", "saved", "support", "admin", "settings"];
    views.forEach(function (v) { $("view-" + v).classList.add("hidden"); });

    var showBack = Boolean(state.selectedCourseId || state.activeTicketId);
    $("topbar-back-btn").classList.toggle("hidden", !showBack);
    $("topbar-logo").classList.toggle("hidden", showBack);

    if (state.selectedCourseId) {
      var c = state.courses.find(function (x) { return x.id === state.selectedCourseId; });
      $("topbar-title").textContent = c ? c.title : "الدورة";
      $("topbar-sub").textContent = "مكتبة د. أحمد يحيى إسماعيل رحمه الله";
      $("view-course").classList.remove("hidden");
      renderCourseDetailView();
      return;
    }

    $("topbar-title").textContent = "مكتبة د. أحمد يحيى إسماعيل";
    $("topbar-sub").textContent = ds.mode === "demo" ? "وضع المعاينة التجريبي" : "رحمه الله وغفر له";

    if (state.activeTab === "home") {
      $("view-home").classList.remove("hidden");
      renderHomeView();
    } else if (state.activeTab === "saved") {
      $("view-saved").classList.remove("hidden");
      renderSavedView();
    } else if (state.activeTab === "support") {
      $("view-support").classList.remove("hidden");
      renderSupportView();
    } else if (state.activeTab === "admin") {
      $("view-admin").classList.remove("hidden");
      renderAdminView();
    } else if (state.activeTab === "settings") {
      $("view-settings").classList.remove("hidden");
      renderSettingsView();
    }
  }

  // ========== HOME VIEW ==========
  function getCourseVideos(courseId) {
    return state.videos
      .filter(function (v) { return v.courseId === courseId; })
      .sort(function (a, b) { return (Number(a.order) || 999) - (Number(b.order) || 999); });
  }

  function renderHomeView() {
    var root = $("view-home");
    var watchedMap = (state.user && state.user.watchedVideos) || {};
    var totalCourses = state.courses.length;
    var totalVideos = state.videos.length;
    var completedCount = state.videos.filter(function (v) { return watchedMap[v.id]; }).length;

    var catSet = { "الكل": true };
    state.courses.forEach(function (c) {
      if (c.category && c.category.trim()) catSet[c.category.trim()] = true;
    });
    var categories = Object.keys(catSet);

    var q = state.searchQuery.trim().toLowerCase();
    var filtered = state.courses.filter(function (c) {
      if (state.selectedCategory !== "الكل" && (c.category || "").trim() !== state.selectedCategory) {
        return false;
      }
      if (!q) return true;
      var inCourse = (c.title || "").toLowerCase().includes(q) || (c.description || "").toLowerCase().includes(q) || (c.category || "").toLowerCase().includes(q);
      if (inCourse) return true;
      return getCourseVideos(c.id).some(function (v) {
        return (v.title || "").toLowerCase().includes(q) || (v.description || "").toLowerCase().includes(q);
      });
    });

    var coursesHtml = filtered.length === 0
      ? '<div class="empty-state">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>' +
          '<div>لا توجد دورات مطابقة حالياً</div>' +
          (isAdmin() ? '<button id="btn-empty-add-course" type="button" class="btn btn-primary btn-sm" style="margin-top:10px;">+ إضافة أول دورة</button>' : '') +
        '</div>'
      : '<div class="courses-grid">' + filtered.map(function (c) {
          var vids = getCourseVideos(c.id);
          var done = vids.filter(function (v) { return watchedMap[v.id]; }).length;
          var pct = vids.length ? Math.round((done / vids.length) * 100) : 0;
          var coverUrl = (c.coverUrl && isSafeUrl(c.coverUrl))
            ? c.coverUrl
            : (vids.length ? getVideoThumbnail(vids[0]) : "");
          return '<div class="course-card" data-course-id="' + escapeHtml(c.id) + '">' +
            '<div class="course-cover">' +
              (coverUrl
                ? '<img src="' + escapeHtml(coverUrl) + '" alt="" onerror="this.style.display=\'none\';this.nextElementSibling.classList.remove(\'hidden\');" />' +
                  '<div class="course-cover-fallback hidden"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg><span style="font-size:0.8rem;font-weight:700;">' + escapeHtml(c.title) + '</span></div>'
                : '<div class="course-cover-fallback"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg><span style="font-size:0.8rem;font-weight:700;">' + escapeHtml(c.title) + '</span></div>') +
              (c.category ? '<span class="course-cat-badge">' + escapeHtml(c.category) + '</span>' : '') +
              '<span class="course-count-badge">' + vids.length + ' فيديو</span>' +
            '</div>' +
            '<div class="course-body">' +
              '<h3 class="course-title">' + escapeHtml(c.title) + '</h3>' +
              '<p class="course-desc">' + escapeHtml(c.description || "اضغط لاستعراض جميع محاضرات وشروحات هذه الدورة.") + '</p>' +
              '<div class="progress-bar"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
              '<div class="progress-meta"><span>تم مشاهدة ' + done + ' من ' + vids.length + '</span><span>' + pct + '%</span></div>' +
            '</div>' +
          '</div>';
        }).join("") + '</div>';

    root.innerHTML =
      '<div class="hero-card">' +
        '<h2 class="hero-title">أهلاً بك، ' + escapeHtml(state.user.name) + '</h2>' +
        '<p class="hero-dua">اللهم اغفر للأستاذ الفاضل <strong>د. أحمد يحيى إسماعيل</strong> وارحمه، واجعل علمه ودوراته نوراً وصدقةً جارية في ميزان حسناته.</p>' +
        '<div class="hero-stats">' +
          '<div class="stat-pill"><div class="stat-num">' + totalCourses + '</div><div class="stat-label">السلاسل والدورات</div></div>' +
          '<div class="stat-pill"><div class="stat-num">' + totalVideos + '</div><div class="stat-label">المحاضرات</div></div>' +
          '<div class="stat-pill"><div class="stat-num">' + completedCount + '</div><div class="stat-label">تمت مشاهدتها</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="search-wrap">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
        '<input id="home-search-input" class="input" type="search" placeholder="ابحث عن دورة أو محاضرة..." value="' + escapeHtml(state.searchQuery) + '" />' +
      '</div>' +
      '<div class="chips-row">' +
        categories.map(function (cat) {
          return '<button type="button" class="chip ' + (state.selectedCategory === cat ? "active" : "") + '" data-cat="' + escapeHtml(cat) + '">' + escapeHtml(cat) + '</button>';
        }).join("") +
      '</div>' +
      '<div class="section-header">' +
        '<h3 class="section-title">السلاسل والدورات</h3>' +
        (isAdmin() ? '<button id="btn-home-add-course" type="button" class="btn btn-primary btn-sm">+ دورة جديدة</button>' : '') +
      '</div>' +
      coursesHtml;

    var searchEl = $("home-search-input");
    if (searchEl) {
      searchEl.addEventListener("input", function (e) {
        state.searchQuery = e.target.value;
        var pos = e.target.selectionStart;
        renderHomeView();
        var s2 = $("home-search-input");
        if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (err) {} }
      });
    }
    root.querySelectorAll(".chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.selectedCategory = btn.getAttribute("data-cat");
        renderHomeView();
      });
    });
    root.querySelectorAll(".course-card").forEach(function (card) {
      card.addEventListener("click", function () {
        state.selectedCourseId = card.getAttribute("data-course-id");
        renderApp();
        window.scrollTo(0, 0);
      });
    });
    var addBtn = root.querySelector("#btn-home-add-course") || root.querySelector("#btn-empty-add-course");
    if (addBtn) {
      addBtn.addEventListener("click", function () { openCourseFormModal(null); });
    }
  }

  // ========== COURSE DETAIL VIEW ==========
  function renderVideoCardHtml(v, idx, opts) {
    var watchedMap = (state.user && state.user.watchedVideos) || {};
    var favMap = (state.user && state.user.favorites) || {};
    var notesMap = (state.user && state.user.notes) || {};
    var isWatched = Boolean(watchedMap[v.id]);
    var isFav = Boolean(favMap[v.id]);
    var noteText = notesMap[v.id] || "";
    var thumb = getVideoThumbnail(v);
    var platform = detectPlatform(v.url);

    return '<div class="video-card ' + (isWatched ? "watched" : "") + '" data-vid="' + escapeHtml(v.id) + '">' +
      '<button type="button" class="video-thumb-btn" data-open-url="' + escapeHtml(v.url) + '" aria-label="مشاهدة ' + escapeHtml(v.title) + '">' +
        (thumb
          ? '<img src="' + escapeHtml(thumb) + '" alt="' + escapeHtml(v.title) + '" onerror="this.style.display=\'none\';this.nextElementSibling.classList.remove(\'hidden\');" />' +
            '<div class="video-thumb-fallback hidden"><span style="font-size:0.85rem;font-weight:700;">' + escapeHtml(v.title) + '</span></div>'
          : '<div class="video-thumb-fallback"><span style="font-size:0.88rem;font-weight:700;">' + escapeHtml(v.title) + '</span></div>') +
        '<div class="play-overlay"><div class="play-circle"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg></div></div>' +
        '<span class="video-platform-tag">' + escapeHtml(platform) + '</span>' +
        (idx ? '<span class="video-index-tag">#' + idx + '</span>' : '') +
        (v.duration ? '<span class="video-duration-tag">' + escapeHtml(v.duration) + '</span>' : '') +
      '</button>' +
      '<div class="video-info">' +
        '<h4 class="video-title" data-open-url="' + escapeHtml(v.url) + '">' + escapeHtml(v.title) + '</h4>' +
        (v.description ? '<p class="video-desc">' + escapeHtml(v.description) + '</p>' : '') +
        (noteText ? '<div class="video-note-preview"><strong>ملاحظتك:</strong> ' + escapeHtml(noteText) + '</div>' : '') +
        '<div class="video-actions">' +
          '<button type="button" class="pill-action ' + (isWatched ? "active-emerald" : "") + '" data-toggle-watch="' + escapeHtml(v.id) + '">' + (isWatched ? "✓ تمت المشاهدة" : "○ تعليم كمُشاهد") + '</button>' +
          '<button type="button" class="pill-action ' + (isFav ? "active-gold" : "") + '" data-toggle-fav="' + escapeHtml(v.id) + '">' + (isFav ? "★ محفوظ" : "☆ حفظ") + '</button>' +
          '<button type="button" class="pill-action" data-edit-note="' + escapeHtml(v.id) + '">✎ ' + (noteText ? "تعديل الملاحظة" : "ملاحظة") + '</button>' +
          (opts && opts.adminControls
            ? '<button type="button" class="pill-action" data-admin-edit-vid="' + escapeHtml(v.id) + '">تعديل</button>' +
              '<button type="button" class="pill-action" style="color:var(--danger);" data-admin-del-vid="' + escapeHtml(v.id) + '">حذف</button>'
            : '') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function bindVideoCardActions(root) {
    root.querySelectorAll("[data-open-url]").forEach(function (el) {
      el.addEventListener("click", function () {
        openExternalVideo(el.getAttribute("data-open-url"));
      });
    });
    root.querySelectorAll("[data-toggle-watch]").forEach(function (el) {
      el.addEventListener("click", function () {
        var vid = el.getAttribute("data-toggle-watch");
        var map = Object.assign({}, (state.user.watchedVideos || {}));
        if (map[vid]) delete map[vid];
        else map[vid] = true;
        ds.updateProfileData(state.user.uid, { watchedVideos: map })
          .then(function () { showToast(map[vid] ? "تم تعليم الفيديو كمُشاهد" : "تم إلغاء العلامة"); })
          .catch(function (e) { showToast(e.message); });
      });
    });
    root.querySelectorAll("[data-toggle-fav]").forEach(function (el) {
      el.addEventListener("click", function () {
        var vid = el.getAttribute("data-toggle-fav");
        var map = Object.assign({}, (state.user.favorites || {}));
        if (map[vid]) delete map[vid];
        else map[vid] = true;
        ds.updateProfileData(state.user.uid, { favorites: map })
          .then(function () { showToast(map[vid] ? "تم الحفظ في المفضلة" : "تمت الإزالة من المفضلة"); })
          .catch(function (e) { showToast(e.message); });
      });
    });
    root.querySelectorAll("[data-edit-note]").forEach(function (el) {
      el.addEventListener("click", function () {
        var vid = el.getAttribute("data-edit-note");
        var v = state.videos.find(function (x) { return x.id === vid; });
        var cur = ((state.user.notes || {})[vid]) || "";
        openModal(
          "ملاحظتي: " + (v ? v.title : ""),
          '<div class="form-group"><label>اكتب ملاحظاتك (تُحفظ في حسابك):</label>' +
          '<textarea id="note-text" class="textarea" placeholder="أهم النقاط أو الدقائق التي تريد الرجوع إليها...">' + escapeHtml(cur) + '</textarea></div>' +
          '<div style="display:flex;gap:8px;">' +
          '<button id="btn-save-note" type="button" class="btn btn-primary" style="flex:1;">حفظ الملاحظة</button>' +
          (cur ? '<button id="btn-del-note" type="button" class="btn btn-danger">حذف</button>' : '') +
          '</div>',
          function (m) {
            m.querySelector("#btn-save-note").addEventListener("click", function () {
              var txt = m.querySelector("#note-text").value.trim();
              var notes = Object.assign({}, (state.user.notes || {}));
              if (txt) notes[vid] = txt;
              else delete notes[vid];
              ds.updateProfileData(state.user.uid, { notes: notes }).then(function () {
                closeModal();
                showToast("تم حفظ الملاحظة");
              });
            });
            var del = m.querySelector("#btn-del-note");
            if (del) {
              del.addEventListener("click", function () {
                var notes = Object.assign({}, (state.user.notes || {}));
                delete notes[vid];
                ds.updateProfileData(state.user.uid, { notes: notes }).then(function () {
                  closeModal();
                  showToast("تم حذف الملاحظة");
                });
              });
            }
          }
        );
      });
    });
    root.querySelectorAll("[data-admin-edit-vid]").forEach(function (el) {
      el.addEventListener("click", function () {
        var vid = el.getAttribute("data-admin-edit-vid");
        var v = state.videos.find(function (x) { return x.id === vid; });
        if (v) openVideoFormModal(v, v.courseId);
      });
    });
    root.querySelectorAll("[data-admin-del-vid]").forEach(function (el) {
      el.addEventListener("click", function () {
        var vid = el.getAttribute("data-admin-del-vid");
        if (confirm("هل تريد حذف هذا الفيديو من الدورة؟")) {
          ds.deleteVideo(vid).then(function () { showToast("تم حذف الفيديو"); });
        }
      });
    });
  }

  function renderCourseDetailView() {
    var root = $("view-course");
    var c = state.courses.find(function (x) { return x.id === state.selectedCourseId; });
    if (!c) {
      state.selectedCourseId = null;
      renderApp();
      return;
    }
    var vids = getCourseVideos(c.id);
    var watchedMap = (state.user && state.user.watchedVideos) || {};
    var done = vids.filter(function (v) { return watchedMap[v.id]; }).length;
    var pct = vids.length ? Math.round((done / vids.length) * 100) : 0;

    root.innerHTML =
      '<div class="card">' +
        (c.category ? '<span class="memorial-pill" style="margin-top:0;margin-bottom:8px;">' + escapeHtml(c.category) + '</span>' : '') +
        '<h2 style="margin:0 0 6px;font-size:1.18rem;font-weight:800;">' + escapeHtml(c.title) + '</h2>' +
        '<p style="margin:0 0 12px;color:var(--text-muted);font-size:0.88rem;">' + escapeHtml(c.description || "اضغط على صورة أي محاضرة للانتقال المباشر إلى الفيديو.") + '</p>' +
        '<div class="progress-bar"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
        '<div class="progress-meta"><span>إنجازك: ' + done + ' من ' + vids.length + ' فيديو</span><span>' + pct + '%</span></div>' +
        (isAdmin()
          ? '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">' +
            '<button id="btn-course-add-vid" type="button" class="btn btn-primary btn-sm">+ إضافة فيديو</button>' +
            '<button id="btn-course-edit" type="button" class="btn btn-secondary btn-sm">تعديل الدورة</button>' +
            '</div>'
          : '') +
      '</div>' +
      (vids.length === 0
        ? '<div class="empty-state">لم تتم إضافة فيديوهات لهذه الدورة بعد.</div>'
        : vids.map(function (v, i) {
            return renderVideoCardHtml(v, i + 1, { adminControls: isAdmin() });
          }).join(""));

    bindVideoCardActions(root);
    var addVid = root.querySelector("#btn-course-add-vid");
    if (addVid) addVid.addEventListener("click", function () { openVideoFormModal(null, c.id); });
    var editCourse = root.querySelector("#btn-course-edit");
    if (editCourse) editCourse.addEventListener("click", function () { openCourseFormModal(c); });
  }

  // ========== SAVED VIEW ==========
  function renderSavedView() {
    var root = $("view-saved");
    var favMap = (state.user && state.user.favorites) || {};
    var notesMap = (state.user && state.user.notes) || {};
    var watchedMap = (state.user && state.user.watchedVideos) || {};

    var list = [];
    if (state.savedSubtab === "favorites") {
      list = state.videos.filter(function (v) { return favMap[v.id]; });
    } else if (state.savedSubtab === "notes") {
      list = state.videos.filter(function (v) { return notesMap[v.id]; });
    } else {
      list = state.videos.filter(function (v) { return watchedMap[v.id]; });
    }

    root.innerHTML =
      '<h2 class="section-title" style="margin-bottom:10px;">محفوظاتي وتقدمي</h2>' +
      '<div class="subtabs">' +
        '<button type="button" class="subtab ' + (state.savedSubtab === "favorites" ? "active" : "") + '" data-st="favorites">المفضلة (' + state.videos.filter(function (v) { return favMap[v.id]; }).length + ')</button>' +
        '<button type="button" class="subtab ' + (state.savedSubtab === "notes" ? "active" : "") + '" data-st="notes">ملاحظاتي (' + state.videos.filter(function (v) { return notesMap[v.id]; }).length + ')</button>' +
        '<button type="button" class="subtab ' + (state.savedSubtab === "watched" ? "active" : "") + '" data-st="watched">المُشاهدة (' + state.videos.filter(function (v) { return watchedMap[v.id]; }).length + ')</button>' +
      '</div>' +
      (list.length === 0
        ? '<div class="empty-state">لا توجد عناصر هنا بعد. يمكنك حفظ المحاضرات أو كتابة ملاحظاتك داخل أي دورة.</div>'
        : list.map(function (v) { return renderVideoCardHtml(v, 0, { adminControls: false }); }).join(""));

    root.querySelectorAll("[data-st]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.savedSubtab = b.getAttribute("data-st");
        renderSavedView();
      });
    });
    bindVideoCardActions(root);
  }

  // ========== SUPPORT / SUPERVISION INBOX ==========
  function openTicketChat(ticketId) {
    state.activeTicketId = ticketId;
    state.activeTicketMessages = [];
    state.activeTab = "support";
    if (msgUnsub) { try { msgUnsub(); } catch (e) {} msgUnsub = null; }
    try { ds.markTicketRead(ticketId, isAdmin() && state.supportMode === "inbox"); } catch (e) {}
    msgUnsub = ds.subscribeTicketMessages(ticketId, function (msgs) {
      state.activeTicketMessages = Array.isArray(msgs) ? msgs : [];
      renderSupportView();
      setTimeout(function () {
        var box = document.getElementById("chat-scroll-box");
        if (box) box.scrollTop = box.scrollHeight;
      }, 30);
    });
    renderApp();
  }

  function closeTicketChat() {
    state.activeTicketId = null;
    state.activeTicketMessages = [];
    if (msgUnsub) { try { msgUnsub(); } catch (e) {} msgUnsub = null; }
    renderApp();
  }

  function openNewTicketModal() {
    var modalAttachments = [];
    openModal(
      "رسالة جديدة للإشراف",
      '<form id="new-ticket-form">' +
        '<div class="form-group"><label>موضوع الرسالة</label><input id="tk-subject" class="input" required placeholder="مثال: استفسار عن محاضرة / طلب إضافة دورة / بلاغ عن رابط" /></div>' +
        '<div class="form-group"><label>نص الرسالة</label><textarea id="tk-body" class="textarea" placeholder="اكتب رسالتك بوضوح أو أرفق صورة / PDF..."></textarea></div>' +
        '<div class="supervision-attachments-bar" style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" id="btnPickModalPdf" class="btn-upload-pdf" style="cursor:pointer;">📄 إرفاق PDF</button>' +
          '<input type="file" id="modalPdfInput" accept="application/pdf,.pdf" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.01;cursor:pointer;" />' +
          '<button type="button" id="btnPickModalImg" class="btn-upload-img" style="cursor:pointer;">🖼️ إرفاق صورة</button>' +
          '<input type="file" id="modalImgInput" accept="image/*" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.01;cursor:pointer;" />' +
        '</div>' +
        '<div id="modal-att-preview" style="font-size:0.82rem;color:var(--gold);margin-bottom:10px;"></div>' +
        '<button type="submit" class="btn btn-primary btn-block">إرسال للإشراف</button>' +
      '</form>',
      function (m) {
        var prevEl = m.querySelector("#modal-att-preview");
        var mPdf = m.querySelector("#modalPdfInput");
        var mImg = m.querySelector("#modalImgInput");
        var btnPdf = m.querySelector("#btnPickModalPdf");
        var btnImg = m.querySelector("#btnPickModalImg");
        if (btnPdf && mPdf) {
          btnPdf.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            try { mPdf.value = ""; } catch (e) {}
            mPdf.click();
          });
        }
        if (btnImg && mImg) {
          btnImg.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            try { mImg.value = ""; } catch (e) {}
            mImg.click();
          });
        }
        function renderPreview() {
          if (!prevEl) return;
          if (!modalAttachments.length) { prevEl.innerHTML = ""; return; }
          prevEl.innerHTML = modalAttachments.map(function (a, i) {
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:var(--surface-2);margin-bottom:4px;">' +
              '<span>' + (a.kind === "pdf" ? "📄 " : "🖼️ ") + escapeHtml(a.name) + '</span>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-rm-att="' + i + '">✕</button>' +
            '</div>';
          }).join("");
          prevEl.querySelectorAll("[data-rm-att]").forEach(function (btn) {
            btn.addEventListener("click", function () {
              var idx = Number(btn.getAttribute("data-rm-att"));
              modalAttachments.splice(idx, 1);
              renderPreview();
            });
          });
        }
        function bindPicker(inp, kind) {
          if (!inp) return;
          inp.addEventListener("change", async function (ev) {
            var f = ev.target.files && ev.target.files[0];
            if (!f) return;
            if (prevEl) prevEl.textContent = "جاري تجهيز " + f.name + "...";
            try {
              var uploaded = await window.handleSupervisionFileUpload(f, kind);
              if (uploaded) {
                modalAttachments.push(uploaded);
                renderPreview();
                showToast("تم إرفاق " + (kind === "pdf" ? "ملف PDF" : "الصورة"));
              }
            } catch (err) {
              showToast(err.message || "تعذر إرفاق الملف");
            }
            ev.target.value = "";
          });
        }
        bindPicker(mPdf, "pdf");
        bindPicker(mImg, "image");
        m.querySelector("#new-ticket-form").addEventListener("submit", function (e) {
          e.preventDefault();
          var subj = m.querySelector("#tk-subject").value.trim();
          var body = m.querySelector("#tk-body").value.trim();
          if (!subj && !modalAttachments.length) { showToast("اكتب موضوع الرسالة أو أرفق ملفاً"); return; }
          var finalSubject = subj || (modalAttachments[0].kind === "pdf" ? "ملف PDF للإشراف" : "صورة للإشراف");
          var finalBody = body || (modalAttachments.length ? "مرفق: " + modalAttachments.map(function (x) { return x.name; }).join(", ") : "");
          var submitBtn = m.querySelector("button[type='submit']");
          if (submitBtn) submitBtn.disabled = true;
          ds.createTicket(state.user, finalSubject, finalBody, modalAttachments).then(function (tid) {
            modalAttachments = [];
            if (mPdf) { try { mPdf.value = ""; } catch (e) {} }
            if (mImg) { try { mImg.value = ""; } catch (e) {} }
            closeModal();
            showToast("تم إرسال رسالتك للإشراف");
            if (tid) openTicketChat(tid);
          }).catch(function (err) {
            if (submitBtn) submitBtn.disabled = false;
            showToast(err.message);
          });
        });
      }
    );
  }

  function renderSupportView() {
    var root = $("view-support");

    if (state.activeTicketId) {
      var ticket = state.tickets.find(function (t) { return t.id === state.activeTicketId; });
      if (!ticket) {
        closeTicketChat();
        return;
      }
      var adminReplying = isAdmin() && state.supportMode === "inbox";
      root.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">' +
            '<div>' +
              '<h3 style="margin:0 0 3px;font-size:1.02rem;font-weight:800;">' + escapeHtml(ticket.subject) + '</h3>' +
              '<div style="font-size:0.78rem;color:var(--text-muted);">' + escapeHtml(ticket.userName) + ' • ' + escapeHtml(ticket.userEmail) + '</div>' +
            '</div>' +
            '<span class="status-badge status-' + escapeHtml(ticket.status) + '">' + statusLabel(ticket.status) + '</span>' +
          '</div>' +
          (adminReplying
            ? '<div style="margin-top:10px;display:flex;gap:6px;">' +
              '<button id="btn-toggle-ticket-status" type="button" class="btn btn-secondary btn-sm">' + (ticket.status === "closed" ? "إعادة فتح المحادثة" : "إغلاق المحادثة") + '</button>' +
              '</div>'
            : '') +
          (Array.isArray(ticket.attachments) && ticket.attachments.length
            ? '<div style="margin-top:8px;">' + ticket.attachments.map(function (a) {
                if (!a || !a.url) return "";
                if (a.kind === "image") {
                  return '<div class="att-box" style="margin-top:6px;"><img src="' + escapeHtml(a.url) + '" alt="' + escapeHtml(a.name || "image") + '" style="max-width:220px;border-radius:10px;display:block;margin-bottom:4px;" /><button type="button" class="btn btn-ghost btn-sm" onclick="window.downloadSupervisionAttachment(\'' + escapeHtml(a.url) + '\', \'' + escapeHtml(a.name || "image.jpg") + '\')">تحميل الصورة</button></div>';
                }
                return '<div class="supervision-attachment-card"><span>📄 ' + escapeHtml(a.name || "file.pdf") + '</span><button type="button" class="supervision-download-btn" onclick="window.downloadSupervisionAttachment(\'' + escapeHtml(a.url) + '\', \'' + escapeHtml(a.name || "file.pdf") + '\')">فتح / تحميل PDF</button></div>';
              }).join("") + '</div>'
            : '') +
          '<div id="chat-scroll-box" class="chat-box">' +
            state.activeTicketMessages.map(function (msg) {
              var isMine = msg.senderId === state.user.uid;
              var isAdmMsg = msg.senderRole === "admin" || msg.senderRole === "super_admin";
              var atts = Array.isArray(msg.attachments) ? msg.attachments : [];
              var attHtml = atts.map(function (a) {
                if (!a || !a.url) return "";
                if (a.kind === "image") {
                  return '<div class="att-box" style="margin-top:8px;"><img src="' + escapeHtml(a.url) + '" alt="' + escapeHtml(a.name || "image") + '" style="max-width:220px;border-radius:10px;display:block;margin-bottom:6px;" /><button type="button" class="btn btn-ghost btn-sm" onclick="window.downloadSupervisionAttachment(\'' + escapeHtml(a.url) + '\', \'' + escapeHtml(a.name || "image.jpg") + '\')">تحميل الصورة</button></div>';
                }
                return '<div class="supervision-attachment-card"><span>📄 ' + escapeHtml(a.name || "file.pdf") + '</span><button type="button" class="supervision-download-btn" onclick="window.downloadSupervisionAttachment(\'' + escapeHtml(a.url) + '\', \'' + escapeHtml(a.name || "file.pdf") + '\')">فتح / تحميل PDF</button></div>';
              }).join("");
              return '<div class="msg-bubble ' + (isMine ? "msg-mine" : ("msg-other" + (isAdmMsg ? " msg-admin-reply" : ""))) + '">' +
                '<div class="msg-meta">' + escapeHtml(msg.senderName) + (isAdmMsg ? " (الإشراف)" : "") + ' • ' + escapeHtml(formatDate(msg.createdAt)) + '</div>' +
                escapeHtml(msg.text) + attHtml +
              '</div>';
            }).join("") +
          '</div>' +
          '<div id="chat-att-preview" style="font-size:0.8rem;color:var(--gold);margin:6px 0;"></div>' +
          '<form id="chat-reply-form" class="chat-composer" style="flex-wrap:wrap;">' +
            '<button type="button" id="btnChatPickImg" class="btn btn-secondary btn-sm" style="height:44px;">🖼️ صورة</button>' +
            '<input type="file" id="chatImgInput" accept="image/*" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.01;cursor:pointer;" />' +
            '<button type="button" id="btnChatPickPdf" class="btn btn-secondary btn-sm" style="height:44px;">📄 PDF</button>' +
            '<input type="file" id="chatPdfInput" accept="application/pdf,.pdf" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.01;cursor:pointer;" />' +
            '<textarea id="chat-reply-input" class="textarea" style="flex:1;min-width:160px;" placeholder="' + (adminReplying ? "اكتب رد الإشراف هنا..." : "اكتب ردك هنا...") + '"></textarea>' +
            '<button type="submit" class="btn btn-primary" style="height:44px;">إرسال</button>' +
          '</form>' +
        '</div>';

      var statusBtn = root.querySelector("#btn-toggle-ticket-status");
      if (statusBtn) {
        statusBtn.addEventListener("click", function () {
          var next = ticket.status === "closed" ? "open" : "closed";
          ds.updateTicketStatus(ticket.id, next).then(function () {
            showToast(next === "closed" ? "تم إغلاق المحادثة" : "تمت إعادة فتح المحادثة");
          });
        });
      }
      var chatAtts = [];
      var cPrev = root.querySelector("#chat-att-preview");
      var cImg = root.querySelector("#chatImgInput");
      var cPdf = root.querySelector("#chatPdfInput");
      var bImg = root.querySelector("#btnChatPickImg");
      var bPdf = root.querySelector("#btnChatPickPdf");
      function renderChatAtts() {
        if (!cPrev) return;
        if (!chatAtts.length) { cPrev.innerHTML = ""; return; }
        cPrev.innerHTML = chatAtts.map(function (a, idx) {
          return '<span style="display:inline-flex;align-items:center;gap:6px;background:var(--surface-2);padding:4px 8px;border-radius:8px;margin-left:6px;">' +
            (a.kind === "pdf" ? "📄 " : "🖼️ ") + escapeHtml(a.name) +
            ' <button type="button" data-rm-catt="' + idx + '" style="background:none;border:none;color:var(--danger);cursor:pointer;">✕</button></span>';
        }).join("");
        cPrev.querySelectorAll("[data-rm-catt]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            chatAtts.splice(Number(btn.getAttribute("data-rm-catt")), 1);
            renderChatAtts();
          });
        });
      }
      function bindChatPicker(inp, kind) {
        if (!inp) return;
        inp.addEventListener("change", async function (ev) {
          var f = ev.target.files && ev.target.files[0];
          if (!f) return;
          if (cPrev) cPrev.textContent = "جاري تجهيز " + f.name + "...";
          try {
            var up = await window.handleSupervisionFileUpload(f, kind);
            if (up) { chatAtts.push(up); renderChatAtts(); showToast("تم إرفاق الملف"); }
          } catch (err) { showToast(err.message || "تعذر إرفاق الملف"); }
          ev.target.value = "";
        });
      }
      if (bImg && cImg) bImg.addEventListener("click", function () { try { cImg.value = ""; } catch (e) {} cImg.click(); });
      if (bPdf && cPdf) bPdf.addEventListener("click", function () { try { cPdf.value = ""; } catch (e) {} cPdf.click(); });
      bindChatPicker(cImg, "image");
      bindChatPicker(cPdf, "pdf");

      root.querySelector("#chat-reply-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var input = root.querySelector("#chat-reply-input");
        var txt = input.value.trim();
        if (!txt && !chatAtts.length) return;
        var attsToSend = chatAtts.slice();
        input.value = "";
        chatAtts = [];
        renderChatAtts();
        var sendPromise = (typeof ds.sendTicketMessageWithAttachments === "function")
          ? ds.sendTicketMessageWithAttachments(ticket.id, state.user, txt || (attsToSend[0].kind === "pdf" ? "ملف PDF" : "صورة"), adminReplying, attsToSend)
          : ds.sendTicketMessage(ticket.id, state.user, txt || (attsToSend[0].kind === "pdf" ? "ملف PDF" : "صورة"), adminReplying);
        sendPromise.catch(function (err) {
          showToast(err.message);
        });
      });
      return;
    }

    var adminView = isAdmin() && state.supportMode === "inbox";
    var baseTickets = adminView
      ? state.tickets
      : state.tickets.filter(function (t) { return t.userId === state.user.uid; });

    var filtered = baseTickets.filter(function (t) {
      if (state.supportFilter === "unread") return adminView ? t.unreadByAdmin : t.unreadByUser;
      if (state.supportFilter === "open") return t.status === "open";
      if (state.supportFilter === "answered") return t.status === "answered";
      if (state.supportFilter === "closed") return t.status === "closed";
      return true;
    });

    root.innerHTML =
      '<div class="section-header">' +
        '<h2 class="section-title">' + (adminView ? "صندوق رسائل الإشراف" : "تواصل مع الإشراف") + '</h2>' +
        '<button id="btn-new-ticket" type="button" class="btn btn-primary btn-sm">+ رسالة جديدة</button>' +
      '</div>' +
      (isAdmin()
        ? '<div class="segmented">' +
            '<button type="button" id="sup-mode-inbox" class="' + (state.supportMode === "inbox" ? "active" : "") + '">صندوق كل الرسائل (' + state.tickets.length + ')</button>' +
            '<button type="button" id="sup-mode-mine" class="' + (state.supportMode === "mine" ? "active" : "") + '">رسائلي الخاصة</button>' +
          '</div>'
        : '<div class="card" style="font-size:0.84rem;color:var(--text-muted);">لديك استفسار، اقتراح، أو رابط لا يعمل؟ أرسل رسالة مباشرة وسيظهر لك رد المشرفين هنا داخل التطبيق.</div>') +
      '<div class="chips-row">' +
        '<button type="button" class="chip ' + (state.supportFilter === "all" ? "active" : "") + '" data-sf="all">الكل</button>' +
        '<button type="button" class="chip ' + (state.supportFilter === "unread" ? "active" : "") + '" data-sf="unread">غير مقروء</button>' +
        '<button type="button" class="chip ' + (state.supportFilter === "open" ? "active" : "") + '" data-sf="open">مفتوحة</button>' +
        '<button type="button" class="chip ' + (state.supportFilter === "answered" ? "active" : "") + '" data-sf="answered">تم الرد</button>' +
        '<button type="button" class="chip ' + (state.supportFilter === "closed" ? "active" : "") + '" data-sf="closed">مغلقة</button>' +
      '</div>' +
      (filtered.length === 0
        ? '<div class="empty-state">لا توجد رسائل في هذا القسم حالياً.</div>'
        : filtered.map(function (t) {
            var isUnread = adminView ? t.unreadByAdmin : t.unreadByUser;
            return '<div class="ticket-card ' + (isUnread ? "unread" : "") + '" data-open-tk="' + escapeHtml(t.id) + '">' +
              '<div class="ticket-top">' +
                '<div class="ticket-subject">' + (isUnread ? "● " : "") + escapeHtml(t.subject) + '</div>' +
                '<span class="status-badge status-' + escapeHtml(t.status) + '">' + statusLabel(t.status) + '</span>' +
              '</div>' +
              '<div class="ticket-preview">' + escapeHtml(t.lastMessage || "") + (Array.isArray(t.attachments) && t.attachments.length ? ' • ' + t.attachments.length + ' مرفق' : '') + '</div>' +
              '<div class="ticket-meta">' +
                '<span>' + escapeHtml(t.userName) + ' (' + escapeHtml(t.userEmail) + ')</span>' +
                '<span>' + escapeHtml(formatDate(t.updatedAt)) + '</span>' +
              '</div>' +
            '</div>';
          }).join(""));

    root.querySelector("#btn-new-ticket").addEventListener("click", openNewTicketModal);
    var mInbox = root.querySelector("#sup-mode-inbox");
    var mMine = root.querySelector("#sup-mode-mine");
    if (mInbox) mInbox.addEventListener("click", function () { state.supportMode = "inbox"; renderSupportView(); });
    if (mMine) mMine.addEventListener("click", function () { state.supportMode = "mine"; renderSupportView(); });
    root.querySelectorAll("[data-sf]").forEach(function (b) {
      b.addEventListener("click", function () { state.supportFilter = b.getAttribute("data-sf"); renderSupportView(); });
    });
    root.querySelectorAll("[data-open-tk]").forEach(function (c) {
      c.addEventListener("click", function () { openTicketChat(c.getAttribute("data-open-tk")); });
    });
  }

  // ========== ADMIN PANEL ==========
  function openCourseFormModal(course) {
    var c = course || { title: "", category: "عام", description: "", coverUrl: "", order: state.courses.length + 1 };
    openModal(
      course ? "تعديل الدورة" : "إضافة دورة جديدة",
      '<form id="course-form">' +
        '<div class="form-group"><label>عنوان الدورة</label><input id="cf-title" class="input" required value="' + escapeHtml(c.title) + '" placeholder="مثال: دورة شرح..." /></div>' +
        '<div class="form-group"><label>التصنيف</label><input id="cf-cat" class="input" value="' + escapeHtml(c.category || "") + '" placeholder="مثال: تأسيس، مراجعات، محاضرات..." /></div>' +
        '<div class="form-group"><label>الوصف</label><textarea id="cf-desc" class="textarea" placeholder="وصف مختصر لمحتوى الدورة...">' + escapeHtml(c.description || "") + '</textarea></div>' +
        '<div class="form-group"><label>رابط صورة غلاف الدورة (اختياري — لو تركته فارغاً تُستخدم صورة أول فيديو)</label><input id="cf-cover" class="input" dir="ltr" value="' + escapeHtml(c.coverUrl || "") + '" placeholder="https://..." /></div>' +
        '<div class="form-group"><label>الترتيب</label><input id="cf-order" class="input" type="number" value="' + escapeHtml(c.order || 1) + '" /></div>' +
        '<button type="submit" class="btn btn-primary btn-block">' + (course ? "حفظ التعديلات" : "إضافة الدورة") + '</button>' +
      '</form>',
      function (m) {
        m.querySelector("#course-form").addEventListener("submit", function (e) {
          e.preventDefault();
          var payload = {
            title: m.querySelector("#cf-title").value.trim(),
            category: m.querySelector("#cf-cat").value.trim() || "عام",
            description: m.querySelector("#cf-desc").value.trim(),
            coverUrl: m.querySelector("#cf-cover").value.trim(),
            order: Number(m.querySelector("#cf-order").value) || 1
          };
          if (course && course.id) payload.id = course.id;
          ds.saveCourse(payload).then(function () {
            closeModal();
            showToast(course ? "تم تحديث الدورة" : "تمت إضافة الدورة");
          }).catch(function (err) { showToast(err.message); });
        });
      }
    );
  }

  function openVideoFormModal(video, defaultCourseId) {
    if (state.courses.length === 0) {
      showToast("أضف دورة أولاً قبل إضافة الفيديوهات");
      openCourseFormModal(null);
      return;
    }
    var cid = (video && video.courseId) || defaultCourseId || state.courses[0].id;
    var existingCount = getCourseVideos(cid).length;
    var v = video || { courseId: cid, title: "", url: "", thumbnailUrl: "", duration: "", description: "", order: existingCount + 1 };
    var initialThumb = getVideoThumbnail(v);

    openModal(
      video ? "تعديل الفيديو" : "إضافة فيديو جديد",
      '<form id="video-form">' +
        '<div class="thumb-preview-box" id="vf-thumb-preview">' +
          (initialThumb ? '<img src="' + escapeHtml(initialThumb) + '" alt="معاينة" />' : '<span>معاينة الصورة المصغرة (تُستخرج تلقائياً من يوتيوب)</span>') +
        '</div>' +
        '<div class="form-group"><label>الدورة</label><select id="vf-course" class="select">' +
          state.courses.map(function (c) {
            return '<option value="' + escapeHtml(c.id) + '" ' + (c.id === v.courseId ? "selected" : "") + '>' + escapeHtml(c.title) + '</option>';
          }).join("") +
        '</select></div>' +
        '<div class="form-group"><label>عنوان المحاضرة / الفيديو</label><input id="vf-title" class="input" required value="' + escapeHtml(v.title) + '" placeholder="مثال: المحاضرة الأولى - مقدمة" /></div>' +
        '<div class="form-group"><label>رابط الفيديو (YouTube / Google Drive / Telegram / ...)</label><input id="vf-url" class="input" dir="ltr" required value="' + escapeHtml(v.url) + '" placeholder="https://youtube.com/watch?v=..." /></div>' +
        '<div class="form-group"><label>رابط الصورة المصغرة (اختياري — اتركه فارغاً ليوتيوب)</label><input id="vf-thumb" class="input" dir="ltr" value="' + escapeHtml(v.thumbnailUrl || "") + '" placeholder="https://..." /></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<div class="form-group"><label>المدة (اختياري)</label><input id="vf-dur" class="input" dir="ltr" value="' + escapeHtml(v.duration || "") + '" placeholder="45:00" /></div>' +
          '<div class="form-group"><label>الترتيب</label><input id="vf-order" class="input" type="number" value="' + escapeHtml(v.order || 1) + '" /></div>' +
        '</div>' +
        '<div class="form-group"><label>وصف مختصر (اختياري)</label><textarea id="vf-desc" class="textarea" placeholder="ملخص ما يشرحه الفيديو...">' + escapeHtml(v.description || "") + '</textarea></div>' +
        '<button type="submit" class="btn btn-primary btn-block">' + (video ? "حفظ التعديلات" : "إضافة الفيديو") + '</button>' +
      '</form>',
      function (m) {
        function refreshPreview() {
          var t = getVideoThumbnail({
            url: m.querySelector("#vf-url").value.trim(),
            thumbnailUrl: m.querySelector("#vf-thumb").value.trim()
          });
          var box = m.querySelector("#vf-thumb-preview");
          box.innerHTML = t
            ? '<img src="' + escapeHtml(t) + '" alt="معاينة" onerror="this.parentNode.innerHTML=\'<span>تعذر تحميل الصورة المصغرة</span>\';" />'
            : '<span>معاينة الصورة المصغرة (تُستخرج تلقائياً من يوتيوب)</span>';
        }
        m.querySelector("#vf-url").addEventListener("input", refreshPreview);
        m.querySelector("#vf-thumb").addEventListener("input", refreshPreview);
        m.querySelector("#video-form").addEventListener("submit", function (e) {
          e.preventDefault();
          var urlVal = m.querySelector("#vf-url").value.trim();
          if (!isSafeUrl(urlVal)) {
            showToast("يرجى إدخال رابط يبدأ بـ https:// أو http://");
            return;
          }
          var payload = {
            courseId: m.querySelector("#vf-course").value,
            title: m.querySelector("#vf-title").value.trim(),
            url: urlVal,
            thumbnailUrl: m.querySelector("#vf-thumb").value.trim(),
            duration: m.querySelector("#vf-dur").value.trim(),
            order: Number(m.querySelector("#vf-order").value) || 1,
            description: m.querySelector("#vf-desc").value.trim()
          };
          if (video && video.id) payload.id = video.id;
          ds.saveVideo(payload).then(function () {
            closeModal();
            showToast(video ? "تم تحديث الفيديو" : "تمت إضافة الفيديو");
          }).catch(function (err) { showToast(err.message); });
        });
      }
    );
  }

  function renderAdminView() {
    var root = $("view-admin");
    if (!isAdmin()) {
      root.innerHTML = '<div class="empty-state">هذا القسم متاح للمشرفين فقط.</div>';
      return;
    }

    var unreadTickets = state.tickets.filter(function (t) { return t.unreadByAdmin; }).length;
    var bodyHtml = "";

    if (state.adminSubtab === "courses") {
      bodyHtml =
        '<div class="section-header">' +
          '<h3 class="section-title">إدارة السلاسل والدورات (' + state.courses.length + ')</h3>' +
          '<button id="adm-add-course" type="button" class="btn btn-primary btn-sm">+ إضافة دورة</button>' +
        '</div>' +
        (state.courses.length === 0
          ? '<div class="empty-state">لا توجد دورات بعد.</div>'
          : state.courses.map(function (c) {
              var cnt = getCourseVideos(c.id).length;
              return '<div class="list-row">' +
                '<div class="list-row-main"><div class="list-row-title">' + escapeHtml(c.title) + '</div>' +
                '<div class="list-row-sub">' + escapeHtml(c.category || "عام") + ' • ' + cnt + ' فيديو • ترتيب ' + (c.order || 1) + '</div></div>' +
                '<div class="row-actions">' +
                  '<button type="button" class="btn btn-secondary btn-sm" data-adm-edit-c="' + escapeHtml(c.id) + '">تعديل</button>' +
                  '<button type="button" class="btn btn-danger btn-sm" data-adm-del-c="' + escapeHtml(c.id) + '">حذف</button>' +
                '</div>' +
              '</div>';
            }).join(""));
    } else if (state.adminSubtab === "videos") {
      var filterCourse = state.adminCourseFilter || (state.courses[0] ? state.courses[0].id : "");
      var vids = filterCourse ? getCourseVideos(filterCourse) : [];
      bodyHtml =
        '<div class="section-header">' +
          '<h3 class="section-title">إدارة الفيديوهات</h3>' +
          '<button id="adm-add-video" type="button" class="btn btn-primary btn-sm">+ إضافة فيديو</button>' +
        '</div>' +
        '<div class="form-group"><label>اختر الدورة</label><select id="adm-course-filter" class="select">' +
          state.courses.map(function (c) {
            return '<option value="' + escapeHtml(c.id) + '" ' + (c.id === filterCourse ? "selected" : "") + '>' + escapeHtml(c.title) + '</option>';
          }).join("") +
        '</select></div>' +
        (vids.length === 0
          ? '<div class="empty-state">لا توجد فيديوهات في هذه الدورة بعد.</div>'
          : vids.map(function (v, idx) {
              return '<div class="list-row">' +
                '<div class="list-row-main"><div class="list-row-title">#' + (idx + 1) + ' ' + escapeHtml(v.title) + '</div>' +
                '<div class="list-row-sub">' + escapeHtml(detectPlatform(v.url)) + (v.duration ? " • " + escapeHtml(v.duration) : "") + '</div></div>' +
                '<div class="row-actions">' +
                  '<button type="button" class="btn btn-secondary btn-sm" data-adm-edit-v="' + escapeHtml(v.id) + '">تعديل</button>' +
                  '<button type="button" class="btn btn-danger btn-sm" data-adm-del-v="' + escapeHtml(v.id) + '">حذف</button>' +
                '</div>' +
              '</div>';
            }).join(""));
    } else if (state.adminSubtab === "users") {
      var uq = state.adminUserSearch.trim().toLowerCase();
      var ulist = state.users.filter(function (u) {
        if (!uq) return true;
        return (u.name || "").toLowerCase().includes(uq) || (u.email || "").toLowerCase().includes(uq);
      });
      bodyHtml =
        '<div class="card" style="font-size:0.83rem;color:var(--text-muted);">' +
          (isSuperAdmin()
            ? 'أنت <strong>مالك التطبيق</strong>: يمكنك ترقية أي عضو مسجل ليصبح <strong>أدمن</strong> (تظهر له لوحة الأدمن وصندوق رسائل الإشراف فوراً) أو إزالة الصلاحية عنه.'
            : 'أنت <strong>أدمن</strong>: يمكنك استعراض الأعضاء، بينما ترقية وإزالة الأدمن متاحة لمالك التطبيق فقط.') +
        '</div>' +
        '<div class="search-wrap">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
          '<input id="adm-user-search" class="input" type="search" placeholder="ابحث بالاسم أو البريد الإلكتروني..." value="' + escapeHtml(state.adminUserSearch) + '" />' +
        '</div>' +
        (ulist.length === 0
          ? '<div class="empty-state">لا يوجد أعضاء مطابقون.</div>'
          : ulist.map(function (u) {
              var canToggle = isSuperAdmin() && u.role !== "super_admin";
              return '<div class="list-row">' +
                '<div class="list-row-main">' +
                  '<div class="list-row-title">' + escapeHtml(u.name || "بدون اسم") + ' <span class="status-badge ' + roleClass(u.role) + '">' + roleLabel(u.role) + '</span></div>' +
                  '<div class="list-row-sub" dir="ltr" style="text-align:right;">' + escapeHtml(u.email) + '</div>' +
                '</div>' +
                (canToggle
                  ? '<div class="row-actions">' +
                      (u.role === "admin"
                        ? '<button type="button" class="btn btn-danger btn-sm" data-set-role="' + escapeHtml(u.uid) + '" data-role="user">إزالة الأدمن</button>'
                        : '<button type="button" class="btn btn-primary btn-sm" data-set-role="' + escapeHtml(u.uid) + '" data-role="admin">ترقية لأدمن</button>') +
                    '</div>'
                  : '') +
              '</div>';
            }).join(""));
    } else if (state.adminSubtab === "updates") {
      var cfg = state.appConfig || {};
      bodyHtml =
        '<div class="card">' +
          '<h3 class="section-title" style="margin-bottom:6px;">نشر تحديث جديد للتطبيق (APK)</h3>' +
          '<p style="font-size:0.82rem;color:var(--text-muted);margin:0 0 12px;">الإصدار المثبت حالياً: <strong>v' + escapeHtml(state.appInfo.versionName) + ' (build ' + state.appInfo.versionCode + ')</strong>.<br>عند رفع <code>latestVersionCode</code> ووضع رابط APK المباشر، سيظهر إشعار التحديث تلقائياً لجميع المستخدمين ليتم التنزيل والتثبيت فوق التطبيق بدون حذفه.</p>' +
          '<form id="adm-update-form">' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
              '<div class="form-group"><label>latestVersionCode (رقم أكبر من الحالي)</label><input id="up-vc" class="input" type="number" dir="ltr" value="' + escapeHtml(cfg.latestVersionCode || state.appInfo.versionCode) + '" /></div>' +
              '<div class="form-group"><label>latestVersionName</label><input id="up-vn" class="input" dir="ltr" value="' + escapeHtml(cfg.latestVersionName || state.appInfo.versionName) + '" /></div>' +
            '</div>' +
            '<div class="form-group"><label>رابط ملف APK المباشر</label><input id="up-apk" class="input" dir="ltr" value="' + escapeHtml(cfg.apkUrl || "") + '" placeholder="https://github.com/USER/REPO/releases/download/latest/dr-ahmed-yahya-latest.apk" /></div>' +
            '<div class="form-group"><label>رابط release-version.json (للفحص التلقائي من GitHub)</label><input id="up-json" class="input" dir="ltr" value="' + escapeHtml(cfg.githubVersionJsonUrl || (window.APP_CONFIG && window.APP_CONFIG.defaultUpdateJsonUrl) || "") + '" placeholder="https://github.com/USER/REPO/releases/latest/download/release-version.json" /></div>' +
            '<div class="form-group"><label>ملاحظات الإصدار (ما الجديد؟)</label><textarea id="up-notes" class="textarea">' + escapeHtml(cfg.releaseNotes || "") + '</textarea></div>' +
            '<label style="display:flex;align-items:center;gap:8px;font-size:0.86rem;margin-bottom:12px;cursor:pointer;"><input id="up-force" type="checkbox" ' + (cfg.forceUpdate ? "checked" : "") + ' /> تحديث إجباري</label>' +
            '<button type="submit" class="btn btn-primary btn-block">حفظ ونشر إعدادات التحديث</button>' +
          '</form>' +
        '</div>';
    }

    root.innerHTML =
      '<div class="section-header">' +
        '<h2 class="section-title">لوحة الأدمن</h2>' +
        '<button id="adm-open-inbox" type="button" class="btn btn-gold btn-sm">صندوق الإشراف' + (unreadTickets ? ' (' + unreadTickets + ')' : '') + '</button>' +
      '</div>' +
      '<div class="subtabs">' +
        '<button type="button" class="subtab ' + (state.adminSubtab === "courses" ? "active" : "") + '" data-at="courses">السلاسل والدورات</button>' +
        '<button type="button" class="subtab ' + (state.adminSubtab === "videos" ? "active" : "") + '" data-at="videos">الفيديوهات</button>' +
        '<button type="button" class="subtab ' + (state.adminSubtab === "users" ? "active" : "") + '" data-at="users">الأعضاء والأدمن</button>' +
        '<button type="button" class="subtab ' + (state.adminSubtab === "updates" ? "active" : "") + '" data-at="updates">التحديثات</button>' +
      '</div>' +
      bodyHtml;

    root.querySelector("#adm-open-inbox").addEventListener("click", function () {
      state.supportMode = "inbox";
      switchTab("support");
    });
    root.querySelectorAll("[data-at]").forEach(function (b) {
      b.addEventListener("click", function () { state.adminSubtab = b.getAttribute("data-at"); renderAdminView(); });
    });

    var addC = root.querySelector("#adm-add-course");
    if (addC) addC.addEventListener("click", function () { openCourseFormModal(null); });
    root.querySelectorAll("[data-adm-edit-c]").forEach(function (b) {
      b.addEventListener("click", function () {
        var c = state.courses.find(function (x) { return x.id === b.getAttribute("data-adm-edit-c"); });
        if (c) openCourseFormModal(c);
      });
    });
    root.querySelectorAll("[data-adm-del-c]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-adm-del-c");
        if (confirm("حذف الدورة سيحذف كل الفيديوهات بداخلها أيضاً. هل أنت متأكد؟")) {
          ds.deleteCourse(id).then(function () { showToast("تم حذف الدورة"); });
        }
      });
    });

    var cf = root.querySelector("#adm-course-filter");
    if (cf) cf.addEventListener("change", function (e) { state.adminCourseFilter = e.target.value; renderAdminView(); });
    var addV = root.querySelector("#adm-add-video");
    if (addV) addV.addEventListener("click", function () { openVideoFormModal(null, state.adminCourseFilter); });
    root.querySelectorAll("[data-adm-edit-v]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = state.videos.find(function (x) { return x.id === b.getAttribute("data-adm-edit-v"); });
        if (v) openVideoFormModal(v, v.courseId);
      });
    });
    root.querySelectorAll("[data-adm-del-v]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (confirm("هل تريد حذف هذا الفيديو؟")) {
          ds.deleteVideo(b.getAttribute("data-adm-del-v")).then(function () { showToast("تم حذف الفيديو"); });
        }
      });
    });

    var us = root.querySelector("#adm-user-search");
    if (us) {
      us.addEventListener("input", function (e) {
        state.adminUserSearch = e.target.value;
        var pos = e.target.selectionStart;
        renderAdminView();
        var u2 = $("adm-user-search");
        if (u2) { u2.focus(); try { u2.setSelectionRange(pos, pos); } catch (err) {} }
      });
    }
    root.querySelectorAll("[data-set-role]").forEach(function (b) {
      b.addEventListener("click", function () {
        var uid = b.getAttribute("data-set-role");
        var newRole = b.getAttribute("data-role");
        var msg = newRole === "admin" ? "هل تريد منح هذا العضو صلاحية الأدمن؟" : "هل تريد إزالة صلاحية الأدمن عن هذا العضو؟";
        if (confirm(msg)) {
          ds.setUserRole(uid, newRole).then(function () {
            showToast(newRole === "admin" ? "تمت ترقية العضو إلى أدمن" : "تمت إزالة صلاحية الأدمن");
          }).catch(function (err) { showToast(err.message); });
        }
      });
    });

    var upForm = root.querySelector("#adm-update-form");
    if (upForm) {
      upForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var payload = {
          latestVersionCode: Number(root.querySelector("#up-vc").value) || 1,
          latestVersionName: root.querySelector("#up-vn").value.trim() || "1.0.0",
          apkUrl: root.querySelector("#up-apk").value.trim(),
          githubVersionJsonUrl: root.querySelector("#up-json").value.trim(),
          releaseNotes: root.querySelector("#up-notes").value.trim(),
          forceUpdate: root.querySelector("#up-force").checked
        };
        ds.saveAppUpdateConfig(payload).then(function () {
          showToast("تم نشر إعدادات التحديث بنجاح");
          checkForUpdates(false);
        }).catch(function (err) { showToast(err.message); });
      });
    }
  }

  // ========== SETTINGS / PROFILE VIEW ==========
  function renderSettingsView() {
    var root = $("view-settings");
    var initial = (state.user.name || "م").trim().charAt(0);
    var isLight = document.body.classList.contains("light-theme");

    root.innerHTML =
      '<div class="card" style="display:flex;align-items:center;gap:12px;">' +
        '<div class="profile-avatar">' + escapeHtml(initial) + '</div>' +
        '<div style="min-width:0;flex:1;">' +
          '<div style="font-size:1.05rem;font-weight:800;">' + escapeHtml(state.user.name) + ' <span class="status-badge ' + roleClass(state.user.role) + '">' + roleLabel(state.user.role) + '</span></div>' +
          '<div style="font-size:0.82rem;color:var(--text-muted);" dir="ltr">' + escapeHtml(state.user.email) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<h3 class="section-title" style="margin-bottom:10px;">إعدادات الحساب</h3>' +
        '<form id="profile-name-form" style="display:flex;gap:8px;margin-bottom:12px;">' +
          '<input id="pf-name" class="input" value="' + escapeHtml(state.user.name) + '" placeholder="اسمك" required />' +
          '<button type="submit" class="btn btn-primary">حفظ</button>' +
        '</form>' +
        '<div style="display:flex;flex-direction:column;gap:8px;">' +
          '<button id="btn-settings-theme" type="button" class="btn btn-secondary btn-block">المظهر الحالي: ' + (isLight ? "فاتح (التبديل للداكن)" : "داكن (التبديل للفاتح)") + '</button>' +
          '<button id="btn-settings-check-update" type="button" class="btn btn-secondary btn-block">فحص التحديثات الآن (الإصدار v' + escapeHtml(state.appInfo.versionName) + ' - #' + state.appInfo.versionCode + ')</button>' +
          '<button id="btn-settings-share" type="button" class="btn btn-secondary btn-block">مشاركة التطبيق (الدال على الخير كفاعله)</button>' +
          '<button id="btn-settings-logout" type="button" class="btn btn-danger btn-block">تسجيل الخروج</button>' +
        '</div>' +
      '</div>' +
      '<div class="hero-card" style="text-align:center;">' +
        '<div class="memorial-pill" style="margin-top:0;margin-bottom:8px;">إهداء ودعاء</div>' +
        '<h3 style="margin:0 0 6px;font-size:1.05rem;">الأستاذ الفاضل د. أحمد يحيى إسماعيل رحمه الله</h3>' +
        '<p class="hero-dua">اللهم اغفر له وارحمه وعافه واعف عنه، وأكرم نزله ووسع مدخله، واجعل ما تركه من علم نافع في ميزان حسناته يوم القيامة.</p>' +
        '<div style="margin-top:10px;font-size:0.74rem;color:var(--text-subtle);">وضع التشغيل: ' + (ds.mode === "demo" ? "معاينة تجريبية محلية" : "متصل بسحابة Firebase") + '</div>' +
      '</div>';

    root.querySelector("#profile-name-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var nm = root.querySelector("#pf-name").value.trim();
      if (!nm) return;
      ds.updateProfileData(state.user.uid, { name: nm }).then(function () {
        showToast("تم تحديث الاسم وحفظه في حسابك");
      });
    });
    root.querySelector("#btn-settings-theme").addEventListener("click", toggleTheme);
    root.querySelector("#btn-settings-check-update").addEventListener("click", function () {
      checkForUpdates(true);
    });
    root.querySelector("#btn-settings-share").addEventListener("click", function () {
      var shareText = "تطبيق مكتبة محاضرات ودورات الأستاذ الفاضل د. أحمد يحيى إسماعيل رحمه الله (صدقة جارية وعلم يُنتفع به).";
      if (state.appConfig && state.appConfig.apkUrl) {
        shareText += "\nرابط التحميل: " + state.appConfig.apkUrl;
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.shareText === "function") {
        window.AndroidBridge.shareText("مكتبة د. أحمد يحيى إسماعيل", shareText);
      } else if (navigator.share) {
        navigator.share({ title: "مكتبة د. أحمد يحيى إسماعيل", text: shareText }).catch(function () {});
      } else {
        showToast("تم تجهيز نص المشاركة");
      }
    });
    root.querySelector("#btn-settings-logout").addEventListener("click", function () {
      if (confirm("هل تريد تسجيل الخروج من حسابك؟")) {
        clearSubscriptions();
        ds.signOut();
      }
    });
  }

  function toggleTheme() {
    var nextLight = !document.body.classList.contains("light-theme");
    var nextTheme = nextLight ? "light" : "dark";
    applyTheme(nextTheme);
    if (state.user) {
      ds.updateProfileData(state.user.uid, { theme: nextTheme }).catch(function () {});
    }
    if (state.activeTab === "settings") renderSettingsView();
  }

  // ========== AUTH UI BINDING ==========
  function setAuthMode(mode) {
    state.authMode = mode;
    $("tab-login").classList.toggle("active", mode === "login");
    $("tab-signup").classList.toggle("active", mode === "signup");
    $("signup-name-group").classList.toggle("hidden", mode !== "signup");
    $("forgot-wrap").classList.toggle("hidden", mode !== "login");
    $("auth-submit-btn").textContent = mode === "signup" ? "إنشاء الحساب" : "تسجيل الدخول";
    $("auth-error").classList.add("hidden");
    $("auth-success").classList.add("hidden");
  }

  function initEventListeners() {
    $("tab-login").addEventListener("click", function () { setAuthMode("login"); });
    $("tab-signup").addEventListener("click", function () { setAuthMode("signup"); });

    $("btn-demo-enter").addEventListener("click", function () {
      if (ds.signInDemoOwner) ds.signInDemoOwner();
    });

    $("auth-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var errBox = $("auth-error");
      var okBox = $("auth-success");
      errBox.classList.add("hidden");
      okBox.classList.add("hidden");
      var btn = $("auth-submit-btn");
      btn.disabled = true;

      var email = $("auth-email").value.trim();
      var pass = $("auth-password").value;
      var name = $("auth-name").value.trim();

      var p;
      if (state.authMode === "signup") {
        if (!name) {
          btn.disabled = false;
          errBox.textContent = "يرجى إدخال اسمك الكامل.";
          errBox.classList.remove("hidden");
          return;
        }
        p = ds.signUp(name, email, pass);
      } else {
        p = ds.signIn(email, pass);
      }

      p.catch(function (err) {
        errBox.textContent = err.message || "تعذر إتمام العملية.";
        errBox.classList.remove("hidden");
      }).finally(function () {
        btn.disabled = false;
      });
    });

    $("btn-forgot-password").addEventListener("click", function () {
      var errBox = $("auth-error");
      var okBox = $("auth-success");
      errBox.classList.add("hidden");
      okBox.classList.add("hidden");
      var email = $("auth-email").value.trim();
      if (!email) {
        errBox.textContent = "اكتب بريدك الإلكتروني أولاً ثم اضغط على نسيت كلمة المرور.";
        errBox.classList.remove("hidden");
        return;
      }
      ds.resetPassword(email)
        .then(function (msg) {
          okBox.textContent = msg;
          okBox.classList.remove("hidden");
        })
        .catch(function (err) {
          errBox.textContent = err.message;
          errBox.classList.remove("hidden");
        });
    });

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    $("topbar-back-btn").addEventListener("click", function () {
      window.__handleBackButton();
    });

    $("btn-toggle-theme").addEventListener("click", toggleTheme);
    $("btn-open-update-modal").addEventListener("click", openUpdateModal);
    $("modal-close-btn").addEventListener("click", closeModal);
    $("modal-backdrop").addEventListener("click", function (e) {
      if (e.target === $("modal-backdrop")) closeModal();
    });
  }

  // ========== BOOTSTRAP ==========
  loadNativeAppInfo();
  applyTheme("dark");
  initEventListeners();

  if (ds.mode === "demo") {
    $("demo-auth-banner").classList.remove("hidden");
  }

  ds.init(function (user) {
    $("splash-screen").classList.add("hidden");
    var wasLoggedOut = !state.user;
    var prevRole = state.user ? state.user.role : null;
    state.user = user;

    if (!user) {
      clearSubscriptions();
      $("app-shell").classList.add("hidden");
      $("auth-screen").classList.remove("hidden");
      return;
    }

    $("auth-screen").classList.add("hidden");
    $("app-shell").classList.remove("hidden");
    applyTheme(user.theme || "dark");

    if (wasLoggedOut) {
      state.activeTab = "home";
      state.selectedCourseId = null;
      startDataSubscriptions();
    } else if (prevRole !== user.role) {
      startDataSubscriptions();
      renderApp();
    } else {
      renderApp();
    }
  });
})();


// === تحديثات السلاسل والدورات، شريط التقدم، ومرفقات الإشراف (PDF وصور) ===
(function () {
  window.getContentTypeLabel = function (type) {
    return type === 'course' ? 'دورة' : 'سلسلة';
  };

  window.renderCourseProgressBar = function (completedCount, totalCount) {
    const total = Math.max(0, Number(totalCount) || 0);
    const completed = Math.min(total, Math.max(0, Number(completedCount) || 0));
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return `
      <div class="course-progress-wrapper" data-progress="${pct}">
        <div class="course-progress-header">
          <span>تقدم الدورة: ${completed} / ${total}</span>
          <span>${pct}%</span>
        </div>
        <div class="course-progress-bar">
          <div class="course-progress-fill" style="width:${pct}%;"></div>
        </div>
      </div>
    `;
  };

  
  // === مرفقات الإشراف (PDF وصور) داخل التذاكر والمحادثات ===
  window.state = window.state || {};
  var pendingSupervisionAttachment = null;

  function renderAttachmentHtml(att) {
    if (!att || !att.url) return "";
    var safeName = escapeHtml(att.name || "attachment");
    var safeUrl = escapeHtml(att.url);
    if (att.kind === "image") {
      return '<div class="att-box" style="margin-top:8px;">' +
        '<img src="' + safeUrl + '" alt="' + safeName + '" style="max-width:220px;border-radius:10px;display:block;margin-bottom:6px;" />' +
        '<button type="button" class="btn btn-ghost btn-sm" onclick="window.downloadSupervisionAttachment(\'' + safeUrl + '\', \'' + safeName + '\')">تحميل الصورة</button>' +
        '</div>';
    }
    return '<div class="att-box" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.06);display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
      '<span>📄 ' + safeName + '</span>' +
      '<button type="button" class="btn btn-gold btn-sm" onclick="window.downloadSupervisionAttachment(\'' + safeUrl + '\', \'' + safeName + '\')">فتح / تحميل PDF</button>' +
      '</div>';
  }

  window.downloadSupervisionAttachment = function (urlOrData, fileName) {
    if (!urlOrData) return;
    const link = document.createElement('a');
    link.href = urlOrData;
    link.download = fileName || 'attachment';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  async function compressImageIfNeeded(file) {
    try {
      if (!file || !file.type || !file.type.startsWith('image/')) return file;
      if (file.size <= 1100 * 1024) return file;
      var dataUrl = await new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () { resolve(r.result); };
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      var img = await new Promise(function (resolve, reject) {
        var im = new Image();
        im.onload = function () { resolve(im); };
        im.onerror = reject;
        im.src = dataUrl;
      });
      var maxDim = 1280;
      var w = img.width || 1280;
      var h = img.height || 1280;
      if (w > maxDim || h > maxDim) {
        if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
        else { w = Math.round((w * maxDim) / h); h = maxDim; }
      }
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      var blob = await new Promise(function (resolve) {
        canvas.toBlob(resolve, 'image/jpeg', 0.78);
      });
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (e) {
      return file;
    }
  }

  window.handleSupervisionFileUpload = async function (file, kind) {
    if (!file) return null;
    var lower = (file.name || '').toLowerCase();
    if (kind === 'pdf' && file.type !== 'application/pdf' && !lower.endsWith('.pdf')) {
      alert('يرجى اختيار ملف PDF صالح.');
      return null;
    }
    var isImgMime = (file.type && file.type.startsWith('image/')) || /\.(jpg|jpeg|png|webp|gif|heic|heif)$/.test(lower);
    if (kind === 'image' && !isImgMime) {
      alert('يرجى اختيار صورة صالحة.');
      return null;
    }
    var processed = kind === 'image' ? await compressImageIfNeeded(file) : file;
    if (window.FirebaseService && typeof window.FirebaseService.uploadSupervisionAttachment === 'function') {
      return await window.FirebaseService.uploadSupervisionAttachment(processed, kind);
    }
    var url = await new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(processed);
    });
    return { name: processed.name, kind: kind, size: processed.size, url: url };
  };

  document.addEventListener('DOMContentLoaded', function () {
    const pdfInput = document.getElementById('supervisionPdfInput');
    const imgInput = document.getElementById('supervisionImageInput');
    if (pdfInput) {
      pdfInput.addEventListener('change', async function (e) {
        const file = e.target.files && e.target.files[0];
        if (file) await window.handleSupervisionFileUpload(file, 'pdf');
        e.target.value = '';
      });
    }
    if (imgInput) {
      imgInput.addEventListener('change', async function (e) {
        const file = e.target.files && e.target.files[0];
        if (file) await window.handleSupervisionFileUpload(file, 'image');
        e.target.value = '';
      });
    }
  });
})();


  // === رسالة عامة من الأدمن الرئيسي (المالك) عند فتح التطبيق ===
  window.ownerBroadcastState = window.ownerBroadcastState || { loaded: false, data: null };

  window.saveOwnerBroadcast = async function (payload) {
    var title = (payload && payload.title ? String(payload.title) : "رسالة من إدارة المكتبة").trim();
    var message = (payload && payload.message ? String(payload.message) : "").trim();
    var active = payload && payload.active !== undefined ? Boolean(payload.active) : true;
    var broadcastId = "bc_" + Date.now();
    var docData = {
      id: broadcastId,
      title: title || "رسالة من إدارة المكتبة",
      message: message,
      active: active && Boolean(message),
      updatedAt: new Date().toISOString()
    };
    try {
      if (window.firebase && firebase.firestore && window.db) {
        await window.db.collection("app_config").doc("broadcast").set(docData, { merge: true });
      }
    } catch (e) {
      console.warn("Firestore broadcast save fallback:", e);
    }
    try {
      localStorage.setItem("owner_broadcast_doc_v1", JSON.stringify(docData));
      localStorage.removeItem("owner_broadcast_dismissed_id");
    } catch (e) {}
    return docData;
  };

  window.showOwnerBroadcastModal = function (docData) {
    if (!docData || !docData.active || !docData.message) return;
    if (document.getElementById("owner-broadcast-modal")) return;
    var overlay = document.createElement("div");
    overlay.id = "owner-broadcast-modal";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.72);display:flex;align-items:center;justify-content:center;padding:18px;";
    overlay.innerHTML =
      '<div style="width:100%;max-width:440px;background:#0f1d24;color:#f4f7f8;border:1px solid rgba(212,175,55,0.45);border-radius:18px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,0.5);text-align:right;direction:rtl;">' +
        '<div style="font-size:1.05rem;font-weight:700;color:#e6c86e;margin-bottom:10px;">📢 ' + escapeHtml(docData.title || "رسالة من إدارة المكتبة") + '</div>' +
        '<div style="font-size:0.95rem;line-height:1.7;white-space:pre-wrap;margin-bottom:18px;color:#e8eef0;">' + escapeHtml(docData.message) + '</div>' +
        '<button type="button" id="owner-broadcast-ok-btn" class="btn btn-gold" style="width:100%;padding:11px;border-radius:12px;font-weight:700;">تم الاطلاع</button>' +
      '</div>';
    document.body.appendChild(overlay);
    document.getElementById("owner-broadcast-ok-btn").addEventListener("click", function () {
      try {
        localStorage.setItem("owner_broadcast_dismissed_id", String(docData.id || docData.updatedAt || "v1"));
      } catch (e) {}
      overlay.remove();
    });
  };

  async function checkOwnerBroadcastOnLaunch() {
    var docData = null;
    try {
      if (window.firebase && firebase.firestore && window.db) {
        var snap = await window.db.collection("app_config").doc("broadcast").get();
        if (snap && snap.exists) docData = snap.data();
      }
    } catch (e) {}
    if (!docData) {
      try {
        var raw = localStorage.getItem("owner_broadcast_doc_v1");
        if (raw) docData = JSON.parse(raw);
      } catch (e) {}
    }
    if (!docData || !docData.active || !docData.message) return;
    var currentId = String(docData.id || docData.updatedAt || "v1");
    var dismissed = "";
    try { dismissed = localStorage.getItem("owner_broadcast_dismissed_id") || ""; } catch (e) {}
    if (dismissed === currentId) return;
    window.showOwnerBroadcastModal(docData);
  }

  // إزالة أزرار إرسال PDF/صورة الخارجية من محفوظاتي والأدمن وإبقاؤها داخل الإشراف فقط
  function enforceSupervisionOnlyUploadBars() {
    var buttons = Array.prototype.slice.call(document.querySelectorAll("button, a"));
    buttons.forEach(function (el) {
      var txt = (el.textContent || "").trim();
      if (txt === "إرسال PDF للإشراف" || txt === "إرسال صورة للإشراف") {
        var insideSupervision = el.closest("#tab-support, #support-view, [data-tab='support'], .support-section, #new-ticket-modal, .modal");
        var insideSavedOrAdmin = el.closest("#tab-saved, #saved-view, #tab-admin, #admin-view, [data-tab='saved'], [data-tab='admin']");
        if (insideSavedOrAdmin || !insideSupervision) {
          var wrap = el.closest(".support-upload-bar, .upload-actions-bar, .quick-upload-bar");
          if (wrap && wrap.querySelectorAll("button").length <= 3) {
            wrap.remove();
          } else {
            el.remove();
          }
        }
      }
    });
  }

  // إضافة قسم رسالة المالك العامة داخل لوحة الأدمن
  function injectOwnerBroadcastAdminCard() {
    var adminContainer = document.querySelector("#tab-admin, #admin-view, [data-section='admin']");
    if (!adminContainer || document.getElementById("owner-broadcast-admin-card")) return;
    var isOwner = false;
    try {
      var u = (typeof state !== "undefined" && state.user) || window.currentUser || null;
      isOwner = Boolean(u && (u.role === "owner" || u.isOwner === true || String(u.email || "").toLowerCase().includes("z92493425")));
    } catch (e) {}
    if (!isOwner) return;

    var card = document.createElement("div");
    card.id = "owner-broadcast-admin-card";
    card.className = "card";
    card.style.cssText = "margin-top:16px;padding:16px;border:1px solid rgba(212,175,55,0.35);border-radius:14px;";
    card.innerHTML =
      '<h3 class="section-title" style="margin-bottom:8px;">📢 رسالة عامة لكل المستخدمين (تظهر عند فتح التطبيق)</h3>' +
      '<input id="owner-bc-title" type="text" placeholder="عنوان الرسالة (مثال: تنويه هام)" style="width:100%;margin-bottom:8px;padding:10px;border-radius:10px;" />' +
      '<textarea id="owner-bc-msg" rows="3" placeholder="اكتب الرسالة التي ستظهر لكل مستخدم أول ما يفتح التطبيق..." style="width:100%;margin-bottom:10px;padding:10px;border-radius:10px;"></textarea>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" id="owner-bc-publish" class="btn btn-gold">نشر للجميع الآن</button>' +
        '<button type="button" id="owner-bc-clear" class="btn btn-ghost">إيقاف الرسالة</button>' +
      '</div>';
    adminContainer.appendChild(card);

    document.getElementById("owner-bc-publish").addEventListener("click", async function () {
      var t = document.getElementById("owner-bc-title").value;
      var m = document.getElementById("owner-bc-msg").value;
      if (!m.trim()) {
        if (typeof showToast === "function") showToast("اكتب نص الرسالة أولاً");
        return;
      }
      await window.saveOwnerBroadcast({ title: t, message: m, active: true });
      if (typeof showToast === "function") showToast("تم نشر الرسالة العامة لجميع المستخدمين");
    });

    document.getElementById("owner-bc-clear").addEventListener("click", async function () {
      await window.saveOwnerBroadcast({ title: "", message: "", active: false });
      if (typeof showToast === "function") showToast("تم إيقاف الرسالة العامة");
    });
  }

  var observer = new MutationObserver(function () {
    enforceSupervisionOnlyUploadBars();
    injectOwnerBroadcastAdminCard();
    document.querySelectorAll("h1, h2, h3, .section-title").forEach(function (el) {
      if (el.textContent && el.textContent.indexOf("السلاسل والسلاسل والدورات") !== -1) {
        el.textContent = el.textContent.replace(/السلاسل والسلاسل والدورات/g, "السلاسل والدورات");
      }
    });
  });

  document.addEventListener("DOMContentLoaded", function () {
    enforceSupervisionOnlyUploadBars();
    injectOwnerBroadcastAdminCard();
    setTimeout(checkOwnerBroadcastOnLaunch, 900);
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  });
