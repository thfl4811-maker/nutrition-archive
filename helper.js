/* 아카이브 도우미 — 아카이브 자료 안에서 답과 서식을 찾아 주는 검색형 챗봇 */
!function(){
  if (window.__naHelper) return; window.__naHelper = 1;
  var DATA = null, loading = null;
  var STOP = /(은|는|이|가|을|를|에|에서|의|로|으로|도|만|과|와|랑|이랑|하고|해|요|나요|까요|어요|아요|있어|있나요|어디|어디에|뭐|무엇|어떻게|알려줘|알려|주세요|줘|찾아줘|찾아|궁금해|있어요|해야돼|해야해|해야|하나요|해요|돼|되나요|이야|인가요|야)$/;
  var SYN = {"보건증":["건강진단"],"건강진단":["보건증"],"소위":["소위원회"],"학운위":["학교운영위원회"],"모니터":["모니터링"],"식중독":["식중독 대책반"],"검수":["검수서"],"기안":["기안문"],"haccp":["HACCP","CCP"],"ccp":["CCP"],"알러지":["알레르기"],"우유급식":["우유"],"설문":["만족도"]};
  var FORMQ = /(서식|양식|기록지|기안문|가정통신문|안내장|계획서|파일|한글|다운|내려받)/;
  function esc(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
  function load(){ if (DATA) return Promise.resolve(DATA); if (loading) return loading;
    loading = fetch("data/search.json?v=20261211e").then(function(r){return r.json()}).then(function(d){DATA=d;return d}); return loading }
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
  var INTENTS=[
    {k:"freq",q:/(몇\s*회|몇\s*번|몇번|몇회|횟수|주기|얼마나\s*자주|자주|매달|매년|연\s*몇)/,s:/(\d+\s*회|\d+\s*번|매일|매주|매월|월\s*\d|연\s*\d|학기당|분기|년에|이상)/},
    {k:"when",q:/(언제|시기|기한|마감|몇\s*월|날짜)/,s:/(\d+\s*월|학기\s*초|학년도|이전|까지|시기|매년|상반기|하반기)/},
    {k:"period",q:/(유효|기간|개월|만료|갱신)/,s:/(\d+\s*개월|\d+\s*년|유효|기간|이내|마다)/},
    {k:"who",q:/(누가|누구|대상|담당|위원|구성원)/,s:/(대상|담당|위원장|위원|간사|구성|과반수|포함)/},
    {k:"how",q:/(어떻게|방법|절차|순서|하는\s*법|과정)/,s:/(절차|①|1\.|방법|하여|후)/},
    {k:"temp",q:/(온도|몇\s*도|℃)/,s:/(℃|도\s*이하|도\s*이상|중심온도)/},
    {k:"law",q:/(근거|법|조문|규정)/,s:/(법|시행령|시행규칙|조례|제\d+조)/}
  ];
  var FAQ={
    "lunch-subcommittee":{freq:'<b>구성은 의무</b>예요. 「초·중등교육법 시행령」 제60조의2에 따라 학교급식소위원회는 <b>의무설치</b>예요.<br>활동 횟수는 경기도교육청 「2026학년도 학교 업무 매뉴얼」에서 <b>연 2회 이상 실시(회의 포함)</b>로 안내해요.<br><span class="nh-sup">2026 운영평가표에서는 소위원회 운영이 <b>권장사항</b>이라 점검표 자체에는 횟수 기준이 없어요.</span>'},
    "nutrition-counseling":{freq:'2026 운영평가표(나. 학교 자체점검 4)에는 <b>횟수 기준이 없어요.</b><br>영양상담 <b>계획서를 세우고 상담을 실시</b>(상담일지 비치 등)하면 적정이고, 상담을 안내했는데 <b>신청자가 없어도 적정</b>으로 체크할 수 있어요.'}
  };
  var KFAQ=[
    {re:/부재|대행|결원|위생관리\s*책임자/,id:"ccp-cp-check",any:"who",who:'영양(교)사가 없을 때는 <b>조리사</b>가 업무를 대행하고, 조리사도 없으면 <b>지정된 조리실무사</b>가 대행해요. 3월 HACCP팀 구성 때 대행자를 미리 정해 두세요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 제3장 HACCP팀 구성 「팀원 결원 시 업무수행」 — HACCP 실무책임자인 영양교사·영양사가 부재한 경우 조리사에게 해당 업무를 대행하게 할 수 있고, 조리사도 부재하면 조리실무사 중 지정된 자가 대행 / 2026 학교급식 기본방향 위생관리 실명제 — 1일 2식 이상 학교는 조·중·석식 위생관리 책임자를 각각 지정·운영</span>',how:'영양(교)사가 없을 때는 <b>조리사</b>가 업무를 대행하고, 조리사도 없으면 <b>지정된 조리실무사</b>가 대행해요. 3월 HACCP팀 구성 때 대행자를 미리 정해 두세요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 제3장 HACCP팀 구성 「팀원 결원 시 업무수행」 — HACCP 실무책임자인 영양교사·영양사가 부재한 경우 조리사에게 해당 업무를 대행하게 할 수 있고, 조리사도 부재하면 조리실무사 중 지정된 자가 대행 / 2026 학교급식 기본방향 위생관리 실명제 — 1일 2식 이상 학교는 조·중·석식 위생관리 책임자를 각각 지정·운영</span>',law:'영양(교)사가 없을 때는 <b>조리사</b>가 업무를 대행하고, 조리사도 없으면 <b>지정된 조리실무사</b>가 대행해요. 3월 HACCP팀 구성 때 대행자를 미리 정해 두세요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 제3장 HACCP팀 구성 「팀원 결원 시 업무수행」 — HACCP 실무책임자인 영양교사·영양사가 부재한 경우 조리사에게 해당 업무를 대행하게 할 수 있고, 조리사도 부재하면 조리실무사 중 지정된 자가 대행 / 2026 학교급식 기본방향 위생관리 실명제 — 1일 2식 이상 학교는 조·중·석식 위생관리 책임자를 각각 지정·운영</span>',when:'영양(교)사가 없을 때는 <b>조리사</b>가 업무를 대행하고, 조리사도 없으면 <b>지정된 조리실무사</b>가 대행해요. 3월 HACCP팀 구성 때 대행자를 미리 정해 두세요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 제3장 HACCP팀 구성 「팀원 결원 시 업무수행」 — HACCP 실무책임자인 영양교사·영양사가 부재한 경우 조리사에게 해당 업무를 대행하게 할 수 있고, 조리사도 부재하면 조리실무사 중 지정된 자가 대행 / 2026 학교급식 기본방향 위생관리 실명제 — 1일 2식 이상 학교는 조·중·석식 위생관리 책임자를 각각 지정·운영</span>',freq:'영양(교)사가 없을 때는 <b>조리사</b>가 업무를 대행하고, 조리사도 없으면 <b>지정된 조리실무사</b>가 대행해요. 3월 HACCP팀 구성 때 대행자를 미리 정해 두세요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 제3장 HACCP팀 구성 「팀원 결원 시 업무수행」 — HACCP 실무책임자인 영양교사·영양사가 부재한 경우 조리사에게 해당 업무를 대행하게 할 수 있고, 조리사도 부재하면 조리실무사 중 지정된 자가 대행 / 2026 학교급식 기본방향 위생관리 실명제 — 1일 2식 이상 학교는 조·중·석식 위생관리 책임자를 각각 지정·운영</span>'},
    {re:/온도계|검교정/,id:"ccp-cp-check",freq:'온도계 자가 검교정은 <b>연 2회</b>(상반기·하반기) 실시해요.<br><span class="nh-sup">근거: 학교급식 위생관리 지침서(제6차 개정판) 부록 「온도계 자가 검교정 기록지」 — ※ 연 2회 실시</span>'},
    {re:/위생\s*교육|위생·?haccp\s*교육|haccp\s*교육/i,id:"hygiene-haccp-education",freq:'학교급식종사자 위생교육은 <b>월 1회 이상</b> 실시해요.<br><span class="nh-sup">근거: 2026 학교급식 위생점검표 (2) 학교급식 지도 및 권장사항 — 학교급식종사자 월 1회 위생교육 실시 확인</span>'},
    {re:/설문/,id:"food-survey",when:'학교급식 설문조사는 <b>상반기</b>에 실시해요.<br><span class="nh-sup">근거: 2026 학교급식 운영평가표 — 상반기에 설문조사(인식도 등)를 실시하고 결과 분석 및 조치계획을 포함하여 공개하면 적정. 설문조사는 전체 학생수의 30% 이상(또는 36학급 이상 학교는 특정 학년(반) 지정) 권장</span>',freq:'학교급식 설문조사는 <b>연 1회, 상반기</b>에 실시해요.<br><span class="nh-sup">근거: 2026 학교급식 운영평가표 — 상반기 실시, 결과 분석·조치계획 포함 공개 시 적정</span>'}
  ];
  function srcOf(x){var m=x.match(/출처\s*[:：]\s*([^가-힣]*[가-힣A-Za-z0-9·,()\s「」『』“”‘’]+?)(?=구성시기|절차|\s{2}|$|[가-힣]{2,}\s*:)/);return m?m[1].replace(/\s+/g," ").trim().slice(0,60):""}
  function josa(w,a,b){var c=w.charCodeAt(w.length-1);if(c<0xac00||c>0xd7a3)return w+a;return w+(((c-0xac00)%28)?a:b)}
  function cut(t){return t.length>190?t.slice(0,185)+'…':t}function sents(x){return x.replace(/\s+/g," ").split(/(?<=[다요음함됨임])\.\s+|(?<=\.)\s+(?=[가-힣A-Z(「■□○●▶·•※-])|\s(?=[①②③④⑤⑥⑦⑧⑨]|\d+\.\s|[■□○●▶•※]\s)/).map(function(t){return t.trim()}).filter(function(t){return t.length>=8&&t.length<=260})}
  function bestSent(it,ts,intent){var best=null,bs=0;
    it.s.forEach(function(sec){ if(/서식|사이트/.test(sec.h)) return; sents(sec.x).forEach(function(t){var lt=t.toLowerCase(),sc=0;
      ts.forEach(function(w){ if(lt.indexOf(w)>=0) sc+=3 });
      if(intent&&intent.s.test(t)) sc+=5; if(/근거|절차|매뉴얼/.test(sec.h)) sc+=1; if(t.length>200) sc-=1; if(t.length<25) sc-=4;
      if(sc>bs){bs=sc;best={t:t,h:sec.h,src:srcOf(sec.x)}} }) });
    return bs>=5?best:null}
  function noData(q){var e=encodeURIComponent(q);
    return '<p class="nh-ans">아카이브 자료에서는 <b>'+esc(q)+'</b>에 대한 내용을 찾지 못했어요.</p><p>아래에서 찾아보시거나 질문을 조금 바꿔서 다시 물어봐 주세요.</p><div class="nh-fs">'+
      '<a class="nh-f" href="https://more.goe.go.kr/schoollunch/index.do" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">경기 미래학교급식 플랫폼(교육급식정보나눔방)</span>↗</a>'+
      '<a class="nh-f" href="https://www.law.go.kr/LSW/totalSearch.do?query='+e+'" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">국가법령정보센터에서 「'+esc(q)+'」 찾기</span>↗</a>'+
      '<a class="nh-f" href="https://www.foodsafetykorea.go.kr/portal/search/total.do?searchTerm='+e+'" target="_blank" rel="noopener"><span class="nh-k">링크</span><span class="nh-ft">식품안전나라에서 찾기</span>↗</a></div>'}
  function answer(q){
    var ts=toks(q); if(!ts.length) return "<p>궁금한 업무나 서식 이름을 넣어 물어봐 주세요. 예: <b>검수서 양식</b>, <b>급식소위원회 몇 번 해?</b></p>";
    var wantForm=FORMQ.test(q), intent=null; INTENTS.forEach(function(x){ if(!intent&&x.q.test(q)) intent=x });
    var KF=null; KFAQ.forEach(function(x){ if(!KF&&x.re.test(q)&&(intent?x[intent.k]:x.any)) KF=x }); if(KF&&!intent) intent=INTENTS.find(function(x){return x.k===KF.any});
    var KT=KF&&DATA.find(function(d){return d.id===KF.id});
    var ranked=KT?[{it:KT,s:99}]:DATA.map(function(it){return {it:it,s:score(it,ts)}}).filter(function(x){return x.s>0}).sort(function(a,b){return b.s-a.s}).slice(0,3);
    if(!ranked.length||ranked[0].s<6) return noData(q);
    var blob=(ranked[0].it.n+' '+ranked[0].it.sub+' '+ranked[0].it.s.map(function(x){return x.x}).join(' ')+' '+ranked[0].it.f.map(function(f){return f.t}).join(' ')).toLowerCase(), hit=ts.filter(function(t){return blob.indexOf(t)>=0}).length;
    if(!KT&&hit/ts.length<0.5) return noData(q);
    var top=ranked[0].it, h='', name=top.n.replace(/\(.*\)/,"").trim();
    // 1) 바로 답
    var direct='', bs=bestSent(top,ts,intent);
    var cyMain=(top.cy||"").replace(/\(.*$/,"").trim(), cyNote=((top.cy||"").match(/\((.*)\)/)||[])[1]||"";
    var F=FAQ[top.id]; KFAQ.forEach(function(x){ if(!F&&x.re.test(q)&&intent&&x[intent.k]){ F=x; var t2=DATA.find(function(d){return d.id===x.id}); if(t2){ top=t2; name=top.n } } });
    if(intent&&F&&F[intent.k]){ direct=F[intent.k]; bs=null }
    else if(intent&&intent.k==="freq"&&bs&&/\d\s*(회|번)|매일|매주|매월|매년/.test(bs.t)){ direct=mark(cut(bs.t),ts)+'<br><span class="nh-sup">근거: '+esc(bs.src||bs.h.replace(/^\S+\s/,""))+(top.cy?' · 아카이브 정리 주기: '+esc(top.cy):'')+'</span>'; bs=null }
    else if(intent&&intent.k==="freq"&&top.cy){ direct=/\d\s*회|매일|매주|매월|매년/.test(cyMain)?'<b>'+esc(josa(name,"은","는"))+' '+esc(cyMain)+'</b> 해야 해요.'+(cyNote?' ('+esc(cyNote)+')':'')+'<br><span class="nh-sup">근거: 아카이브 업무 정리(주기) — 자세한 기준은 업무 자료에서 확인하세요.</span>':esc(name)+' 주기 → <b>'+esc(top.cy)+'</b>'; if(bs&&!/\d\s*(회|번)|매일|매월|매주/.test(bs.t)) bs=null }
    else if(intent&&intent.k==="period"&&top.cy){ direct=esc(name)+' 주기 → <b>'+esc(top.cy)+'</b>' }
    else if(intent&&intent.k==="when"&&top.cy&&/월|학기|초|시기/.test(top.cy)){ direct=esc(name)+' 시기 → <b>'+esc(cyNote||cyMain)+'</b>'; if(bs&&!/\d+\s*월|학기|이전|까지/.test(bs.t)) bs=null }
    if(bs) direct+=(direct?'<br><span class="nh-sup">':'')+mark(cut(bs.t),ts)+' <span class="nh-src">('+esc(bs.src?bs.src:bs.h.replace(/^\S+\s/,"").replace(/\s*2026 공식 점검표 기준/,""))+')</span>'+(direct?'</span>':'');
    if(direct) h+='<p class="nh-ans">'+direct+'</p>';
    else if(!wantForm) h+='<p class="nh-ans">질문에 딱 맞는 문장은 찾지 못했지만, <b>'+esc(top.n)+'</b> 자료에 관련 내용이 있어요.</p>';
    // 2) 서식
    var forms=[]; ranked.forEach(function(x){ x.it.f.forEach(function(f){ var m=ts.some(function(t){return f.t.toLowerCase().indexOf(t)>=0}); forms.push({f:f,m:m}) }) });
    forms.sort(function(a,b){return (b.m?1:0)-(a.m?1:0)});
    if(wantForm && forms.length) h+='<p>찾으시는 서식은 이거예요. 누르면 바로 내려받아져요.</p><div class="nh-fs">'+forms.slice(0,5).map(function(x){return fileBtn(x.f)}).join("")+'</div>';
    else if(wantForm) h+='<p>이 업무에는 아직 올려 둔 서식이 없어요. 업무 자료에서 참고자료를 확인해 보세요.</p>';
    // 3) 업무 카드
    h+='<div class="nh-card"><div class="nh-ct"><span class="nh-cat c-'+esc(top.c)+'">'+esc(top.c)+'</span><b>'+esc(top.ic||"")+' '+esc(top.n)+'</b>'+(top.cy?'<small>'+esc(top.cy)+'</small>':'')+'</div>'+
       (!wantForm&&top.f.length?'<div class="nh-fs">'+top.f.slice(0,3).map(fileBtn).join("")+'</div>':'')+
       '<a class="nh-go" href="archive-preview.html?item='+esc(top.id)+'">업무 자료 전체 보기 →</a></div>';
    if(ranked.length>1) h+='<p class="nh-more">함께 보면 좋은 업무: '+ranked.slice(1).map(function(x){return '<a href="archive-preview.html?item='+esc(x.it.id)+'">'+esc(x.it.n)+'</a>'}).join(" · ")+'</p>';
    return h }
  var css='.nh-beta{font-style:normal;font-size:11px;font-weight:800;background:#fff1de;color:#b5651d;border:1px solid #f1cf9f;border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:2px}.nh-betanote{font-size:13px;line-height:1.55;color:#7a5a2a;background:#fff8ec;border-bottom:1px solid #f1e3c8;padding:8px 14px}.nh-fab{position:fixed;right:20px;bottom:20px;z-index:80;display:flex;align-items:center;gap:8px;background:#1d232b;color:#fff;border:0;border-radius:999px;padding:13px 18px;font:700 15.5px "Noto Sans KR",sans-serif;box-shadow:0 10px 26px -8px rgba(0,0,0,.45);cursor:pointer}.nh-fab img{width:28px;height:28px;object-fit:contain;margin:-4px 0}'+
  '.nh-panel{position:fixed;right:20px;bottom:84px;z-index:81;width:min(420px,calc(100vw - 32px));height:min(620px,calc(100vh - 120px));background:#fffdf8;border:1px solid #e7e0d3;border-radius:20px;box-shadow:0 24px 60px -20px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden;font-family:"Noto Sans KR",sans-serif;color:#1d232b}.nh-panel[hidden]{display:none}'+
  '.nh-top{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #efe9dd;background:#f6f2ea}.nh-top img{width:34px;height:34px;object-fit:contain}.nh-top b{font-size:16.5px}.nh-top small{display:block;font-size:12.5px;color:#6b7280;font-weight:500}.nh-x{margin-left:auto;border:0;background:none;font-size:24px;cursor:pointer;color:#6b7280}'+
  '.nh-msgs{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:15.5px;line-height:1.6}.nh-m{max-width:92%;border-radius:14px;padding:10px 13px}.nh-m p{margin:0 0 6px}.nh-m p:last-child{margin:0}.nh-me{align-self:flex-end;background:#1d232b;color:#fff}.nh-bot{align-self:flex-start;background:#fff;border:1px solid #e7e0d3}.nh-bot a{color:#2f58b5}.nh-bot mark{background:#fff1a8;color:inherit}'+
  '.nh-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.nh-chips button{border:1px solid #e7e0d3;background:#fffdf8;border-radius:999px;padding:6px 11px;font:600 13.5px "Noto Sans KR",sans-serif;color:#4a5568;cursor:pointer}'+
  '.nh-fs{display:flex;flex-direction:column;gap:6px;margin:6px 0}.nh-f{display:flex;align-items:center;gap:8px;border:1px solid #c9d6f5;border-radius:10px;padding:7px 10px;text-decoration:none;color:#1d232b;font-weight:700;font-size:14px;background:#fff}.nh-f:hover{border-color:#3d6fd8}.nh-k{flex:none;font-size:11.5px;background:#e8efff;color:#2f58b5;border-radius:5px;padding:1px 6px}.nh-ft{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
  '.nh-card{border-top:1px dashed #e7e0d3;margin-top:6px;padding-top:8px}.nh-card:first-child{border:0;margin:0;padding:0}.nh-ct{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.nh-ct small{color:#6b7280;font-size:12.5px}.nh-cat{font-size:11.5px;font-weight:800;border-radius:999px;padding:1px 8px;background:#efeee8}.nh-cat.c-운영{background:#fdf0e1;color:#9a5a17}.nh-cat.c-위생{background:#e8efff;color:#2f58b5}.nh-cat.c-교육{background:#e5f4ea;color:#2c7a47}'+
  '.nh-ans{font-size:15.5px;background:#f6f2ea;border-radius:10px;padding:9px 11px;margin:0 0 8px!important}.nh-ans b{color:#1d232b}.nh-bad{margin-top:8px;font-size:12.5px;color:#8a8577}.nh-bad button{border:1px solid #E3E0D6;background:#fff;border-radius:999px;padding:3px 10px;font-size:12.5px;color:#6B6455;cursor:pointer}.nh-src{font-size:12.5px;color:#8a6a3a}.nh-sup{display:block;margin-top:6px;font-size:14px;color:#4a5568}.nh-sn{font-size:14px;color:#4a5568;margin:6px 0!important}.nh-sn span{font-weight:700;color:#8a6a3a;margin-right:4px}.nh-go{display:inline-block;font-weight:700;font-size:14px;margin-top:2px}.nh-more{font-size:13.5px;color:#6b7280}'+
  '.nh-in{display:flex;gap:8px;padding:12px;border-top:1px solid #efe9dd;background:#fff}.nh-in input{flex:1;min-width:0;border:1.5px solid #1d232b;border-radius:12px;padding:10px 12px;font:inherit;font-size:15.5px;outline:0}.nh-in button{border:0;background:#2f58b5;color:#fff;border-radius:12px;padding:0 16px;font:700 15px "Noto Sans KR",sans-serif;cursor:pointer}'+
  '@media(max-width:640px){.nh-fab{right:14px;bottom:14px;padding:12px 15px}.nh-panel{right:8px;left:8px;width:auto;bottom:76px;height:calc(100vh - 150px)}}';
  var st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);
  var fab=document.createElement("button"); fab.className="nh-fab"; fab.innerHTML='<img src="assets/chan.png" alt="">아카이브 도우미<em class="nh-beta">베타</em>'; fab.setAttribute("aria-label","아카이브 도우미 열기");
  var pn=document.createElement("section"); pn.className="nh-panel"; pn.hidden=true; pn.setAttribute("aria-label","아카이브 도우미");
  pn.innerHTML='<div class="nh-top"><img src="assets/chan.png" alt=""><div><b>아카이브 도우미 <em class="nh-beta">베타</em></b><small>아카이브 자료 안에서 답과 서식을 찾아 드려요</small></div><button class="nh-x" aria-label="닫기">×</button></div><div class="nh-betanote">아직 완전한 기능이 아닙니다. 선생님들의 의미 있는 질문이 챗봇을 더욱 빛나게 해 줄 거예요.</div><div class="nh-msgs" id="nhMsgs"></div><form class="nh-in"><input id="nhIn" placeholder="예: 검수서 양식 어디 있어?" autocomplete="off"><button>보내기</button></form>';
  document.body.appendChild(fab); document.body.appendChild(pn);
  var msgs=pn.querySelector("#nhMsgs"), inp=pn.querySelector("#nhIn");
  var SK="na-helper-chat";
  function save(){ try{ sessionStorage.setItem(SK, JSON.stringify({h:msgs.innerHTML, o:!pn.hidden, v:inp.value})) }catch(e){} }
  try{ var sv=JSON.parse(sessionStorage.getItem(SK)||"null"); if(sv&&sv.h){ msgs.innerHTML=sv.h; inp.value=sv.v||""; if(sv.o){ pn.hidden=false; setTimeout(function(){msgs.scrollTop=msgs.scrollHeight},0); load() } } }catch(e){}
  window.addEventListener("pagehide",save);
  function add(cls, html){ var d=document.createElement("div"); d.className="nh-m "+cls; d.innerHTML=html; msgs.appendChild(d); msgs.scrollTop=msgs.scrollHeight; save(); return d }
  var EX=["검수서 양식","급식소위원회 몇 번 해야 해?","식중독 대책반 기안문","보건증 유효기간","CCP 기록지","학부모 모니터링 가정통신문","온도계 검교정"];
  function hello(){ add("nh-bot",'<p>안녕하세요! 아카이브에 있는 근거·절차·서식 안에서 답을 찾아 드려요.</p><p>업무 이름이나 궁금한 내용을 물어보세요.</p><div class="nh-chips">'+EX.map(function(e){return '<button type="button">'+esc(e)+'</button>'}).join("")+'</div>') }
  function nrm(x){ return String(x||"").toLowerCase().replace(/[\s?!.,~'"“”‘’()·]/g,"") }
  function custom(q, A){ var nq=nrm(q), best=null, bl=0;
    (A||[]).forEach(function(a){ (a.keys||[]).concat(a.q?[a.q]:[]).forEach(function(k){ var nk=nrm(k); if(nk.length>=2&&nq.indexOf(nk)>=0&&nk.length>bl){ best=a; bl=nk.length } }) });
    if(!best) return null;
    var h='<p class="nh-ans">'+esc(best.a||"").replace(/\n/g,"<br>")+'</p>';
    if(best.links&&best.links.length){ h+='<div class="nh-fs">'+best.links.map(function(l){ var dl=/drive\.usercontent|export=download|assets\/docs\//.test(l.u); return '<a class="nh-f" href="'+esc(l.u)+'"'+(dl?' download':' target="_blank" rel="noopener"')+'><span class="nh-k">'+esc(l.k||(dl?"파일":"바로가기"))+'</span><span class="nh-ft">'+esc(l.t)+'</span><span aria-hidden="true">'+(dl?"⬇":"↗")+'</span></a>' }).join("")+'</div>' }
    return h+'<p class="nh-src">선생님들이 정리한 답이에요.</p>' }
  function ask(q){ q=(q||"").trim(); if(!q) return; add("nh-me",esc(q)); inp.value=""; var b=add("nh-bot","<p>찾고 있어요…</p>");
    var AP=(window.NA_AUTH&&NA_AUTH.getAnswers)?NA_AUTH.getAnswers():Promise.resolve([]);
    Promise.all([load(),AP.catch(function(){return []})]).then(function(r){ var ch=custom(q,r[1]), ah=ch||answer(q), miss=!ch&&/에 대한 내용을 찾지 못했어요/.test(ah);
      b.innerHTML=ah+(miss?"":'<div class="nh-bad"><button type="button" data-bq="'+esc(q)+'">원하는 답이 아니에요</button></div>'); msgs.scrollTop=msgs.scrollHeight; save();
      try{ window.NA_AUTH&&NA_AUTH.logQ&&NA_AUTH.logQ(q, !miss) }catch(e){} }).catch(function(){ b.innerHTML="<p>자료를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.</p>" }) }
  fab.onclick=function(){ pn.hidden=!pn.hidden; if(!pn.hidden){ if(!msgs.children.length) hello(); inp.focus(); load() } save() };
  pn.querySelector(".nh-x").onclick=function(){ pn.hidden=true; save() };
  inp.addEventListener("input",save);
  pn.querySelector("form").onsubmit=function(e){ e.preventDefault(); ask(inp.value) };
  msgs.addEventListener("click",function(e){ var bq=e.target.closest("[data-bq]"); if(bq){ try{ window.NA_AUTH&&NA_AUTH.badQ&&NA_AUTH.badQ(bq.dataset.bq) }catch(x){} bq.parentNode.innerHTML="알려 주셔서 고마워요. 관리자 선생님들이 답을 보완할게요."; save(); return } var b=e.target.closest(".nh-chips button"); if(b) ask(b.textContent) });
  window.NAHelper={open:function(q){ pn.hidden=false; if(!msgs.children.length) hello(); if(q) ask(q) }};
}();
