/* 아카이브 도우미 — 아카이브 자료 안에서 답과 서식을 찾아 주는 검색형 챗봇 */
!function(){
  if (window.__naHelper) return; window.__naHelper = 1;
  var DATA = null, loading = null;
  var STOP = /(은|는|이|가|을|를|에|에서|의|로|으로|도|만|과|와|랑|이랑|하고|해|요|나요|까요|어요|아요|있어|있나요|어디|어디에|뭐|무엇|어떻게|알려줘|알려|주세요|줘|찾아줘|찾아|궁금해|있어요)$/;
  var SYN = {"보건증":["건강진단"],"건강진단":["보건증"],"소위":["소위원회"],"학운위":["학교운영위원회"],"모니터":["모니터링"],"식중독":["식중독 대책반"],"검수":["검수서"],"기안":["기안문"],"haccp":["HACCP","CCP"],"ccp":["CCP"],"알러지":["알레르기"],"우유급식":["우유"],"설문":["만족도"]};
  var FORMQ = /(서식|양식|기록지|기안문|가정통신문|안내장|계획서|파일|한글|다운|내려받)/;
  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
  function load(){ if (DATA) return Promise.resolve(DATA); if (loading) return loading;
    loading = fetch("data/search.json?v=20261211").then(function(r){return r.json()}).then(function(d){DATA=d;return d}); return loading }
  function toks(q){
    var out=[]; q.replace(/[?!.,~'"“”‘’()]/g," ").split(/\s+/).forEach(function(w){
      w=w.trim(); if(!w) return; var x=w, g=0; while(STOP.test(x)&&g++<3){x=x.replace(STOP,"")} if(x.length<2&&!/[a-z0-9]/i.test(x)) return;
      out.push(x.toLowerCase()); (SYN[x.toLowerCase()]||[]).forEach(function(s){out.push(s.toLowerCase())});
    }); var G=/^(양식|서식|기록지|파일|한글|다운|다운로드|내려받기|자료|어디|있어|업무)$/;var o2=out.filter(function(v,i,a){return a.indexOf(v)===i&&!G.test(v)});return o2.length?o2:out }
  function score(it, ts){
    var s=0, name=it.n.toLowerCase(), sub=(it.sub||"").toLowerCase();
    ts.forEach(function(t){
      if(name.indexOf(t)>=0) s+=12; if(sub.indexOf(t)>=0) s+=4;
      it.f.forEach(function(f){ if(f.t.toLowerCase().indexOf(t)>=0) s+=7 });
      it.r.forEach(function(f){ if(f.t.toLowerCase().indexOf(t)>=0) s+=2 });
      it.s.forEach(function(sec){ if(sec.h.toLowerCase().indexOf(t)>=0) s+=3; var x=sec.x.toLowerCase(), i=-1, c=0; while((i=x.indexOf(t,i+1))>=0&&c<6){c++} s+=c });
    }); return s }
  function snippet(it, ts){
    for (var k=0;k<it.s.length;k++){ var sec=it.s[k], x=sec.x, lx=x.toLowerCase();
      for (var j=0;j<ts.length;j++){ var i=lx.indexOf(ts[j]); if(i>=0){ var a=Math.max(0,i-60), b=Math.min(x.length,i+140);
        var piece=(a>0?"…":"")+x.slice(a,b)+(b<x.length?"…":""); return {h:sec.h, t:piece} } } }
    var f=it.s[0]; return f?{h:f.h,t:f.x.slice(0,160)+"…"}:null }
  function mark(t, ts){ var h=esc(t); ts.forEach(function(w){ if(w.length<2) return; var re=new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi"); h=h.replace(re,function(m){return "<mark>"+m+"</mark>"}) }); return h }
  function fileBtn(f){ return '<a class="nh-f" href="'+esc(f.u)+'" download title="'+esc(f.t)+' 내려받기"><span class="nh-k">'+esc(f.k||"파일")+'</span><span class="nh-ft">'+esc(f.t)+'</span><span aria-hidden="true">⬇</span></a>' }
  function answer(q){
    var ts=toks(q); if(!ts.length) return "<p>궁금한 업무나 서식 이름을 넣어 물어봐 주세요. 예: <b>검수서 양식</b>, <b>급식소위원회 몇 번 해?</b></p>";
    var wantForm=FORMQ.test(q);
    var ranked=DATA.map(function(it){return {it:it,s:score(it,ts)}}).filter(function(x){return x.s>0}).sort(function(a,b){return b.s-a.s}).slice(0,3);
    if(!ranked.length) return '<p>아카이브 자료에서 <b>'+esc(q)+'</b>에 맞는 내용을 찾지 못했어요. 다른 말로 물어보거나 <a href="forms.html">서식모음</a>·<a href="archive-preview.html">자료실</a>에서 찾아보세요.</p>';
    var top=ranked[0].it, h='';
    // 서식 질문이면 서식 먼저
    var forms=[]; ranked.forEach(function(x){ x.it.f.forEach(function(f){ var m=ts.some(function(t){return f.t.toLowerCase().indexOf(t)>=0}); forms.push({f:f,m:m,it:x.it}) }) });
    forms.sort(function(a,b){return (b.m?1:0)-(a.m?1:0)});
    if(wantForm && forms.length){ h+='<p>찾으시는 서식은 이거예요. 누르면 바로 내려받아져요.</p><div class="nh-fs">'+forms.slice(0,5).map(function(x){return fileBtn(x.f)}).join("")+'</div>' }
    var sn=snippet(top,ts);
    h+='<div class="nh-card"><div class="nh-ct"><span class="nh-cat c-'+esc(top.c)+'">'+esc(top.c)+'</span><b>'+esc(top.ic||"")+' '+esc(top.n)+'</b>'+(top.cy?'<small>'+esc(top.cy)+'</small>':'')+'</div>'+
       (sn?'<p class="nh-sn"><span>'+esc(sn.h)+'</span> '+mark(sn.t,ts)+'</p>':'')+
       (!wantForm&&top.f.length?'<div class="nh-fs">'+top.f.slice(0,3).map(fileBtn).join("")+'</div>':'')+
       '<a class="nh-go" href="archive-preview.html?item='+esc(top.id)+'">업무 자료 전체 보기 →</a></div>';
    if(ranked.length>1) h+='<p class="nh-more">함께 보면 좋은 업무: '+ranked.slice(1).map(function(x){return '<a href="archive-preview.html?item='+esc(x.it.id)+'">'+esc(x.it.n)+'</a>'}).join(" · ")+'</p>';
    return h }
  var css='.nh-fab{position:fixed;right:20px;bottom:20px;z-index:80;display:flex;align-items:center;gap:8px;background:#1d232b;color:#fff;border:0;border-radius:999px;padding:13px 18px;font:700 15.5px "Noto Sans KR",sans-serif;box-shadow:0 10px 26px -8px rgba(0,0,0,.45);cursor:pointer}.nh-fab img{width:28px;height:28px;object-fit:contain;margin:-4px 0}'+
  '.nh-panel{position:fixed;right:20px;bottom:84px;z-index:81;width:min(420px,calc(100vw - 32px));height:min(620px,calc(100vh - 120px));background:#fffdf8;border:1px solid #e7e0d3;border-radius:20px;box-shadow:0 24px 60px -20px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden;font-family:"Noto Sans KR",sans-serif;color:#1d232b}.nh-panel[hidden]{display:none}'+
  '.nh-top{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #efe9dd;background:#f6f2ea}.nh-top img{width:34px;height:34px;object-fit:contain}.nh-top b{font-size:16.5px}.nh-top small{display:block;font-size:12.5px;color:#6b7280;font-weight:500}.nh-x{margin-left:auto;border:0;background:none;font-size:24px;cursor:pointer;color:#6b7280}'+
  '.nh-msgs{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:15.5px;line-height:1.6}.nh-m{max-width:92%;border-radius:14px;padding:10px 13px}.nh-m p{margin:0 0 6px}.nh-m p:last-child{margin:0}.nh-me{align-self:flex-end;background:#1d232b;color:#fff}.nh-bot{align-self:flex-start;background:#fff;border:1px solid #e7e0d3}.nh-bot a{color:#2f58b5}.nh-bot mark{background:#fff1a8;color:inherit}'+
  '.nh-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.nh-chips button{border:1px solid #e7e0d3;background:#fffdf8;border-radius:999px;padding:6px 11px;font:600 13.5px "Noto Sans KR",sans-serif;color:#4a5568;cursor:pointer}'+
  '.nh-fs{display:flex;flex-direction:column;gap:6px;margin:6px 0}.nh-f{display:flex;align-items:center;gap:8px;border:1px solid #c9d6f5;border-radius:10px;padding:7px 10px;text-decoration:none;color:#1d232b;font-weight:700;font-size:14px;background:#fff}.nh-f:hover{border-color:#3d6fd8}.nh-k{flex:none;font-size:11.5px;background:#e8efff;color:#2f58b5;border-radius:5px;padding:1px 6px}.nh-ft{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
  '.nh-card{border-top:1px dashed #e7e0d3;margin-top:6px;padding-top:8px}.nh-card:first-child{border:0;margin:0;padding:0}.nh-ct{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.nh-ct small{color:#6b7280;font-size:12.5px}.nh-cat{font-size:11.5px;font-weight:800;border-radius:999px;padding:1px 8px;background:#efeee8}.nh-cat.c-운영{background:#fdf0e1;color:#9a5a17}.nh-cat.c-위생{background:#e8efff;color:#2f58b5}.nh-cat.c-교육{background:#e5f4ea;color:#2c7a47}'+
  '.nh-sn{font-size:14px;color:#4a5568;margin:6px 0!important}.nh-sn span{font-weight:700;color:#8a6a3a;margin-right:4px}.nh-go{display:inline-block;font-weight:700;font-size:14px;margin-top:2px}.nh-more{font-size:13.5px;color:#6b7280}'+
  '.nh-in{display:flex;gap:8px;padding:12px;border-top:1px solid #efe9dd;background:#fff}.nh-in input{flex:1;min-width:0;border:1.5px solid #1d232b;border-radius:12px;padding:10px 12px;font:inherit;font-size:15.5px;outline:0}.nh-in button{border:0;background:#2f58b5;color:#fff;border-radius:12px;padding:0 16px;font:700 15px "Noto Sans KR",sans-serif;cursor:pointer}'+
  '@media(max-width:640px){.nh-fab{right:14px;bottom:14px;padding:12px 15px}.nh-panel{right:8px;left:8px;width:auto;bottom:76px;height:calc(100vh - 150px)}}';
  var st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);
  var fab=document.createElement("button"); fab.className="nh-fab"; fab.innerHTML='<img src="assets/chan.png" alt="">아카이브 도우미'; fab.setAttribute("aria-label","아카이브 도우미 열기");
  var pn=document.createElement("section"); pn.className="nh-panel"; pn.hidden=true; pn.setAttribute("aria-label","아카이브 도우미");
  pn.innerHTML='<div class="nh-top"><img src="assets/chan.png" alt=""><div><b>아카이브 도우미</b><small>아카이브 자료 안에서 답과 서식을 찾아 드려요</small></div><button class="nh-x" aria-label="닫기">×</button></div><div class="nh-msgs" id="nhMsgs"></div><form class="nh-in"><input id="nhIn" placeholder="예: 검수서 양식 어디 있어?" autocomplete="off"><button>보내기</button></form>';
  document.body.appendChild(fab); document.body.appendChild(pn);
  var msgs=pn.querySelector("#nhMsgs"), inp=pn.querySelector("#nhIn");
  var SK="na-helper-chat";
  function save(){ try{ sessionStorage.setItem(SK, JSON.stringify({h:msgs.innerHTML, o:!pn.hidden, v:inp.value})) }catch(e){} }
  try{ var sv=JSON.parse(sessionStorage.getItem(SK)||"null"); if(sv&&sv.h){ msgs.innerHTML=sv.h; inp.value=sv.v||""; if(sv.o){ pn.hidden=false; setTimeout(function(){msgs.scrollTop=msgs.scrollHeight},0); load() } } }catch(e){}
  window.addEventListener("pagehide",save);
  function add(cls, html){ var d=document.createElement("div"); d.className="nh-m "+cls; d.innerHTML=html; msgs.appendChild(d); msgs.scrollTop=msgs.scrollHeight; save(); return d }
  var EX=["검수서 양식","급식소위원회 몇 번 해야 해?","식중독 대책반 기안문","보건증 유효기간","CCP 기록지","학부모 모니터링 가정통신문","온도계 검교정"];
  function hello(){ add("nh-bot",'<p>안녕하세요! 아카이브에 있는 근거·절차·서식 안에서 답을 찾아 드려요.</p><p>업무 이름이나 궁금한 내용을 물어보세요.</p><div class="nh-chips">'+EX.map(function(e){return '<button type="button">'+esc(e)+'</button>'}).join("")+'</div>') }
  function ask(q){ q=(q||"").trim(); if(!q) return; add("nh-me",esc(q)); inp.value=""; var b=add("nh-bot","<p>찾고 있어요…</p>"); load().then(function(){ b.innerHTML=answer(q); msgs.scrollTop=msgs.scrollHeight; save() }).catch(function(){ b.innerHTML="<p>자료를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>" }) }
  fab.onclick=function(){ pn.hidden=!pn.hidden; if(!pn.hidden){ if(!msgs.children.length) hello(); inp.focus(); load() } save() };
  pn.querySelector(".nh-x").onclick=function(){ pn.hidden=true; save() };
  inp.addEventListener("input",save);
  pn.querySelector("form").onsubmit=function(e){ e.preventDefault(); ask(inp.value) };
  msgs.addEventListener("click",function(e){ var b=e.target.closest(".nh-chips button"); if(b) ask(b.textContent) });
  window.NAHelper={open:function(q){ pn.hidden=false; if(!msgs.children.length) hello(); if(q) ask(q) }};
}();
