/* ============================================================
   영양아카이브 자료 덮어쓰기 (na-overrides.js)
   - admin.html '자료·오타 수정'에서 고친 자료 이름·설명·링크를
     이용자 화면이 불러와 그대로 보여 줍니다.
   - 저장 위치(Firestore): na_answers/ov_forms, ov_search, ov_annual, ov_calendar
     관리자 쓰기·이용자 읽기가 이미 허용된 컬렉션(도우미 답 연결)을 씁니다.
     · na_answers 문서 모양: { ov:'forms'|'search'|'annual'|'calendar', items:{...}, by, at }
     · items 안 값 모양: { v:'고친 값', o:'원래 값' }  (o 는 화면 글자 바꾸기·되돌리기에 씀)
   - data/*.json 을 읽는 화면은 applyForms/applySearch/applyAnnual/applyCalendar 로 값을 바꾸고,
     자료가 HTML 안에 들어 있는 화면(archive.html, archive-preview.html)은
     화면의 글자·링크를 같은 값으로 바꿔 줍니다.
   ============================================================ */
(function () {
  'use strict';
  if (window.NA_OV) return;

  var FB = {
    apiKey: 'AIzaSyBEagv2iP4sSJuDsjBB24A3FHFfAiiS8wA',
    authDomain: 'aisori.firebaseapp.com',
    projectId: 'aisori',
    storageBucket: 'aisori.firebasestorage.app',
    messagingSenderId: '829702954282',
    appId: '1:829702954282:web:7f38d1ca0e591d238d9253'
  };
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var DOCS = { forms: 'ov_forms', search: 'ov_search', annual: 'ov_annual', calendar: 'ov_calendar' };
  var CK = 'na_ov_v1', TTL = 10 * 60 * 1000;

  function empty() { return { forms: null, search: null, annual: null, calendar: null }; }
  function isEmpty(d) {
    if (!d) return true;
    var n = 0;
    ['forms', 'search', 'annual', 'calendar'].forEach(function (k) { if (d[k] && d[k].items) n += Object.keys(d[k].items).length; });
    return n === 0;
  }
  var S = empty();
  var loadedP = null;

  /* ---------- 캐시(같은 탭에서 되풀이 읽지 않게) ---------- */
  function readCache() {
    try {
      var raw = sessionStorage.getItem(CK); if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.at || !o.d) return null;
      if (Date.now() - o.at > (isEmpty(o.d) ? 60000 : TTL)) return null;
      return o.d;
    } catch (e) { return null; }
  }
  function writeCache() {
    try { sessionStorage.setItem(CK, JSON.stringify({ at: Date.now(), d: S })); } catch (e) {}
  }
  function clearCache() {
    try { sessionStorage.removeItem(CK); } catch (e) {}
    loadedP = null;
  }

  /* ---------- Firebase ---------- */
  function sdk() {
    return Promise.all([
      import(SDK + 'firebase-app.js'),
      import(SDK + 'firebase-auth.js'),
      import(SDK + 'firebase-firestore.js')
    ]).then(function (m) {
      return {
        getApps: m[0].getApps, initializeApp: m[0].initializeApp,
        getAuth: m[1].getAuth, onAuthStateChanged: m[1].onAuthStateChanged,
        getFirestore: m[2].getFirestore, doc: m[2].doc, getDoc: m[2].getDoc
      };
    });
  }
  function onceUser(auth, M) {
    return new Promise(function (ok) {
      var done = false, un = null;
      function fin(u) { if (done) return; done = true; try { if (un) un(); } catch (e) {} ok(u || null); }
      try {
        un = M.onAuthStateChanged(auth, function (u) {
          if (u) fin(u); else setTimeout(function () { fin(u); }, 900);
        });
      } catch (e) { ok(null); }
      setTimeout(function () { fin(null); }, 2400);
    });
  }
  function fetchAll() {
    return sdk().then(function (M) {
      var app;
      try { app = M.getApps().length ? M.getApps()[0] : M.initializeApp(FB); }
      catch (e) { app = M.getApps()[0]; }
      var db = M.getFirestore(app), auth = M.getAuth(app);
      return onceUser(auth, M).then(function (u) {
        if (!u) return empty();
        return Promise.all(Object.keys(DOCS).map(function (k) {
          return M.getDoc(M.doc(db, 'na_answers/' + DOCS[k])).then(function (d) {
            if (!d.exists()) return [k, null];
            var v = d.data() || {};
            return [k, { items: v.items || {}, at: v.at && v.at.toMillis ? v.at.toMillis() : 0 }];
          }).catch(function () { return [k, null]; });
        })).then(function (rows) {
          var o = empty();
          rows.forEach(function (r) { if (r[1]) o[r[0]] = r[1]; });
          return o;
        });
      });
    }).catch(function () { return empty(); });
  }

  /* ---------- 불러오기 ---------- */
  function load() {
    if (loadedP) return loadedP;
    var c = readCache();
    if (c) { S = c; loadedP = Promise.resolve(S); patch(); return loadedP; }
    var fetched = fetchAll().then(function (s) {
      S = s || empty();
      if (s) writeCache();
      patch();
      return s;
    }).catch(function (e) { return null; });
    loadedP = Promise.race([
      fetched,
      new Promise(function (r) { setTimeout(function () { r(null); }, 2600); })
    ]).then(function (s) { return s || S; });
    return loadedP;
  }

  /* ---------- 값 계산 도우미 ---------- */
  function driveId(u) {
    var m = String(u || '').match(/[?&]id=([\w-]{6,})/) || String(u || '').match(/\/d\/([\w-]{6,})/);
    return m ? m[1] : '';
  }
  function fileKey(f, i) { return driveId(f && f.u) || 'i' + i; }
  var V = function (x) { return x && typeof x.v === 'string' ? x.v : null; };

  /* ---------- data/*.json 에 값 덮어쓰기 ---------- */
  function applyFiles(files) {
    if (!files || !files.length) return;
    var ox = {};
    ['forms', 'search'].forEach(function (k) {
      var d = S[k]; if (!d || !d.items) return;
      Object.keys(d.items).forEach(function (id) {
        var f = d.items[id] && d.items[id].f; if (!f) return;
        Object.keys(f).forEach(function (key) { ox[key] = f[key]; });
      });
    });
    files.forEach(function (f, i) {
      var k = fileKey(f, i), y = ox[k]; if (!y) return;
      if (V(y.t) != null) f.t = V(y.t);
      if (V(y.u) != null) f.u = V(y.u);
    });
  }
  function applyForms(arr) {
    if (!arr || !arr.length) return arr;
    var d = S.forms && S.forms.items;
    if (d) arr.forEach(function (it) {
      var x = d[it.id]; if (!x) return;
      ['n', 'c', 'sub', 'ic'].forEach(function (k) { if (V(x[k]) != null) it[k] = V(x[k]); });
    });
    arr.forEach(function (it) { applyFiles(it.f); });
    return arr;
  }
  function applySearch(arr) {
    if (!arr || !arr.length) return arr;
    var d = S.search && S.search.items;
    if (d) arr.forEach(function (it) {
      var x = d[it.id]; if (!x) return;
      ['n', 'c', 'sub', 'cy', 'ic'].forEach(function (k) { if (V(x[k]) != null) it[k] = V(x[k]); });
    });
    arr.forEach(function (it) { applyFiles(it.f); applyFiles(it.r); });
    return arr;
  }
  /* annual.json 은 모양이 여러 가지예요.
     [{m,t,r,d}] / [{t,r}] / [{m,items:[…]}] / [{h,items:[…]}] → 낱개 업무로 펼칩니다 */
  function annEach(a, cb) {
    if (!a) return;
    Object.keys(a).forEach(function (cat) {
      var rows = a[cat]; if (!rows || !rows.length) return;
      rows.forEach(function (row, i) {
        if (!row) return;
        if (Object.prototype.toString.call(row.items) === '[object Array]') {
          row.items.forEach(function (it, j) { cb(cat + '|' + i + '|' + j, it, row); });
        } else {
          cb(cat + '|' + i, row, null);
        }
      });
    });
  }
  function applyAnnual(obj) {
    var d = S.annual && S.annual.items; if (!d) return obj;
    annEach(obj, function (key, it) {
      var x = d[key]; if (!x) return;
      if (V(x.t) != null) it.t = V(x.t);
      if (V(x.d) != null) it.d = V(x.d);
    });
    return obj;
  }

  /* 급식달력: data/calendar-edu.json 과 archive-preview.html 의 GY 목록을 고칩니다.
     items 키는 계기교육 날짜(d)이고, 값은 {menu:{v,o}, edu:{v,o}, …} 모양이에요.
     유튜브 영상 목록(v)만 글자가 아니라 배열을 통째로 담습니다({v:[{id,t,a}], o:[…]}). */
  function calKey(it, i, list) {
    var d = String((it && it.d) || '').trim();
    if (!d) return 'i' + i;
    var dup = (list || []).filter(function (x) { return String((x && x.d) || '').trim() === d; }).length > 1;
    return dup ? d + '#' + i : d;
  }
  function applyCalendar(list) {
    if (!list || !list.length) return list;
    var d = S.calendar && S.calendar.items; if (!d) return list;
    var arr = Object.prototype.toString.call(list) === '[object Array]' ? list : null;
    if (!arr) return list;
    arr.forEach(function (it, i) {
      var x = d[calKey(it, i, arr)]; if (!x) return;
      ['n', 'menu', 'edu', 'desc', 'src', 'u'].forEach(function (k) { if (V(x[k]) != null) it[k] = V(x[k]); });
      var vids = x.v || x.yt;
      if (vids && Object.prototype.toString.call(vids.v) === '[object Array]') it.v = vids.v;
    });
    return arr;
  }

  /* ---------- HTML 안에 들어 있는 자료 화면 글자·링크 바꾸기 ---------- */
  function textPairs() {
    var out = [];
    function push(o, v) { if (o && v && o !== v && String(o).length >= 3) out.push([String(o), String(v)]); }
    ['forms', 'search'].forEach(function (ds) {
      var d = S[ds]; if (!d || !d.items) return;
      Object.keys(d.items).forEach(function (id) {
        var x = d.items[id] || {};
        if (x.n) push(x.n.o, x.n.v);
        if (x.t) push(x.t.o, x.t.v);
        if (x.f) Object.keys(x.f).forEach(function (k) {
          var y = x.f[k] || {}; if (y.t) push(y.t.o, y.t.v);
        });
      });
    });
    var a = S.annual;
    if (a && a.items) Object.keys(a.items).forEach(function (k) {
      var x = a.items[k] || {}; if (x.t) push(x.t.o, x.t.v);
    });
    return out;
  }  function urlPairs() {
    var out = [];
    ['forms', 'search'].forEach(function (ds) {
      var d = S[ds]; if (!d || !d.items) return;
      Object.keys(d.items).forEach(function (id) {
        var x = d.items[id] || {}; if (!x.f) return;
        Object.keys(x.f).forEach(function (k) {
          var y = x.f[k] || {};
          if (y.u && y.u.o && y.u.v && y.u.o !== y.u.v) out.push([String(y.u.o), String(y.u.v)]);
        });
      });
    });
    return out;
  }

  var busy = false, obs = null, timer = null;
  function patch() {
    if (busy || !document.body) return;
    var tp = textPairs(), up = urlPairs();
    if (!tp.length && !up.length) return;
    busy = true;
    try {
      if (tp.length) {
        var tmap = {}, pairs = [];
        tp.forEach(function (p) { tmap[p[0]] = p[1]; pairs.push(p); });
        pairs.sort(function (a, b) { return b[0].length - a[0].length; });
        var fix = function (t) {
          if (!t) return t;
          var k = t.trim();
          if (k && tmap[k]) return t.replace(k, tmap[k]);
          if (t.length > 400) return t;
          for (var j = 0; j < pairs.length; j++) {
            var o = pairs[j][0], v = pairs[j][1];
            if (o.length < 6 || t.indexOf(o) < 0 || t.indexOf(v) >= 0) continue;
            var idx = t.indexOf(o);
            while (idx >= 0) {
              var prev = idx > 0 ? t.charAt(idx - 1) : "";
              var next = t.charAt(idx + o.length);
              if (!/[가-힣]/.test(prev) && !/[가-힣]/.test(next)) {
                t = t.slice(0, idx) + v + t.slice(idx + o.length);
                idx = t.indexOf(o, idx + v.length);
              } else {
                idx = t.indexOf(o, idx + 1);
              }
            }
          }
          return t;
        };
        var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
        var nodes = [], n;
        while ((n = walk.nextNode())) nodes.push(n);
        for (var i = 0; i < nodes.length; i++) {
          var node = nodes[i], p2 = node.parentNode;
          if (!p2 || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT)$/.test(p2.nodeName)) continue;
          var t = node.nodeValue || '';
          if (!t.trim()) continue;
          var nv = fix(t);
          if (nv !== t) node.nodeValue = nv;
        }
        var attrs = ['title', 'aria-label', 'alt', 'placeholder'];
        Array.prototype.forEach.call(document.querySelectorAll('[title],[aria-label],[alt],[placeholder]'), function (el) {
          attrs.forEach(function (a) {
            var v = el.getAttribute(a); if (!v) return;
            var nv = fix(v);
            if (nv !== v) el.setAttribute(a, nv);
          });
        });
      }
      if (up.length) {
        var umap = {}, byId = {};
        up.forEach(function (p) { umap[p[0]] = p[1]; var k = driveId(p[0]); if (k) byId[k] = p[1]; });
        Array.prototype.forEach.call(document.querySelectorAll('a[href],iframe[src],source[src]'), function (el) {
          var a = el.nodeName === 'A' ? 'href' : 'src', u = el.getAttribute(a); if (!u) return;
          if (umap[u]) { el.setAttribute(a, umap[u]); return; }
          var k = driveId(u); if (k && byId[k]) el.setAttribute(a, byId[k]);
        });
      }
    } catch (e) {
    } finally {
      setTimeout(function () { busy = false; }, 30);
    }
  }
  function watch() {
    if (obs || !document.body) return;
    var go = function () { clearTimeout(timer); timer = setTimeout(patch, 350); };
    try {
      obs = new MutationObserver(go);
      obs.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    document.addEventListener('na-ready', function () { setTimeout(patch, 60); setTimeout(patch, 700); });
    window.addEventListener('load', function () { setTimeout(patch, 30); setTimeout(patch, 900); });
  }

  function boot() {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { watch(); });
    else watch();
    load().then(function (s) {
      if (isEmpty(s)) return;
      patch();
      setTimeout(patch, 800);
      setTimeout(patch, 2500);
    }).catch(function () {});
  }

  window.NA_OV = {
    load: load,
    get: function () { return S; },
    applyForms: applyForms,
    applySearch: applySearch,
    applyAnnual: applyAnnual,
    applyCalendar: applyCalendar,
    calKey: calKey,
    fileKey: fileKey,
    driveId: driveId,
    clearCache: clearCache,
    patch: patch,
    /** 관리자 저장 뒤 캐시를 비우고 다시 읽습니다 */
    refresh: function () { clearCache(); return load(); }
  };

  boot();
})();
