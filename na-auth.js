/* ============================================================
   영양아카이브 로그인·승인 게이트 (na-auth.js)
   - 구글 로그인(Firebase aisori) + 이름·학교·교육지원청 + 개인정보 동의
   - 연수용 링크(?join=코드)로 온 선생님: 승인 없이 바로 이용
   - 그 밖의 선생님: 승인 요청 → 관리자 승인 후 이용
   - data-gate="1"  : 이 페이지는 로그인·승인한 선생님만 열람
   - data-frame="1" : 자료실 안쪽 화면(iframe). 단독으로 열리면 잠금, 안에 있으면 기록만
   - 내려받기 기록: 선생님별 문서(na_members/{uid}.dl)에 자료별 횟수·마지막 시각 저장
   ============================================================ */
(function () {
  'use strict';
  var me = document.currentScript;
  var GATE = me && me.dataset.gate === '1';
  var FRAME = me && me.dataset.frame === '1';
  var IN_FRAME = false;
  try { IN_FRAME = window.top !== window; } catch (e) { IN_FRAME = true; }
  if (FRAME) GATE = !IN_FRAME;

  var FB = {
    apiKey: 'AIzaSyBEagv2iP4sSJuDsjBB24A3FHFfAiiS8wA',
    authDomain: 'aisori.firebaseapp.com',
    projectId: 'aisori',
    storageBucket: 'aisori.firebasestorage.app',
    messagingSenderId: '829702954282',
    appId: '1:829702954282:web:7f38d1ca0e591d238d9253'
  };
  var ADMINS = ['thfl4811@gmail.com','isy0407@goedu.kr','yst2345@yesol.es.kr','jihyunyang2836@gmail.com'];
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var BASE = location.pathname.replace(/[^/]*$/, '');

  /* ---------- 개인 체크 기록을 계정에 저장 (본인만) ---------- */
  var SYNC_KEYS = ['na-annual', 'na-chk', 'gubsik-done', 'na-calhide'];
  var syncQ = {}, syncTm = null, syncReady = false, syncApplying = false;
  try {
    var _set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      _set.apply(this, arguments);
      try {
        if (this === window.localStorage && !syncApplying && syncReady && SYNC_KEYS.indexOf(k) > -1) {
          _set.call(localStorage, 'na_sync_ts', String(Date.now()));
          syncQ[k] = String(v); flushSync();
        }
      } catch (e) {}
    };
  } catch (e) {}
  function flushSync() {
    clearTimeout(syncTm);
    syncTm = setTimeout(function () {
      if (!M || !user || !Object.keys(syncQ).length) return;
      var F = M.F, d = { updatedAt: Date.now(), data: {} };
      Object.keys(syncQ).forEach(function (k) { d.data[k] = syncQ[k]; }); syncQ = {};
      F.setDoc(F.doc(db, 'na_prefs/' + user.uid), d, { merge: true }).catch(function () {});
    }, 1200);
  }
  function startSync() {
    if (!M || !user || syncReady) return;
    var switched = false;
    try {
      var ou = localStorage.getItem('na_sync_uid');
      if (ou && ou !== user.uid) { syncApplying = true; SYNC_KEYS.forEach(function (k) { if (localStorage.getItem(k) != null) switched = true; localStorage.removeItem(k); }); localStorage.removeItem('na_sync_ts'); syncApplying = false; }
      localStorage.setItem('na_sync_uid', user.uid);
    } catch (e) {}
    M.F.getDoc(M.F.doc(db, 'na_prefs/' + user.uid)).then(function (s) {
      var r = s.exists() ? s.data() : null, lt = +(localStorage.getItem('na_sync_ts') || 0), changed = switched;
      if (r && r.data && (r.updatedAt || 0) > lt) {
        syncApplying = true;
        Object.keys(r.data).forEach(function (k) { if (SYNC_KEYS.indexOf(k) > -1 && localStorage.getItem(k) !== r.data[k]) { localStorage.setItem(k, r.data[k]); changed = true; } });
        localStorage.setItem('na_sync_ts', String(r.updatedAt));
        syncApplying = false;
      } else if (!r || (lt && (r.updatedAt || 0) < lt)) {
        SYNC_KEYS.forEach(function (k) { var v = localStorage.getItem(k); if (v != null) syncQ[k] = v; });
      }
      syncReady = true;
      if (Object.keys(syncQ).length) flushSync();
      if (changed && !IN_FRAME) {
        var fk = 'na_sync_reload_' + user.uid;
        try { if (!sessionStorage.getItem(fk)) { sessionStorage.setItem(fk, '1'); location.reload(); } } catch (e) {}
      }
    }).catch(function () { syncReady = true; });
  }

  /* ---------- 연수 코드 보관 ---------- */
  try {
    var jq = new URLSearchParams(location.search).get('join');
    if (jq) localStorage.setItem('na_join', jq.trim());
  } catch (e) {}
  function joinCode() { try { return localStorage.getItem('na_join') || ''; } catch (e) { return ''; } }
  function clearJoin() { try { localStorage.removeItem('na_join'); } catch (e) {} }

  /* ---------- 공통 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var OFFICES = ['가평','고양','광명','광주하남','구리남양주','군포의왕','김포','동두천양주','부천','성남','수원','시흥','안산','안성','안양과천','양평','여주','연천','용인','의정부','이천','파주','평택','포천','화성오산'].map(function (x) { return x + '교육지원청'; }).concat(['경기도교육청(본청·직속기관)', '타 시·도']);

  /* ---------- 스타일 ---------- */
  var css = document.createElement('style');
  css.textContent =
    'html.na-locked,html.na-locked body{overflow:hidden!important}' +
    '#na-gate{position:fixed;inset:0;z-index:2147483000;background:#f6f2ea;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;color:#1d232b}' +
    '#na-gate .ng-card{width:100%;max-width:460px;background:#fffdf8;border:1px solid #e7e0d3;border-radius:22px;box-shadow:0 24px 60px -28px rgba(40,30,10,.35);padding:30px 28px;margin:auto}' +
    '#na-gate .ng-brand{display:flex;align-items:center;gap:10px;margin-bottom:18px}' +
    '#na-gate .ng-brand b{font-weight:800;font-size:15px;letter-spacing:.02em}#na-gate .ng-brand small{display:block;color:#5b6470;font-size:12.5px;font-weight:500}' +
    '#na-gate h1{font-size:22px;margin:0 0 8px;line-height:1.35}#na-gate p{margin:0 0 16px;color:#5b6470;line-height:1.65;font-size:15px}' +
    '#na-gate .ng-lock{font-size:38px;margin-bottom:6px}' +
    '#na-gate .ng-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;border:1px solid #d9d2c3;background:#fff;border-radius:14px;padding:13px 14px;font:700 15.5px inherit;color:#1d232b;cursor:pointer}' +
    '#na-gate .ng-btn:hover{background:#f7f4ee}#na-gate .ng-btn.pri{background:#1d232b;border-color:#1d232b;color:#fff}#na-gate .ng-btn:disabled{opacity:.55;cursor:wait}' +
    '#na-gate .ng-link{display:block;text-align:center;margin-top:14px;color:#5b6470;font-size:14px;text-decoration:underline;cursor:pointer;background:none;border:0;width:100%;font-family:inherit}' +
    '#na-gate label{display:block;font-weight:700;font-size:14px;margin:12px 0 6px}' +
    '#na-gate input[type=text]{width:100%;box-sizing:border-box;border:1px solid #d9d2c3;border-radius:11px;padding:11px 12px;font:15px inherit;background:#fff;color:#1d232b}' +
    '#na-gate .ng-consent{margin-top:16px;border:1px solid #e7e0d3;border-radius:12px;background:#faf7f0;padding:12px 14px;font-size:13.5px;line-height:1.6;color:#3d444f}' +
    '#na-gate .ng-consent b{display:block;margin-bottom:4px;color:#1d232b}#na-gate .ng-consent ul{margin:4px 0 8px;padding-left:18px}' +
    '#na-gate .ng-agree{display:flex;align-items:flex-start;gap:8px;margin-top:10px;font-weight:700;font-size:14.5px;cursor:pointer}#na-gate .ng-agree input{margin-top:4px;width:18px;height:18px}' +
    '#na-gate .ng-msg{color:#c0453a;font-size:14px;min-height:20px;margin:10px 0 4px}' +
    '#na-gate .ng-info{background:#f3f0e8;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.7;margin-bottom:14px}' +
    '#na-gate .ng-badge{display:inline-block;background:#e8f3ec;color:#2e7d55;border-radius:999px;padding:3px 10px;font-size:13px;font-weight:700;margin-bottom:10px}' +
    '.na-user{display:flex;align-items:center;gap:8px;flex:none;font-size:14px;font-weight:700;white-space:nowrap}' +
    '.na-user .na-hi{color:inherit}.na-user button,.na-user a{border:1px solid var(--sn-line,#e7e0d3);background:transparent;color:var(--sn-mute,#5b6470);border-radius:999px;padding:6px 12px;font:700 13px inherit;cursor:pointer;text-decoration:none}' +
    '.na-user .na-login{background:var(--sn-on-bg,#1d232b);color:var(--sn-on-fg,#fff);border-color:transparent;padding:8px 16px;font-size:14px}' +
    '@media (max-width:860px){.na-user{order:2;margin-left:auto}.na-user .na-hi{max-width:46vw;overflow:hidden;text-overflow:ellipsis}}';
  (document.head || document.documentElement).appendChild(css);

  /* ---------- 잠금 화면 ---------- */
  var LOGO = '<svg width="40" height="29" viewBox="0 0 44 32" aria-hidden="true"><rect x="1" y="1" width="42" height="30" rx="7" fill="#e6e9ec" stroke="#8a929a"/><g fill="#cfd4d9" stroke="#8a929a" stroke-width=".8"><rect x="5" y="4.5" width="10" height="8" rx="2.5"/><rect x="17" y="4.5" width="10" height="8" rx="2.5"/><rect x="29" y="4.5" width="10" height="8" rx="2.5"/><rect x="5" y="15" width="16" height="12.5" rx="3"/><rect x="23" y="15" width="16" height="12.5" rx="3"/></g><circle cx="10" cy="8.5" r="2.2" fill="#f2a24a"/><circle cx="22" cy="8.5" r="2.2" fill="#4d7fe8"/><circle cx="34" cy="8.5" r="2.2" fill="#4fae6a"/></svg>';
  var GLOGO = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  var gateOpen = false;
  function gateEl() {
    var g = document.getElementById('na-gate');
    if (!g) { g = document.createElement('div'); g.id = 'na-gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); document.body.appendChild(g); }
    return g;
  }
  function card(inner) {
    return '<div class="ng-card"><div class="ng-brand">' + LOGO + '<div><b>NUTRITION ARCHIVE</b><small>영양아카이브</small></div></div>' + inner + '</div>';
  }
  function showGate(html) {
    if (!GATE) return;
    if (html.indexOf('확인하고 있어요') < 0 && html.indexOf('접속이 몰리고') < 0 && html.indexOf('불러오지 못했어요') < 0) setOk(false);
    gateOpen = true;
    document.documentElement.classList.add('na-locked');
    var run = function () { gateEl().innerHTML = card(html); };
    if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
  }
  function hideGate() {
    gateOpen = false;
    document.documentElement.classList.remove('na-locked');
    var g = document.getElementById('na-gate'); if (g) g.remove();
  }
  var HOME = '<a class="ng-link" href="' + BASE + 'index.html">첫 화면으로 돌아가기</a>';
  var OK = false; try { OK = localStorage.getItem('na_ok') === '1'; } catch (e) {}
  function setOk(v) { try { v ? localStorage.setItem('na_ok', '1') : localStorage.removeItem('na_ok'); } catch (e) {} }
  // 이미 승인된 적 있는 기기는 확인 화면 없이 바로 보여주고, 뒤에서 확인만 한다
  // 처음 기기: 빈 바탕만 먼저 덮고, 1.5초 넘게 걸릴 때만 '확인 중' 카드를 보여준다
  if (GATE && !OK) {
    document.documentElement.classList.add('na-locked');
    var cover = function () { if (!document.getElementById('na-gate')) { var g = gateEl(); g.innerHTML = ''; gateOpen = true; } };
    if (document.body) cover(); else document.addEventListener('DOMContentLoaded', cover);
    setTimeout(function () { var g = document.getElementById('na-gate'); if (g && !g.innerHTML) showGate('<p style="text-align:center;margin:20px 0">로그인 정보를 확인하고 있어요…</p>'); }, 1500);
  }

  /* ---------- 상단 메뉴 로그인 버튼 ---------- */
  var navBox = null;
  function navSlot(cb) {
    var tries = 0;
    (function look() {
      var nav = document.querySelector('#siteNav .sn-in');
      if (nav) {
        if (!navBox) { navBox = document.createElement('div'); navBox.className = 'na-user'; nav.appendChild(navBox); }
        cb(navBox); return;
      }
      if (++tries < 40) setTimeout(look, 100);
    })();
  }

  /* ---------- Firebase ---------- */
  var M = null, auth, db, user = null, member = null, isAdmin = false;
  function loadSdk() {
    var attempt = 0;
    return new Promise(function (ok, no) {
      (function go() {
        Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')])
          .then(ok).catch(function (e) { if (++attempt < 3) setTimeout(go, 1200 * attempt); else no(e); });
      })();
    });
  }

  loadSdk().then(function (mods) {
    var A = mods[1], F = mods[2];
    M = { A: A, F: F };
    var app = mods[0].initializeApp(FB);
    auth = A.getAuth(app); db = F.getFirestore(app);
    A.getRedirectResult(auth).catch(function () {});
    A.onAuthStateChanged(auth, onUser);
  }).catch(function () {
    navSlot(function (b) { b.innerHTML = ''; });
    showGate('<div class="ng-lock">⚠️</div><h1>로그인 장치를 불러오지 못했어요</h1><p>인터넷 연결을 확인한 뒤 새로고침해 주세요. 학교망에서 계속 안 되면 휴대폰 데이터로 접속해 보세요.</p><button class="ng-btn" onclick="location.reload()">새로고침</button>' + HOME);
  });

  function login() {
    var p = new M.A.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    return M.A.signInWithPopup(auth, p).catch(function (e) {
      if (String(e.code || '').indexOf('popup') > -1 && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') return M.A.signInWithRedirect(auth, p);
      throw e;
    });
  }
  function logout() { setOk(false); try { syncApplying = true; SYNC_KEYS.concat(['na_sync_ts', 'na_sync_uid']).forEach(function (k) { localStorage.removeItem(k); }); syncApplying = false; } catch (e) {} try { Object.keys(localStorage).filter(function (k) { return k.indexOf('insp2026:') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} return M.A.signOut(auth).then(function () { location.reload(); }); }
  window.NA_AUTH = { login: function () { return login(); }, logout: function () { return logout(); }, get user() { return user; }, get member() { return member; }, get isAdmin() { return isAdmin; },
    saveNeis: function (v) {
      if (!M || !user || !member || member.frame) return;
      var F = M.F; member.neis = v || null;
      F.updateDoc(F.doc(db, 'na_members/' + user.uid), { neis: v || null }).catch(function () {});
    },
    inspLoad: function () {
      if (!M || !user) return Promise.resolve(null);
      return M.F.getDoc(M.F.doc(db, 'na_insp/' + user.uid)).then(function (s) { return s.exists() ? s.data() : null; }).catch(function () { return null; });
    },
    inspSave: (function () {
      var q = {}, tm = null;
      return function (k, v) {
        if (!M || !user) return;
        q[k] = v; clearTimeout(tm);
        tm = setTimeout(function () {
          var F = M.F, upd = { updatedAt: Date.now() };
          Object.keys(q).forEach(function (kk) { upd['data.' + kk] = q[kk]; }); q = {};
          F.updateDoc(F.doc(db, 'na_insp/' + user.uid), upd).catch(function () {
            var d = { updatedAt: upd.updatedAt, data: {} };
            Object.keys(upd).forEach(function (kk) { if (kk.indexOf('data.') === 0) d.data[kk.slice(5)] = upd[kk]; });
            return F.setDoc(F.doc(db, 'na_insp/' + user.uid), d, { merge: true });
          }).catch(function () {});
        }, 1200);
      };
    })(),
    getAnswers: (function () { var P = null; return function () {
      if (P) return P; if (!M || !user) return Promise.resolve([]);
      var F = M.F; P = F.getDocs(F.collection(db, 'na_answers')).then(function (r) { return r.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; }); }).catch(function () { P = null; return []; });
      return P; }; })(),
    badQ: function (q) {
      if (!M || !user) return;
      q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 100); if (q.length < 2) return;
      var norm = q.toLowerCase().replace(/[\s?!.,~'"“”‘’()]/g, ''), F = M.F;
      F.setDoc(F.doc(db, 'na_questions/' + hash(norm)), { q: q, miss: F.increment(1), last: F.serverTimestamp() }, { merge: true }).catch(function () {});
    },
    logQ: function (q, found) {
      if (!M || !user) return;
      q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 100); if (q.length < 2) return;
      var norm = q.toLowerCase().replace(/[\s?!.,~'"“”‘’()]/g, ''), F = M.F;
      F.setDoc(F.doc(db, 'na_questions/' + hash(norm)), { q: q, n: F.increment(1), miss: F.increment(found ? 0 : 1), last: F.serverTimestamp() }, { merge: true }).catch(function () {});
    } };

  function renderNav() {
    navSlot(function (b) {
      if (!user) {
        b.innerHTML = '<button type="button" class="na-login">로그인</button>';
        b.querySelector('button').onclick = function () { login().catch(function () {}); };
        return;
      }
      if (member || isAdmin) {
        var nm = (member && member.name) || user.displayName || '';
        b.innerHTML = '<span class="na-hi">' + esc(nm) + ' 선생님 반갑습니다!</span>' + (isAdmin ? '<a href="' + BASE + 'admin.html">관리자</a>' : '') + '<button type="button">로그아웃</button>';
      } else {
        b.innerHTML = '<span class="na-hi">승인 대기 중</span><button type="button">로그아웃</button>';
      }
      b.querySelector('button').onclick = logout;
    });
  }

  function getDocData(path, strict) {
    return M.F.getDoc(M.F.doc(db, path)).then(function (s) { return s.exists() ? s.data() : null; }).catch(function (e) {
      if (strict && e && e.code !== 'permission-denied') throw e;
      return null;
    });
  }

  function onUser(u) {
    user = u; member = null;
    isAdmin = !!(u && ADMINS.indexOf(u.email) > -1);
    if (!u) {
      renderNav();
      showGate(
        '<div class="ng-lock">🔒</div><h1>열람 권한이 없습니다</h1>' +
        '<p>영양아카이브는 로그인한 선생님만 볼 수 있어요.<br>구글 계정으로 로그인해 주세요.</p>' +
        '<button class="ng-btn" id="ng-google">' + GLOGO + '구글 계정으로 로그인</button><div class="ng-msg" id="ng-msg"></div>' + HOME);
      bindLoginBtn();
      return;
    }
    if (IN_FRAME) { member = { frame: true }; startSync(); try { document.dispatchEvent(new CustomEvent('na-ready', { detail: { frame: true } })); } catch (e) {} return; }
    getDocData('na_members/' + u.uid, true).then(function (m) {
      if (m && m.blocked) {
        renderNav();
        showGate('<div class="ng-lock">⛔</div><h1>이용이 제한되었어요</h1><p>이 계정은 영양아카이브 이용이 제한되어 있어요. 문의는 관리자에게 해 주세요.</p><button class="ng-btn" id="ng-out">다른 계정으로 로그인</button>' + HOME);
        bindOut(); return;
      }
      if (!m && isAdmin) {
        var F0 = M.F, me0 = { name: u.displayName || '관리자', school: '', office: '', email: u.email || '', consent: true, via: 'admin', blocked: false, visits: 0, downloads: 0 };
        F0.setDoc(F0.doc(db, 'na_members/' + u.uid), Object.assign({}, me0, { joinedAt: F0.serverTimestamp(), lastAt: F0.serverTimestamp() })).catch(function () {});
        m = me0;
      }
      if (m) { member = m; enter(); return; }
      return getDocData('na_requests/' + u.uid).then(function (r) {
        var code = joinCode();
        if (r && r.status === 'pending' && !code) { renderNav(); showPending(r); return; }
        if (r && r.status === 'rejected' && !code) {
          renderNav();
          showGate('<div class="ng-lock">📭</div><h1>승인되지 않았어요</h1><p>이용 신청이 승인되지 않았어요. 연수용 링크를 받으셨다면 그 링크로 다시 들어와 주세요.</p><button class="ng-btn" id="ng-out">다른 계정으로 로그인</button>' + HOME);
          bindOut(); return;
        }
        renderNav();
        showForm(r);
      });
    }).catch(function () {
      renderNav();
      showGate('<div class="ng-lock">⚠️</div><h1>잠시 접속이 몰리고 있어요</h1><p>로그인 정보를 확인하지 못했어요. 1~2분 뒤 다시 확인해 주세요.</p><button class="ng-btn" onclick="location.reload()">다시 확인</button>' + HOME);
    });
  }

  function bindLoginBtn() {
    var run = function () {
      var b = document.getElementById('ng-google'); if (!b) return;
      b.onclick = function () {
        b.disabled = true;
        login().catch(function (e) {
          b.disabled = false;
          var m = document.getElementById('ng-msg');
          if (m && e && e.code !== 'auth/popup-closed-by-user') m.textContent = '로그인하지 못했어요. 다시 눌러 주세요. (' + (e.code || e.message) + ')';
        });
      };
    };
    if (document.getElementById('ng-google')) run(); else setTimeout(run, 50);
  }
  function bindOut() { setTimeout(function () { var b = document.getElementById('ng-out'); if (b) b.onclick = logout; }, 30); }

  /* ---------- 처음 정보 입력 + 동의 ---------- */
  function showForm(prev) {
    if (!GATE) return;
    var code = joinCode();
    var p = prev || {};
    var opts = OFFICES.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('');
    showGate(
      (code ? '<span class="ng-badge">연수용 링크로 오셨어요</span>' : '') +
      '<h1>처음 오셨네요! 정보를 한 번만 적어 주세요</h1>' +
      '<p>' + (code ? '적고 동의하면 바로 이용할 수 있어요.' : '적어 주시면 관리자가 확인한 뒤 이용할 수 있어요.') + '</p>' +
      '<form id="ng-form" autocomplete="on">' +
      '<label for="ng-name">이름</label><input type="text" id="ng-name" name="uname" maxlength="20" value="' + esc(p.name || (user.displayName || '')) + '" required>' +
      '<label for="ng-school">학교(기관)명</label><input type="text" id="ng-school" name="school" maxlength="40" placeholder="예: 동탄중앙고등학교" value="' + esc(p.school || '') + '" required>' +
      '<label for="ng-office">소속 교육지원청</label><input type="text" id="ng-office" name="office" list="ng-offices" maxlength="30" placeholder="목록에서 고르거나 직접 적어 주세요" value="' + esc(p.office || '') + '" required><datalist id="ng-offices">' + opts + '</datalist>' +
      '<div class="ng-consent"><b>개인정보 수집·이용 동의</b>' +
      '<ul><li>수집 항목: 이름, 학교(기관)명, 소속 교육지원청, 구글 계정 이메일, 자료 이용 기록(내려받은 자료와 일시)</li>' +
      '<li>이용 목적: 영양아카이브 이용자 확인, 이용 승인 관리, 자료 이용 현황 파악</li>' +
      '<li>보유 기간: 이용 종료(탈퇴) 요청 시 또는 서비스 종료 시까지, 요청하시면 바로 지워요</li></ul>' +
      '동의하지 않을 수 있지만, 동의하지 않으면 영양아카이브를 이용할 수 없어요.' +
      '<label class="ng-agree"><input type="checkbox" id="ng-agree" required> 위 내용에 동의합니다</label></div>' +
      '<div class="ng-msg" id="ng-msg"></div>' +
      '<button class="ng-btn pri" type="submit">' + (code ? '동의하고 시작하기' : '동의하고 이용 신청하기') + '</button></form>' +
      '<button class="ng-link" id="ng-out" type="button">다른 계정으로 로그인 (' + esc(user.email || '') + ')</button>');
    bindOut();
    setTimeout(function () {
      var f = document.getElementById('ng-form'); if (!f) return;
      f.onsubmit = function (ev) {
        ev.preventDefault();
        var msg = document.getElementById('ng-msg');
        var name = f.uname.value.trim(), school = f.school.value.trim(), office = f.office.value.trim();
        if (name.length < 2) { msg.textContent = '이름을 적어 주세요.'; return; }
        if (school.length < 2) { msg.textContent = '학교(기관)명을 적어 주세요.'; return; }
        if (office.length < 2) { msg.textContent = '소속 교육지원청을 적어 주세요.'; return; }
        if (!document.getElementById('ng-agree').checked) { msg.textContent = '개인정보 수집·이용에 동의해 주세요.'; return; }
        var btn = f.querySelector('button[type=submit]'); btn.disabled = true; msg.textContent = '';
        var F = M.F, now = F.serverTimestamp();
        var info = { name: name, school: school, office: office, email: user.email || '', gname: user.displayName || '', consent: true, consentAt: now };
        var asRequest = function (note) {
          var r = Object.assign({}, info, { status: 'pending', at: now });
          if (note) r.note = note;
          return F.setDoc(F.doc(db, 'na_requests/' + user.uid), r).then(function () { clearJoin(); showPending(r); renderNav(); });
        };
        var p = code
          ? F.setDoc(F.doc(db, 'na_members/' + user.uid), Object.assign({}, info, { via: 'join', joinCode: code, joinedAt: now, lastAt: now, visits: 0, downloads: 0, blocked: false }))
              .then(function () { clearJoin(); member = info; enter(); })
              .catch(function () { clearJoin(); return asRequest('연수 링크가 만료되어 승인 요청으로 접수'); })
          : asRequest('');
        p.catch(function (e) { btn.disabled = false; msg.textContent = '저장하지 못했어요. 다시 눌러 주세요. (' + (e.code || e.message) + ')'; });
      };
    }, 30);
  }

  function showPending(r) {
    showGate('<div class="ng-lock">⏳</div><h1>승인 대기 중이에요</h1>' +
      '<p>이용 신청이 접수됐어요. 관리자가 확인하면 바로 이용할 수 있어요. 승인 뒤에 다시 들어와 주세요.</p>' +
      '<div class="ng-info"><b>' + esc(r.name) + '</b> 선생님<br>' + esc(r.school) + ' · ' + esc(r.office) + '</div>' +
      (r.note ? '<p style="font-size:13.5px">' + esc(r.note) + '</p>' : '') +
      '<p style="font-size:14px">연수용 링크를 받으셨다면 그 링크로 다시 들어오면 바로 이용할 수 있어요.</p>' +
      '<button class="ng-btn" onclick="location.reload()">승인됐는지 다시 확인</button>' +
      '<button class="ng-link" id="ng-out" type="button">다른 계정으로 로그인</button>' + HOME);
    bindOut();
  }

  /* ---------- 입장 ---------- */
  function enter() {
    setOk(true);
    startSync();
    hideGate();
    try { document.dispatchEvent(new CustomEvent('na-ready', { detail: member || {} })); } catch (e) {}
    renderNav();
    clearJoin();
    if (IN_FRAME || !member) return;
    var F = M.F, day = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
    var key = 'na_seen_' + day + '_' + user.uid;
    var seen = false; try { seen = sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch (e) {}
    if (seen) return;
    var days = (member.days || []).filter(function (d) { return d !== day; }).concat([day]).slice(-90);
    F.updateDoc(F.doc(db, 'na_members/' + user.uid), { lastAt: F.serverTimestamp(), visits: F.increment(1), days: days }).catch(function () {});
  }

  /* ---------- 내려받기 기록 ---------- */
  var FORMS = null;
  function formsIndex() {
    if (FORMS) return Promise.resolve(FORMS);
    return fetch(BASE + 'data/forms.json', { cache: 'force-cache' }).then(function (r) { return r.json(); }).then(function (d) {
      var m = {};
      (d || []).forEach(function (it) { (it.f || []).forEach(function (f) { var id = (String(f.u || '').match(/[?&]id=([\w-]+)/) || [])[1]; if (id) m[id] = { name: f.t, kind: f.k, cat: it.c, sub: it.sub, page: it.n }; }); });
      FORMS = m; return m;
    }).catch(function () { FORMS = {}; return FORMS; });
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 'u' + (h >>> 0).toString(36); }
  var KIND = function (href, a) {
    var t = (a && (a.querySelector('.dk') || {}).textContent) || '';
    if (t) return t.trim();
    var w = ((a && a.textContent) || '').match(/\b(PDF|HWPX|HWP|PPTX|PPT|XLSX|XLS|DOCX|DOC|ZIP)\b|한글|엑셀/); if (w) return w[0];
    var m = href.match(/\.(hwpx?|pdf|docx?|xlsx?|pptx?|zip)(\?|$)/i); return m ? m[1].toUpperCase() : '';
  };
  function isDownload(a, href) {
    return a.hasAttribute('download') || /drive\.usercontent\.google\.com|drive\.google\.com\/(file|uc)|\.(hwpx?|pdf|docx?|xlsx?|pptx?|zip)(\?|$)/i.test(href);
  }
  /* ---------- 연수 기간: 서식을 사이트 복사본에서 받기 ----------
     LOCAL_FORMS: { 드라이브파일ID: ['assets/forms/파일', '원래 파일이름'] }
     LOCAL_UNTIL 이 지나면 자동으로 구글 드라이브 원본에서 받는다 (화면에는 차이 없음) */
  var LOCAL_UNTIL = Date.parse('2026-12-18T00:00:00+09:00');
  var LOCAL_FORMS = {};
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
    if (!a || Date.now() >= LOCAL_UNTIL) return;
    var m = (a.getAttribute('href') || '').match(/drive\.usercontent\.google\.com\/download\?id=([\w-]+)/);
    var lf = m && LOCAL_FORMS[m[1]];
    if (!lf) return;
    a.dataset.did = m[1];
    a.setAttribute('href', BASE + lf[0]);
    a.setAttribute('download', lf[1]);
  }, true);
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
    if (!a || !user || !M) return;
    var href = a.href || '';
    if (!isDownload(a, href)) return;
    if (!(member || isAdmin)) return;
    var id = a.dataset.did || (href.match(/[?&]id=([\w-]+)/) || href.match(/\/d\/([\w-]+)/) || [])[1] || '';
    var ctx = {};
    try { if (typeof window.NA_CTX === 'function') ctx = window.NA_CTX(a) || {}; } catch (e) {}
    var text = '';
    var holder = a.closest('details.doc,.cv-item,.cv-media,.cv-step,.cv-mini,.fcard,.frow,.doc,li,tr') || a;
    var nmEl = holder.querySelector('.dn,strong,.t,.fn,b');
    text = ((nmEl && nmEl.textContent) || a.getAttribute('title') || a.textContent || '').replace(/\s+/g, ' ').replace(/^[📄⬇↓\s]+/, '').trim();
    if (/^(바로 )?내려받기|^받기|파일 내려받기$/.test(text)) text = '';
    var go = function (fi) {
      var name = ctx.name || text || (fi && fi.name) || id || href;
      var rec = {
        name: String(name).slice(0, 120),
        kind: String(ctx.kind || KIND(href, holder) || (fi && fi.kind) || '').slice(0, 20),
        cat: String(ctx.cat || (fi && fi.cat) || '').slice(0, 10),
        sub: String(ctx.sub || (fi && fi.sub) || '').slice(0, 60),
        page: String(ctx.page || (fi && fi.page) || '').slice(0, 80),
        sec: String(ctx.sec || '').slice(0, 80),
        url: href.slice(0, 300)
      };
      var F = M.F, key = id ? 'd_' + id.replace(/[^\w-]/g, '') : hash(href), upd = { downloads: F.increment(1), lastAt: F.serverTimestamp() };
      upd['dl.' + key + '.n'] = F.increment(1);
      upd['dl.' + key + '.last'] = Date.now();
      ['name', 'kind', 'cat', 'sub', 'page', 'sec', 'url'].forEach(function (k) { upd['dl.' + key + '.' + k] = rec[k]; });
      if (member) F.updateDoc(F.doc(db, 'na_members/' + user.uid), upd).catch(function () {});
    };
    if (id) formsIndex().then(function (m) { go(m[id]); }); else go(null);
  }, true);
})();
