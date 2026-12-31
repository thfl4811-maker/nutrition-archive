/* 아카이브 도우미 v2 — 자료실·서식모음·연간업무계획을 한 번에 찾아 위치까지 알려 주는 검색형 챗봇
   · data/search.json(업무 자료) + data/forms.json(서식·파일) + data/annual.json(연간 일정) 통합 검색
   · admin.html에서 고친 자료 이름·링크(na-overrides.js 덮어쓰기)도 반영
   · 답에는 '어디에 있는지(분류 › 소분류 › 자료명)'와 바로가기·내려받기 버튼을 함께 보여 줌
   · 핵심 PDF 31종(data/pdf-meta.json + data/pdf-index/*.json, 스캔 8종은 ocr-docs.json OCR 색인)과
     한글 서식 52종(data/hwp-index/forms.json), search.json 추가 자료 41종(data/hwp-index/search-docs-1·2.json)을
     첫 질문 때 지연 로딩해 본문 구절과 쪽수(p.N)까지 찾아 줌. 스캔 8종은 OCR 인식이라 오탈자가 있을 수 있음 */
!function () {
  if (window.__naHelper) return; window.__naHelper = 1;
  var IDX = null, loading = null;
  var PDF = null, pdfLoading = null, PDFV = "20261231d";

  /* 느린 요청 하나 때문에 답변이 멈추지 않도록, 제한 시간이 지나거나 실패하면 폴백 값으로 넘어가요 */
  function withTimeout(p, ms, fb) {
    return new Promise(function (resolve) {
      var done = false, t = null;
      function val() { try { return typeof fb === "function" ? fb() : fb; } catch (e) { return undefined; } }
      function finish(v) { if (done) return; done = true; clearTimeout(t); resolve(v); }
      t = setTimeout(function () { finish(val()); }, ms);
      Promise.resolve(p).then(function (v) { finish(v); }, function () { finish(val()); });
    });
  }

  var STOP = /(은|는|이|가|을|를|에|에서|의|로|으로|도|만|과|와|랑|이랑|하고|해|요|나요|까요|어요|아요|있어|있나요|어디|어디에|뭐|무엇|어떻게|알려줘|알려|주세요|줘|찾아줘|찾아|궁금해|있어요|해야돼|해야해|해야|하나요|해요|돼|되나요|이야|인가요|야)$/;
  var SYN = {
    "보건증": ["건강진단", "건강진단결과서"], "건강진단": ["보건증", "건강진단결과서"],
    "소위": ["소위원회", "급식소위원회"], "학운위": ["학교운영위원회"], "모니터": ["모니터링"],
    "식중독": ["식중독 대책반"], "검수": ["검수서"], "검수서": ["검수", "검수 기록지"],
    "기안": ["기안문"], "haccp": ["HACCP", "CCP"], "ccp": ["CCP"], "알러지": ["알레르기"],
    "우유급식": ["우유"], "설문": ["만족도", "설문조사"], "레시피": ["표준레시피"],
    "교육자료": ["교육 자료", "수업자료", "교수학습", "활동지", "지도안"],
    "수업자료": ["교육자료", "지도안", "활동지"], "교안": ["지도안", "교수학습"],
    "카드뉴스": ["카드 뉴스", "포스터"], "포스터": ["카드뉴스"],
    "저감": ["저감화", "줄이기"], "감량": ["줄이기", "감량화"], "줄이기": ["감량", "저감"],
    "음쓰": ["음식물쓰레기"], "잔반": ["음식물쓰레기"], "정산": ["급식비 정산"],
    "예산": ["예산서", "추가경정예산"], "견적": ["견적서", "소모품"], "입찰": ["입찰", "계약"],
    "영양교육": ["영양·식생활 교육", "영양교육"], "상담": ["영양상담"], "정규": ["정규 교육과정"],
    "운영계획": ["운영계획서"], "점검": ["점검표"], "위생점검": ["위생점검표"],
    "연간": ["연간업무계획", "연간 계획"], "월간": ["월별"], "알레르기": ["알레르기 유발식품"],
    "상비약": ["구급약품", "구급약", "필요약품"], "구급약": ["상비약", "구급약품", "필요약품"],
    "구급약품": ["상비약", "구급약", "필요약품"], "필요약품": ["상비약", "구급약품"], "약품": ["구급약품", "상비약"],
    "체크리스트": ["점검표", "위생점검표", "운영평가표"], "체크": ["점검표", "체크리스트"], "리스트": ["체크리스트", "점검표"],
    "페크리스트": ["체크리스트", "점검표"], "점검표": ["체크리스트", "위생점검표", "운영평가표"],
    "운영평가표": ["점검표", "체크리스트"], "평가표": ["운영평가표", "점검표"],
    "레시피": ["학교급식 레시피", "표준레시피"], "학교급식레시피": ["레시피"],
    "학부모검수": ["학부모 급식검수 모니터링", "급식모니터링", "검수"], "학부모모니터링": ["급식모니터링", "학부모 급식검수 모니터링"],
    "모니터링": ["급식모니터링", "학부모 급식검수 모니터링"],
    "지도": ["예측지도"], "통합지도": ["예측지도", "식중독"], "예측지도": ["식중독 예측지도"],
    "식중독지도": ["식중독 예측지도"], "경보": ["식중독조기경보시스템"], "조기경보": ["식중독조기경보시스템"],
    "유치원식단": ["유치원", "식단"], "유치원자료": ["유치원", "교육자료"], "유아": ["유치원"],
    "급식사진": ["식단사진"], "식단사진": ["급식사진"], "학사일정": ["학사 일정"],
    "도우미": ["아카이브 도우미", "챗봇"], "챗봇": ["도우미"],
    "영양소식지": ["가정통신문", "영양 소식지"], "소식지": ["가정통신문"],
    "제철달력": ["제철", "제철 식재료"], "제철": ["제철 식재료"], "제철식재료": ["제철"]
  };
  var FORMQ = /(서식|양식|기록지|기안문|가정통신문|안내장|계획서|파일|한글|다운|내려받|hwp|hwpx|ppt|pdf|엑셀|xlsx)/i;
  var WHENQ = /(언제|시기|몇\s*월|월에|학기|연간|일정)/;
  /* 빈도·시간 수식어(1년에, 일년에, 몇번, 연간 …)는 자료를 찾는 핵심어가 아니에요 */
  var FREQW = /^(1|일|한|두|세|몇)?(년|해|달|학기|번|회|차례)(에|씩|당|에한번|에몇번)?$|^(연간|월간|주간|일간|매년|매달|매월|매주|매일|분기|반기|수시|정기|몇번|몇회|몇|자주|얼마나|주기|횟수|언제|시기)$/;
  /* 메뉴·이용안내 질문은 자료 대신 안내 카드로 답해요 */
  var GUIDES = [
    { re: /서식\s*모음|양식\s*모음|서식모음/, title: "📚 서식모음", body: "자료실 각 업무의 업무서식을 한곳에 모았어요. 왼쪽 위 메뉴 **서식모음**에서 업무별로 펼쳐 내려받을 수 있어요.", links: [{ t: "서식모음 열기", u: "forms.html", k: "바로가기" }, { t: "이용안내 · 서식모음", u: "guide.html#forms", k: "안내" }] },
    { re: /급식\s*사진|식단\s*사진|홈페이지\s*연결|홈페이지\s*연동|누리집\s*연결/, title: "📷 급식사진(학교 홈페이지)", body: "학교 홈페이지 주간 식단표에 급식사진을 올리는 일은 **자료실 › 운영 › 식단사진** 업무에 정리되어 있어요. 올리는 순서는 이용안내에서 그림으로 볼 수 있어요.", links: [{ t: "식단사진 자료 보기", u: "archive-preview.html?item=food-photo", k: "자료" }, { t: "이용안내 · 급식사진", u: "guide.html#archive", k: "안내" }] },
    { re: /학사\s*일정|학사일정|급식달력\s*사용|달력\s*쓰는/, title: "🗓 급식달력(학사일정)", body: "급식달력 탭에서 학사일정·공휴일·24절기·계기교육을 한 화면에 볼 수 있어요. 사용법은 이용안내의 급식달력 부분에 있어요.", links: [{ t: "이용안내 · 급식달력", u: "guide.html#calendar", k: "안내" }, { t: "급식달력 열기", u: "archive-preview.html?tab=cal", k: "바로가기" }] },
    { re: /챗봇|도우미|아카이브\s*도우미/, title: "🤖 아카이브 도우미", body: "오른쪽 아래 **아카이브 도우미** 버튼을 누르면 자료 이름·서식·계기교육을 물어볼 수 있어요. 답에는 자료 위치와 내려받기 버튼이 함께 나와요.", links: [{ t: "이용안내 · 도우미", u: "guide.html#helper", k: "안내" }] }
  ];

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] }) }
  function nrm(x) { return String(x == null ? "" : x).toLowerCase().replace(/[\s?!.,~'"“”‘’()\[\]{}·:;\/\\|+_—–\-]/g, "") }
  function driveId(u) { var m = String(u || "").match(/[?&]id=([\w-]{6,})/) || String(u || "").match(/\/d\/([\w-]{6,})/); return m ? m[1] : "" }

  /* ---------------- 자료 모으기 ---------------- */
  function load() {
    if (IDX) return Promise.resolve(IDX);
    if (loading) return loading;
    var OV = (window.NA_OV && window.NA_OV.load) ? window.NA_OV.load().catch(function () { return null; }) : Promise.resolve(null);
    loading = Promise.all([
      fetch("data/search.json?v=20261218j").then(function (r) { return r.json() }).catch(function () { return [] }),
      fetch("data/forms.json?v=20261218h").then(function (r) { return r.json() }).catch(function () { return [] }),
      fetch("data/annual.json?v=20261218h").then(function (r) { return r.json() }).catch(function () { return {} }),
      fetch("data/calendar-edu.json?v=20261219b").then(function (r) { return r.json() }).catch(function () { return [] }),
      fetch("data/items.json?v=20261218i").then(function (r) { return r.json() }).catch(function () { return [] }),
      OV
    ]).then(function (r) {
      var s = r[0] || [], f = r[1] || [], a = r[2] || {}, gy = r[3] || [], base = r[4] || [];
      try {
        if (window.NA_OV) { NA_OV.applySearch(s); NA_OV.applyForms(f); NA_OV.applyAnnual(a); if (NA_OV.applyCalendar) NA_OV.applyCalendar(gy); }
      } catch (e) {}
      IDX = buildIndex(s, f, a, gy, base);
      return IDX;
    }).catch(function () { loading = null; return null; });
    return loading;
  }

  /* 본문에 적힌 사이트 주소(예: 식중독 예측지도poisonmap.mfds.go.kr지역별…)를 찾아 링크로 만들어요 */
  var DOMRE = /(?:[a-z0-9-]+\.)+(?:go|or|co|ac|re|es|ne|pe|hs|ms|sc)\.kr|(?:[a-z0-9-]+\.)+(?:com|net|org|kr|io)/g;
  function parseSites(text) {
    var out = [], seen = {};
    String(text || "").replace(DOMRE, function (d, off, all) {
      if (seen[d] || /naver\.com|youtube\.com|google\.com|gstatic\.com/.test(d)) { seen[d] = 1; return d; }
      var pre = all.slice(Math.max(0, off - 8), off);
      if (/[:\/]/.test(pre)) return d;   /* 본문 속 바로가기 주소는 목록으로 만들지 않아요 */
      seen[d] = 1;
      var before = all.slice(Math.max(0, off - 42), off).replace(/\s+$/, "");
      var nam = before;
      var BW = /(?:자료|정보|안내|제공|예측|사이트|기관|시스템|서비스|확인|교육|자료실|정책|보도|지표|통계|화면|콘텐츠|목록)/g;
      var bw, cut = -1;
      while ((bw = BW.exec(nam))) {
        var rest = nam.slice(bw.index + bw[0].length).replace(/\s+/g, " ").trim();
        if (rest.length >= 3 && rest.length <= 22) { cut = bw.index + bw[0].length; break; }
      }
      if (cut > 0) nam = nam.slice(cut);
      nam = nam.replace(/\s+/g, " ").trim();
      nam = nam.replace(/^.*?[.。!?]\s*/, "").trim();
      nam = nam.replace(/^(?:요|과|와|및|등|에)\s+/, "").trim();
      if (nam.length > 22) nam = nam.slice(-22).replace(/^[^가-힣A-Za-z]+/, "");
      var n = (/[가-힣A-Za-z]/.test(nam) ? nam : d);
      out.push({ n: n, d: d, u: "https://" + d });
      return d;
    });
    return out;
  }

  function buildIndex(s, f, a, gyRaw, base) {
    var byId = {}, items = [];
    function ensure(id) {
      if (byId[id]) return byId[id];
      var o = { id: id, n: "", c: "", sub: "", cy: "", ic: "", s: [], f: [], ev: true };
      byId[id] = o; items.push(o); return o;
    }
    (s || []).forEach(function (it) {
      var o = ensure(it.id);
      o.n = it.n || o.n; o.c = it.c || o.c; o.sub = it.sub || o.sub; o.cy = it.cy || o.cy; o.ic = it.ic || o.ic;
      if (it.s) o.s = o.s.concat(it.s);
      if (it.f) o.f = o.f.concat(it.f);
      if (it.r) o.r = (o.r || []).concat(it.r);
    });
    (f || []).forEach(function (g) {
      var o = ensure(g.id);
      if (!o.n) o.n = g.n || "";
      if (!o.c) o.c = g.c || "";
      if (!o.sub) o.sub = g.sub || "";
      if (!o.ic) o.ic = g.ic || "";
      if (g.f) o.f = o.f.concat(g.f);
      o.inForms = true;
    });
    (base || []).forEach(function (b) {
      if (byId[b.id]) { if (!byId[b.id].sub && b.sub) byId[b.id].sub = b.sub; return; }
      var o = ensure(b.id);
      o.n = b.n || ""; o.c = b.c || ""; o.sub = b.sub || ""; o.p = b.p || "archive-preview"; o.lite = true;
    });
    items.forEach(function (o) {
      var seen = {}, fs = [];
      o.f.forEach(function (x) {
        var k = driveId(x.u) || ("t:" + x.t);
        if (seen[k]) { if (x.k && !seen[k].k) seen[k].k = x.k; return; }
        seen[k] = x; fs.push(x);
      });
      o.f = fs;
      o.r = o.r || [];
      o.nameC = nrm(o.n);
      o.pathC = nrm(o.c + " " + o.sub);
      o.fileC = nrm(o.f.map(function (x) { return x.t + " " + (x.k || ""); }).join(" "));
      o.headC = nrm(o.s.map(function (x) { return x.h || ""; }).join(" "));
      o.secC = nrm(o.s.map(function (x) { return x.x || ""; }).join(" "));
      o.relC = nrm(o.r.map(function (x) { return x.t || ""; }).join(" "));
      var siteSecs = o.s.filter(function (x) { return /사이트|참고|링크|바로가기/.test(x.h || "") });
      o.sites = parseSites((siteSecs.length ? siteSecs : o.s).map(function (x) { return x.x || ""; }).join(" \n "));
      o.siteC = nrm(o.sites.map(function (x) { return x.n + " " + x.d; }).join(" "));
    });
    var annual = [];
    function pushAnn(cat, key, m, h, t, d, ids, i) {
      annual.push({
        cat: cat, key: key, i: i, m: m || "", h: h || "", t: t || "", d: d || "", ids: ids || [],
        nameC: nrm((m || "") + " " + (h || "") + " " + (t || "")),
        textC: nrm((m || "") + " " + (h || "") + " " + (t || "") + " " + (d || ""))
      });
    }
    Object.keys(a || {}).forEach(function (cat) {
      (a[cat] || []).forEach(function (row, i) {
        if (!row) return;
        if (Object.prototype.toString.call(row.items) === "[object Array]") {
          row.items.forEach(function (it, j) { pushAnn(cat, cat + "|" + i + "|" + j, row.m, row.h, it.t, it.d, it.r, j) });
        } else {
          pushAnn(cat, cat + "|" + i, row.m, row.h, row.t, row.d, row.r, i);
        }
      });
    });
    var gy = (gyRaw || []).map(function (e, i) {
      var v = e.v || [];
      var mm = String(e.d || "").slice(5, 7);
      return {
        idx: e.idx == null ? i : e.idx, d: e.d || "", n: e.n || "", cat: e.cat || "", th: e.th || "",
        menu: e.menu || "", edu: e.edu || "", u: e.u || "", src: e.src || "", desc: e.desc || "", v: v,
        m: /^\d+$/.test(mm) ? parseInt(mm, 10) : 0,
        nameC: nrm(e.n),
        textC: nrm([e.n, e.cat, e.th, e.menu, e.edu, e.desc].concat(v.map(function (x) { return (x.t || "") + " " + (x.a || ""); })).join(" "))
      };
    });
    return { items: items, byId: byId, annual: annual, gy: gy, has: items.length > 0 };
  }

  /* ---------------- 질문 다듬기 ---------------- */
  function toks(q) {
    var raw = [], seen = {};
    function add(w) { w = String(w || "").replace(/\s+/g, "").toLowerCase(); if (w.length < 2 && !/[a-z0-9]/i.test(w)) return; if (seen[w]) return; seen[w] = 1; raw.push(w); }
    String(q || "").replace(/[?!.,~'"“”‘’()\[\]{}]/g, " ").split(/\s+/).forEach(function (w) {
      w = w.trim(); if (!w) return;
      var x = w, g = 0;
      while (STOP.test(x) && g++ < 3) x = x.replace(STOP, "");
      if (x.length < 2 && !/[a-z0-9]/i.test(x)) return;
      var lower = x.toLowerCase(), syn = SYN[lower] || SYN[w.toLowerCase()] || [];
      /* 사전에 있는 단어로 끝나는 복합어(복수검수 → 복수 + 검수)는 나눠서 찾아요 */
      var split = false;
      if (x.length >= 3 && !SYN[lower]) {
        var keys = Object.keys(SYN);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (k.length < 2 || k === lower) continue;
          var idx = lower.indexOf(k);
          if (idx >= 2 && idx + k.length === lower.length) {
            add(lower.slice(0, idx)); add(k); (SYN[k] || []).forEach(add);
            split = true; break;
          }
        }
      }
      if (!split) { add(x); syn.forEach(add); }
    });
    var G = /^(양식|서식|기록지|파일|한글|다운|다운로드|내려받기|자료|업무|어디|있어|보기|열기|링크|주소|페이지|사이트|어딨어|뭐야|좀|그|이|저)$/;
    var base = raw.filter(function (v) { return !G.test(v) && !FREQW.test(v) });
    if (!base.length) base = raw.filter(function (v) { return !FREQW.test(v) });
    if (!base.length) base = raw;
    // 띄어쓰기 없이 붙여 쓴 복합어(음식물+쓰레기 = 음식물쓰레기)는 점수만 보태고 정답 비율 계산에서는 빼요
    var all = base.slice(), seen2 = {};
    all.forEach(function (v) { seen2[v] = 1 });
    for (var i = 0; i + 1 < base.length && i < 5; i++) {
      var j = base[i] + base[i + 1];
      if (j.length >= 3 && !seen2[j]) { seen2[j] = 1; all.push(j) }
    }
    return { all: all, base: base };
  }

  function score(it, T, qc) {
    var s = 0, nameC = it.nameC, pathC = it.pathC;
    if (qc && nameC) {
      if (nameC === qc) s += 140;
      else if (nameC.indexOf(qc) >= 0) s += 70;
      else if (qc.length >= 3 && qc.indexOf(nameC) >= 0 && nameC.length >= 3) s += 46;
    }
    T.all.forEach(function (t) {
      if (nameC.indexOf(t) >= 0) s += 16;
      if (it.fileC && it.fileC.indexOf(t) >= 0) s += 10;
      if (pathC && pathC.indexOf(t) >= 0) s += 7;
      if (it.headC && it.headC.indexOf(t) >= 0) s += 6;
      if (it.relC && it.relC.indexOf(t) >= 0) s += 4;
      if (it.siteC && it.siteC.indexOf(t) >= 0) s += 8;
      var c = 0, x = it.secC || "", i = -1;
      while ((i = x.indexOf(t, i + 1)) >= 0 && c < 8) c++;
      if (c) s += Math.min(c, 8) * 1.5;
    });
    var hit = 0;
    T.base.forEach(function (t) {
      if (nameC.indexOf(t) >= 0 || (it.fileC && it.fileC.indexOf(t) >= 0) || (pathC && pathC.indexOf(t) >= 0) || (it.headC && it.headC.indexOf(t) >= 0) || (it.secC && it.secC.indexOf(t) >= 0)) hit++;
    });
    return { s: s, hit: hit, cov: T.base.length ? hit / T.base.length : 0 };
  }

  function scoreAnnual(row, T, qc) {    var s = 0, hit = 0;
    if (qc && row.nameC.indexOf(qc) >= 0) s += 80;
    T.all.forEach(function (t) {
      if (row.nameC.indexOf(t) >= 0) s += 20;
      else if (row.textC.indexOf(t) >= 0) s += 6;
    });
    T.base.forEach(function (t) {
      if (row.textC.indexOf(t) >= 0) hit++;
    });
    return { s: s, hit: hit, cov: T.base.length ? hit / T.base.length : 0 };
  }

  function scoreGy(row, T, qc) {
    var s = 0, hit = 0;
    if (qc && row.nameC.indexOf(qc) >= 0) s += (row.nameC === qc ? 100 : 60);
    T.all.forEach(function (t) {
      if (row.nameC.indexOf(t) >= 0) s += 24;
      var c = 0, x = row.textC || "", i = -1;
      while ((i = x.indexOf(t, i + 1)) >= 0 && c < 6) c++;
      if (c) s += Math.min(c, 6) * 2.5;
    });
    T.base.forEach(function (t) { if (row.textC.indexOf(t) >= 0) hit++ });
    return { s: s, hit: hit, cov: T.base.length ? hit / T.base.length : 0 };
  }

  function rank(q) {
    var T = toks(q), qc = nrm(q);
    var items = (IDX && IDX.items || []).map(function (it) { return { it: it, r: score(it, T, qc) } })
      .filter(function (x) { return x.r.s > 0 })
      .sort(function (a, b) { return b.r.s - a.r.s });
    var ann = (IDX && IDX.annual || []).map(function (row) { return { row: row, r: scoreAnnual(row, T, qc) } })
      .filter(function (x) { return x.r.s > 0 && x.r.cov >= 0.5 })
      .sort(function (a, b) { return b.r.s - a.r.s });
    var gy = (IDX && IDX.gy || []).map(function (row) { return { row: row, r: scoreGy(row, T, qc) } })
      .filter(function (x) { return x.r.s > 0 && x.r.cov >= 0.5 })
      .sort(function (a, b) { return b.r.s - a.r.s });
    return { ts: T.all, T: T, qc: qc, items: items, ann: ann, gy: gy };
  }

  function loose(q) {
    var T = toks(q), out = [];
    if (!T.base.length) return out;
    (IDX.items || []).forEach(function (it) {
      var s = 0;
      T.base.forEach(function (t) {
        if (t.length < 2) return;
        for (var i = 0; i + 2 <= t.length; i++) {
          var g = t.slice(i, i + 2);
          if (it.nameC.indexOf(g) >= 0) { s += 3; break }
        }
        if (it.fileC.indexOf(t.slice(0, Math.min(4, t.length))) >= 0) s += 2;
      });
      if (s > 0) out.push({ it: it, s: s });
    });
    return out.sort(function (a, b) { return b.s - a.s }).slice(0, 5);
  }

  /* ---------------- 답 문장 다듬기 ---------------- */
  /* 사이트에서 긁어온 본문에 섞인 '웹 링크 … 바로가기바로가기 ↗' 조각을 걷어 내요 */
  function cleanX(x) {
    var s = String(x == null ? "" : x);
    s = s.replace(/웹\s*링크\s*(?:https?:\/\/[^\s]+|[^\n]{0,70}?)\s*바로가기(?:\s*바로가기)*(?:\s*↗)?/g, " ");
    s = s.replace(/바로가기(?:\s*바로가기)*(?:\s*↗)?/g, " ");
    s = s.replace(/[↗▶⬇]/g, " ");
    s = s.replace(/(?<![가-힣])([가-힣]{2,4})\1(?=[는은이가을를에의도와과])/g, "$1");
    s = s.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").replace(/ +([.,)])/g, "$1").trim();
    return s;
  }
  /* 법령·조례 이름과 조문 번호를 찾아요 */
  var LAW_NAMES = ["학교급식법 시행규칙", "학교급식법 시행령", "학교급식법", "초·중등교육법 시행령", "초·중등교육법", "초중등교육법 시행령", "초중등교육법", "유아교육법", "어린이 식생활안전관리 특별법", "식생활교육지원법", "식품위생법 시행규칙", "식품위생법 시행령", "식품위생법", "농수산물의 원산지 표시에 관한 법률", "농수산물 원산지 표시에 관한 법률", "감염병의 예방 및 관리에 관한 법률", "경기도 학교급식 정보공개 조례", "경기도교육청 학생 영양·식생활 교육 지원 조례", "경기도립 학교운영위원회 설치·운영 조례"];
  function unifyLaw(t) { return String(t || "").replace(/[•ㆍ‧∙･]/g, "·").replace(/\s+/g, " "); }
  function findCites(s) {
    var t = unifyLaw(s), out = [];
    function add(name, art) {
      var nm = unifyLaw(name).replace(/^[\s「『]+|[\s」』]+$/g, "").replace(/^.*?(?:[.\]\)]|사항|따라)\s*/, "").trim();
      if (!nm || nm.length < 2) return;
      if (out.some(function (c) { return c.name === nm; })) return;
      out.push({ name: nm, art: (art || "").replace(/\s+/g, " ").trim() });
    }
    t.replace(/[「『]([^」』]{2,55})[」』]\s*(제\s*\d+\s*조(?:의\s*\d+)?(?:\s*제\s*\d+\s*항)?)?/g, function (m, nm, art) { add(nm, art); return m; });
    LAW_NAMES.forEach(function (nm) {
      var re = new RegExp(nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*(제\\s*\\d+\\s*조(?:의\\s*\\d+)?(?:\\s*제?\\s*\\d+\\s*항)?)", "g");
      t.replace(re, function (m, art) { add(nm, art); return m; });
    });
    return out;
  }
  function citeLabel(c) { return (c.art ? c.name + " " + c.art : c.name).replace(/\s+/g, " ").trim(); }
  function ppLaw(t) { return String(t || "").replace(/\s*([①-⑩])\s*/g, " $1 ").replace(/\s{2,}/g, " ").trim(); }
  function lawUrl(cite) { return "https://www.law.go.kr/LSW/totalSearch.do?query=" + encodeURIComponent(cite); }
  function cleanLawBlocks(txt) {
    var s = cleanX(txt);
    var blocks = s.split(/💡/).map(function (t) { return t.replace(/\s+/g, " ").trim() }).filter(Boolean);
    if (blocks.length > 1 && blocks[0].length <= 140 && !/[.。]$/.test(blocks[0]) && !/^[①-⑩]/.test(blocks[0])) blocks.shift();
    return blocks;
  }
  function sents(x) {
    var s = cleanX(x).replace(/<[^>]{1,40}>/g, " ").replace(/\s+/g, " ").trim();
    if (!s) return [];
    s = s.replace(/\s*(?=[①②③④⑤⑥⑦⑧⑨⑩▪■])/g, "\n");
    s = s.replace(/\.\s+(?=[가-힣「(])/g, ".\n");
    s = s.replace(/(?<=[다요음함됨임]\.)(?=[^\s])/g, "\n");
    return s.split(/\n+/).map(function (t) { return t.replace(/\s+/g, " ").replace(/^[▪■•·※\s]+/, "").replace(/[\s▪■]+$/, "").trim(); }).filter(function (t) { return t.length >= 6 && t.length <= 320 });
  }
  function srcOf(x) {
    var m = String(x || "").match(/출처\s*[:：]\s*([^\n]{2,60})/);
    return m ? cleanX(m[1]).slice(0, 60) : "";
  }
  function josa(w, a, b) {
    var c = String(w || "").charCodeAt(String(w || "").length - 1);
    if (c < 0xac00 || c > 0xd7a3) return w + a;
    return w + (((c - 0xac00) % 28) ? a : b);
  }
  function cut(t, n) { n = n || 190; return t.length > n ? t.slice(0, n - 5).replace(/\s+\S*$/, "") + "…" : t; }
  /* 공식 법령 문장을 챗봇 말투로 가볍게 바꿔요 (접이식 조문에는 원문 그대로 둠) */
  function toChat(t) {
    var s = String(t || "").replace(/^\s*[①-⑩]\s*/, "").replace(/^[▪·•\-]\s*/, "").trim();
    s = s.replace(/^(?:또한|그리고|따라서|다만|한편|이하|이에)\s*[,，]?\s*/, "");
    s = s.replace(/<[^>]{1,40}>/g, "").replace(/\s+/g, " ");
    s = s.replace(/하여야\s*한다/g, "해야 해요").replace(/하여야\s*합니다/g, "해야 해요")
      .replace(/되어야\s*한다/g, "되어야 해요").replace(/해야\s*한다/g, "해야 해요")
      .replace(/하여야\s*하며/g, "해야 하며");
    s = s.replace(/한다\./g, "해요.").replace(/된다\./g, "돼요.").replace(/이다\./g, "이에요.").replace(/있다\./g, "있어요.").replace(/없다\./g, "없어요.");
    s = s.replace(/한다$/, "해요").replace(/된다$/, "돼요").replace(/이다$/, "이에요");
    s = s.replace(/\s+/g, " ").replace(/\s+([.,])/g, "$1").trim();
    if (s && !/[.?!)]$/.test(s)) s += ".";
    return s;
  }
  /* 핵심어가 겹치지 않게 앞쪽 1~2곳만 은은하게 표시 */
  function mark(t, ts) {
    var h = esc(cleanX(t)).replace(/\n/g, " ");
    var ws = (ts || []).filter(function (w) { return w.length >= 2 }).slice().sort(function (a, b) { return b.length - a.length; });
    var used = 0, done = {};
    ws.forEach(function (w) {
      if (used >= 2 || done[w]) return;
      var re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      if (!re.test(h)) return;
      h = h.replace(re, function (m) { used++; done[w] = 1; return "<mark>" + m + "</mark>"; });
    });
    return h;
  }
  function sentScore(t, ts, secH, numBonus) {
    var lt = t.toLowerCase(), c = 0;
    (ts || []).forEach(function (w) {
      if (w.length < 2) return;
      var k = 0, i = -1;
      while ((i = lt.indexOf(w, i + 1)) >= 0 && k < 3) k++;
      c += k;
    });
    var sc = c * 3;
    if (c) sc += 1;
    if (/하여야|해야|실시|수립|보관|작성|교육|검수|제공|포함/.test(t)) sc += 1;
    if (numBonus && /\d/.test(t) && /(?:℃|시간|회|개월|일|명|이상|이하|%|g)/.test(t)) sc += 2;
    if (/^\S+\s+\d{2,3}\s+\d\)/.test(t)) sc -= 2;   /* 페이지 머리말이 붙은 문장 */
    if (t.length < 25) sc -= 4;
    if (t.length > 220) sc -= 1;
    if (/근거|기준|지침/.test(secH || "")) sc += 1;
    return { sc: sc, hits: c };
  }
  function bestSent(it, ts, intent, skipRef) {
    var best = null, bs = 0;
    (it.s || []).forEach(function (sec) {
      if (/서식|사이트/.test(sec.h || "")) return;
      if (skipRef && /참고자료|참고사이트/.test(sec.h || "")) return;
      sents(sec.x).forEach(function (t) {
        var r = sentScore(t, ts, sec.h);
        if (!r.hits && !(intent && intent.s.test(t))) return;
        if (t.length > 240) return;
        var sc = r.sc + ((intent && intent.s.test(t)) ? 3 : 0);
        if (sc > bs) { bs = sc; best = { t: t, h: (sec.h || "").replace(/^\S+\s/, ""), src: srcOf(sec.x), score: sc, hits: r.hits } }
      });
    });
    return (best && best.score >= 4) ? best : null;
  }
  function pickLawSentence(law, ts, intent) {
    if (!law) return null;
    var best = null, bs = 0;
    law.blocks.forEach(function (b) {
      sents(b).forEach(function (t) {
        var r = sentScore(t, ts, "근거");
        if (!r.hits && !(intent && intent.s.test(t))) return;
        if (t.length < 20 || t.length > 260) return;
        var sc = r.sc + ((intent && intent.s.test(t)) ? 3 : 0);
        if (sc > bs) { bs = sc; best = { t: t, score: sc, hits: r.hits } }
      });
    });
    return (best && best.score >= 5) ? best : null;
  }
  function snippet(it, ts) {
    for (var k = 0; k < (it.s || []).length; k++) {
      var sec = it.s[k], x = cleanX(sec.x), lx = x.toLowerCase();
      for (var j = 0; j < ts.length; j++) {
        var i = lx.indexOf(ts[j]);
        if (i >= 0) {
          var ss = sents(x), best = "", bs = 0;
          ss.forEach(function (t) {
            var c = 0; ts.forEach(function (w) { if (w.length >= 2 && t.toLowerCase().indexOf(w) >= 0) c++; });
            if (c > bs || (c === bs && !best && c)) { bs = c; best = t; }
          });
          if (!best) best = x.slice(Math.max(0, i - 60), i + 140);
          return { h: sec.h, t: best };
        }
      }
    }
    return null;
  }

  var FAQ = {
    "lunch-subcommittee": { freq: '<b>구성은 의무</b>예요. 「초·중등교육법 시행령」 제60조의2에 따라 학교급식소위원회는 <b>의무설치</b>예요.<br>활동 횟수는 경기도교육청 「2026학년도 학교 업무 매뉴얼」에서 <b>연 2회 이상 실시(회의 포함)</b>로 안내해요.<br><span class="nh-sup">2026 운영평가표에서는 소위원회 운영이 <b>권장사항</b>이라 점검표 자체에는 횟수 기준이 없어요.</span>' },
    "nutrition-counseling": { freq: '2026 운영평가표(나. 학교 자체점검 4)에는 <b>횟수 기준이 없어요.</b><br>영양상담 <b>계획서를 세우고 상담을 실시</b>(상담일지 비치 등)하면 적정이고, 상담을 안내했는데 <b>신청자가 없어도 적정</b>으로 체크할 수 있어요.' }
  };
  var INTENTS = [
    { k: "freq", q: /(몇\s*회|몇\s*번|몇번|몇회|횟수|주기|얼마나\s*자주|자주|매달|매년|연\s*몇)/, s: /(\d+\s*회|\d+\s*번|매일|매주|매월|월\s*\d|연\s*\d|학기당|분기|년에|이상)/ },
    { k: "when", q: /(언제|시기|기한|마감|몇\s*월|날짜)/, s: /(\d+\s*월|학기\s*초|학년도|이전|까지|시기|매년|상반기|하반기)/ },
    { k: "period", q: /(유효|기간|개월|만료|갱신)/, s: /(\d+\s*개월|\d+\s*년|유효|기간|이내|마다)/ },
    { k: "who", q: /(누가|누구|대상|담당|위원|구성원)/, s: /(대상|담당|위원장|위원|간사|구성|과반수|포함)/ },
    { k: "how", q: /(어떻게|방법|절차|순서|하는\s*법|과정)/, s: /(절차|①|1\.|방법|하여|후)/ },
    { k: "temp", q: /(온도|몇\s*도|℃)/, s: /(℃|도\s*이하|도\s*이상|중심온도)/ },
    { k: "mandatory", q: /(의무|필수|꼭\s*해야|안\s*해도|안해도|해야\s*하나|해야하나|해야\s*되|권장)/, s: /(의무|필수|권장|하여야|실시|해야|대상)/ },
    { k: "law", q: /(근거|법|조문|규정)/, s: /(법|시행령|시행규칙|조례|제\d+조)/ }
  ];
  var KFAQ = [
    { re: /부재|대행|결원|위생관리\s*책임자/, id: "ccp-cp-check", any: "who", who: '영양(교)사가 없을 때는 <b>조리사</b>가 업무를 대행하고, 조리사도 없으면 <b>지정된 조리실무사</b>가 대행해요. 3월 HACCP팀 구성 때 대행자를 미리 정해 두세요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 제3장 HACCP팀 구성 「팀원 결원 시 업무수행」</span>' },
    { re: /온도계|검교정/, id: "ccp-cp-check", freq: '온도계 자가 검교정은 <b>연 2회</b>(상반기·하반기) 실시해요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 부록 「온도계 자가 검교정 기록지」 — ※ 연 2회 실시</span>' },
    { re: /위생\s*교육|위생·?haccp\s*교육|haccp\s*교육/i, id: "hygiene-haccp-education", freq: '학교급식종사자 위생교육은 <b>월 1회 이상</b> 실시해요.<br><span class="nh-sup">근거: 2026 학교급식 위생점검표 (2) 학교급식 지도 및 권장사항 — 학교급식종사자 월 1회 위생교육 실시 확인</span>' },
    { re: /설문/, id: "food-survey", when: '학교급식 설문조사는 <b>상반기</b>에 실시해요.<br><span class="nh-sup">근거: 2026 학교급식 운영평가표 — 상반기에 설문조사(인식도 등)를 실시하고 결과 분석 및 조치계획을 포함하여 공개하면 적정</span>', freq: '학교급식 설문조사는 <b>연 1회, 상반기</b>에 실시해요.<br><span class="nh-sup">근거: 2026 학교급식 운영평가표 — 상반기 실시, 결과 분석·조치계획 포함 공개 시 적정</span>' }
  ];

  /* ---------------- 화면 조각 ---------------- */
  function fileBtn(f) {
    var k = f.k || "파일", dl = /drive\.usercontent|export=download|assets\//.test(f.u || "");
    return '<a class="nh-f" href="' + esc(f.u) + '"' + (dl ? " download" : ' target="_blank" rel="noopener"') + ' title="' + esc(f.t) + ' 내려받기">' +
      '<span class="nh-k">' + esc(k) + '</span><span class="nh-ft">' + esc(f.t) + '</span>' +
      (f.s ? '<span class="nh-sz">' + esc(f.s) + '</span>' : "") + '<span class="nh-ar" aria-hidden="true">' + (dl ? "⬇" : "↗") + '</span></a>';
  }
  function itemUrl(it) { return (it && it.p === "archive" ? "archive.html?embed=full&id=" : "archive-preview.html?item=") + encodeURIComponent((it && it.id) || ""); }
  function whereBox(it) {
    return '<div class="nh-where">' +
      '<span class="nh-wt">📍 자료 위치</span>' +
      '<b>' + esc(it.n) + '</b>' +
      '<span class="nh-path">' + esc(it.c || "자료실") + ' › ' + esc(it.sub || "기타") + '</span>' +
      '<span class="nh-links">' +
      '<a class="nh-go2" href="' + itemUrl(it) + '">자료실에서 열기 →</a>' +
      (it.f && it.f.length ? '<a class="nh-go2" href="forms.html?q=' + encodeURIComponent(it.n) + '">서식모음에서 보기 →</a>' : "") +
      '</span></div>';
  }
  function conclBox(html, tag) {
    return '<div class="nh-concl"><span class="nh-ctag">' + esc(tag || "결론") + '</span><span class="nh-concl-t">' + html + '</span></div>';
  }
  function locLine(it) {
    return '<div class="nh-loc"><span class="nh-loc-t">📍 자료실</span>' +
      '<a class="nh-loc-a" href="' + itemUrl(it) + '" title="' + esc(it.n) + '">' + esc(it.n) + '</a>' +
      '<span class="nh-loc-p">' + esc(it.c || "자료실") + ' › ' + esc(it.sub || "기타") + '</span>' +
      '<a class="nh-loc-go" href="' + itemUrl(it) + '">열기 →</a></div>';
  }
  function fold(summary, sub, body, opts) {
    opts = opts || {};
    return '<details class="nh-fold' + (opts.cls ? " " + opts.cls : "") + '"' + (opts.open ? " open" : "") + '>' +
      '<summary><span class="nh-fs-t">' + esc(summary) + '</span>' + (sub ? '<span class="nh-fold-sub">' + esc(sub) + '</span>' : "") + '</summary>' +
      '<div class="nh-foldbody">' + body + '</div></details>';
  }
  function docShort(d) {
    return String(d && d.title || "").replace(/\s*\([^)]{0,12}\)\s*$/, "").replace(/\s+/g, " ").trim();
  }
  /* 접힌 '원문 발췌' 요약 줄에 쓸 짧은 문서 이름 — 긴 기관명 접두·연도 표기·괄호 주석을 줄여
     모바일에서도 '2건 · 학부모 모니터단 p.14'처럼 문서가 바로 보이게 해요 */
  function shortDocName(t) {
    var s = String(t || "").replace(/\s+/g, " ").trim();
    if (!s) return "PDF";
    var ym = s.match(/(?:^|[\s(])((?:19|20)\d{2})\s*년?/);
    var yr = ym ? ym[1] : "";
    var R = [
      [/학부모\s*모니터단/, "학부모 모니터단"],
      [/CCP\s*기록지\s*요령/i, "CCP 기록지 요령"],
      [/위생관리\s*지침서/, "위생지침서 6차"],
      [/급식안전관리\s*매뉴얼/, "급식안전 매뉴얼"],
      [/식재료\s*검수\s*매뉴얼/, "식재료 검수 매뉴얼"],
      [/조리종사자/, "조리종사자 매뉴얼"],
      [/식중독\s*주의정보/, "식중독 주의정보"],
      [/별표\s*3/, "영양관리기준(별표3)"],
      [/별표\s*4/, "원산지 표시(별표4)"],
      [/영양\s*식생활\s*교육\s*정책\s*기본\s*계획/, "영양교육 기본계획"],
      [/업무매뉴얼/, "경기 업무매뉴얼"],
      [/기본방향/, yr ? yr + " 기본방향" : "학교급식 기본방향"],
      [/영양상담\s*매뉴얼/, "영양상담 매뉴얼"],
      [/알레르기/, "알레르기 교육자료"],
      [/영양식생활\s*교육\s*가이드라인/, "영양식생활 가이드라인"],
      [/생태환경/, yr ? yr + " 생태환경 매뉴얼" : "생태환경 매뉴얼"],
      [/학교영양식생활교육매뉴얼/, yr ? yr + " 영양식생활 매뉴얼" : "영양식생활 매뉴얼"],
      [/식단작성\s*참고자료/, "식단작성 참고자료"],
      [/KEEPA/i, "KEEPA 레시피"],
      [/오븐요리\s*레시피북/, "오븐요리 레시피북"],
      [/지구를\s*사랑하는/, "지구사랑 레시피북"],
      [/키워드로\s*공유하는/, "키워드 레시피"]
    ];
    for (var i = 0; i < R.length; i++) { if (R[i][0].test(s)) return R[i][1]; }
    var o = s.replace(/\s*\([^()]*\)\s*$/, "")
      .replace(/^\s*(?:교육부|식약처|경기도교육청|한국교육개발원|광주광역시교육청|교육부·시도교육청·교보원)\s+/, "")
      .replace(/제\s*(\d+)\s*차\s*개정본/, "$1차")
      .replace(/^(\d{4})년\s*/, "$1 ")
      .replace(/^학교급식\s+/, "").trim();
    if (o.length > 14) o = o.slice(0, 13).replace(/\s+$/, "") + "…";
    return o || "PDF";
  }
  /* 제목만으로는 오해하기 쉬운 문서에 작은 흐린 배지 — 예: '2017년 제작본', '발췌본' */
  function docNote(d) {
    var n = String(d && d.note || "");
    if (!n) return "";
    var m = n.match(/(\d{4})\s*년\s*제작본/);
    if (m) return m[1] + "년 제작본";
    if (/발췌본/.test(n)) return "발췌본";
    return "";
  }
  /* 자료의 '📌 근거' 섹션을 법령·지침 근거 접이식 조각으로 */
  function lawFoldFromItem(it, pdfHits, ts) {
    var sec = (it.s || []).filter(function (x) { return /근거/.test(x.h || ""); })[0];
    if (!sec) return null;
    var raw = cleanX(sec.x);
    if (!raw || raw.length < 20) return null;
    var cites = findCites(raw);
    var blocks = cleanLawBlocks(sec.x);
    var guide = /학교급식\s*위생관리\s*지침서/.test(raw) ? "학교급식 위생관리 지침서(제6차 개정본)" : "";
    var sub = cites.length ? cites.slice(0, 2).map(citeLabel).join(", ") : (guide || it.n);
    var body = "";
    if (cites.length) {
      body += '<div class="nh-law-cites">' + cites.slice(0, 3).map(function (c) {
        var lb = citeLabel(c);
        return '<a class="nh-law-chip" href="' + esc(lawUrl(lb)) + '" target="_blank" rel="noopener">' + esc(lb) + ' ↗</a>';
      }).join("") + '</div>';
    }
    var showBlocks = blocks;
    if (!cites.length && ts && ts.length) {
      /* 법령이 아니라 지침·매뉴얼 인용이면 질문에 걸린 문장만 골라 보여 줘요 */
      var pickedS = [];
      blocks.forEach(function (b) {
        sents(b).forEach(function (t) {
          if (pickedS.length >= 5) return;
          var hit = ts.some(function (w) { return w.length >= 2 && t.indexOf(w) >= 0; });
          if (hit && !/^\s*[▪※]?\s*$/.test(t)) pickedS.push(t);
        });
      });
      if (pickedS.length) showBlocks = [pickedS.join(" ")];
    }
    body += '<div class="nh-law-txt">' + showBlocks.slice(0, 4).map(function (b) { return '<p>' + esc(ppLaw(b)) + '</p>'; }).join("") + '</div>';
    var link = pdfHits && pdfHits[0] ? pdfHits[0] : null;
    if (link && link.d && link.d.viewUrl) {
      body += '<a class="nh-src-link" href="' + esc(link.d.viewUrl) + '" target="_blank" rel="noopener">' + esc(docShort(link.d)) + ' p.' + link.p + ' 원문 보기 ↗</a>';
    }
    return { sub: sub, body: body, cites: cites, blocks: blocks };
  }
  /* PDF 발췌에서 법령 조문이 보이면 법적 근거 접이식으로 */
  function lawFoldFromPdf(hits) {
    if (!hits || !hits.length) return null;
    for (var i = 0; i < hits.length; i++) {
      var x = hits[i];
      if (isOldDoc(x.d)) continue;
      var raw = cleanX(x.t || "").replace(/\s+/g, " ");
      var cites = findCites(raw);
      if (!cites.length) continue;
      var ss = sents(raw).filter(function (t) {
        return /제\s*\d+\s*조/.test(t) && /(?:[.?!]\s*$|(?:한다|해야\s*함|함|이다|있다|없다|된다|아니다|말한다)\s*$)/.test(t);
      });
      if (!ss.length) continue;
      var bodyTxt = "";
      for (var k = 0; k < ss.length && k < 3; k++) {
        if (bodyTxt && (bodyTxt + " " + ss[k]).length > 300) break;
        bodyTxt += (bodyTxt ? " " : "") + ss[k];
      }
      if (bodyTxt.length > 300) bodyTxt = cut(bodyTxt, 300);
      bodyTxt = ppLaw(bodyTxt);
      var body = '<div class="nh-law-cites">' + cites.slice(0, 3).map(function (c) {
        var lb = citeLabel(c);
        return '<a class="nh-law-chip" href="' + esc(lawUrl(lb)) + '" target="_blank" rel="noopener">' + esc(lb) + ' ↗</a>';
      }).join("") + '</div><div class="nh-law-txt"><p>' + esc(bodyTxt) + '</p></div>';
      body += '<a class="nh-src-link" href="' + esc(x.d.viewUrl || x.d.url) + '" target="_blank" rel="noopener">' + esc(docShort(x.d)) + ' p.' + x.p + ' 원문 보기 ↗</a>';
      return { sub: cites.slice(0, 2).map(citeLabel).join(", "), body: body, cites: cites, blocks: [bodyTxt] };
    }
    return null;
  }
  function pdfConcl(hits, ts) {
    if (!hits || !hits.length) return null;
    for (var i = 0; i < hits.length; i++) {
      var x = hits[i];
      if (isOldDoc(x.d)) continue;
      var ss = sents(x.t || "");
      var cand = [];
      ss.forEach(function (t) {
        if (t.length < 16 || t.length > 230) return;
        if (/^(?:제\s*\d+\s*조|[①-⑩])/.test(t)) return;
        if (!/[.?!]\s*$/.test(t)) return;            /* 문장이 끊긴 조각 제외 */
        if (/\s[-–]\s/.test(t) || /※/.test(t)) return;  /* 목록·각주 조각 제외 */
        var r = sentScore(t, ts, "지침", true);
        if (r.hits >= 1 && r.sc >= 5) cand.push({ t: t, sc: r.sc, i: cand.length });
      });
      if (!cand.length) continue;
      cand.sort(function (a, b) { return (b.sc - a.sc) || (a.i - b.i); });
      var pick = [cand[0]], total = cand[0].t.length;
      for (var j = 0; j < cand.length && pick.length < 2; j++) {
        var c = cand[j];
        if (c === cand[0]) continue;
        if (pick.some(function (p) { return p.t === c.t; })) continue;
        if (total + c.t.length + 1 > 210) continue;
        pick.push(c); total += c.t.length + 1;
      }
      pick.sort(function (a, b) { return (b.sc - a.sc) || (a.i - b.i); });
      return { t: pick.map(function (p) { return p.t.replace(/^(?:또한|그리고|따라서|다만|한편)\s*[,，]?\s*/, ""); }).join(" "), d: x.d, p: x.p, score: cand[0].sc };
    }
    return null;
  }
  function pdfConclPrefix(d) {
    var t = String(d && d.title || "");
    if (/위생관리\s*지침서/.test(t) && /6\s*차/.test(t)) return "「학교급식 위생관리 지침서(제6차 개정본)」에 따르면, ";
    return "「" + esc(docShort(d)) + "」에 따르면, ";
  }
  function relatedChips(items) {
    if (!items || items.length < 2) return "";
    return '<div class="nh-rel"><span class="nh-rel-t">함께 보기</span>' + items.slice(1, 4).map(function (x) {
      return '<a class="nh-chip" href="' + itemUrl(x.it) + '" title="' + esc(x.it.c + " › " + x.it.sub) + '">' + esc(x.it.n) + '</a>';
    }).join("") + '</div>';
  }

  function gyCard(row, ts) {
    var vids = (row.v || []).map(function (v) {
      return '<a class="nh-f" href="https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener"><span class="nh-k">영상</span><span class="nh-ft">' + esc(v.t || "영상") + '</span><span class="nh-sz">' + esc(v.a || "YouTube") + '</span><span aria-hidden="true">▶</span></a>';
    }).join("");
    return '<div class="nh-where nh-where-gy">' +
      '<span class="nh-wt">📅 급식달력 › ' + (row.m || "") + '월 계기교육</span>' +
      '<b>' + esc(row.n) + '</b>' +
      '<span class="nh-path">' + esc(row.cat || "") + (row.d ? " · " + esc(row.d) : "") + '</span>' +
      (row.desc ? '<div class="nh-annd">' + mark(cut(row.desc), ts) + '</div>' : "") +
      (row.menu ? '<div class="nh-annd"><b>🍚 급식 메뉴</b> ' + mark(cut(row.menu), ts) + '</div>' : "") +
      (row.edu ? '<div class="nh-annd"><b>📚 교육 내용</b> ' + mark(cut(row.edu), ts) + '</div>' : "") +
      '<span class="nh-links">' +
      '<a class="nh-go2" href="archive-preview.html?tab=cal#gy-' + row.idx + '">급식달력에서 보기 →</a>' +
      (row.u ? '<a class="nh-go2" href="' + esc(row.u) + '" target="_blank" rel="noopener">' + esc(row.src || "상세 자료") + ' ↗</a>' : "") +
      '</span></div>' +
      (vids ? '<p class="nh-sn"><span>🎬 계기교육 영상</span></p><div class="nh-fs">' + vids + '</div>' : "");
  }
  function guideCard(g) {
    var body = String(g.body || "").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    return '<div class="nh-where nh-where-gd"><span class="nh-wt">🧭 이용안내</span>' +
      '<b>' + esc(g.title) + '</b>' +
      '<div class="nh-annd">' + body + '</div>' +
      '<span class="nh-links">' + g.links.map(function (l) {
        return '<a class="nh-go2" href="' + esc(l.u) + '"' + (/^https?:/.test(l.u) ? ' target="_blank" rel="noopener"' : "") + '>' + esc(l.t) + ' →</a>';
      }).join("") + '</span></div>';
  }
  function siteBtns(list) {
    if (!list || !list.length) return "";
    return '<p class="nh-sn"><span>🔗 참고사이트</span></p><div class="nh-fs">' + list.map(function (x) {
      return '<a class="nh-f" href="' + esc(x.u) + '" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">' + esc(x.n) + '</span><span class="nh-sz">' + esc(x.d) + '</span><span class="nh-ar" aria-hidden="true">↗</span></a>';
    }).join("") + '</div>';
  }
  function siteRows(list) {
    return (list || []).map(function (x) {
      return '<a class="nh-f" href="' + esc(x.u) + '" target="_blank" rel="noopener" title="' + esc(x.n) + '"><span class="nh-k">링크</span><span class="nh-ft">' + esc(x.n) + '</span><span class="nh-sz">' + esc(x.d) + '</span><span class="nh-ar" aria-hidden="true">↗</span></a>';
    }).join("");
  }
  function docRow(d) {
    return '<a class="nh-f" href="' + esc(d.viewUrl || d.url) + '" target="_blank" rel="noopener" title="' + esc(d.title) + '"><span class="nh-k">PDF</span><span class="nh-ft">' + esc(d.title) + '</span><span class="nh-ar" aria-hidden="true">↗</span></a>';
  }
  function docsFold(files, docs, sites, open) {
    var rows = [];
    (files || []).forEach(function (f) { rows.push(fileBtn(f)); });
    var seen = {};
    (docs || []).forEach(function (d) {
      var k = nrm(d.title);
      if (seen[k]) return; seen[k] = 1;
      rows.push(docRow(d));
    });
    rows = rows.concat(siteRows(sites));
    if (!rows.length) return "";
    var sub = rows.length + "건";
    return fold("관련 문서·서식", sub, '<div class="nh-fs">' + rows.join("") + '</div>', { open: !!open });
  }

  function noData(q, ts, pb) {
    var guess = loose(q).map(function (x) {
      return '<a class="nh-f" href="archive-preview.html?item=' + encodeURIComponent(x.it.id) + '"><span class="nh-k">자료</span><span class="nh-ft">' + esc(x.it.n) + '</span><span class="nh-sz">' + esc(x.it.c) + '</span><span class="nh-ar" aria-hidden="true">↗</span></a>';
    }).join("");
    var e = encodeURIComponent(q);
    var links = '<a class="nh-f" href="https://more.goe.go.kr/schoollunch/index.do" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">경기 미래학교급식 플랫폼(교육급식정보나눔방)</span><span class="nh-ar" aria-hidden="true">↗</span></a>' +
      '<a class="nh-f" href="https://www.law.go.kr/LSW/totalSearch.do?query=' + e + '" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">국가법령정보센터에서 「' + esc(q) + '」 찾기</span><span class="nh-ar" aria-hidden="true">↗</span></a>' +
      '<a class="nh-f" href="https://www.foodsafetykorea.go.kr/portal/search/total.do?searchTerm=' + e + '" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">식품안전나라에서 찾기</span><span class="nh-ar" aria-hidden="true">↗</span></a>';
    return conclBox('아카이브 자료에서는 <b>' + esc(q) + '</b>에 딱 맞는 자료를 찾지 못했어요.', "알림") +
      (guess ? '<p class="nh-sn"><span>이런 자료는 어떠세요?</span></p><div class="nh-fs">' + guess + '</div>' : "") +
      (pb || "") +
      fold("더 찾아보기", "", '<div class="nh-fs">' + links + '</div>');
  }

  /* ---------------- PDF 31종(본문 23 + OCR 8) + 한글 서식 52종 + 추가 자료 41종 본문 색인 (첫 질문 때 지연 로딩) ---------------- */
  var PDF_LIM = '<p class="nh-lim">핵심 PDF 31종·한글 서식 52종·추가 자료 41종 본문에서 원문 구절과 쪽수를 찾았어요. 스캔본 8종은 OCR로 읽어 오탈자가 있을 수 있어요.</p>';
  function loadPdf() {
    if (PDF) return Promise.resolve(PDF);
    if (pdfLoading) return pdfLoading;
    var urls = ["data/pdf-meta.json?v=" + PDFV, "data/pdf-index/hygiene.json?v=" + PDFV, "data/pdf-index/policy.json?v=" + PDFV, "data/pdf-index/recipe.json?v=" + PDFV, "data/pdf-index/edu.json?v=" + PDFV, "data/hwp-index/forms.json?v=" + PDFV, "data/hwp-index/search-docs-1.json?v=" + PDFV, "data/hwp-index/search-docs-2.json?v=" + PDFV, "data/pdf-index/ocr-docs.json?v=" + PDFV];
    pdfLoading = Promise.all(urls.map(function (u) {
      return fetch(u).then(function (r) { return r.ok ? r.json() : null }).catch(function () { return null });
    })).then(function (res) {
      var meta = res[0] || {}, items = meta.items || meta.docs || [];
      var byId = {};
      items.forEach(function (m) {
        var o = byId[m.id] || (byId[m.id] = { id: m.id, title: m.title, aliases: [], category: m.category, cat: m.cat, url: m.url, viewUrl: m.viewUrl, status: m.status, note: m.note || "", pages: m.pages || 0 });
        [m.title].concat(m.aliases || []).forEach(function (t) { if (t && o.aliases.indexOf(t) < 0) o.aliases.push(t) });
      });
      var docs = [];
      res.slice(1).forEach(function (f) {
        if (!f || !f.docs) return;
        f.docs.forEach(function (d) {
          var m = byId[d.id] || {};
          d.title = d.title || m.title || "";
          d.cat = d.cat || m.cat || "";
          d.category = d.category || m.category || "";
          d.viewUrl = d.viewUrl || m.viewUrl || d.url || "";
          d.note = d.note || m.note || "";
          d.aliases = d.aliases && d.aliases.length ? d.aliases : (m.aliases || []);
          d.titleC = nrm([d.title].concat(d.aliases || []).join(" "));
          d._p = (d.text || []).map(function (x) { return { p: x[0], t: x[1], n: nrm(x[1]) }; });
          docs.push(d);
        });
      });
      docs.forEach(function (d) { d._w = docWeight(d); });
      if (!docs.length) { pdfLoading = null; return null; }   /* 받은 게 없으면 다음 질문 때 다시 시도해요 */
      PDF = { items: items, byId: byId, docs: docs, ok: true };
      return PDF;
    }).catch(function () { pdfLoading = null; return null; });
    return pdfLoading;
  }
  function pdfCount(x, t) {
    var c = 0, i = -1;
    while ((i = x.indexOf(t, i + 1)) >= 0 && c < 12) c++;
    return c;
  }
  /* 최신·공식 문서 우선 가중치, 오래된 자료는 감점 */
  function docWeight(d) {
    var t = String(d.title || "") + " " + (d.aliases || []).join(" ");
    var w = 0;
    if (/2026년?\s*학교급식\s*기본방향/.test(t)) w += 30;
    if (/위생관리\s*지침서.*(?:제\s*6\s*차|6\s*차\s*개정)|제6차\s*개정/.test(t)) w += 28;
    if (/별표\s*3/.test(t)) w += 16;
    if (/별표\s*4/.test(t)) w += 16;
    if (/CCP\s*기록지\s*요령/i.test(t)) w += 16;
    if (/2026\s*경기도교육청\s*업무매뉴얼/.test(t)) w += 22;
    if (/학교영양상담\s*매뉴얼\s*\(?2025/.test(t)) w += 16;
    if (/2026/.test(t)) w += 4;
    if (/학부모\s*모니터단/.test(t)) w -= 34;   /* 표제는 2021이지만 실제 2017년 제작본 */
    if (/2013|2014|2016/.test(t)) w -= 22;
    else if (/2020|2021|2022/.test(t)) w -= 6;
    return w;
  }
  function isOldDoc(d) {
    var t = String(d.title || "");
    return /학부모\s*모니터단|2013|2014|2016/.test(t) || (d._w != null ? d._w : docWeight(d)) <= -12;
  }
  /* 표 헤더·옛날 사례 행 같은 무관 본문은 감점 */
  function pagePenalty(t) {
    var p = 0, s = String(t || "");
    if (/장독대|체험\s*사례|구분\s*추진|추진일정|운영\s*계획\s*\(예시\)|예시\)/.test(s)) p -= 6;
    var ys = s.match(/20(?:0\d|1\d|2[0-6])/g) || [];
    if (ys.length && ys.every(function (y) { return +y <= 2016; })) p -= 8;
    var junk = (s.match(/[^가-힣0-9A-Za-z\s.,·:;()\[\]{}<>「」『』“”‘’"'%\/~+\-•ㆍ･㎏㎖℃]/g) || []).length;
    if (s.length > 80 && junk > s.length * 0.06) p -= 12;   /* OCR 깨짐·표 기호 과다 */
    var parens = (s.match(/\(\s*\)/g) || []).length;
    if (parens) p -= Math.min(parens, 3) * 5;                /* 빈 괄호·옛 표 양식 */
    var weird = (s.match(/[^\uAC00-\uD7A3\u3131-\u318E0-9A-Za-z\s.,:;·…%/~+\-()\[\]<>「」『』“”‘’"'℃㎏㎖㎍•ㆍ･–—▪■□○●▶※①②③④⑤⑥⑦⑧⑨⑩]/g) || []).length;
    if (weird) p -= Math.min(weird, 4) * 3;
    return p;
  }
  function pdfSearch(q) {
    if (!PDF || !PDF.ok) return [];
    var T = toks(q), qc = nrm(q);
    function okTok(t) { return t.length >= 2 || /[a-z0-9]/i.test(t) }
    var all = T.all.filter(okTok), base = T.base.filter(okTok);
    if (!all.length) return [];
    if (!base.length) base = all.slice();
    var strict = [], loose = [];
    PDF.docs.forEach(function (d) {
      var titleC = d.titleC || "";
      var titleCover = 0, docSc = 0;
      base.forEach(function (t) { if (titleC.indexOf(t) >= 0) { titleCover++; docSc += 26 } });
      all.forEach(function (t) { if (base.indexOf(t) < 0 && titleC.indexOf(t) >= 0) docSc += 6 });
      if (qc.length >= 3 && titleC.indexOf(qc) >= 0) docSc += 45;
      var phrase = base.length >= 2 ? base.join("") : "";
      var maxNeed = base.length, minNeed = Math.max(1, base.length - 1);
      var pages = d._p || [];
      for (var i = 0; i < pages.length; i++) {
        var pg = pages[i], n = pg.n, sc = 0, pageHits = 0;
        base.forEach(function (t) {
          var c = pdfCount(n, t);
          if (c) { pageHits++; sc += 14 + Math.min(c - 1, 4) * 3 }
        });
        if (!sc) continue;
        var union = titleCover;
        base.forEach(function (t) { if (titleC.indexOf(t) < 0 && n.indexOf(t) >= 0) union++ });
        if (!union) continue;
        all.forEach(function (t) {
          if (base.indexOf(t) >= 0) return;
          var c = pdfCount(n, t);
          if (c) sc += Math.min(c, 3) * 2;
        });
        if (phrase && n.indexOf(phrase) >= 0) sc += 15;
        if (!sc) continue;
        var total = sc + docSc * 0.5;
        var strictHit = union >= maxNeed;
        var hit = { d: d, p: pg.p, t: pg.t, n: n, sc: total, tok: [], strict: strictHit };
        if (strictHit) strict.push(hit);
        else if (union >= minNeed) loose.push(hit);
      }
    });
    /* 최신 문서 가중치를 더해 다시 줄 세우고, 최신 문서가 있으면 오래된 문서는 뒤로 */
    var pool = strict.concat(loose);
    pool.forEach(function (x) {
      x.final = x.sc + (x.d._w || 0) + pagePenalty(x.t) + (x.strict ? 4 : 0);
    });
    pool.sort(function (a, b) { return (b.final - a.final) || (b.sc - a.sc); });
    var hasFresh = pool.some(function (x) { return !isOldDoc(x.d) && x.final > 0; });
    var out = [], perDoc = {}, picked = {};
    for (var i = 0; i < pool.length && out.length < 5; i++) {
      var x = pool[i], k = x.d.id;
      if (hasFresh && isOldDoc(x.d)) continue;
      if ((perDoc[k] || 0) >= 2) continue;
      var key = k + "#" + x.p; if (picked[key]) continue; picked[key] = 1;
      perDoc[k] = (perDoc[k] || 0) + 1;
      x.tok = all.filter(function (t) { return x.n.indexOf(t) >= 0; });
      if (!x.tok.length) x.tok = base.slice();
      out.push(x);
    }
    out.forEach(function (x) { x.sn = pdfSnippet(x.t, x.tok); });
    return out;
  }
  /* 발췌문을 문장 경계(마침표·가운뎃점·줄바꿈) 기준으로 깔끔하게 잘라요
     페이지 발췌가 500자에서 문장 중간에 끊긴 경우에는 끊긴 꼬리를 버립니다 */
  function pdfNormMap(s) {
    var out = [], map = [], drop = /[\s?!.,~'"“”‘’()\[\]{}·:;\/\\|+_—–\-]/;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (drop.test(ch)) continue;
      var lo = ch.toLowerCase();
      for (var k = 0; k < lo.length; k++) { out.push(lo.charAt(k)); map.push(i) }
    }
    return { n: out.join(""), map: map };
  }
  function pdfSegs(raw) {
    var s = String(raw || "").replace(/(?<=[^\d\s])(?=[①-⑩])/g, "\n");
    var re = /[^.!?·▪\n]+(?:[.!?·▪\n]+|$)/g, out = [], m;
    while ((m = re.exec(s))) {
      var t = m[0].replace(/\s+/g, " ").trim();
      if (t) out.push({ t: t, i: m.index });
    }
    return out;
  }
  function pdfSnippet(raw, tons) {
    raw = cleanX(String(raw || "")).replace(/\s+/g, " ").trim();
    if (!raw) return "";
    var ws = tons.filter(function (t) { return t.length >= 2 }).slice().sort(function (a, b) { return b.length - a.length; });
    var pos = -1, M = null;
    for (var i = 0; i < ws.length && pos < 0; i++) {
      if (!M) M = pdfNormMap(raw);
      var k = M.n.indexOf(ws[i]);
      if (k >= 0) pos = M.map[k];
    }
    if (pos < 0) pos = 0;
    var segs = pdfSegs(raw);
    if (!segs.length) return raw.slice(0, 190);
    /* 검색어가 들어 있는 문장 중 핵심어가 가장 많이 걸린 문장을 고름 */
    var bestIdx = 0, bs = -1;
    segs.forEach(function (sg, idx) {
      var sc = 0;
      ws.forEach(function (w) { if (sg.t.toLowerCase().indexOf(w) >= 0) sc += 2; });
      if (sg.i <= pos && pos < sg.i + sg.t.length) sc += 3;
      if (sg.t.length >= 20 && sg.t.length <= 220) sc += 1;
      if (!/[.!?·▪]\W*$/.test(sg.t)) sc -= 6;   /* 문장이 끊긴 조각 */
      if (sc > bs) { bs = sc; bestIdx = idx; }
    });
    var st = bestIdx, en = bestIdx;
    /* 고른 문장 자체가 페이지 끝에서 끊긴 조각이면 앞의 완성된 문장으로 */
    if (!/[.!?·▪]\W*$/.test(segs[bestIdx].t) && bestIdx > 0) { st = bestIdx - 1; en = bestIdx - 1; }
    /* 앞 문장은 짧은 제목·머리말이면 함께, 뒤 문장은 190자 안에서 함께 */
    if (st > 0 && segs[st].t.length < 45 && /^[^.!?]{1,20}$/.test(segs[st - 1].t)) st--;
    var text = function (a, b) { return segs.slice(a, b + 1).map(function (x) { return x.t; }).join(" "); };
    while (en + 1 < segs.length && text(st, en + 1).length <= 210) en++;
    /* 마지막 조각이 문장 중간에서 끊겼으면 문장 경계까지 뒤로 */
    while (en > st && !/[.!?·▪]\W*$/.test(segs[en].t)) en--;
    var out = text(st, en);
    if (out.length > 230) out = cut(out, 230);
    return (st > 0 ? "…" : "") + out + (en < segs.length - 1 ? " …" : "");
  }
  /* esc() 후 한 번에 <mark> 처리 — 토큰을 길이순으로 합쳐 겹침·중복 태그를 막음
     영문 토큰은 낱말 경계만 표시하고, 한 발췌당 2곳까지만 표시 */
  function markTok(text, tons) {
    var h = esc(text);
    var ws = tons.filter(function (t) { return t.length >= 2 }).slice().sort(function (a, b) { return b.length - a.length; });
    if (!ws.length) return h;
    var re = new RegExp("(" + ws.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "gi");
    var used = 0;
    return h.replace(re, function (m, g, off, all) {
      if (used >= 2) return m;
      var first = m.charAt(0), last = m.charAt(m.length - 1);
      if (/[a-z0-9]/i.test(first) && off > 0 && /[a-z]/i.test(all.charAt(off - 1))) return m;
      if (/[a-z0-9]/i.test(last) && off + m.length < all.length && /[a-z]/i.test(all.charAt(off + m.length))) return m;
      used++;
      return "<mark>" + m + "</mark>";
    });
  }
  function pdfHitHtml(x) {
    var d = x.d, href = d.viewUrl || d.url || "", nb = docNote(d);
    return '<div class="nh-hit">' +
      '<div class="nh-hit-top">' +
        '<span class="nh-cat c-' + esc(d.category) + '">' + esc(d.cat || d.category) + '</span>' +
        '<span class="nh-hit-meta">' +
          '<span class="nh-hit-p">p.' + x.p + '</span>' +
          '<a class="nh-hit-a" href="' + esc(href) + '" target="_blank" rel="noopener" title="원문 PDF 열기" aria-label="원문 PDF 열기">↗</a>' +
        '</span>' +
      '</div>' +
      '<a class="nh-hit-t" href="' + esc(href) + '" target="_blank" rel="noopener" title="' + esc(d.title) + '">' + esc(d.title) + '</a>' +
      (nb ? '<span class="nh-hit-note">(' + esc(nb) + ')</span>' : "") +
      '<div class="nh-hit-x">' + markTok(x.sn, x.tok) + '</div></div>';
  }
  function pdfFold(hits) {
    if (!hits || !hits.length) return "";
    var sub = hits.length + "건 · " + shortDocName(hits[0].d.title) + " p." + hits[0].p;
    var body = pdfHitHtml(hits[0]);
    if (hits.length > 1) {
      body += '<details class="nh-fold nh-subfold"><summary><span class="nh-fs-t">나머지 ' + (hits.length - 1) + '건 더 보기</span></summary><div class="nh-foldbody">' +
        hits.slice(1).map(pdfHitHtml).join("") + '</div></details>';
    }
    body += '<p class="nh-lim">핵심 PDF 31종·한글 서식 52종·추가 자료 41종 본문에서 찾은 구절이에요. 스캔본 8종은 OCR로 읽어 오탈자가 있을 수 있어요.</p>';
    return fold("원문 발췌", sub, body);
  }
  function pdfBox(q) {
    return pdfFold(pdfSearch(q));
  }

  /* ---------------- 답 만들기 ---------------- */
  function annConcl(row, ts) {
    var html = '<b>' + esc(row.m ? row.m + "월 · " : "") + esc(row.t) + '</b>';
    if (row.d) html += ' ' + mark(cut(row.d, 150), ts);
    return conclBox(html, "일정");
  }
  function annLinkFold(row) {
    var ids = row.ids || [];
    var rows = '<a class="nh-f" href="annual.html"><span class="nh-k">일정</span><span class="nh-ft">연간업무계획에서 보기</span><span class="nh-ar" aria-hidden="true">→</span></a>';
    ids.slice(0, 3).forEach(function (id) {
      var it = IDX.byId[id];
      if (it) rows += '<a class="nh-f" href="' + itemUrl(it) + '"><span class="nh-k">자료</span><span class="nh-ft">' + esc(it.n) + '</span><span class="nh-ar" aria-hidden="true">↗</span></a>';
    });
    return fold("연간 일정", row.m ? row.m + "월 · " + row.t : row.t, '<div class="nh-fs">' + rows + '</div>');
  }
  function answer(q) {
    if (!IDX || !IDX.has) return "<p>자료를 아직 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>";
    var R = rank(q), ts = R.ts, qc = R.qc;
    if (!ts.length) return "<p>궁금한 업무나 서식 이름을 넣어 물어봐 주세요. 예: <b>검수서 양식</b>, <b>교육자료 어디 있어?</b>, <b>급식소위원회 몇 번 해?</b></p>";
    var wantForm = FORMQ.test(q), wantWhen = WHENQ.test(q);
    var intent = null; INTENTS.forEach(function (x) { if (!intent && x.q.test(q)) intent = x; });
    var KF = null; KFAQ.forEach(function (x) { if (!KF && x.re.test(q) && (intent ? x[intent.k] : x.any)) KF = x; });
    if (KF && !intent) intent = INTENTS.filter(function (x) { return x.k === KF.any; })[0];

    var best = R.items[0];
    var ok = !!(best && best.r.cov >= 0.3 && (best.r.s >= 9 || (best.r.cov >= 0.5 && best.r.s >= 4)));
    var annBest = R.ann[0], gyBest = R.gy[0];
    var pdfHits = pdfSearch(q);

    // 0) 메뉴·이용안내 질문은 안내 카드로
    var gd = null; GUIDES.forEach(function (x) { if (!gd && x.re.test(q)) gd = x; });
    if (gd) {
      var rel = ok ? '<p class="nh-more">관련 자료: <a href="archive-preview.html?item=' + encodeURIComponent(best.it.id) + '">' + esc(best.it.n) + '</a> <small class="nh-path2">' + esc(best.it.c + " › " + best.it.sub) + '</small></p>' : "";
      return guideCard(gd) + rel;
    }

    // 0-1) 계기교육(급식달력) — 이름·본문이 맞으면 카드로
    if (gyBest && gyBest.r.s >= 8 && (!ok || gyBest.r.s >= best.r.s)) {
      var relg = ok ? '<p class="nh-more">관련 자료: <a href="archive-preview.html?item=' + encodeURIComponent(best.it.id) + '">' + esc(best.it.n) + '</a></p>' : "";
      return gyCard(gyBest.row, ts) + relg;
    }

    // 1) 연간 일정이 더 잘 맞는 질문(시기·월)이면 일정부터
    if (annBest && (!ok || wantWhen) && annBest.r.s >= 16) {
      var annMore = R.ann.length > 1 ? '<p class="nh-more">다른 일정: ' + R.ann.slice(1, 3).map(function (x) { return esc((x.row.m ? x.row.m + " " : "") + x.row.t); }).join(" · ") + '</p>' : "";
      return annConcl(annBest.row, ts) + annLinkFold(annBest.row) + annMore + pdfFold(pdfHits);
    }

    if (!ok) {
      if (gyBest) return gyCard(gyBest.row, ts) + pdfFold(pdfHits);
      if (annBest && annBest.r.s >= 8) return annConcl(annBest.row, ts) + annLinkFold(annBest.row) + pdfFold(pdfHits);
      return noData(q, ts, pdfFold(pdfHits));
    }

    var top = best.it, KT = KF ? IDX.byId[KF.id] : null;
    var F = FAQ[top.id];
    KFAQ.forEach(function (x) { if (!F && x.re.test(q) && intent && x[intent.k]) { F = x; if (KT) top = KT; } });
    var name = String(top.n || "").replace(/\(.*\)/, "").trim();

    var law = lawFoldFromItem(top, pdfHits, ts);
    var pdfLaw = lawFoldFromPdf(pdfHits);
    var bs = bestSent(top, ts, intent, true);
    var lawPick = pickLawSentence(law, ts, intent);
    var cyMain = (top.cy || "").replace(/\(.*$/, "").trim(), cyNote = ((top.cy || "").match(/\((.*)\)/) || [])[1] || "";

    // 2) 결론 한 줄/짧은 답변
    var direct = "";
    if (F && intent && F[intent.k]) { direct = F[intent.k]; }
    else if (intent && intent.k === "freq" && bs && /\d\s*(회|번)|매일|매주|매월|매년/.test(bs.t)) {
      direct = '<b>' + esc(toChat(bs.t)) + '</b><span class="nh-sup">근거: ' + esc(bs.src || bs.h) + (top.cy ? ' · 아카이브 정리 주기: ' + esc(top.cy) : '') + '</span>';
      bs = null;
    } else if (intent && intent.k === "freq" && top.cy) {
      direct = /\d\s*회|매일|매주|매월|매년/.test(cyMain)
        ? '<b>' + esc(josa(name, "은", "는")) + ' ' + esc(cyMain) + '</b> 해야 해요.' + (cyNote ? ' (' + esc(cyNote) + ')' : '') + '<span class="nh-sup">근거: 아카이브 업무 정리(주기)</span>'
        : esc(name) + ' 주기 → <b>' + esc(top.cy) + '</b>';
      if (bs && !/\d\s*(회|번)|매일|매월|매주/.test(bs.t)) bs = null;
    } else if (intent && intent.k === "period" && top.cy) {
      direct = esc(name) + ' 주기 → <b>' + esc(top.cy) + '</b>';
    } else if (intent && intent.k === "when" && top.cy && /월|학기|초|시기/.test(top.cy)) {
      var cyShow = (cyNote && /월|학기|초|중|말|분기|상반기|하반기|이후|이전|까지|때/.test(cyNote)) ? cyNote : (top.cy || cyMain);
      direct = esc(name) + ' 시기 → <b>' + esc(cyShow) + '</b>';
      if (bs && !/\d+\s*월|학기|이전|까지/.test(bs.t)) bs = null;
    }

    if (!direct) {
      if (lawPick) {
        var pref = "";
        if (law && law.cites.length) pref = "「" + esc(law.cites[0].name) + "」" + (law.cites[0].art ? " " + esc(law.cites[0].art) : "") + "에 따르면, ";
        else if (law && law.sub) pref = "「" + esc(law.sub) + "」에 따르면, ";
        direct = pref + esc(toChat(lawPick.t));
      } else if (bs && bs.hits > 0) {
        var srcP = bs.src ? "「" + esc(bs.src) + "」 " : "";
        direct = srcP + esc(toChat(bs.t));
      } else {
        var pc = pdfConcl(pdfHits, ts);
        if (pc) direct = pdfConclPrefix(pc.d) + esc(toChat(pc.t));
      }
    }
    if (!direct) direct = '<b>' + esc(top.n) + '</b> 자료에 관련 내용이 있어요. 아래 원문에서 확인해 보세요.';

    var h = conclBox(direct, "결론");

    // 3) 자료 위치는 얇은 한 줄로
    h += locLine(top);

    // 4) 접이식 출처 목록 (법적 근거 / 관련 문서·서식 / 원문 발췌)
    var folds = "";
    var lf = law || pdfLaw;
    if (lf) folds += fold("법적 근거", lf.sub, lf.body);

    // 4-1) 파일(서식)
    var files = [], seen = {};
    var pool = [top].concat(R.items.slice(1, 3).map(function (x) { return x.it; }));
    pool.forEach(function (it, idx) {
      (it.f || []).forEach(function (f) {
        var lt = String(f.t || "").toLowerCase(), hit = 0;
        ts.forEach(function (t) { if (t.length >= 2 && lt.indexOf(t) >= 0) hit++; });
        var already = seen[driveId(f.u) || lt];
        if (already) return;
        if (hit || (wantForm && idx === 0)) { seen[driveId(f.u) || lt] = 1; files.push({ f: f, hit: hit, own: idx === 0 }); }
      });
    });
    files.sort(function (a, b) { return (b.hit - a.hit) || ((b.own ? 1 : 0) - (a.own ? 1 : 0)); });
    var docList = [], seenD = {};
    pdfHits.forEach(function (x) {
      var k = x.d.id;
      if (seenD[k]) return; seenD[k] = 1; docList.push(x.d);
    });
    var siteHits = [], seenS = {};
    [top].concat(R.items.slice(1, 3).map(function (x) { return x.it; })).forEach(function (it) {
      (it.sites || []).forEach(function (x) {
        if (seenS[x.d]) return;
        var c = nrm(x.n + " " + x.d);
        if (ts.some(function (t) { return t.length >= 2 && c.indexOf(t) >= 0; })) { seenS[x.d] = 1; siteHits.push(x); }
      });
    });
    folds += docsFold(files.slice(0, 6).map(function (x) { return x.f; }), docList.slice(0, 3), siteHits.slice(0, 2), wantForm);
    folds += pdfFold(pdfHits);
    h += '<div class="nh-folds">' + folds + '</div>';

    if (wantForm && !files.length) h += '<p class="nh-lim">이 업무에는 아직 올려 둔 서식 파일이 없어요. 자료실의 참고자료를 확인해 보세요.</p>';
    if (/레시피|레서피|조리법/.test(q)) {
      var qTok = ts.filter(function (t) { return t.length >= 2 && !/^(레시피|레서피|조리법|표준레시피|학교급식레시피)$/.test(t); });
      var dishHit = files.some(function (x) { return x.hit > 0 && qTok.some(function (t) { return nrm(x.f.t).indexOf(t) >= 0; }); });
      if (!dishHit) h += '<p class="nh-lim">개별 메뉴(예: 잡채·꽃빵) 레시피는 아카이브에 없어요. 위 자료의 <b>레시피북 PDF·표준레시피</b>에서 학교 실정에 맞게 활용해 주세요.</p>';
    }

    // 5) 같은 곳에서 함께 보면 좋은 자료 — 얇은 칩 한 줄
    h += relatedChips(R.items);
    if (R.ann.length && !annBest) {
      var ar = R.ann[0].row;
      h += '<div class="nh-rel"><span class="nh-rel-t">연간 일정</span><a class="nh-chip" href="annual.html">' + esc((ar.m ? ar.m + "월 · " : "") + ar.t) + '</a></div>';
    }
    return h;
  }

  /* ---------------- 화면 ---------------- */
  var css = '.nh-beta{font-style:normal;font-size:11px;font-weight:800;background:#fff1de;color:#b5651d;border:1px solid #f1cf9f;border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:2px}.nh-betanote{font-size:13px;line-height:1.55;color:#7a5a2a;background:#fff8ec;border-bottom:1px solid #f1e3c8;padding:8px 14px}.nh-fab{position:fixed;right:20px;bottom:20px;z-index:80;display:flex;align-items:center;gap:8px;background:#1d232b;color:#fff;border:0;border-radius:999px;padding:13px 18px;font:700 15.5px "Noto Sans KR",sans-serif;box-shadow:0 10px 26px -8px rgba(0,0,0,.45);cursor:pointer}.nh-fab img{width:28px;height:28px;object-fit:contain;margin:-4px 0}' +
    '.nh-panel{position:fixed;right:20px;bottom:84px;z-index:81;width:min(430px,calc(100vw - 32px));height:min(640px,calc(100vh - 120px));background:#fffdf8;border:1px solid #e7e0d3;border-radius:20px;box-shadow:0 24px 60px -20px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden;font-family:"Noto Sans KR",sans-serif;color:#1d232b}.nh-panel[hidden]{display:none}' +
    '.nh-top{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #efe9dd;background:#f6f2ea}.nh-top img{width:34px;height:34px;object-fit:contain}.nh-top b{font-size:16.5px}.nh-top small{display:block;font-size:12.5px;color:#6b7280;font-weight:500}.nh-x{margin-left:auto;border:0;background:none;font-size:24px;cursor:pointer;color:#6b7280}' +
    '.nh-msgs{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:15.5px;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere}.nh-m{max-width:94%;border-radius:14px;padding:10px 13px;word-break:keep-all;overflow-wrap:anywhere}.nh-m p{margin:0 0 6px}.nh-m p:last-child{margin:0}.nh-me{align-self:flex-end;background:#1d232b;color:#fff}.nh-bot{align-self:flex-start;background:#fff;border:1px solid #e7e0d3}.nh-bot a{color:#2f58b5}.nh-bot mark{background:#fbefc9;color:inherit;border-radius:2px;padding:0 1px}' +
    '.nh-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.nh-chips button{border:1px solid #e7e0d3;background:#fffdf8;border-radius:999px;padding:6px 11px;font:600 13.5px "Noto Sans KR",sans-serif;color:#4a5568;cursor:pointer}' +
    '.nh-fs{display:flex;flex-direction:column;gap:6px;margin:6px 0}.nh-f{display:flex;align-items:center;flex-wrap:nowrap;gap:8px;border:1px solid #c9d6f5;border-radius:10px;padding:7px 10px;text-decoration:none;color:#1d232b;font-weight:700;font-size:14px;background:#fff;min-width:0}.nh-f:hover{border-color:#3d6fd8}.nh-k{flex:none;font-size:11.5px;background:#e8efff;color:#2f58b5;border-radius:5px;padding:1px 6px}.nh-ft{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nh-sz{flex:none;font-size:11.5px;color:#8b93a3;font-weight:600}.nh-ar{flex:none;font-size:13.5px;color:#6b7280}' +
    '.nh-where{background:#f3f7f1;border:1px solid #cfe3d2;border-radius:12px;padding:9px 11px;margin:2px 0 8px;font-size:14.5px;line-height:1.5}.nh-where b{display:block;font-size:15.5px;margin:2px 0 1px}.nh-where .nh-wt{font-size:12px;font-weight:800;color:#2e7d55;letter-spacing:.02em}.nh-path{display:block;color:#4a5568;font-size:13.5px}.nh-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:5px}.nh-go2{font-size:13.5px;font-weight:800;color:#2f58b5;text-decoration:none}.nh-go2:hover{text-decoration:underline}.nh-where-ann{background:#fdf6e8;border-color:#efd9b0}.nh-where-ann .nh-wt{color:#b5651d}.nh-annd{font-size:14px;color:#4a5568;margin-top:3px}.nh-more-in{margin-top:4px}.nh-where-gy{background:#eef4fb;border-color:#c8dcf3}.nh-where-gy .nh-wt{color:#2f5fd0}.nh-where-gd{background:#f6f3fb;border-color:#dcd2f0}.nh-where-gd .nh-wt{color:#6b4bb0}' +
    '.nh-card{border-top:1px dashed #e7e0d3;margin-top:6px;padding-top:8px}.nh-card:first-child{border:0;margin:0;padding:0}.nh-ct{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.nh-ct small{color:#6b7280;font-size:12.5px}.nh-cat{flex:none;white-space:nowrap;font-size:11.5px;font-weight:800;border-radius:999px;padding:1px 8px;background:#efeee8}.nh-cat.c-운영{background:#fdf0e1;color:#9a5a17}.nh-cat.c-위생{background:#e8efff;color:#2f58b5}.nh-cat.c-교육{background:#e5f4ea;color:#2c7a47}' +
    '.nh-ans{font-size:15.5px;background:#f6f2ea;border-radius:10px;padding:9px 11px;margin:0 0 8px!important}.nh-ans b{color:#1d232b}.nh-bad{margin-top:8px;font-size:12.5px;color:#8a8577}.nh-bad button{border:1px solid #E3E0D6;background:#fff;border-radius:999px;padding:3px 10px;font-size:12.5px;color:#6B6455;cursor:pointer}.nh-src{font-size:12.5px;color:#8a6a3a}.nh-sup{display:block;margin-top:6px;font-size:14px;color:#4a5568}.nh-sn{font-size:14px;color:#4a5568;margin:6px 0!important}.nh-sn span{font-weight:700;color:#8a6a3a;margin-right:4px}.nh-go{display:inline-block;font-weight:700;font-size:14px;margin-top:2px}.nh-more{font-size:13.5px;color:#6b7280}.nh-more a{font-weight:700}.nh-path2{color:#8b93a3;font-size:12px}.nh-lim{font-size:12.5px;color:#8b93a3;margin-top:8px!important;border-top:1px dashed #e7e0d3;padding-top:6px}' +
    '.nh-doc{margin-top:8px;border-top:1px dashed #e7e0d3;padding-top:8px}.nh-doc-h{display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:800;color:#2f58b5;margin-bottom:4px}.nh-hit{border:1px solid #dbe4f7;background:#f7f9ff;border-radius:10px;padding:7px 9px;margin:5px 0;font-size:13.5px;line-height:1.55;min-width:0}.nh-hit-top{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:nowrap;margin-bottom:3px;min-width:0}.nh-hit-top .nh-cat{flex:0 0 auto}.nh-hit-meta{display:flex;align-items:center;gap:5px;flex:0 0 auto;flex-shrink:0;margin-left:auto;white-space:nowrap}.nh-hit-t{display:block;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;font-size:13.5px;line-height:1.45;color:#1d232b;font-weight:800;text-decoration:none}.nh-hit-t:hover,.nh-hit-t:focus{text-decoration:underline;color:#2f58b5}.nh-hit-note{display:inline-block;margin-top:2px;font-size:11px;font-weight:700;color:#6b7280;background:#edf0f6;border-radius:4px;padding:0 5px;line-height:1.5}.nh-hit-p{flex:none;font-size:11.5px;font-weight:800;color:#4a5568;background:#e9edf6;border-radius:5px;padding:1px 6px;white-space:nowrap}.nh-hit-a{flex:none;font-size:14px;font-weight:800;color:#2f58b5;text-decoration:none;line-height:1}.nh-hit-x{margin-top:3px;color:#334155;font-size:13.5px;word-break:keep-all;overflow-wrap:anywhere}.nh-hit-x mark{background:#fbefc9;color:inherit;padding:0 1px;border-radius:2px}.nh-cat.c-hygiene{background:#e8efff;color:#2f58b5}.nh-cat.c-policy{background:#fdf0e1;color:#9a5a17}.nh-cat.c-recipe{background:#f3e9fb;color:#6b3fa0}.nh-cat.c-edu{background:#e5f4ea;color:#2c7a47}' +
    '.nh-concl{background:#f2f7ff;border:1px solid #d7e3fb;border-left:4px solid #3d6fd8;border-radius:12px;padding:10px 12px;margin:0 0 6px;font-size:15.5px;line-height:1.65;font-weight:500;word-break:keep-all;overflow-wrap:anywhere}.nh-ctag{display:inline-block;font-size:11px;font-weight:800;color:#2f58b5;background:#e3ecfe;border-radius:999px;padding:1px 8px;margin-right:6px;vertical-align:2px;letter-spacing:.02em}.nh-concl-t{display:inline}.nh-concl b{color:#16202e;font-weight:800}.nh-concl .nh-sup{display:block;margin-top:6px;padding-top:5px;border-top:1px dashed #d5e1f5;font-size:12.5px;color:#5b6470;line-height:1.5}' +
    '.nh-loc{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;min-width:0;padding:5px 8px;margin:0 0 8px;background:#f4f8f3;border:1px solid #d6e6d8;border-radius:9px;font-size:12.5px;line-height:1.4}.nh-loc-t{flex:none;font-weight:800;color:#2e7d55}.nh-loc-a{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800;color:#1d232b;text-decoration:none}.nh-loc-p{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#6b7280}.nh-loc-go{flex:none;margin-left:auto;font-weight:800;color:#2f58b5;text-decoration:none;white-space:nowrap}' +
    '.nh-folds{display:flex;flex-direction:column;gap:6px;margin:0 0 8px}.nh-fold{border:1px solid #e3e6ee;background:#fbfcff;border-radius:10px;overflow:hidden}.nh-fold>summary{list-style:none;display:flex;align-items:center;gap:6px;padding:8px 10px;cursor:pointer;font-size:14px;font-weight:800;color:#2b3445;line-height:1.4;word-break:keep-all}.nh-fold>summary::-webkit-details-marker{display:none}.nh-fold>summary::before{content:"▸";flex:none;color:#7a8699;font-size:13px}.nh-fold[open]>summary::before{content:"▾"}.nh-fs-t{flex:none}.nh-fold-sub{margin-left:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;font-weight:600;color:#6b7280;text-align:right}.nh-foldbody{padding:6px 10px 10px;border-top:1px dashed #e5e8f0;font-size:14px;line-height:1.65;word-break:keep-all;overflow-wrap:anywhere}.nh-subfold{margin-top:4px;background:#fff}' +
    '.nh-law-cites{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 6px}.nh-law-chip{display:inline-block;font-size:12.5px;font-weight:800;color:#2f58b5;background:#eef3ff;border:1px solid #d3dff8;border-radius:999px;padding:2px 9px;text-decoration:none;white-space:nowrap}.nh-law-txt{max-height:220px;overflow:auto;font-size:13.5px;color:#334155;line-height:1.65}.nh-law-txt p{margin:0 0 6px}.nh-src-link{display:inline-block;margin-top:4px;font-size:12.5px;font-weight:700;color:#2f58b5;text-decoration:none}' +
    '.nh-rel{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0 0;font-size:12.5px;color:#6b7280}.nh-rel-t{flex:none;font-weight:800;color:#8a6a3a}.nh-chip{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;font-weight:700;color:#2f58b5;background:#f2f6ff;border:1px solid #d3dff8;border-radius:999px;padding:2px 9px;text-decoration:none}' +
    '.nh-in{display:flex;gap:8px;padding:12px;border-top:1px solid #efe9dd;background:#fff}.nh-in input{flex:1;min-width:0;border:1.5px solid #1d232b;border-radius:12px;padding:10px 12px;font:inherit;font-size:15.5px;outline:0}.nh-in button{border:0;background:#2f58b5;color:#fff;border-radius:12px;padding:0 16px;font:700 15px "Noto Sans KR",sans-serif;cursor:pointer}' +
    '@media(max-width:640px){.nh-fab{right:14px;bottom:14px;padding:12px 15px}.nh-panel{right:8px;left:8px;width:auto;bottom:76px;height:calc(100vh - 150px)}}';
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var fab = document.createElement("button"); fab.className = "nh-fab"; fab.innerHTML = '<img src="assets/chan.png" alt="">아카이브 도우미<em class="nh-beta">베타</em>'; fab.setAttribute("aria-label", "아카이브 도우미 열기");
  var pn = document.createElement("section"); pn.className = "nh-panel"; pn.hidden = true; pn.setAttribute("aria-label", "아카이브 도우미");
  pn.innerHTML = '<div class="nh-top"><img src="assets/chan.png" alt=""><div><b>아카이브 도우미 <em class="nh-beta">베타</em></b><small>자료 위치와 서식을 찾아 드려요</small></div><button class="nh-x" aria-label="닫기">×</button></div><div class="nh-betanote">아직 완전한 기능이 아닙니다. 선생님들의 의미 있는 질문이 챗봇을 더욱 빛나게 해 줄 거예요.</div><div class="nh-msgs" id="nhMsgs"></div><form class="nh-in"><input id="nhIn" placeholder="예: 검수서 양식 어디 있어?" autocomplete="off"><button>보내기</button></form>';
  document.body.appendChild(fab); document.body.appendChild(pn);
  var msgs = pn.querySelector("#nhMsgs"), inp = pn.querySelector("#nhIn");
  var SK = "na-helper-chat";
  function save() { try { sessionStorage.setItem(SK, JSON.stringify({ h: msgs.innerHTML, o: !pn.hidden, v: inp.value })) } catch (e) {} }
  try { var sv = JSON.parse(sessionStorage.getItem(SK) || "null"); if (sv && sv.h) { msgs.innerHTML = sv.h; inp.value = sv.v || ""; if (sv.o) { pn.hidden = false; setTimeout(function () { msgs.scrollTop = msgs.scrollHeight }, 0); load() } } } catch (e) {}
  window.addEventListener("pagehide", save);
  function add(cls, html) { var d = document.createElement("div"); d.className = "nh-m " + cls; d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; save(); return d }
  var EX = ["보존식 보관 기준", "검수서 양식", "교육자료 어디 있어?", "급식소위원회 몇 번 해야 해?", "음식물 쓰레기 줄이기 교육", "보건증 유효기간", "학부모 모니터링 가정통신문", "연간업무계획 3월"];
  function hello() { add("nh-bot", '<p>안녕하세요! 자료실·서식모음·연간업무계획과 <b>핵심 PDF 31종·한글 서식·추가 자료 본문</b>에서 자료와 원문 구절을 찾아 드려요.</p><p>업무 이름이나 궁금한 내용을 물어보세요.</p><div class="nh-chips">' + EX.map(function (e) { return '<button type="button">' + esc(e) + '</button>' }).join("") + '</div>') }
  function custom(q, A) {
    var nq = nrm(q), best = null, bl = 0;
    (A || []).forEach(function (a) {
      if (!a || a.ov) return;
      (a.keys || []).concat(a.q ? [a.q] : []).forEach(function (k) {
        var nk = nrm(k);
        if (nk.length >= 2 && nq.indexOf(nk) >= 0 && nk.length > bl) { best = a; bl = nk.length }
      })
    });
    if (!best) return null;
    var h = conclBox(esc(best.a || "").replace(/\n/g, "<br>"), "결론");
    if (best.links && best.links.length) {
      h += '<div class="nh-fs">' + best.links.map(function (l) {
        var dl = /drive\.usercontent|export=download|assets\/docs\//.test(l.u);
        return '<a class="nh-f" href="' + esc(l.u) + '"' + (dl ? ' download' : ' target="_blank" rel="noopener"') + '><span class="nh-k">' + esc(l.k || (dl ? "파일" : "바로가기")) + '</span><span class="nh-ft">' + esc(l.t) + '</span><span class="nh-ar" aria-hidden="true">' + (dl ? "⬇" : "↗") + '</span></a>';
      }).join("") + '</div>';
    }
    return h + '<p class="nh-src">선생님들이 정리한 답이에요.</p>';
  }
  function ask(q) {
    q = (q || "").trim(); if (!q) return;
    add("nh-me", esc(q)); inp.value = "";
    var b = add("nh-bot", "<p>찾고 있어요…</p>");
    /* 모바일에서 Firestore(AP)·PDF 색인이 느리거나 실패해도 기다리느라 멈추지 않게 각각 제한 시간을 둬요.
       PDF 색인은 백그라운드에서 계속 받아 두고, 다 받아지면 다음 질문부터 반영돼요. */
    var LOADP = withTimeout(Promise.resolve().then(load), 6000, null);
    var AP = withTimeout(Promise.resolve().then(function () {
      return (window.NA_AUTH && NA_AUTH.getAnswers) ? NA_AUTH.getAnswers() : [];
    }), 2500, []);
    var PDFP = withTimeout(Promise.resolve().then(loadPdf), 3000, null);
    Promise.all([LOADP, AP, PDFP]).then(function (r) {
      if (!r[0]) { b.innerHTML = "<p>자료를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>"; msgs.scrollTop = msgs.scrollHeight; save(); return; }
      var ch = custom(q, r[1] || []), ah = ch || answer(q), miss = !ch && /찾지 못했어요|불러오지 못했어요/.test(ah);
      b.innerHTML = ah + (miss ? "" : '<div class="nh-bad"><button type="button" data-bq="' + esc(q) + '">원하는 답이 아니에요</button></div>');
      msgs.scrollTop = msgs.scrollHeight; save();
      try { window.NA_AUTH && NA_AUTH.logQ && NA_AUTH.logQ(q, !miss) } catch (e) {}
    }).catch(function () {
      b.innerHTML = "<p>자료를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>";
      msgs.scrollTop = msgs.scrollHeight; save();
    });
  }
  fab.onclick = function () { pn.hidden = !pn.hidden; if (!pn.hidden) { if (!msgs.children.length) hello(); inp.focus(); load() } save() };
  pn.querySelector(".nh-x").onclick = function () { pn.hidden = true; save() };
  inp.addEventListener("input", save);
  pn.querySelector("form").onsubmit = function (e) { e.preventDefault(); ask(inp.value) };
  msgs.addEventListener("click", function (e) {
    var bq = e.target.closest("[data-bq]");
    if (bq) { try { window.NA_AUTH && NA_AUTH.badQ && NA_AUTH.badQ(bq.dataset.bq) } catch (x) {} bq.parentNode.innerHTML = "알려 주셔서 고마워요. 관리자 선생님들이 답을 보완할게요."; save(); return }
    var b = e.target.closest(".nh-chips button"); if (b) ask(b.textContent)
  });
  window.NAHelper = {
    open: function (q) { pn.hidden = false; if (!msgs.children.length) hello(); if (q) ask(q) },
    answer: function (q) {
      return Promise.all([withTimeout(Promise.resolve().then(load), 6000, null), withTimeout(Promise.resolve().then(loadPdf), 3000, null)])
        .then(function (r) { return r[0] ? answer(q) : "<p>자료를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>"; });
    }
  };
}();
