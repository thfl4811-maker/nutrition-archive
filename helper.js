/* 아카이브 도우미 v2 — 자료실·서식모음·연간업무계획을 한 번에 찾아 위치까지 알려 주는 검색형 챗봇
   · data/search.json(업무 자료) + data/forms.json(서식·파일) + data/annual.json(연간 일정) 통합 검색
   · admin.html에서 고친 자료 이름·링크(na-overrides.js 덮어쓰기)도 반영
   · 답에는 '어디에 있는지(분류 › 소분류 › 자료명)'와 바로가기·내려받기 버튼을 함께 보여 줌
   · 핵심 PDF 23종(data/pdf-meta.json + data/pdf-index/*.json)은 첫 질문 때 지연 로딩해
     본문 구절과 쪽수(p.N)까지 찾아 줌 — 스캔본 7종·글자 깨짐 1종·HWP 파일 속 글자는 제외 */
!function () {
  if (window.__naHelper) return; window.__naHelper = 1;
  var IDX = null, loading = null;
  var PDF = null, pdfLoading = null, PDFV = "20261222a";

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
    });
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
      if (x.length >= 2 || /[a-z0-9]/i.test(x)) add(x);
      (SYN[x.toLowerCase()] || []).forEach(add);
      (SYN[w.toLowerCase()] || []).forEach(add);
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
  function sents(x) {
    return String(x || "").replace(/\s+/g, " ").split(/(?<=[다요음함됨임])\.\s+|(?<=\s)(?=[①②③④⑤⑥⑦⑧⑨]|\d+\.\s|[■□○●▶•※]\s)/).map(function (t) { return t.trim() }).filter(function (t) { return t.length >= 8 && t.length <= 260 })
  }
  function srcOf(x) {
    var m = String(x || "").match(/출처\s*[:：]\s*([^\n]{2,60})/);
    return m ? m[1].replace(/\s+/g, " ").trim().slice(0, 60) : "";
  }
  function josa(w, a, b) {
    var c = String(w || "").charCodeAt(String(w || "").length - 1);
    if (c < 0xac00 || c > 0xd7a3) return w + a;
    return w + (((c - 0xac00) % 28) ? a : b);
  }
  function cut(t) { return t.length > 190 ? t.slice(0, 185) + "…" : t }
  function mark(t, ts) {
    var h = esc(t);
    ts.forEach(function (w) {
      if (w.length < 2) return;
      var re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      h = h.replace(re, function (m) { return "<mark>" + m + "</mark>" });
    });
    return h;
  }
  function bestSent(it, ts, intent) {
    var best = null, bs = 0;
    (it.s || []).forEach(function (sec) {
      if (/서식|사이트/.test(sec.h || "")) return;
      sents(sec.x).forEach(function (t) {
        var lt = t.toLowerCase(), sc = 0;
        ts.forEach(function (w) { if (lt.indexOf(w) >= 0) sc += 3 });
        if (intent && intent.s.test(t)) sc += 5;
        if (/근거|절차|매뉴얼/.test(sec.h || "")) sc += 1;
        if (t.length > 200) sc -= 1;
        if (t.length < 25) sc -= 4;
        if (sc > bs) { bs = sc; best = { t: t, h: sec.h, src: srcOf(sec.x) } }
      });
    });
    return bs >= 5 ? best : null;
  }
  function snippet(it, ts) {
    for (var k = 0; k < (it.s || []).length; k++) {
      var sec = it.s[k], x = sec.x || "", lx = x.toLowerCase();
      for (var j = 0; j < ts.length; j++) {
        var i = lx.indexOf(ts[j]);
        if (i >= 0) {
          var a = Math.max(0, i - 60), b = Math.min(x.length, i + 140);
          return { h: sec.h, t: (a > 0 ? "…" : "") + x.slice(a, b) + (b < x.length ? "…" : "") };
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
      (f.s ? '<span class="nh-sz">' + esc(f.s) + '</span>' : "") + '<span aria-hidden="true">' + (dl ? "⬇" : "↗") + '</span></a>';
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
  function annBox(row, ts) {
    var ids = row.ids || [];
    var more = ids.map(function (id) { var it = IDX.byId[id]; return it ? '<a href="archive-preview.html?item=' + encodeURIComponent(id) + '">' + esc(it.n) + '</a>' : "" }).filter(Boolean).slice(0, 3);
    return '<div class="nh-where nh-where-ann"><span class="nh-wt">📅 연간업무계획</span>' +
      '<b>' + esc(row.m ? row.m + " · " : "") + esc(row.t) + '</b>' +
      (row.d ? '<div class="nh-annd">' + mark(cut(row.d), ts) + '</div>' : "") +
      '<span class="nh-links"><a class="nh-go2" href="annual.html">연간업무계획에서 보기 →</a></span>' +
      (more.length ? '<div class="nh-annd nh-more-in">관련 자료: ' + more.join(" · ") + '</div>' : "") +
      '</div>';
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
      return '<a class="nh-f" href="' + esc(x.u) + '" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">' + esc(x.n) + '</span><span class="nh-sz">' + esc(x.d) + '</span><span aria-hidden="true">↗</span></a>';
    }).join("") + '</div>';
  }

  function noData(q, ts, pb) {
    var guess = loose(q).map(function (x) {
      return '<a class="nh-f" href="archive-preview.html?item=' + encodeURIComponent(x.it.id) + '"><span class="nh-k">자료</span><span class="nh-ft">' + esc(x.it.n) + '</span><span class="nh-sz">' + esc(x.it.c) + '</span><span aria-hidden="true">↗</span></a>';
    }).join("");
    var e = encodeURIComponent(q);
    return '<p class="nh-ans">아카이브 자료에서는 <b>' + esc(q) + '</b>에 딱 맞는 자료를 찾지 못했어요.</p>' +
      (guess ? '<p class="nh-sn"><span>이런 자료는 어떠세요?</span></p><div class="nh-fs">' + guess + '</div>' : "") +
      (pb || "") +
      PDF_LIM +
      '<div class="nh-fs">' +
      '<a class="nh-f" href="https://more.goe.go.kr/schoollunch/index.do" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">경기 미래학교급식 플랫폼(교육급식정보나눔방)</span>↗</a>' +
      '<a class="nh-f" href="https://www.law.go.kr/LSW/totalSearch.do?query=' + e + '" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">국가법령정보센터에서 「' + esc(q) + '」 찾기</span>↗</a>' +
      '<a class="nh-f" href="https://www.foodsafetykorea.go.kr/portal/search/total.do?searchTerm=' + e + '" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">식품안전나라에서 찾기</span>↗</a></div>';
  }

  /* ---------------- PDF 23종 본문 색인 (첫 질문 때 지연 로딩) ---------------- */
  var PDF_LIM = '<p class="nh-lim">핵심 PDF 23종 본문에서 원문 구절과 쪽수를 찾았어요. 스캔본·HWP 파일 속 글자는 제외돼요.</p>';
  function loadPdf() {
    if (PDF) return Promise.resolve(PDF);
    if (pdfLoading) return pdfLoading;
    var urls = ["data/pdf-meta.json?v=" + PDFV, "data/pdf-index/hygiene.json?v=" + PDFV, "data/pdf-index/policy.json?v=" + PDFV, "data/pdf-index/recipe.json?v=" + PDFV, "data/pdf-index/edu.json?v=" + PDFV];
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
          d.aliases = d.aliases && d.aliases.length ? d.aliases : (m.aliases || []);
          d.titleC = nrm([d.title].concat(d.aliases || []).join(" "));
          d._p = (d.text || []).map(function (x) { return { p: x[0], t: x[1], n: nrm(x[1]) }; });
          docs.push(d);
        });
      });
      PDF = { items: items, byId: byId, docs: docs, ok: docs.length > 0 };
      return PDF;
    });
    return pdfLoading;
  }
  function pdfCount(x, t) {
    var c = 0, i = -1;
    while ((i = x.indexOf(t, i + 1)) >= 0 && c < 12) c++;
    return c;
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
      var maxNeed = base.length, minNeed = Math.max(1, base.length - (base.length >= 3 ? 1 : 0));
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
        var hit = { d: d, p: pg.p, t: pg.t, n: n, sc: total, tok: [] };
        if (union >= maxNeed) strict.push(hit);
        else if (union >= minNeed) loose.push(hit);
      }
    });
    var pool = strict.length ? strict : loose;
    pool.sort(function (a, b) { return b.sc - a.sc });
    var out = [], perDoc = {}, picked = {};
    for (var i = 0; i < pool.length && out.length < 5; i++) {
      var x = pool[i], k = x.d.id;
      if ((perDoc[k] || 0) >= 2) continue;
      var key = k + "#" + x.p; if (picked[key]) continue; picked[key] = 1;
      perDoc[k] = (perDoc[k] || 0) + 1;
      x.tok = all.filter(function (t) { return x.n.indexOf(t) >= 0 });
      if (!x.tok.length) x.tok = base.slice();
      out.push(x);
    }
    out.forEach(function (x) { x.sn = pdfSnippet(x.t, x.tok) });
    return out;
  }
  /* 발췌문에서 검색어 위치를 중심으로 100~160자 창을 잘라요 (공백·문장부호를 무시한 정규화 위치를 원문 위치로 되돌림) */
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
  function pdfSnippet(raw, tons) {
    raw = String(raw || "");
    var ws = tons.filter(function (t) { return t.length >= 2 }).slice().sort(function (a, b) { return b.length - a.length });
    var pos = -1, M = null;
    for (var i = 0; i < ws.length && pos < 0; i++) {
      if (!M) M = pdfNormMap(raw);
      var k = M.n.indexOf(ws[i]);
      if (k >= 0) pos = M.map[k];
    }
    if (pos < 0) pos = 0;
    var LEN = 150, st = Math.max(0, pos - 46), en = Math.min(raw.length, st + LEN);
    if (en - st < LEN) st = Math.max(0, en - LEN);
    return (st > 0 ? "…" : "") + raw.slice(st, en).trim() + (en < raw.length ? "…" : "");
  }
  /* esc() 후 한 번에 <mark> 처리 — 토큰을 길이순으로 합쳐 겹침·중복 태그를 막음
     영문 토큰은 낱말 경계만 표시(예: CCP가 HACCP 안에서 강조되지 않게) */
  function markTok(text, tons) {
    var h = esc(text);
    var ws = tons.filter(function (t) { return t.length >= 2 }).slice().sort(function (a, b) { return b.length - a.length });
    if (!ws.length) return h;
    var re = new RegExp("(" + ws.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") }).join("|") + ")", "gi");
    return h.replace(re, function (m, g, off, all) {
      var first = m.charAt(0), last = m.charAt(m.length - 1);
      if (/[a-z0-9]/i.test(first) && off > 0 && /[a-z]/i.test(all.charAt(off - 1))) return m;
      if (/[a-z0-9]/i.test(last) && off + m.length < all.length && /[a-z]/i.test(all.charAt(off + m.length))) return m;
      return "<mark>" + m + "</mark>";
    });
  }
  function pdfBox(q) {
    var hits = pdfSearch(q);
    if (!hits.length) return "";
    var h = '<div class="nh-doc"><div class="nh-doc-h">📄 문서 안에서 찾았어요 (' + hits.length + '건)</div>';
    hits.forEach(function (x) {
      var d = x.d;
      h += '<div class="nh-hit"><div class="nh-hit-top">' +
        '<span class="nh-cat c-' + esc(d.category) + '">' + esc(d.cat || d.category) + '</span>' +
        '<b class="nh-hit-t">' + esc(d.title) + '</b>' +
        '<span class="nh-hit-p">p.' + x.p + '</span>' +
        '<a class="nh-hit-a" href="' + esc(d.viewUrl || d.url) + '" target="_blank" rel="noopener" title="원문 PDF 열기">↗</a>' +
        '</div><div class="nh-hit-x">' + markTok(x.sn, x.tok) + '</div></div>';
    });
    return h + '</div>';
  }

  /* ---------------- 답 만들기 ---------------- */
  function answer(q) {
    if (!IDX || !IDX.has) return "<p>자료를 아직 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>";
    var R = rank(q), ts = R.ts, qc = R.qc;
    if (!ts.length) return "<p>궁금한 업무나 서식 이름을 넣어 물어봐 주세요. 예: <b>검수서 양식</b>, <b>교육자료 어디 있어?</b>, <b>급식소위원회 몇 번 해?</b></p>";
    var wantForm = FORMQ.test(q), wantWhen = WHENQ.test(q);
    var intent = null; INTENTS.forEach(function (x) { if (!intent && x.q.test(q)) intent = x });
    var KF = null; KFAQ.forEach(function (x) { if (!KF && x.re.test(q) && (intent ? x[intent.k] : x.any)) KF = x });
    if (KF && !intent) intent = INTENTS.filter(function (x) { return x.k === KF.any })[0];

    var best = R.items[0];
    var ok = !!(best && best.r.cov >= 0.3 && (best.r.s >= 9 || (best.r.cov >= 0.5 && best.r.s >= 4)));
    var annBest = R.ann[0], gyBest = R.gy[0];
    var h = "", annShown = false;

    // 0) 메뉴·이용안내 질문은 안내 카드로
    var gd = null; GUIDES.forEach(function (x) { if (!gd && x.re.test(q)) gd = x });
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
      h += annBox(annBest.row, ts); annShown = true;
    }

    if (!ok) {
      var pb0 = pdfBox(q);
      if (h) {
        if (R.ann[1]) h += '<div class="nh-annd nh-more-in">다른 일정: ' + R.ann.slice(1, 3).map(function (x) { return esc((x.row.m ? x.row.m + " " : "") + x.row.t) }).join(" · ") + '</div>';
        return h + pb0;
      }
      if (gyBest) return gyCard(gyBest.row, ts) + pb0;
      if (annBest) return annBox(annBest.row, ts) + pb0;
      return noData(q, ts, pb0);
    }

    var top = best.it, KT = KF ? IDX.byId[KF.id] : null;
    var F = FAQ[top.id];
    KFAQ.forEach(function (x) { if (!F && x.re.test(q) && intent && x[intent.k]) { F = x; if (KT) top = KT } });
    var name = String(top.n || "").replace(/\(.*\)/, "").trim();

    // 2) 위치 안내
    h += whereBox(top);

    // 3) 바로 답
    var direct = "", bs = bestSent(top, ts, intent);
    var cyMain = (top.cy || "").replace(/\(.*$/, "").trim(), cyNote = ((top.cy || "").match(/\((.*)\)/) || [])[1] || "";
    if (intent && F && F[intent.k]) { direct = F[intent.k]; bs = null }
    else if (intent && intent.k === "freq" && bs && /\d\s*(회|번)|매일|매주|매월|매년/.test(bs.t)) { direct = mark(cut(bs.t), ts) + '<br><span class="nh-sup">근거: ' + esc(bs.src || (bs.h || "").replace(/^\S+\s/, "")) + (top.cy ? ' · 아카이브 정리 주기: ' + esc(top.cy) : '') + '</span>'; bs = null }
    else if (intent && intent.k === "freq" && top.cy) { direct = /\d\s*회|매일|매주|매월|매년/.test(cyMain) ? '<b>' + esc(josa(name, "은", "는")) + ' ' + esc(cyMain) + '</b> 해야 해요.' + (cyNote ? ' (' + esc(cyNote) + ')' : '') + '<br><span class="nh-sup">근거: 아카이브 업무 정리(주기)</span>' : esc(name) + ' 주기 → <b>' + esc(top.cy) + '</b>'; if (bs && !/\d\s*(회|번)|매일|매월|매주/.test(bs.t)) bs = null }
    else if (intent && intent.k === "period" && top.cy) { direct = esc(name) + ' 주기 → <b>' + esc(top.cy) + '</b>' }
    else if (intent && intent.k === "when" && top.cy && /월|학기|초|시기/.test(top.cy)) { var cyShow = (cyNote && /월|학기|초|중|말|분기|상반기|하반기|이후|이전|까지|때/.test(cyNote)) ? cyNote : (top.cy || cyMain); direct = esc(name) + ' 시기 → <b>' + esc(cyShow) + '</b>'; if (bs && !/\d+\s*월|학기|이전|까지/.test(bs.t)) bs = null }
    if (bs) direct += (direct ? '<br><span class="nh-sup">' : '') + mark(cut(bs.t), ts) + ' <span class="nh-src">(' + esc(bs.src ? bs.src : (bs.h || "").replace(/^\S+\s/, "")) + ')</span>' + (direct ? '</span>' : '');
    if (direct) h += '<p class="nh-ans">' + direct + '</p>';
    else if (!wantForm) h += '<p class="nh-ans"><b>' + esc(top.n) + '</b> 자료에 관련 내용이 있어요. 아래 위치에서 바로 열어 보세요.</p>';

    // 4) 파일(서식)
    var files = [], seen = {};
    var pool = [top].concat(R.items.slice(1, 3).map(function (x) { return x.it }));
    pool.forEach(function (it, idx) {
      (it.f || []).forEach(function (f) {
        var lt = String(f.t || "").toLowerCase(), hit = 0;
        ts.forEach(function (t) { if (t.length >= 2 && lt.indexOf(t) >= 0) hit++ });
        var already = seen[driveId(f.u) || lt];
        if (already) return;
        if (hit || (wantForm && idx === 0)) { seen[driveId(f.u) || lt] = 1; files.push({ f: f, hit: hit, own: idx === 0 }) }
      });
    });
    files.sort(function (a, b) { return (b.hit - a.hit) || (b.own ? 1 : 0) - (a.own ? 1 : 0) });
    var fileHits = files.filter(function (x) { return x.hit > 0 }).length;
    if (files.length) {
      h += '<p class="nh-sn"><span>' + (wantForm ? "내려받을 서식" : "이 자료의 파일") + '</span> ' + esc(top.n) + '</p><div class="nh-fs">' +
        files.slice(0, 6).map(function (x) { return fileBtn(x.f) }).join("") + '</div>';
    } else if (wantForm) {
      h += '<p>이 업무에는 아직 올려 둔 서식 파일이 없어요. 자료실의 참고자료를 확인해 보세요.</p>';
    }
    if (/레시피|레서피|조리법/.test(q)) {
      var qTok = ts.filter(function (t) { return t.length >= 2 && !/^(레시피|레서피|조리법|표준레시피|학교급식레시피)$/.test(t) });
      var dishHit = files.some(function (x) { return x.hit > 0 && qTok.some(function (t) { return nrm(x.f.t).indexOf(t) >= 0 }) });
      if (!dishHit) h += '<p class="nh-lim">개별 메뉴(예: 잡채·꽃빵) 레시피는 아카이브에 없어요. 위 자료의 <b>레시피북 PDF·표준레시피</b>에서 학교 실정에 맞게 활용해 주세요.</p>';
    }
    var siteHits = [], seenS = {};
    [top].concat(R.items.slice(1, 3).map(function (x) { return x.it })).forEach(function (it) {
      (it.sites || []).forEach(function (x) {
        if (seenS[x.d]) return;
        var c = nrm(x.n + " " + x.d);
        if (ts.some(function (t) { return t.length >= 2 && c.indexOf(t) >= 0 })) { seenS[x.d] = 1; siteHits.push(x); }
      });
    });
    if (siteHits.length) h += siteBtns(siteHits.slice(0, 4));

    // 5) 본문 발췌(질문에 걸린 부분)
    var sn = snippet(top, ts);
    if (sn && !direct) h += '<p class="nh-sn"><span>' + esc((sn.h || "").replace(/^\S+\s/, "")) + '</span> ' + mark(cut(sn.t), ts) + '</p>';

    // 6) 같은 곳에서 함께 보면 좋은 자료
    if (R.items.length > 1) {
      h += '<p class="nh-more">함께 보면 좋은 자료: ' + R.items.slice(1, 4).map(function (x) { return '<a href="' + itemUrl(x.it) + '">' + esc(x.it.n) + '</a> <small class="nh-path2">' + esc(x.it.c + " › " + x.it.sub) + '</small>' }).join(" · ") + '</p>';
    }
    if (R.ann.length && !annShown && wantWhen) {
      h += annBox(R.ann[0].row, ts); annShown = true;
    }
    h += pdfBox(q);
    h += PDF_LIM;
    return h;
  }

  /* ---------------- 화면 ---------------- */
  var css = '.nh-beta{font-style:normal;font-size:11px;font-weight:800;background:#fff1de;color:#b5651d;border:1px solid #f1cf9f;border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:2px}.nh-betanote{font-size:13px;line-height:1.55;color:#7a5a2a;background:#fff8ec;border-bottom:1px solid #f1e3c8;padding:8px 14px}.nh-fab{position:fixed;right:20px;bottom:20px;z-index:80;display:flex;align-items:center;gap:8px;background:#1d232b;color:#fff;border:0;border-radius:999px;padding:13px 18px;font:700 15.5px "Noto Sans KR",sans-serif;box-shadow:0 10px 26px -8px rgba(0,0,0,.45);cursor:pointer}.nh-fab img{width:28px;height:28px;object-fit:contain;margin:-4px 0}' +
    '.nh-panel{position:fixed;right:20px;bottom:84px;z-index:81;width:min(430px,calc(100vw - 32px));height:min(640px,calc(100vh - 120px));background:#fffdf8;border:1px solid #e7e0d3;border-radius:20px;box-shadow:0 24px 60px -20px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden;font-family:"Noto Sans KR",sans-serif;color:#1d232b}.nh-panel[hidden]{display:none}' +
    '.nh-top{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #efe9dd;background:#f6f2ea}.nh-top img{width:34px;height:34px;object-fit:contain}.nh-top b{font-size:16.5px}.nh-top small{display:block;font-size:12.5px;color:#6b7280;font-weight:500}.nh-x{margin-left:auto;border:0;background:none;font-size:24px;cursor:pointer;color:#6b7280}' +
    '.nh-msgs{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:15.5px;line-height:1.6}.nh-m{max-width:94%;border-radius:14px;padding:10px 13px}.nh-m p{margin:0 0 6px}.nh-m p:last-child{margin:0}.nh-me{align-self:flex-end;background:#1d232b;color:#fff}.nh-bot{align-self:flex-start;background:#fff;border:1px solid #e7e0d3}.nh-bot a{color:#2f58b5}.nh-bot mark{background:#fff1a8;color:inherit}' +
    '.nh-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.nh-chips button{border:1px solid #e7e0d3;background:#fffdf8;border-radius:999px;padding:6px 11px;font:600 13.5px "Noto Sans KR",sans-serif;color:#4a5568;cursor:pointer}' +
    '.nh-fs{display:flex;flex-direction:column;gap:6px;margin:6px 0}.nh-f{display:flex;align-items:center;gap:8px;border:1px solid #c9d6f5;border-radius:10px;padding:7px 10px;text-decoration:none;color:#1d232b;font-weight:700;font-size:14px;background:#fff}.nh-f:hover{border-color:#3d6fd8}.nh-k{flex:none;font-size:11.5px;background:#e8efff;color:#2f58b5;border-radius:5px;padding:1px 6px}.nh-ft{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nh-sz{flex:none;font-size:11.5px;color:#8b93a3;font-weight:600}' +
    '.nh-where{background:#f3f7f1;border:1px solid #cfe3d2;border-radius:12px;padding:9px 11px;margin:2px 0 8px;font-size:14.5px;line-height:1.5}.nh-where b{display:block;font-size:15.5px;margin:2px 0 1px}.nh-where .nh-wt{font-size:12px;font-weight:800;color:#2e7d55;letter-spacing:.02em}.nh-path{display:block;color:#4a5568;font-size:13.5px}.nh-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:5px}.nh-go2{font-size:13.5px;font-weight:800;color:#2f58b5;text-decoration:none}.nh-go2:hover{text-decoration:underline}.nh-where-ann{background:#fdf6e8;border-color:#efd9b0}.nh-where-ann .nh-wt{color:#b5651d}.nh-annd{font-size:14px;color:#4a5568;margin-top:3px}.nh-more-in{margin-top:4px}.nh-where-gy{background:#eef4fb;border-color:#c8dcf3}.nh-where-gy .nh-wt{color:#2f5fd0}.nh-where-gd{background:#f6f3fb;border-color:#dcd2f0}.nh-where-gd .nh-wt{color:#6b4bb0}' +
    '.nh-card{border-top:1px dashed #e7e0d3;margin-top:6px;padding-top:8px}.nh-card:first-child{border:0;margin:0;padding:0}.nh-ct{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.nh-ct small{color:#6b7280;font-size:12.5px}.nh-cat{font-size:11.5px;font-weight:800;border-radius:999px;padding:1px 8px;background:#efeee8}.nh-cat.c-운영{background:#fdf0e1;color:#9a5a17}.nh-cat.c-위생{background:#e8efff;color:#2f58b5}.nh-cat.c-교육{background:#e5f4ea;color:#2c7a47}' +
    '.nh-ans{font-size:15.5px;background:#f6f2ea;border-radius:10px;padding:9px 11px;margin:0 0 8px!important}.nh-ans b{color:#1d232b}.nh-bad{margin-top:8px;font-size:12.5px;color:#8a8577}.nh-bad button{border:1px solid #E3E0D6;background:#fff;border-radius:999px;padding:3px 10px;font-size:12.5px;color:#6B6455;cursor:pointer}.nh-src{font-size:12.5px;color:#8a6a3a}.nh-sup{display:block;margin-top:6px;font-size:14px;color:#4a5568}.nh-sn{font-size:14px;color:#4a5568;margin:6px 0!important}.nh-sn span{font-weight:700;color:#8a6a3a;margin-right:4px}.nh-go{display:inline-block;font-weight:700;font-size:14px;margin-top:2px}.nh-more{font-size:13.5px;color:#6b7280}.nh-more a{font-weight:700}.nh-path2{color:#8b93a3;font-size:12px}.nh-lim{font-size:12.5px;color:#8b93a3;margin-top:8px!important;border-top:1px dashed #e7e0d3;padding-top:6px}' +
    '.nh-doc{margin-top:8px;border-top:1px dashed #e7e0d3;padding-top:8px}.nh-doc-h{display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:800;color:#2f58b5;margin-bottom:4px}.nh-hit{border:1px solid #dbe4f7;background:#f7f9ff;border-radius:10px;padding:7px 9px;margin:5px 0;font-size:13.5px;line-height:1.55}.nh-hit-top{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:2px}.nh-hit-t{font-size:13.5px;color:#1d232b;font-weight:800}.nh-hit-p{font-size:11.5px;font-weight:800;color:#4a5568;background:#e9edf6;border-radius:5px;padding:1px 6px;flex:none}.nh-hit-a{margin-left:auto;font-size:14px;font-weight:800;color:#2f58b5;text-decoration:none;flex:none}.nh-hit-x{color:#334155;font-size:13.5px}.nh-hit-x mark{background:#fff1a8;color:inherit;padding:0 1px;border-radius:2px}.nh-cat.c-hygiene{background:#e8efff;color:#2f58b5}.nh-cat.c-policy{background:#fdf0e1;color:#9a5a17}.nh-cat.c-recipe{background:#f3e9fb;color:#6b3fa0}.nh-cat.c-edu{background:#e5f4ea;color:#2c7a47}' +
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
  function hello() { add("nh-bot", '<p>안녕하세요! 자료실·서식모음·연간업무계획과 <b>핵심 PDF 23종 본문</b>에서 자료와 원문 구절을 찾아 드려요.</p><p>업무 이름이나 궁금한 내용을 물어보세요.</p><div class="nh-chips">' + EX.map(function (e) { return '<button type="button">' + esc(e) + '</button>' }).join("") + '</div>') }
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
    var h = '<p class="nh-ans">' + esc(best.a || "").replace(/\n/g, "<br>") + '</p>';
    if (best.links && best.links.length) {
      h += '<div class="nh-fs">' + best.links.map(function (l) {
        var dl = /drive\.usercontent|export=download|assets\/docs\//.test(l.u);
        return '<a class="nh-f" href="' + esc(l.u) + '"' + (dl ? ' download' : ' target="_blank" rel="noopener"') + '><span class="nh-k">' + esc(l.k || (dl ? "파일" : "바로가기")) + '</span><span class="nh-ft">' + esc(l.t) + '</span><span aria-hidden="true">' + (dl ? "⬇" : "↗") + '</span></a>';
      }).join("") + '</div>';
    }
    return h + '<p class="nh-src">선생님들이 정리한 답이에요.</p>';
  }
  function ask(q) {
    q = (q || "").trim(); if (!q) return;
    add("nh-me", esc(q)); inp.value = "";
    var b = add("nh-bot", "<p>찾고 있어요…</p>");
    var AP = (window.NA_AUTH && NA_AUTH.getAnswers) ? NA_AUTH.getAnswers() : Promise.resolve([]);
    Promise.all([load(), AP.catch(function () { return [] }), loadPdf()]).then(function (r) {
      var ch = custom(q, r[1]), ah = ch || answer(q), miss = !ch && /찾지 못했어요/.test(ah);
      b.innerHTML = ah + (miss ? "" : '<div class="nh-bad"><button type="button" data-bq="' + esc(q) + '">원하는 답이 아니에요</button></div>');
      msgs.scrollTop = msgs.scrollHeight; save();
      try { window.NA_AUTH && NA_AUTH.logQ && NA_AUTH.logQ(q, !miss) } catch (e) {}
    }).catch(function () { b.innerHTML = "<p>자료를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>" });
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
    answer: function (q) { return Promise.all([load(), loadPdf()]).then(function () { return answer(q) }) }
  };
}();
