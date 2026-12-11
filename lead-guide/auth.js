// LEAD 길라잡이 — 구글 로그인 + 소속 입력 + 접속 기록 (Firebase)
// 설정값(LEAD_FB)이 비어 있으면 잠그지 않고 사이트를 그대로 연다.
const LEAD_FB = {
  apiKey: "AIzaSyCBRfQhUzcI-3VXnkZ50K3fiuG7oOISJGY",
  authDomain: "lead-guide.firebaseapp.com",
  projectId: "lead-guide",
  appId: "1:419312502486:web:782eca49b2e56009c4ab77"
};
const ADMINS = ["thfl4811@gmail.com"];

const root = document.documentElement;
if (!LEAD_FB.apiKey) {
  root.classList.remove("lead-locked");
} else {
  (async () => {
    for (let i = 0; i < 3; i++) {
      try { await start(); return; }
      catch (err) { console.warn("[LEAD auth] retry", i + 1, err); await new Promise(r => setTimeout(r, 1200 * (i + 1))); }
    }
    showGate("error", "로그인 장치를 불러오지 못했어요. 새로고침해 주세요.");
  })();
}

async function start() {
  const V = "10.12.2", B = `https://www.gstatic.com/firebasejs/${V}/`;
  const { initializeApp } = await import(B + "firebase-app.js");
  const { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, setPersistence, browserLocalPersistence } = await import(B + "firebase-auth.js");
  const { getFirestore, doc, getDoc, setDoc, addDoc, collection, getDocs, query, orderBy, limit, serverTimestamp, increment } = await import(B + "firebase-firestore.js");

  const app = initializeApp(LEAD_FB);
  const auth = getAuth(app);
  const db = getFirestore(app);
  await setPersistence(auth, browserLocalPersistence);
  getRedirectResult(auth).catch(() => {});

  window.LEAD_AUTH = { signOut: () => signOut(auth).then(() => location.reload()) };

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  let logged = false;
  onAuthStateChanged(auth, async user => {
    if (!user) { showGate("login"); bindLogin(); return; }
    const ref = doc(db, "users", user.uid);
    let prof = null;
    try { const snap = await getDoc(ref); prof = snap.exists() ? snap.data() : null; } catch (e) { console.warn(e); }
    if (!prof || !prof.school || !prof.name) {
      showGate("profile", "", user);
      bindProfile(user, ref);
      return;
    }
    await openSite(user, prof, ref, false);
  });

  function bindLogin() {
    const btn = document.getElementById("lg-google");
    if (!btn) return;
    btn.onclick = async () => {
      btn.disabled = true;
      try { await signInWithPopup(auth, provider); }
      catch (e) {
        if (String(e.code).includes("popup")) { await signInWithRedirect(auth, provider); return; }
        btn.disabled = false;
        msg("로그인하지 못했어요. 다시 눌러 주세요. (" + (e.code || e.message) + ")");
      }
    };
  }

  function bindProfile(user, ref) {
    const f = document.getElementById("lg-form");
    f.onsubmit = async ev => {
      ev.preventDefault();
      const school = f.school.value.trim(), name = f.uname.value.trim();
      if (school.length < 2) { msg("소속 학교(기관)를 적어 주세요."); return; }
      if (name.length < 2) { msg("이름을 적어 주세요."); return; }
      f.querySelector("button").disabled = true;
      const prof = { school, name };
      try {
        await setDoc(ref, { email: user.email || "", gname: user.displayName || "", name, school, firstAt: serverTimestamp() }, { merge: true });
      } catch (e) { console.warn(e); }
      await openSite(user, prof, ref, true);
    };
    f.querySelector('[data-act="out"]').onclick = () => window.LEAD_AUTH.signOut();
  }

  async function openSite(user, prof, ref, fresh) {
    if (logged) return; logged = true;
    try {
      const nm = prof.name || user.displayName || "";
      await setDoc(ref, { email: user.email || "", name: nm, school: prof.school, lastAt: serverTimestamp(), visits: increment(1) }, { merge: true });
      await addDoc(collection(db, "visits"), { uid: user.uid, email: user.email || "", name: nm, school: prof.school, at: serverTimestamp(), type: "visit", key: hashKey(), label: pageLabel(hashKey()), page: location.hash || "#" });
    } catch (e) { console.warn("[LEAD log]", e); }
    hideGate();
    addUserChip(user, prof);
    startTracking(user, prof);
    if (location.hash === "#admin" && ADMINS.includes(user.email)) location.href = "admin.html";
  }

  // 페이지 이동·서식 내려받기·템플릿 열기 기록
  function startTracking(user, prof) {
    const nm = prof.name || user.displayName || "";
    const seen = new Set([hashKey()]);
    const base = { uid: user.uid, email: user.email || "", name: nm, school: prof.school };
    const log = (type, key, label) => addDoc(collection(db, "visits"), { ...base, type, key: String(key).slice(0, 120), label: String(label || key).slice(0, 120), at: serverTimestamp() }).catch(e => console.warn("[LEAD log]", e));
    addEventListener("hashchange", () => {
      const k = hashKey();
      if (!k || k === "admin" || seen.has(k)) return;
      seen.add(k); log("page", k, pageLabel(k));
    });
    document.addEventListener("click", ev => {
      const a = ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      const href = a.href || "";
      const text = (a.getAttribute("aria-label") || a.textContent || "").replace(/\s+/g, " ").trim();
      if (/drive\.usercontent\.google\.com|drive\.google\.com|\.(hwpx?|pdf|docx?|xlsx?|pptx?|zip)(\?|$)/i.test(href) || a.hasAttribute("download")) {
        log("download", fileKey(href) || text, text || fileKey(href));
      } else if (/link24\.kr|canva\.com|miricanvas\.com|docs\.google\.com\/(presentation|document)/i.test(href)) {
        log("template", href, text || href);
      }
      if (users_inc) users_inc(a);
    }, true);
    const ref = doc(db, "users", user.uid);
    const users_inc = a => {
      const h = a.href || "";
      if (/drive\.usercontent|\.(hwpx?|pdf)(\?|$)/i.test(h) || a.hasAttribute("download")) setDoc(ref, { downloads: increment(1) }, { merge: true }).catch(() => {});
    };
  }
}

/* ---------- 기록용 이름표 ---------- */
const PAGE_NAMES = { team: "연구단 소개", ch1: "Ⅰ 분과 활동 개요", ch2: "Ⅱ 용어 해설", ch3: "Ⅲ 학생주도성 이해", ch4: "Ⅳ 2022 개정교육과정", ch5: "Ⅴ 연간 운영 흐름도", ch6: "Ⅵ 운영 사례", ch7: "Ⅶ 수업·활동 설계", cases: "운영 사례", forms: "서식 모음", guide: "생기부·Q&A", ask: "도우미" };
function hashKey() { return (location.hash || "#team").slice(1).split("?")[0] || "team"; }
function pageLabel(k) {
  if (PAGE_NAMES[k]) return PAGE_NAMES[k];
  if (k.startsWith("case-")) {
    try { const c = (typeof CASES !== "undefined" ? CASES : []).find(x => "case-" + x.id === k); if (c) return "사례 · " + c.title; } catch (e) {}
    return "사례 · " + k.slice(5);
  }
  return k;
}
function fileKey(href) {
  try {
    if (typeof FILE_URLS !== "undefined") for (const [k, v] of Object.entries(FILE_URLS)) if (v === href) return k;
  } catch (e) {}
  const m = href.match(/[?&]id=([\w-]+)/); return m ? "drive:" + m[1] : href.split("/").pop().split("?")[0];
}

/* ---------- 화면 ---------- */
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function msg(t) { const m = document.getElementById("lg-msg"); if (m) m.textContent = t; }

function gateEl() {
  let g = document.getElementById("lead-gate");
  if (!g) { g = document.createElement("div"); g.id = "lead-gate"; document.body.appendChild(g); }
  return g;
}
const LOGO = '<svg width="44" height="44" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="#2f5fd0"/><path d="M8 17h18a9 9 0 0 1-18 0Z" fill="#fff"/><path d="M17 6v8M13.5 9.5 17 6l3.5 3.5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function showGate(step, note, user) {
  const g = gateEl();
  root.classList.add("lead-locked");
  const head = `<div class="lg-brand">${LOGO}<div><b>LEAD 길라잡이</b><small>학생주도 영양·식생활교육</small></div></div>`;
  if (step === "login") {
    g.innerHTML = `<div class="lg-card">${head}
      <h1>로그인하고 시작하기</h1>
      <p class="lg-sub">구글 계정으로 로그인한 뒤 소속을 적으면 길라잡이와 서식을 이용할 수 있어요.</p>
      <button id="lg-google" class="lg-btn"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>구글 계정으로 로그인</button>
      <p id="lg-msg" class="lg-msg">${esc(note || "")}</p>
      <p class="lg-foot">이메일과 입력한 소속·이름은 연구단이 이용 현황 확인에만 사용합니다.</p></div>`;
  } else if (step === "profile") {
    g.innerHTML = `<div class="lg-card">${head}
      <h1>소속과 이름을 적어 주세요</h1>
      <p class="lg-sub">${esc(user.email || "")}</p>
      <form id="lg-form">
        <label>소속 학교(기관)<input name="school" required maxlength="60" placeholder="예: ○○초등학교" autocomplete="organization"></label>
        <label>이름<input name="uname" required maxlength="30" placeholder="예: 홍길동" value="${esc(user.displayName || "")}" autocomplete="name"></label>
        <button class="lg-btn primary" type="submit">시작하기</button>
        <button class="lg-link" type="button" data-act="out">다른 계정으로 로그인</button>
      </form>
      <p id="lg-msg" class="lg-msg"></p>
      <p class="lg-foot">처음 한 번만 적으면 다음부터는 바로 열려요.</p></div>`;
    setTimeout(() => g.querySelector("input")?.focus(), 50);
  } else {
    g.innerHTML = `<div class="lg-card">${head}<h1>잠시 문제가 생겼어요</h1><p class="lg-sub">${esc(note)}</p><button class="lg-btn" onclick="location.reload()">새로고침</button></div>`;
  }
}
function hideGate() { root.classList.remove("lead-locked"); document.getElementById("lead-gate")?.remove(); }

function addUserChip(user, prof) {
  if (document.getElementById("lead-hello")) return;
  const nm = prof.name || user.displayName || "";
  const bar = document.createElement("div");
  bar.id = "lead-hello";
  bar.innerHTML = `<div class="lh-in"><span class="lh-hi">👋 <b>${esc(prof.school)}</b> <b>${esc(nm)}</b> 선생님, 반갑습니다!</span><span class="lh-act">${ADMINS.includes(user.email) ? '<a href="admin.html">📊 관리자</a>' : ""}<button type="button">로그아웃</button></span></div>`;
  bar.querySelector("button").onclick = () => window.LEAD_AUTH.signOut();
  document.body.insertBefore(bar, document.body.firstChild);
}

async function showAdmin(db, F) {
  const { collection, getDocs, query, orderBy, limit } = F;
  let box = document.getElementById("lead-admin");
  if (!box) { box = document.createElement("div"); box.id = "lead-admin"; document.body.appendChild(box); }
  box.innerHTML = '<div class="la-card"><p>불러오는 중…</p></div>';
  const fmt = t => t && t.toDate ? t.toDate().toLocaleString("ko-KR", { hour12: false }) : "";
  try {
    const us = await getDocs(query(collection(db, "users"), orderBy("lastAt", "desc"), limit(1000)));
    const rows = us.docs.map(d => d.data());
    const csv = [["이름", "소속", "이메일", "처음 접속", "마지막 접속", "접속 횟수"]]
      .concat(rows.map(r => [r.name, r.school, r.email, fmt(r.firstAt), fmt(r.lastAt), r.visits || 0]))
      .map(a => a.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const bySchool = {};
    rows.forEach(r => { bySchool[r.school] = (bySchool[r.school] || 0) + 1; });
    box.innerHTML = `<div class="la-card">
      <div class="la-top"><h2>접속 기록 <small>${rows.length}명 · ${Object.keys(bySchool).length}개 기관</small></h2>
      <div><a class="lg-btn primary" href="${url}" download="LEAD_접속기록_${new Date().toISOString().slice(0, 10)}.csv">엑셀(CSV) 내려받기</a> <button class="lg-btn" id="la-close">닫기</button></div></div>
      <div class="la-scroll"><table><thead><tr><th>이름</th><th>소속</th><th>이메일</th><th>처음 접속</th><th>마지막 접속</th><th>횟수</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.school)}</td><td>${esc(r.email)}</td><td>${fmt(r.firstAt)}</td><td>${fmt(r.lastAt)}</td><td>${r.visits || 0}</td></tr>`).join("")}
      </tbody></table></div></div>`;
    box.querySelector("#la-close").onclick = () => { box.remove(); history.replaceState(null, "", "#team"); dispatchEvent(new HashChangeEvent("hashchange")); };
  } catch (e) {
    box.innerHTML = `<div class="la-card"><p>기록을 불러오지 못했어요: ${esc(e.code || e.message)}</p><button class="lg-btn" onclick="this.closest('#lead-admin').remove()">닫기</button></div>`;
  }
}
