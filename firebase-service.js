/**
 * طبقة البيانات الموحدة: Firebase Cloud Firestore + Auth
 * مع وضع معاينة محلي تلقائي (Demo Mode) إذا لم يُربط Firebase بعد.
 */
(function () {
  "use strict";

  var DEMO_STORAGE_KEY = "dr_haytham_talaat_demo_v1";

  function nowIso() {
    return new Date().toISOString();
  }

  function makeId(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function normalizeEmail(e) {
    return String(e || "").trim().toLowerCase();
  }

  function isOwnerEmail(email) {
    var owner = normalizeEmail(window.APP_CONFIG && window.APP_CONFIG.ownerEmail);
    if (!owner || owner.indexOf("your_owner_email") !== -1) return false;
    return normalizeEmail(email) === owner;
  }

  function mapAuthError(err) {
    var code = (err && err.code) || "";
    switch (code) {
      case "auth/invalid-email":
        return "صيغة البريد الإلكتروني غير صحيحة.";
      case "auth/user-disabled":
        return "تم تعطيل هذا الحساب. يرجى التواصل مع الإشراف.";
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
      case "auth/email-already-in-use":
        return "هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بدلاً من ذلك.";
      case "auth/weak-password":
        return "كلمة المرور ضعيفة. يرجى استخدام 6 أحرف على الأقل.";
      case "auth/too-many-requests":
        return "محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.";
      case "auth/network-request-failed":
        return "تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.";
      default:
        return (err && err.message) ? err.message : "حدث خطأ غير متوقع. حاول مرة أخرى.";
    }
  }

  // Native fetch wrapper (bypasses WebView CORS for GitHub release-version.json)
  var nativeFetchCallbacks = {};
  var fetchSeq = 1;
  window.__onNativeFetch = function (reqId, ok, body) {
    var cb = nativeFetchCallbacks[reqId];
    if (!cb) return;
    delete nativeFetchCallbacks[reqId];
    if (ok) cb.resolve(body);
    else cb.reject(new Error(body || "Native fetch failed"));
  };

  function fetchRemoteText(url) {
    if (window.AndroidBridge && typeof window.AndroidBridge.fetchText === "function") {
      return new Promise(function (resolve, reject) {
        var id = "req_" + (fetchSeq++);
        nativeFetchCallbacks[id] = { resolve: resolve, reject: reject };
        try {
          window.AndroidBridge.fetchText(id, url);
        } catch (e) {
          delete nativeFetchCallbacks[id];
          reject(e);
        }
        setTimeout(function () {
          if (nativeFetchCallbacks[id]) {
            delete nativeFetchCallbacks[id];
            reject(new Error("Timeout"));
          }
        }, 15000);
      });
    }
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    });
  }

  // =========================================================
  // DEMO MODE (LOCAL STORAGE) — يعمل فوراً قبل ربط Firebase
  // =========================================================
  function createDefaultDemoState() {
    var now = nowIso();
    return {
      currentUid: null,
      users: [
        {
          uid: "demo_owner",
          name: "أحمد محمود (مالك تجريبي)",
          email: "admin@demo.local",
          passwordHash: "123456",
          role: "super_admin",
          theme: "dark",
          watchedVideos: { v_demo_1: true },
          favorites: { v_demo_1: true },
          notes: { v_demo_1: "نقطة مهمة: راجع هذا الجزء قبل الامتحان." },
          createdAt: now,
          updatedAt: now
        },
        {
          uid: "demo_user_1",
          name: "طالب تجريبي ١",
          email: "student@demo.local",
          passwordHash: "123456",
          role: "user",
          theme: "dark",
          watchedVideos: {},
          favorites: {},
          notes: {},
          createdAt: now,
          updatedAt: now
        }
      ],
      books: [
        {
          id: "b_demo_1",
          title: "كتاب تجريبي لـ د. هيثم طلعت",
          description: "مثال لكتاب — يمكنك تعديله أو حذفه وإضافة كتب د. هيثم طلعت من لوحة الأدمن مع صورة مصغرة ورابط تحميل مباشر.",
          thumbnailUrl: "",
          downloadUrl: "https://drive.google.com/",
          order: 1,
          createdAt: now,
          updatedAt: now
        }
      ],
      courses: [
        {
          id: "c_demo_1",
          title: "دورة تجريبية — المحاضرات التأسيسية",
          description: "هذا محتوى تجريبي لمعاينة شكل السلاسل والدورات. يمكنك تعديله أو حذفه وإضافة السلاسل والدورات الحقيقية لـ د. هيثم طلعت حفظه الله من لوحة الأدمن.",
          category: "عام",
          coverUrl: "",
          order: 1,
          createdAt: now,
          updatedAt: now
        },
        {
          id: "c_demo_2",
          title: "دورة تجريبية — شروحات ومراجعات",
          description: "مثال لقسم الشروحات المجمعة بروابط خارجية وصور مصغرة تلقائية.",
          category: "مراجعات",
          coverUrl: "",
          order: 2,
          createdAt: now,
          updatedAt: now
        }
      ],
      videos: [
        {
          id: "v_demo_1",
          courseId: "c_demo_1",
          title: "المحاضرة الأولى (رابط تجريبي — عدّله من لوحة الأدمن)",
          description: "مثال لكيفية ظهور الصورة المصغرة والانتقال المباشر للفيديو عند الضغط.",
          url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
          thumbnailUrl: "",
          duration: "10:00",
          order: 1,
          createdAt: now,
          updatedAt: now
        },
        {
          id: "v_demo_2",
          courseId: "c_demo_1",
          title: "المحاضرة الثانية (مثال رابط جوجل درايف)",
          description: "يمكنك إضافة روابط YouTube أو Google Drive أو Telegram مع صورة مصغرة مخصصة أو افتراضية.",
          url: "https://drive.google.com/",
          thumbnailUrl: "",
          duration: "45:00",
          order: 2,
          createdAt: now,
          updatedAt: now
        },
        {
          id: "v_demo_3",
          courseId: "c_demo_2",
          title: "شرح المراجعة (مثال تطبيقي)",
          description: "يُفتح مباشرة في التطبيق أو المتصفح عند الضغط على الصورة المصغرة.",
          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          thumbnailUrl: "",
          duration: "25:00",
          order: 1,
          createdAt: now,
          updatedAt: now
        }
      ],
      tickets: [
        {
          id: "t_demo_1",
          userId: "demo_user_1",
          userName: "طالب تجريبي ١",
          userEmail: "student@demo.local",
          subject: "رسالة تجريبية لصندوق الإشراف",
          status: "open",
          unreadByAdmin: true,
          unreadByUser: false,
          lastMessage: "السلام عليكم، جزاكم الله خيراً على هذا العمل. هل سيتم إضافة الدورة القادمة قريباً؟",
          lastSenderRole: "user",
          createdAt: now,
          updatedAt: now
        }
      ],
      ticketMessages: {
        t_demo_1: [
          {
            id: "m_demo_1",
            text: "السلام عليكم، جزاكم الله خيراً على هذا العمل. هل سيتم إضافة الدورة القادمة قريباً؟",
            senderId: "demo_user_1",
            senderName: "طالب تجريبي ١",
            senderEmail: "student@demo.local",
            senderRole: "user",
            createdAt: now
          }
        ]
      },
      appConfig: {
        latestVersionCode: 1,
        latestVersionName: "1.0.0",
        apkUrl: "",
        releaseNotes: "الإصدار الأول من دكتور هيثم طلعت.",
        forceUpdate: false,
        githubVersionJsonUrl: (window.APP_CONFIG && window.APP_CONFIG.defaultUpdateJsonUrl) || "",
        updatedAt: now
      }
    };
  }

  function createDemoService() {
    var state;
    try {
      var raw = localStorage.getItem(DEMO_STORAGE_KEY);
      state = raw ? JSON.parse(raw) : createDefaultDemoState();
    } catch (e) {
      state = createDefaultDemoState();
    }

    var listeners = {
      auth: [],
      courses: [],
      videos: [],
      books: [],
      users: [],
      tickets: [],
      messages: {},
      appConfig: []
    };

    function persist() {
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
      } catch (e) {}
    }

    function clone(x) {
      return JSON.parse(JSON.stringify(x));
    }

    function emit(list, val) {
      list.slice().forEach(function (fn) {
        try { fn(clone(val)); } catch (e) {}
      });
    }

    function getUserById(uid) {
      return state.users.find(function (u) { return u.uid === uid; }) || null;
    }

    function emitAuth() {
      var u = state.currentUid ? getUserById(state.currentUid) : null;
      emit(listeners.auth, u ? Object.assign({}, u, { passwordHash: undefined }) : null);
    }

    function emitCourses() {
      var sorted = state.courses.slice().sort(function (a, b) {
        return (Number(a.order) || 999) - (Number(b.order) || 999);
      });
      emit(listeners.courses, sorted);
    }

    function emitBooks() {
      var sorted = (state.books || []).slice().sort(function (a, b) {
        return (Number(a.order) || 999) - (Number(b.order) || 999);
      });
      emit(listeners.books, sorted);
    }

    function emitVideos() {
      var sorted = state.videos.slice().sort(function (a, b) {
        return (Number(a.order) || 999) - (Number(b.order) || 999);
      });
      emit(listeners.videos, sorted);
    }

    function emitUsers() {
      var safe = state.users.map(function (u) {
        var copy = Object.assign({}, u);
        delete copy.passwordHash;
        return copy;
      });
      emit(listeners.users, safe);
    }

    function emitTickets() {
      var sorted = state.tickets.slice().sort(function (a, b) {
        return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
      });
      emit(listeners.tickets, sorted);
    }

    function emitMessages(ticketId) {
      var arr = (state.ticketMessages[ticketId] || []).slice().sort(function (a, b) {
        return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
      });
      var list = listeners.messages[ticketId] || [];
      emit(list, arr);
    }

    return {
      mode: "demo",
      fetchRemoteText: fetchRemoteText,

      init: function (onAuthUser) {
        listeners.auth.push(onAuthUser);
        setTimeout(emitAuth, 30);
      },

      signInDemoOwner: function () {
        state.currentUid = "demo_owner";
        persist();
        emitAuth();
        return Promise.resolve();
      },

      signIn: function (email, password) {
        var e = normalizeEmail(email);
        var u = state.users.find(function (x) { return normalizeEmail(x.email) === e; });
        if (!u || u.passwordHash !== password) {
          return Promise.reject(new Error("بيانات الدخول غير صحيحة (في الوضع التجريبي استخدم admin@demo.local / 123456)."));
        }
        state.currentUid = u.uid;
        persist();
        emitAuth();
        return Promise.resolve();
      },

      signUp: function (name, email, password) {
        var e = normalizeEmail(email);
        if (state.users.some(function (x) { return normalizeEmail(x.email) === e; })) {
          return Promise.reject(new Error("هذا البريد الإلكتروني مسجل بالفعل."));
        }
        if (!password || password.length < 6) {
          return Promise.reject(new Error("كلمة المرور يجب أن تكون 6 أحرف على الأقل."));
        }
        var now = nowIso();
        var user = {
          uid: makeId("u"),
          name: name.trim(),
          email: e,
          passwordHash: password,
          role: isOwnerEmail(e) ? "super_admin" : "user",
          theme: "dark",
          watchedVideos: {},
          favorites: {},
          notes: {},
          createdAt: now,
          updatedAt: now
        };
        state.users.push(user);
        state.currentUid = user.uid;
        persist();
        emitUsers();
        emitAuth();
        return Promise.resolve();
      },

      resetPassword: function () {
        return Promise.resolve("في الوضع التجريبي لا يتم إرسال بريد فعلي. بعد ربط Firebase ستصل رسالة إعادة التعيين مباشرة لإيميلك.");
      },

      signOut: function () {
        state.currentUid = null;
        persist();
        emitAuth();
        return Promise.resolve();
      },

      updateProfileData: function (uid, patch) {
        var u = getUserById(uid);
        if (!u) return Promise.reject(new Error("المستخدم غير موجود."));
        Object.keys(patch).forEach(function (k) {
          if (k === "role") return;
          u[k] = patch[k];
        });
        u.updatedAt = nowIso();
        persist();
        emitAuth();
        emitUsers();
        return Promise.resolve();
      },

      subscribeCourses: function (cb) {
        listeners.courses.push(cb);
        emitCourses();
        return function () {
          listeners.courses = listeners.courses.filter(function (f) { return f !== cb; });
        };
      },

      subscribeVideos: function (cb) {
        listeners.videos.push(cb);
        emitVideos();
        return function () {
          listeners.videos = listeners.videos.filter(function (f) { return f !== cb; });
        };
      },

      saveCourse: function (course) {
        var now = nowIso();
        if (course.id) {
          var idx = state.courses.findIndex(function (c) { return c.id === course.id; });
          if (idx >= 0) {
            state.courses[idx] = Object.assign({}, state.courses[idx], course, { updatedAt: now });
          }
        } else {
          state.courses.push(Object.assign({}, course, {
            id: makeId("c"),
            createdAt: now,
            updatedAt: now
          }));
        }
        persist();
        emitCourses();
        return Promise.resolve();
      },

      deleteCourse: function (courseId) {
        state.courses = state.courses.filter(function (c) { return c.id !== courseId; });
        state.videos = state.videos.filter(function (v) { return v.courseId !== courseId; });
        persist();
        emitCourses();
        emitVideos();
        return Promise.resolve();
      },

      saveVideo: function (video) {
        var now = nowIso();
        if (video.id) {
          var idx = state.videos.findIndex(function (v) { return v.id === video.id; });
          if (idx >= 0) {
            state.videos[idx] = Object.assign({}, state.videos[idx], video, { updatedAt: now });
          }
        } else {
          state.videos.push(Object.assign({}, video, {
            id: makeId("v"),
            createdAt: now,
            updatedAt: now
          }));
        }
        persist();
        emitVideos();
        return Promise.resolve();
      },

      deleteVideo: function (videoId) {
        state.videos = state.videos.filter(function (v) { return v.id !== videoId; });
        persist();
        emitVideos();
        return Promise.resolve();
      },

      subscribeBooks: function (cb) {
        listeners.books.push(cb);
        emitBooks();
        return function () {
          listeners.books = listeners.books.filter(function (f) { return f !== cb; });
        };
      },

      saveBook: function (book) {
        var now = nowIso();
        if (!state.books) state.books = [];
        if (book.id) {
          var idx = state.books.findIndex(function (b) { return b.id === book.id; });
          if (idx >= 0) {
            state.books[idx] = Object.assign({}, state.books[idx], book, { updatedAt: now });
          }
        } else {
          state.books.push(Object.assign({}, book, {
            id: makeId("b"),
            createdAt: now,
            updatedAt: now
          }));
        }
        persist();
        emitBooks();
        return Promise.resolve();
      },

      deleteBook: function (bookId) {
        state.books = (state.books || []).filter(function (b) { return b.id !== bookId; });
        persist();
        emitBooks();
        return Promise.resolve();
      },

      subscribeUsers: function (cb) {
        listeners.users.push(cb);
        emitUsers();
        return function () {
          listeners.users = listeners.users.filter(function (f) { return f !== cb; });
        };
      },

      setUserRole: function (uid, role) {
        var u = getUserById(uid);
        if (!u) return Promise.reject(new Error("المستخدم غير موجود."));
        if (u.role === "super_admin") return Promise.reject(new Error("لا يمكن تغيير صلاحية مالك التطبيق."));
        u.role = role;
        u.updatedAt = nowIso();
        persist();
        emitUsers();
        if (state.currentUid === uid) emitAuth();
        return Promise.resolve();
      },

      subscribeTickets: function (user, isAdmin, cb) {
        var wrapper = function (all) {
          var filtered = isAdmin ? all : all.filter(function (t) { return t.userId === user.uid; });
          cb(filtered);
        };
        listeners.tickets.push(wrapper);
        wrapper(state.tickets.slice().sort(function (a, b) {
          return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
        }));
        return function () {
          listeners.tickets = listeners.tickets.filter(function (f) { return f !== wrapper; });
        };
      },

      subscribeTicketMessages: function (ticketId, cb) {
        if (!listeners.messages[ticketId]) listeners.messages[ticketId] = [];
        listeners.messages[ticketId].push(cb);
        emitMessages(ticketId);
        return function () {
          listeners.messages[ticketId] = (listeners.messages[ticketId] || []).filter(function (f) { return f !== cb; });
        };
      },

      createTicket: function (user, subject, messageText, attachments) {
        var now = nowIso();
        var tid = makeId("t");
        state.tickets.push({
          id: tid,
          userId: user.uid,
          userName: user.name || "مستخدم",
          userEmail: user.email || "",
          subject: subject.trim(),
          status: "open",
          unreadByAdmin: true,
          unreadByUser: false,
          lastMessage: messageText.trim(),
          lastSenderRole: user.role || "user",
          createdAt: now,
          updatedAt: now
        });
        state.ticketMessages[tid] = [{
          id: makeId("m"),
          text: messageText.trim(),
          senderId: user.uid,
          senderName: user.name || "مستخدم",
          senderEmail: user.email || "",
          senderRole: user.role || "user",
          createdAt: now
        }];
        persist();
        emitTickets();
        emitMessages(tid);
        return Promise.resolve(tid);
      },
        sendTicketMessage: function (ticketId, user, text, isAdminReply, attachments) {
        var now = nowIso();
        var ticket = state.tickets.find(function (t) { return t.id === ticketId; });
        if (!ticket) return Promise.reject(new Error("المحادثة غير موجودة."));
        if (!state.ticketMessages[ticketId]) state.ticketMessages[ticketId] = [];
        state.ticketMessages[ticketId].push({
          id: makeId("m"),
          text: text.trim(),
          senderId: user.uid,
          senderName: user.name || (isAdminReply ? "الإشراف" : "مستخدم"),
          senderEmail: user.email || "",
          senderRole: isAdminReply ? (user.role || "admin") : "user",
          createdAt: now
        });
        ticket.lastMessage = text.trim();
        ticket.lastSenderRole = isAdminReply ? "admin" : "user";
        ticket.updatedAt = now;
        if (isAdminReply) {
          ticket.status = "answered";
          ticket.unreadByUser = true;
          ticket.unreadByAdmin = false;
        } else {
          ticket.status = "open";
          ticket.unreadByAdmin = true;
          ticket.unreadByUser = false;
        }
        persist();
        emitMessages(ticketId);
        emitTickets();
        return Promise.resolve();
      },

      updateTicketStatus: function (ticketId, status) {
        var ticket = state.tickets.find(function (t) { return t.id === ticketId; });
        if (!ticket) return Promise.resolve();
        ticket.status = status;
        ticket.updatedAt = nowIso();
        persist();
        emitTickets();
        return Promise.resolve();
      },

      markTicketRead: function (ticketId, isAdminView) {
        var ticket = state.tickets.find(function (t) { return t.id === ticketId; });
        if (!ticket) return Promise.resolve();
        var changed = false;
        if (isAdminView && ticket.unreadByAdmin) { ticket.unreadByAdmin = false; changed = true; }
        if (!isAdminView && ticket.unreadByUser) { ticket.unreadByUser = false; changed = true; }
        if (changed) {
          persist();
          emitTickets();
        }
        return Promise.resolve();
      },

      subscribeAppUpdateConfig: function (cb) {
        listeners.appConfig.push(cb);
        emit(listeners.appConfig, state.appConfig);
        return function () {
          listeners.appConfig = listeners.appConfig.filter(function (f) { return f !== cb; });
        };
      },

      saveAppUpdateConfig: function (cfg) {
        state.appConfig = Object.assign({}, state.appConfig, cfg, { updatedAt: nowIso() });
        persist();
        emit(listeners.appConfig, state.appConfig);
        return Promise.resolve();
      }
    };
  }

  // =========================================================
  // REAL FIREBASE MODE (Auth + Cloud Firestore)
  // =========================================================
  function createFirebaseService() {
    if (!firebase.apps.length) {
      firebase.initializeApp(window.APP_CONFIG.firebase);
    }
    var auth = firebase.auth();
    var db = firebase.firestore();
    try {
      db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
    } catch (e) {}

    var unsubUserDoc = null;

    function buildUserProfile(fbUser, docData) {
      var data = docData || {};
      var email = fbUser.email || data.email || "";
      var role = data.role || "user";
      if (isOwnerEmail(email)) {
        role = "super_admin";
      }
      return {
        uid: fbUser.uid,
        name: data.name || fbUser.displayName || email.split("@")[0] || "مستخدم",
        email: email,
        role: role,
        theme: data.theme || "dark",
        watchedVideos: data.watchedVideos || {},
        favorites: data.favorites || {},
        notes: data.notes || {},
        createdAt: data.createdAt || nowIso(),
        updatedAt: data.updatedAt || nowIso()
      };
    }

    function ensureUserDoc(fbUser, fallbackName) {
      var ref = db.collection("users").doc(fbUser.uid);
      return ref.get().then(function (snap) {
        var isOwner = isOwnerEmail(fbUser.email);
        if (!snap.exists) {
          var payload = {
            uid: fbUser.uid,
            name: fallbackName || fbUser.displayName || (fbUser.email || "").split("@")[0] || "مستخدم",
            email: normalizeEmail(fbUser.email),
            role: isOwner ? "super_admin" : "user",
            theme: "dark",
            watchedVideos: {},
            favorites: {},
            notes: {},
            createdAt: nowIso(),
            updatedAt: nowIso()
          };
          return ref.set(payload).then(function () { return payload; });
        } else {
          var d = snap.data() || {};
          if (isOwner && d.role !== "super_admin") {
            return ref.update({ role: "super_admin", updatedAt: nowIso() }).then(function () {
              return Object.assign({}, d, { role: "super_admin" });
            });
          }
          return d;
        }
      });
    }

    return {
      mode: "firebase",
      fetchRemoteText: fetchRemoteText,

      init: function (onAuthUser) {
        auth.onAuthStateChanged(function (fbUser) {
          if (unsubUserDoc) { unsubUserDoc(); unsubUserDoc = null; }
          if (!fbUser) {
            onAuthUser(null);
            return;
          }
          ensureUserDoc(fbUser).catch(function () {}).finally(function () {
            unsubUserDoc = db.collection("users").doc(fbUser.uid).onSnapshot(function (snap) {
              onAuthUser(buildUserProfile(fbUser, snap.exists ? snap.data() : {}));
            }, function () {
              onAuthUser(buildUserProfile(fbUser, {}));
            });
          });
        });
      },

      signIn: function (email, password) {
        return auth.signInWithEmailAndPassword(String(email).trim(), password)
          .catch(function (e) { throw new Error(mapAuthError(e)); });
      },

      signUp: function (name, email, password) {
        var cleanName = String(name || "").trim();
        var cleanEmail = String(email || "").trim();
        return auth.createUserWithEmailAndPassword(cleanEmail, password)
          .then(function (cred) {
            var fbUser = cred.user;
            return fbUser.updateProfile({ displayName: cleanName }).catch(function () {})
              .then(function () { return ensureUserDoc(fbUser, cleanName); });
          })
          .catch(function (e) { throw new Error(mapAuthError(e)); });
      },

      resetPassword: function (email) {
        return auth.sendPasswordResetEmail(String(email || "").trim())
          .then(function () {
            return "تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني. راجع الوارد والرسائل غير المرغوب فيها.";
          })
          .catch(function (e) { throw new Error(mapAuthError(e)); });
      },

      signOut: function () {
        return auth.signOut();
      },

      updateProfileData: function (uid, patch) {
        var safePatch = Object.assign({}, patch, { updatedAt: nowIso() });
        delete safePatch.role;
        return db.collection("users").doc(uid).set(safePatch, { merge: true });
      },

      subscribeCourses: function (cb) {
        return db.collection("courses").onSnapshot(function (snap) {
          var arr = snap.docs.map(function (d) {
            return Object.assign({ id: d.id }, d.data());
          }).sort(function (a, b) {
            return (Number(a.order) || 999) - (Number(b.order) || 999);
          });
          cb(arr);
        }, function (err) {
          console.error("courses error", err);
          cb([]);
        });
      },

      subscribeVideos: function (cb) {
        return db.collection("videos").onSnapshot(function (snap) {
          var arr = snap.docs.map(function (d) {
            return Object.assign({ id: d.id }, d.data());
          }).sort(function (a, b) {
            return (Number(a.order) || 999) - (Number(b.order) || 999);
          });
          cb(arr);
        }, function (err) {
          console.error("videos error", err);
          cb([]);
        });
      },

      saveCourse: function (course) {
        var now = nowIso();
        var data = Object.assign({}, course, { updatedAt: now });
        var id = data.id;
        delete data.id;
        if (id) {
          return db.collection("courses").doc(id).set(data, { merge: true });
        }
        data.createdAt = now;
        return db.collection("courses").add(data);
      },

      deleteCourse: function (courseId) {
        return db.collection("videos").where("courseId", "==", courseId).get()
          .then(function (snap) {
            var batch = db.batch();
            snap.docs.forEach(function (d) { batch.delete(d.ref); });
            batch.delete(db.collection("courses").doc(courseId));
            return batch.commit();
          });
      },

      saveVideo: function (video) {
        var now = nowIso();
        var data = Object.assign({}, video, { updatedAt: now });
        var id = data.id;
        delete data.id;
        if (id) {
          return db.collection("videos").doc(id).set(data, { merge: true });
        }
        data.createdAt = now;
        return db.collection("videos").add(data);
      },

      deleteVideo: function (videoId) {
        return db.collection("videos").doc(videoId).delete();
      },

      subscribeBooks: function (cb) {
        return db.collection("books").onSnapshot(function (snap) {
          var arr = snap.docs.map(function (d) {
            return Object.assign({ id: d.id }, d.data());
          }).sort(function (a, b) {
            return (Number(a.order) || 999) - (Number(b.order) || 999);
          });
          cb(arr);
        }, function (err) {
          console.error("books error", err);
          cb([]);
        });
      },

      saveBook: function (book) {
        var now = nowIso();
        var data = Object.assign({}, book, { updatedAt: now });
        var id = data.id;
        delete data.id;
        if (id) {
          return db.collection("books").doc(id).set(data, { merge: true });
        }
        data.createdAt = now;
        return db.collection("books").add(data);
      },

      deleteBook: function (bookId) {
        return db.collection("books").doc(bookId).delete();
      },

      subscribeUsers: function (cb) {
        return db.collection("users").onSnapshot(function (snap) {
          var arr = snap.docs.map(function (d) {
            return Object.assign({ uid: d.id }, d.data());
          }).sort(function (a, b) {
            var rank = { super_admin: 0, admin: 1, user: 2 };
            return (rank[a.role] !== undefined ? rank[a.role] : 3) - (rank[b.role] !== undefined ? rank[b.role] : 3);
          });
          cb(arr);
        }, function (err) {
          console.error("users error", err);
          cb([]);
        });
      },

      setUserRole: function (uid, role) {
        return db.collection("users").doc(uid).update({
          role: role,
          updatedAt: nowIso()
        });
      },

      subscribeTickets: function (user, isAdmin, cb) {
        var q = isAdmin
          ? db.collection("tickets")
          : db.collection("tickets").where("userId", "==", user.uid);
        return q.onSnapshot(function (snap) {
          var arr = snap.docs.map(function (d) {
            return Object.assign({ id: d.id }, d.data());
          }).sort(function (a, b) {
            return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
          });
          cb(arr);
        }, function (err) {
          console.error("tickets error", err);
          cb([]);
        });
      },

      subscribeTicketMessages: function (ticketId, cb) {
        return db.collection("tickets").doc(ticketId).collection("messages")
          .onSnapshot(function (snap) {
            var arr = snap.docs.map(function (d) {
              return Object.assign({ id: d.id }, d.data());
            }).sort(function (a, b) {
              return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
            });
            cb(arr);
          }, function (err) {
            console.error("messages error", err);
            cb([]);
          });
      },

      createTicket: function (user, subject, messageText, attachments) {
        var now = nowIso();
        var cleanSubj = String(subject || "").trim();
        var cleanText = String(messageText || "").trim();
        var ref = db.collection("tickets").doc();
        var batch = db.batch();
        batch.set(ref, {
          userId: user.uid,
          userName: user.name || "مستخدم",
          userEmail: user.email || "",
          subject: cleanSubj,
          status: "open",
          unreadByAdmin: true,
          unreadByUser: false,
          lastMessage: cleanText,
          lastSenderRole: user.role || "user",
          createdAt: now,
          updatedAt: now
        });
        var msgRef = ref.collection("messages").doc();
        batch.set(msgRef, {
          text: cleanText,
          senderId: user.uid,
          senderName: user.name || "مستخدم",
          senderEmail: user.email || "",
          senderRole: user.role || "user",
          createdAt: now
        });
        return batch.commit().then(function () { return ref.id; });
      },
        sendTicketMessage: function (ticketId, user, text, isAdminReply, attachments) {
        var now = nowIso();
        var cleanText = String(text || "").trim();
        var ticketRef = db.collection("tickets").doc(ticketId);
        var msgRef = ticketRef.collection("messages").doc();
        var batch = db.batch();
        batch.set(msgRef, {
          text: cleanText,
          senderId: user.uid,
          senderName: user.name || (isAdminReply ? "الإشراف" : "مستخدم"),
          senderEmail: user.email || "",
          senderRole: isAdminReply ? (user.role || "admin") : "user",
          createdAt: now
        });
        batch.update(ticketRef, isAdminReply ? {
          lastMessage: cleanText,
          lastSenderRole: "admin",
          status: "answered",
          unreadByUser: true,
          unreadByAdmin: false,
          updatedAt: now
        } : {
          lastMessage: cleanText,
          lastSenderRole: "user",
          status: "open",
          unreadByAdmin: true,
          unreadByUser: false,
          updatedAt: now
        });
        return batch.commit();
      },

      updateTicketStatus: function (ticketId, status) {
        return db.collection("tickets").doc(ticketId).update({
          status: status,
          updatedAt: nowIso()
        });
      },

      markTicketRead: function (ticketId, isAdminView) {
        var patch = isAdminView ? { unreadByAdmin: false } : { unreadByUser: false };
        return db.collection("tickets").doc(ticketId).update(patch).catch(function () {});
      },

      subscribeAppUpdateConfig: function (cb) {
        return db.collection("app_config").doc("version").onSnapshot(function (snap) {
          cb(snap.exists ? snap.data() : null);
        }, function () {
          cb(null);
        });
      },

      saveAppUpdateConfig: function (cfg) {
        return db.collection("app_config").doc("version").set(
          Object.assign({}, cfg, { updatedAt: nowIso() }),
          { merge: true }
        );
      }
    };
  }

  window.DataService = (window.isFirebaseConfigured && window.isFirebaseConfigured() && typeof window.firebase !== "undefined")
    ? createFirebaseService()
    : createDemoService();
})();
