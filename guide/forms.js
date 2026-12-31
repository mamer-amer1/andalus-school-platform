/* مكتبة نماذج دليل الاختبارات — جزء من تبويب «دليل الاختبارات» في الكنترول (تُحمَّل عند الحاجة).
   النماذج (guide/forms/forms.json) مستخرجة من «دليل خطة سير الاختبارات 1448هـ»، وتُرسم كلها بقالب طباعة واحد بهوية الأندلس. */
(function(){
"use strict";
const FL=window.CTLF=window.CTLF||{};
const $esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const DEF={c1:"#133986",c2:"#0A64AD",c3:"#00A8D0",c4:"#984890",c5:"#D86060",wm:.07,paper:"A4",mt:8,mb:6,ms:12,school:"متوسطة الأندلس الأهلية",l1:"المملكة العربية السعودية",l2:"وزارة التعليم",l3:"الإدارة العامة للتعليم بمحافظة جدة",moe:1,art:1};
const PAPER={A4:[794,1122],A3:[1122,1586]};
const CATS_ICON={com:"👥",prep:"🧰",obs:"👁",abs:"📋",viol:"⚠️",hand:"📦",corr:"✍️",follow:"✅",ref:"📘"};
const PH_NAME={before:"قبل الاختبار",during:"أثناء الاختبار",after:"بعد الاختبار"};
const PERIOD=["الأولى","الثانية","الثالثة","الرابعة"];
const px=mm=>Math.round(mm*3.7795);
/* ---------- search helpers ---------- */
const nz=s=>String(s||"").replace(/[\u064B-\u0652\u0640\u0670]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/\s+/g," ").toLowerCase().trim();
const stem=w=>{ w=nz(w).replace(/^(وال|بال|لل|ال)/,""); w=w.replace(/(ات|ون|ين|ان|ه|ي|ا)$/,""); return w.length>=2?w:nz(w); };
const stems=s=>nz(s).split(/[^\u0621-\u064Aa-z0-9]+/).filter(Boolean).map(stem);
FL.nz=nz;
/* ---------- design settings ---------- */
FL.cfg=()=>({...DEF,...((FL.srv&&FL.srv.cfg)||{})});
FL.geo=(f,o)=>{ const c=FL.cfg(), p=PAPER[(o&&o.paper)||c.paper]||PAPER.A4; const land=((o&&o.orient)||"auto")==="auto"?f.orient==="l":o.orient==="l"; return land?[p[1],p[0]]:[p[0],p[1]]; };
/* ---------- the print template: one stylesheet for the preview, the print window and the PDF ---------- */
FL.css=()=>{ const c=FL.cfg(); return `
.fpg{--c1:${c.c1};--c2:${c.c2};--c3:${c.c3};--c4:${c.c4};--c5:${c.c5};position:relative;box-sizing:border-box;background:#fff;color:#111;direction:rtl;font-family:"Cairo","Segoe UI",Tahoma,sans-serif;font-size:13px;line-height:1.55;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.fpg *{box-sizing:border-box}
.fpg .wm{position:absolute;left:50%;top:50%;width:62%;max-height:62%;transform:translate(-50%,-50%);object-fit:contain;opacity:${c.wm};pointer-events:none;z-index:0}
.fpg .fh,.fpg .ft0,.fpg .fb,.fpg .ff{position:relative;z-index:1}
.fpg .fh{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:5px;border-bottom:3px solid var(--c2);background:linear-gradient(90deg,rgba(0,168,208,.10),rgba(10,100,173,.07),rgba(152,72,144,.08),rgba(216,96,96,.10));border-radius:10px 10px 0 0;padding:6px 10px 5px}
.fpg .fh .lg{height:62px;width:auto;max-width:34%;object-fit:contain}.fpg .fh .moe{height:50px;width:auto;object-fit:contain}
.fpg .fh .tx{text-align:center;line-height:1.35;font-weight:800;color:var(--c1);font-size:12px}.fpg .fh .tx b{display:block;font-size:13px}.fpg .fh .tx small{display:block;font-weight:700;color:var(--c2);font-size:11.5px}
.fpg .ft0{display:flex;align-items:center;gap:10px;margin:10px 0 6px;padding:6px 12px;border-radius:9px;background:linear-gradient(90deg,var(--c1),var(--c2));color:#fff;border-bottom:3px solid var(--c3)}
.fpg .ft0 h1{margin:0;font-size:16.5px;font-weight:800;flex:1;text-align:center;line-height:1.4;color:#fff}.fpg .ft0 .no{background:#fff;color:var(--c1);border-radius:99px;padding:1px 10px;font-weight:800;font-size:11.5px;white-space:nowrap;border:2px solid var(--c5)}
.fpg .ft0 .cn{font-size:11px;opacity:.9}
.fpg .fb{overflow:hidden}.fpg .fb .pinw{position:absolute;left:0;right:0;bottom:0}.fpg .bk{padding:3px 0}
.fpg p.fp{margin:2px 0;text-align:right}.fpg p.c{text-align:center}.fpg p.b{font-weight:800;color:var(--c1)}
.fpg p.fp.sub{color:var(--c1);font-weight:800;border-inline-start:4px solid var(--c4);padding-inline-start:8px;background:rgba(152,72,144,.06);border-radius:0 6px 6px 0}
.fpg p.ln{min-height:22px;border-bottom:1.5px dotted var(--c2);margin:5px 0;white-space:pre-wrap}
.fpg ol.fl,.fpg ul.fl{margin:3px 0;padding-inline-start:24px}.fpg .fl li{margin:1px 0}.fpg ul.fl li::marker{color:var(--c4)}.fpg ol.fl li::marker{color:var(--c2);font-weight:800}
.fpg table.ft{width:100%;border-collapse:collapse;table-layout:fixed;border:1.5px solid var(--c2);font-size:12px}
.fpg table.ft td{border:1px solid var(--c2);padding:4px 6px;vertical-align:middle;word-wrap:break-word;overflow-wrap:anywhere;min-height:22px;height:24px;text-align:center}
.fpg table.ft td.h{background:linear-gradient(180deg,var(--c1),var(--c2));color:#fff;font-weight:800;border-color:var(--c1)}
.fpg table.ft td.lb{background:rgba(0,168,208,.10);color:var(--c1);font-weight:800}
.fpg table.ft tr:nth-child(even) td.dt{background:rgba(10,100,173,.035)}
.fpg table.ft td.al{text-align:right}.fpg table.ft td.dt.nm{text-align:right}
.fpg table.ft.sg td{border-color:var(--c4)}.fpg table.ft.sg td.lb{background:rgba(152,72,144,.10);color:var(--c4)}
.fpg table.ft.sg{border:1.5px solid var(--c4)}
.fpg .cb{font-size:15px;line-height:1;color:var(--c1);cursor:default}
.fpg .ff{position:absolute;left:0;right:0;bottom:0;text-align:center}
.fpg.gr{display:flex;flex-direction:column;overflow:visible}.fpg.gr .fb{flex:1;overflow:visible}.fpg.gr .ff{position:relative;margin:8px -12px 0}
.fpg .ff img{display:block;margin:0 auto;height:auto;max-width:100%}
.fpg .ff .pn{display:flex;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--c1);font-weight:700;padding:2px 14px;border-top:2px solid var(--c3);background:#fff}
.fpg [contenteditable=true]{outline:none;cursor:text}.fpg [contenteditable=true]:hover{box-shadow:inset 0 0 0 1.5px rgba(0,168,208,.7)}.fpg [contenteditable=true]:focus{box-shadow:inset 0 0 0 2px var(--c3);background:#fffbe6!important}
.fpg .edm td.dt:not([contenteditable]),.fpg .edm p:not([contenteditable]){cursor:not-allowed}
/* black & white: borders black, fills light grey, no colour wash — tables stay readable on a mono printer */
.fpg.bw{--c1:#000;--c2:#000;--c3:#555;--c4:#000;--c5:#000}
.fpg.bw .fh{background:none;border-bottom:3px solid #000;border-radius:0}.fpg.bw .fh img{filter:grayscale(1) contrast(1.15)}
.fpg.bw .ft0{background:#fff;color:#000;border:2px solid #000;border-bottom-width:4px}.fpg.bw .ft0 h1{color:#000}.fpg.bw .ft0 .no{border-color:#000}
.fpg.bw table.ft{border-width:2px}.fpg.bw table.ft td{border-color:#000}
.fpg.bw table.ft td.h{background:#d9d9d9;color:#000;border-color:#000}.fpg.bw table.ft td.lb{background:#efefef;color:#000}.fpg.bw table.ft tr:nth-child(even) td.dt{background:none}
.fpg.bw p.fp.sub{background:#efefef;border-inline-start-color:#000;color:#000}.fpg.bw p.b{color:#000}
.fpg.bw .wm{filter:grayscale(1)}.fpg.bw .ff .pn{border-top-color:#000;color:#000}
`; };
/* ---------- data: the shipped forms + the school's own changes (server) ---------- */
const isDots=t=>/^[\s.\u2026_\-]{4,}$/.test(String(t||""));
const blankish=t=>String(t||"").replace(/14\d{0,2}/g,"").replace(/[هـ\s\/\.\-_()\u2026:]/g,"")==="";
FL.blankish=blankish;
FL.load=async function(force){ if(FL.ready&&!force) return FL;
  const base=await (await fetch("/guide/forms/forms.json",{cache:"no-cache"})).json();
  let srv={tpl:[],inst:[],pref:{},cfg:{}}; try{ srv=Object.assign(srv,await ctlApi("form",{op:"list"})); }catch(e){ FL.offline=true; }
  FL.srv=srv; FL.cats=base.cats; FL.base=base.forms;
  const ov=new Map((srv.tpl||[]).map(t=>[t.id,t]));
  FL.forms=base.forms.map(f=>{ const o=ov.get(f.id); const x={...clone(f),orig:f.body,ov:null,custom:false}; if(o&&Array.isArray(o.body)){ x.body=clone(o.body); x.ov={by:o.by,at:o.at}; if(o.title) x.title=o.title; if(o.orient) x.orient=o.orient; } return x; });
  (srv.tpl||[]).filter(t=>t.custom&&!base.forms.some(f=>f.id===t.id)).forEach(t=>FL.forms.push({id:t.id,no:t.no||0,title:t.title,cat:t.cat||"follow",phase:t.phase||"any",orient:t.orient||"p",kw:t.kw||"",tags:t.tags||[],pages:[],src:"نموذج أضافته الإدارة",body:clone(t.body||[]),orig:clone(t.body||[]),ov:{by:t.by,at:t.at},custom:true}));
  FL.ready=true; FL.styleOn(); return FL; };
FL.styleOn=()=>{ let s=document.getElementById("ctlfCss"); if(!s){ s=document.createElement("style"); s.id="ctlfCss"; document.head.append(s); } s.textContent=FL.css()+FL.uiCss(); };
FL.byId=id=>(FL.forms||[]).find(f=>f.id===id);
FL.cat=id=>((FL.cats||[]).find(c=>c[0]===id)||[id,id])[1];
/* images are embedded once as data URLs, so the preview, the print window and the PDF all draw the same thing */
async function toData(u){ try{ const r=await fetch(u); const b=await r.blob(); return await new Promise(ok=>{ const f=new FileReader(); f.onload=()=>ok(f.result); f.readAsDataURL(b); }); }catch(e){ return ""; } }
FL.assets=async()=>{ if(FL.A) return FL.A; let logo="",emb="";
  try{ logo=await ntDataURL(typeof logoSrcReady==="function"?await logoSrcReady("h"):LOGO_FB); }catch(e){ logo=LOGO_FB; }
  try{ emb=logo; }catch(e){ emb=logo; }
  const [foot,moe]=await Promise.all([toData("/guide/forms/img/footer.webp"),toData("/guide/forms/img/moe.webp")]);
  return FL.A={logo,emb,foot,moe}; };
/* ---------- blocks → HTML ---------- */
const PH=/[.\u2026_]{4,}|\(\s*\)|[\\\/]\s*[\\\/]/;
FL.PH=PH;
const LAB=new Set("م,اليوم,التاريخ,الفترة,المادة,الصف,الفصل,اللجنة,المرحلة,الاسم,الصفة,التوقيع,الدور,العام الدراسي,الفصل الدراسي,اسم الطالب,رقم الجلوس,رقم الهوية,مقر اللجنة,اسم الملاحظ,زمن الاختبار,رقم اللجنة,الاحتياط,الدرجة,ملاحظات,الملاحظات,العمل,عمله,اسم المعلم,اسم المصحح,اسم المراجع,المواد,وقت الحضور,مقدار التأخر".split(",").map(nz));
const labKey=t=>nz(String(t||"").replace(/[:：\s]+$/,"").replace(/\s+/g," "));
FL.labKey=labKey; FL.isLabel=t=>LAB.has(labKey(t))||/^[\d\s\-ــ.]{1,8}$/.test(String(t||""));
const fixedP=b=>String(b.t||"").length>=34&&!PH.test(b.t)&&!isDots(b.t);
const lockedC=c=>!!(c.h||(c.lb&&FL.isLabel(c.t))||(String(c.t||"").length>=60&&!PH.test(c.t)));
const cellHtml=t=>$esc(t).replace(/\n/g,"<br>").replace(/[☐☒]/g,m=>`<span class="cb" data-cb>${m}</span>`);
const isSign=b=>b.rows.length<=6&&b.rows.some(r=>r.some(c=>/التوقيع|الاسم\s*:/.test(c.t)));
function ncols(b){ return Math.max(1,...b.rows.map(r=>r.reduce((a,c)=>a+(c.cs||1),0))); }
function renderTable(b,bi,st,rowIdx){ const n=ncols(b); let w=b.w||[]; if(w.length!==n||w.some(x=>!(x>0))) w=Array(n).fill(100/n);
  const tot=w.reduce((a,x)=>a+x,0)||100; const cg="<colgroup>"+w.map(x=>`<col style="width:${(x*100/tot).toFixed(2)}%">`).join("")+"</colgroup>";
  const hr=b.hr||0; const rows=rowIdx||b.rows.map((_,i)=>i); const order=[...new Set([...Array.from({length:hr},(_,i)=>i).filter(i=>!rowIdx||true),...rows])].filter(i=>i<b.rows.length);
  const body=order.map(ri=>"<tr data-r=\""+bi+"."+ri+"\">"+b.rows[ri].map((c,ci)=>{ const fx=lockedC(c); const ed=st&&st.edit&&(!fx||st.unlock);
    const cls=(c.h?"h":c.lb?"lb":"dt")+(String(c.t).length>44?" al":"")+(c.al==="r"?" al":"");
    return `<td class="${cls}"${c.cs>1?` colspan="${c.cs}"`:""}${c.rs>1?` rowspan="${c.rs}"`:""} data-c="${bi}.${ri}.${ci}"${ed?' contenteditable="true"':""}>${cellHtml(c.t)}</td>`; }).join("")+"</tr>").join("");
  return `<table class="ft${isSign(b)?" sg":""}" data-b="${bi}">${cg}${body}</table>`; }
function renderBlock(b,bi,st){ st=st||{};
  if(b.k==="p"){ const dots=isDots(b.t), fx=fixedP(b), ed=st.edit&&(!fx||st.unlock); const sub=b.b&&/:\s*$/.test(b.t);
    return `<p class="fp${b.al==="c"?" c":""}${b.b?" b":""}${dots?" ln":""}${sub?" sub":""}" data-p="${bi}"${ed?' contenteditable="true"':""}>${dots?$esc(b.t.replace(/[^\n]/g,m=>m===" "?" ":"")).replace(/\u2026|\./g," "):cellHtml(b.t)}</p>`; }
  if(b.k==="ol"||b.k==="ul") return `<${b.k} class="fl" data-b="${bi}">${b.items.map((t,i)=>`<li data-l="${bi}.${i}"${st.edit&&st.unlock?' contenteditable="true"':""}>${cellHtml(t)}</li>`).join("")}</${b.k}>`;
  return renderTable(b,bi,st); }
/* ---------- page layout: real pagination (preview = print = PDF) ---------- */
FL.chrome=(F,o)=>{ const c=FL.cfg(), [W,H]=FL.geo(F,o); const t=px(c.mt), s=px(c.ms), bm=px(c.mb); const artW=Math.min(W*.86,600), artH=(c.art&&!(o&&o.bw))?Math.round(artW*188/1300):0; const ftH=artH+22;
  return {W,H,c,pt:t,ps:s,pb:bm,bw:W-2*s,ftH,artW,fhH:78,titH:46,bodyH:H-t-bm-78-46-ftH-22}; };
FL.groups=b=>{ const g=[]; let r=b.hr||0; while(r<b.rows.length){ let e=r; for(let k=r;k<=e;k++) for(const c of b.rows[k]) if(c.rs>1) e=Math.max(e,Math.min(b.rows.length-1,k+c.rs-1)); g.push([r,e]); r=e+1; } return g; };
FL.paginate=async function(F,doc,o){ o=o||{}; const ch=FL.chrome(F,o); await FL.assets();
  const host=document.createElement("div"); host.style.cssText=`position:fixed;left:-30000px;top:0;width:${ch.bw}px;visibility:hidden`; host.className="fpg"+(o.bw?" bw":""); host.innerHTML=`<div class="fb" style="width:${ch.bw}px;height:auto;overflow:visible"></div>`; document.body.append(host);
  const fb=host.firstChild; const items=[];
  try{ if(document.fonts&&document.fonts.ready) await document.fonts.ready; }catch(e){}
  doc.forEach((b,bi)=>{ if(b.k!=="t"){ fb.innerHTML=`<div class="bk">${renderBlock(b,bi,o)}</div>`; const h=fb.firstChild.offsetHeight+1; items.push({k:"b",h,pin:!!b.pin,html:`<div class="bk${b.pin?" pin":""}">${renderBlock(b,bi,o)}</div>`,kn:b.k==="p"&&((b.b&&/:\s*$/.test(b.t))||(/:\s*$/.test(b.t)&&b.t.length<40))}); return; }
    fb.innerHTML=`<div class="bk">${renderTable(b,bi,o)}</div>`; const trs=[...fb.querySelectorAll("tr")]; const H=trs.map(t=>t.getBoundingClientRect().height); const hr=b.hr||0; const hh=H.slice(0,hr).reduce((a,x)=>a+x,0);
    const gs=FL.groups(b).map(([a,e])=>({a,e,h:H.slice(a,e+1).reduce((s,x)=>s+x,0)})); const tot=fb.firstChild.offsetHeight+2;
    items.push({k:"t",b,bi,hh,gs,tot,pin:!!b.pin}); });
  host.remove(); items.forEach((it,i)=>{ const nx=items[i+1]; if(it.pin&&it.k==="b"&&nx&&nx.pin) it.kn=true; });
  const pages=[[]]; let y=0; const avail=ch.bodyH-4; const cur=()=>pages[pages.length-1]; const np=()=>{ if(cur().length) { pages.push([]); } y=0; };
  const need=i=>{ const n=items[i+1]; if(!n) return 0; return n.k==="b"?n.h:n.hh+(n.gs[0]?n.gs[0].h:0); };
  items.forEach((it,i)=>{ if(it.k==="b"){ const nx=it.kn?need(i):0; if(y>0&&y+it.h+nx>avail) np(); cur().push(it.html); y+=it.h; return; }
    const small=it.tot<=avail*.5; if(y>0&&y+it.tot>avail&&small) np();
    let rows=[],h=0; const flush=()=>{ if(rows.length){ cur().push(`<div class="bk${it.pin?" pin":""}">${renderTable(it.b,it.bi,o,rows)}</div>`); } rows=[]; };
    for(const g of it.gs){ const add=g.h+(rows.length?0:it.hh); if(y+h+add+10>avail&&(rows.length||y>0)){ if(!rows.length&&y>0){ np(); } else { flush(); np(); h=0; } }
      const first=!rows.length; for(let r=g.a;r<=g.e;r++) rows.push(r); h+=g.h+(first?it.hh:0); }
    flush(); y+=h+10; });
  return {pages:pages.filter((p,i)=>p.length||i===0),ch}; };
/* one page of the form: letterhead, title bar, body, footer */
FL.pageHtml=(F,frag,i,n,o)=>{ const A=FL.A||{}, ch=FL.chrome(F,o), c=ch.c; const bw=o&&o.bw; const no=F.no?`نموذج رقم ${F.no}`:"نموذج";
  const gr=o&&o.grow;
  return `<section class="fpg${bw?" bw":""}${gr?" gr":""}" data-pg="${i}" style="width:${ch.W}px;${gr?"min-height":"height"}:${ch.H}px;padding:${ch.pt}px ${ch.ps}px 0">${A.emb?`<img class="wm" src="${A.emb}" alt="">`:""}
<header class="fh" style="height:${ch.fhH}px">${A.logo?`<img class="lg" src="${A.logo}" alt="شعار مدارس الأندلس">`:"<span></span>"}<div class="tx"><b>${$esc(c.l1)}</b>${$esc(c.l2)}<small>${$esc(c.l3)}</small><small>${$esc(c.school)}</small></div>${c.moe&&A.moe?`<img class="moe" src="${A.moe}" alt="وزارة التعليم">`:"<span></span>"}</header>
<div class="ft0" style="height:${ch.titH-12}px"><span class="no">${$esc(no)}</span><h1>${$esc(F.title)}</h1><span class="cn">${i>0?"(تابع)":""}</span></div>
<div class="fb" style="${gr?"":"height:"+ch.bodyH+"px"}">${gr?frag.join(""):frag.filter(h=>!/^<div class="bk pin"/.test(h)).join("")+(frag.some(h=>/^<div class="bk pin"/.test(h))?`<div class="pinw">${frag.filter(h=>/^<div class="bk pin"/.test(h)).join("")}</div>`:"")}</div>
<footer class="ff" style="${gr?"":"bottom:"+ch.pb+"px"}">${c.art&&!bw&&A.foot?`<img src="${A.foot}" alt="" style="width:${ch.artW}px">`:""}<div class="pn"><span>${$esc(c.school)}</span><span>${$esc(F.title.length>46?F.title.slice(0,46)+"…":F.title)}</span><span>صفحة ${i+1} من ${n}</span></div></footer></section>`; };
FL.build=async function(F,doc,o){
  /* several sheets of the same form (one per subject and grade): each is its own document with its own page count and starts on a new page */
  if(Array.isArray(doc)&&doc.length&&Array.isArray(doc[0])){ const pages=[], di=[], per=[]; let ch=null; for(let k=0;k<doc.length;k++){ const r=await FL.build(F,doc[k],o); ch=ch||r.ch; per.push(r.n); r.pages.forEach(h=>{ pages.push(h); di.push(k); }); } return {n:pages.length,ch,pages,di,per}; }
  const r=await FL.paginate(F,doc,o); const n=r.pages.length; return {n,ch:r.ch,pages:r.pages.map((p,i)=>FL.pageHtml(F,p,i,n,o)),di:r.pages.map(()=>0),per:[n]}; };
/* ---------- normalising a template for editing (never touches the original) ---------- */
const DATE_TPL=/^[\s\/\\]*14\d?\s*هـ?\s*$|^14\s*\/\s*14\s*هـ?\s*$/;
const isNumTxt=t=>/^\d{1,3}$/.test(String(t||"").trim());
FL.norm=function(body){ const d=clone(body||[]);
  d.forEach(b=>{ if(b.k!=="t") return; const R=b.rows;
    R.forEach(r=>r.forEach(c=>{ if(c.lb&&DATE_TPL.test(c.t)) delete c.lb; }));
    if(!b.hr&&R.length>=2){ const r0=R[0], r1=R[1], plain=r0.every(c=>String(c.t).trim()&&!c.h&&String(c.t).length<=30&&!(c.rs>1));
      if(plain&&R.length>=3&&r0.length>=3&&(isNumTxt(r1[0].t)||r1.filter(c=>!String(c.t).trim()).length>=Math.ceil(r1.length/2))){ r0.forEach(c=>{c.h=1; delete c.lb;}); b.hr=1; }
      else if(plain&&R.length===2&&r0.length>=2&&r1.every(c=>String(c.t).length<60)){ r0.forEach(c=>{c.lb=1;}); } } });
  return d; };
/* ---------- context from the control module (slot / committee / student) ---------- */
const uniq=a=>[...new Set(a.filter(x=>x!=null&&x!==""))];
FL.hijri=date=>{ try{ const p=new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"numeric",year:"numeric"}).formatToParts(new Date(date+"T12:00:00Z")); const g=t=>(p.find(x=>x.type===t)||{}).value; return g("day")&&g("year")?`${g("day")} / ${g("month")} / ${g("year")} هـ`:""; }catch(e){ return ""; } };
FL.ok=()=>{ try{ return !!(typeof S!=="undefined"&&S.ctl&&S.ctl.cfg&&typeof ctlSlotsAll==="function"); }catch(e){ return false; } };
FL.slots=()=>FL.ok()?ctlSlotsAll().slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.period).localeCompare(String(b.period))):[];
const subjOfStud=(sl,st)=>{ const z=(S.ctl.sched||[]).find(x=>(sl.sids||[]).includes(x.id)&&String(x.grade)===String(st.grade)); return z?z.subj:""; };
FL.ctxOf=function(key,cid,sid,ex,gr){ const D=S.ctl, c={year:D.cfg.year||"",term:D.cfg.term||"",stage:D.cfg.stage||"",principal:(typeof ctlPrincipal==="function"?ctlPrincipal():"")};
  const s=ctlSlotsAll().find(x=>x.key===key)||null;
  if(s){ let L=ctlSlotSubj(s); if(ex){ const E=L.filter(x=>x.id===ex); if(E.length){ L=E; c.ex=ex; } } if(gr&&!c.ex){ const E=L.filter(x=>String(x.grade)===String(gr)); if(E.length){ L=E; c.gr=String(gr); } } c.multiG=uniq(L.map(x=>String(x.grade))).length>1; Object.assign(c,{slot:s,key:s.key,date:s.date,day:ctlDay(s.date),hijri:FL.hijri(s.date),period:PERIOD[(+s.period||1)-1]||String(s.period),periodNo:s.period,from:(L[0]&&L[0].from)||s.from||"",to:(L[0]&&L[0].to)||s.to||"",subjects:uniq(L.map(x=>x.subj)),grades:uniq(L.map(x=>ctlG(x.grade).name)),coms:(s.coms||[]).map(id=>(D.coms||[]).find(x=>x.id===id)).filter(Boolean)}); }
  if(s&&cid){ const cm=(D.coms||[]).find(x=>x.id===cid); if(cm){ const A=ctlAttOf(s.key,cid)||{}; Object.assign(c,{com:cm,comNo:cm.no,hall:ctlHallName(cm),observers:((ctlObsOf(s.key).coms||{})[cid])||[],studs:ctlInCom(cid,c.gr?[c.gr]:s.grades),absIds:A.abs||[],lateIds:A.late||[]}); } }
  if(sid){ const st=(D.studs||[]).find(x=>x.id===sid); if(st){ c.student=st; } }
  return c; };
/* the exams of a slot, one per subject and grade — subject by subject, grades in order (first, second, third) */
FL.exams=key=>{ try{ const s=ctlSlotsAll().find(x=>x.key===key); if(!s) return []; return [...ctlSlotSubj(s)].sort((a,b)=>String(a.subj).localeCompare(String(b.subj),"ar")||String(a.grade).localeCompare(String(b.grade))); }catch(e){ return []; } };
/* the grades of a slot (first, second, third) — to pick one when the exam is held for several grades at once */
FL.slotGrades=key=>{ try{ const s=ctlSlotsAll().find(x=>x.key===key); if(!s) return []; return uniq(ctlSlotSubj(s).map(x=>String(x.grade))).sort().map(id=>({id,name:ctlG(id).name})); }catch(e){ return []; } };
/* the teacher of the subject of an exam: the one teacher of that subject in the teachers list, else the head of its correction committee */
FL.subjTeacher=x=>{ try{ if(!x||!x.key) return ""; let L=FL.exams(x.key).filter(e=>!x.gr||String(e.grade)===String(x.gr)); if(x.ex) L=L.filter(e=>e.id===x.ex); const it=uniq(L.map(e=>e.subj+"|"+e.grade)).length===1?L[0]:null; if(!it) return "";
  const P=(typeof ctlPool==="function"?ctlPool():[]).filter(p=>!p.gone&&!p.out&&(p.subj||[]).some(sj=>ctlArK(sj)===ctlArK(it.subj))); if(P.length===1) return P[0].name;
  const c=(typeof ctlCorOf==="function"?ctlCorOf(it):{})||{}; return c.head||(c.primary||[])[0]||""; }catch(e){ return ""; } };
FL.dayAbs=date=>ctlAbsAll().filter(r=>r.date===date).sort((a,b)=>String(a.subj).localeCompare(String(b.subj),"ar")||a.name.localeCompare(b.name,"ar"));
FL.dayLate=date=>{ const D=S.ctl, out=[]; ctlSlotsAll().filter(s=>s.date===date).forEach(s=>{ ((D.att||[]).filter(a=>a.key===s.key)).forEach(a=>(a.late||[]).forEach(sid=>{ const st=(D.studs||[]).find(x=>x.id===sid); if(st) out.push({sid,name:st.name,grade:String(st.grade),cls:st.cls||"",seat:st.seat||"",com:a.com,comNo:ctlComBy(a.com).no,slot:s.key,date:s.date,period:s.period,subj:subjOfStud(s,st)}); })); }); return out.sort((a,b)=>a.name.localeCompare(b.name,"ar")); };
/* ---------- auto-fill ---------- */
const termHit=(txt,term)=>{ const t=nz(term); return /ثان/.test(t)?"الثاني":/اول|1/.test(t)?"الأول":/ثالث/.test(t)?"الثالث":""; };
const emptyC=c=>{ const t=String(c.t||""); return !t.trim()||/^[\s.\u2026_]+$/.test(t)||DATE_TPL.test(t.trim()); };
const cloneRow=(r,n)=>r.map((c,i)=>({t:i===0&&isNumTxt(c.t)?String(n):"",cs:c.cs||1,...(c.al?{al:c.al}:{})}));
function ensureRows(tb,from,n){ let have=tb.rows.length-from; while(have<n){ const last=tb.rows[tb.rows.length-1]; if(last.some(c=>c.rs>1)) break; tb.rows.push(cloneRow(last,tb.rows.length-from+1)); have++; } }
function putRows(tb,from,list){ if(!list.length) return 0; ensureRows(tb,from,list.length); let n=0;
  list.forEach((vals,i)=>{ const row=tb.rows[from+i]; if(!row) return; vals.forEach((v,j)=>{ if(v==null||!row[j]) return; v=String(v); if(row[j].t!==v){ row[j].t=v; n++; } }); }); return n; }
const colIdx=(tb,names)=>{ const hr=Math.max(1,tb.hr||1), H=tb.rows[hr-1]||tb.rows[0]; return names.map(nm=>H.findIndex(c=>labKey(c.t).includes(nz(nm)))); };
const BIND={
  f20(doc,x){ const tb=doc.find(b=>b.k==="t"); if(!tb||!x.date) return 0; const L=FL.dayAbs(x.date); let n=putRows(tb,tb.hr||1,L.map((r,i)=>[String(i+1),r.name,ctlG(r.grade).name,x.stage,r.seat,r.subj]));
    const t2=doc.filter(b=>b.k==="t")[1]; if(t2&&t2.rows.length>=2){ const subs=uniq(L.map(r=>r.subj)); subs.slice(0,t2.rows[0].length-1).forEach((sb,i)=>{ t2.rows[0][i+1].t=sb; t2.rows[1][i+1].t=String(L.filter(r=>r.subj===sb).length); n+=2; }); } return n; },
  f21(doc,x){ const tb=doc.filter(b=>b.k==="t")[1]; if(!tb||!x.date) return 0; const L=FL.dayAbs(x.date).sort((a,b)=>a.grade.localeCompare(b.grade)||a.name.localeCompare(b.name,"ar")); const D=S.ctl, SL=ctlSlotsAll().filter(s=>s.date===x.date); const seen={};
    return putRows(tb,tb.hr||1,L.map(r=>{ const first=!seen[r.grade]; seen[r.grade]=1; const ap=(D.studs||[]).filter(s=>!s.ex&&String(s.grade)===r.grade&&SL.some(sl=>(sl.coms||[]).includes(s.com))).length; return [first?ctlG(r.grade).name:"",first?x.stage:"",first?String(ap):"",first?String(L.filter(z=>z.grade===r.grade).length):"",r.name,r.seat,PERIOD[(+r.period||1)-1]||r.period,r.subj]; })); },
  f24(doc,x){ const tb=doc.find(b=>b.k==="t"); if(!tb||!x.date) return 0; return putRows(tb,tb.hr||1,FL.dayLate(x.date).map((r,i)=>[String(i+1),r.name,ctlG(r.grade).name,x.stage,ctlDay(r.date),FL.hijri(r.date),PERIOD[(+r.period||1)-1]||r.period,r.subj])); },
  f28(doc,x){ if(!x.slot) return 0; const T=doc.filter(b=>b.k==="t"), tb=T[1]; let n=0; if(tb){ const rows=tb.rows.length-(tb.hr||1); const L=x.coms||[]; ensureRows(tb,tb.hr||1,L.length);
      L.forEach((cm,i)=>{ const row=tb.rows[(tb.hr||1)+i]; if(!row) return; const ob=((ctlObsOf(x.key).coms||{})[cm.id])||[]; const v=[null,ctlHallName(cm),x.subjects.join("، "),(x.from?x.from+(x.to?" – "+x.to:""):""),ob.join("، ")]; v.forEach((s,j)=>{ if(s!=null&&row[j]&&row[j].t!==s){ row[j].t=s; n++; } }); if(i>=rows&&row[0]&&!row[0].t){ row[0].t=String(cm.no); n++; } }); }
    const rs=T[2], R=(ctlObsOf(x.key).reserve)||[]; if(rs&&R.length){ n+=putRows(rs,rs.hr||1,R.map((nm,i)=>[null,nm])); } return n; },
  f11(doc,x){ const tb=doc.filter(b=>b.k==="t")[2]||doc.filter(b=>b.k==="t").pop(); if(!tb) return 0; const free=[]; for(let r=tb.hr||1;r<tb.rows.length;r++){ const c=tb.rows[r][1]; if(c&&!String(c.t).trim()) free.push(c); }
    const have=new Set(tb.rows.slice(tb.hr||1).map(r=>r[1]&&nz(r[1].t)).filter(Boolean)); let n=0;
    /* the first free member is from the control; the second is the teacher of the subject being opened (left empty when it cannot be told) */
    const M=(typeof ctlMembers==="function"?ctlMembers():[]).filter(m=>!have.has(nz(m))); if(free[0]&&M[0]){ free[0].t=M[0]; n++; }
    const T=FL.subjTeacher(x); if(free[1]&&T&&!have.has(nz(T))){ free[1].t=T; n++; } return n; }
};
BIND.f25=BIND.f24;
const LV={ "اليوم":x=>x.day, "التاريخ":x=>x.hijri, "الفترة":x=>x.period, "المادة":x=>x.multiG&&!x.student?"":(x.subjects||[]).join("، "), "الصف":x=>x.student?ctlG(x.student.grade).name:x.multiG?"":(x.grades||[]).join("، "),
  "اللجنة":x=>x.comNo, "رقم اللجنة":x=>x.comNo, "مقر اللجنة":x=>x.hall, "اسم الطالب":x=>x.student&&x.student.name, "رقم الجلوس":x=>x.student&&x.student.seat, "رقم الهوية":x=>x.student&&x.student.nid,
  "المرحلة":x=>x.stage, "اسم الملاحظ":x=>(x.observers||[]).join("، "), "زمن الاختبار":x=>x.from?x.from+(x.to?" – "+x.to:""):"", "وقت الحضور":x=>"", "الاسم":(x,F)=>F.student&&x.student?x.student.name:"" };
const LVn=Object.fromEntries(Object.entries(LV).map(([k,v])=>[nz(k),v]));
const PR=[ [/((?:في\s+)?(?:اليوم|يوم)\s*[:：]?)\s*[.\u2026_]{3,}/,x=>x.day],
  [/(الموافق|التاريخ\s*[:：]?)\s*(?:[\\\/]\s*){2}(?:14\d*\s*)?هـ?/,x=>x.hijri],
  [/((?:في\s+|ل)?مادة\s*[:：]?)\s*[.\u2026_]{3,}/,x=>x.multiG&&!x.student?"":(x.subjects||[]).join("، ")],
  [/((?:بال|لل|ال)?صف\s*[:：]?)\s*[.\u2026_]{3,}/,x=>x.student?ctlG(x.student.grade).name:x.multiG?"":(x.grades||[]).join("، ")],
  [/(الطالب\s*[:：]?)\s*[.\u2026_]{3,}/,x=>x.student&&x.student.name],
  [/(ومقرها\s*[:：]?)\s*[.\u2026_]{3,}/,x=>x.hall],
  [/(عدد أوراق الإجابة\s*\()\s*[.\u2026_]{3,}\s*(\))/,x=>x.studs&&x.studs.length?String(x.studs.length):""] ];
function fillText(t,x){ let n=0; PR.forEach(([rx,fn])=>{ const v=fn(x); if(!v) return; t=t.replace(rx,(m,a,b)=>{ n++; return b?`${a} ${v} ${b}`:`${a} ${v}`; }); }); return [t,n]; }
FL.fill=function(F,doc,x,o){ let n=0; if(!x||!x.date&&!x.student&&!x.comNo) return 0;
  /* per-form bindings first (lists of absentees, late students, observers…) */
  try{ if(BIND[F.id]) n+=BIND[F.id](doc,x)||0; }catch(e){ console.warn("bind",F.id,e); }
  let obsK=0;
  doc.forEach(b=>{ if(b.k==="p"){ if(FL.PH.test(b.t)){ if(F.id==="f35"&&/(?:ملاحظ|مراقب)\s+اللجنة\s+الأستاذ/.test(b.t)){ const nm=(x.observers||[])[obsK++]; if(nm){ b.t=b.t.replace(/([:：])\s*[.\u2026_ ]{3,}/,`$1 ${nm}`); n++; } return; } const [t,k]=fillText(b.t,x); if(k){ b.t=t; n+=k; } } return; }
    if(b.k!=="t") return; const R=b.rows;
    R.forEach((row,ri)=>row.forEach((c,ci)=>{
      /* a cell that itself carries a blank to fill (“أنه في يوم ......”) */
      if(!c.h&&FL.PH.test(c.t)&&String(c.t).length>14){ const [t,k]=fillText(c.t,x); if(k){ c.t=t; n+=k; } return; }
      if(c.h||!FL.isLabel(c.t)) return; const key=labKey(c.t);
      if(key===nz("العام الدراسي")){ const tg=R[ri+1]&&R[ri+1][ci]; const y=String(x.year||"").match(/\d{4}/g); if(tg&&y&&/14\s*\/\s*14/.test(tg.t)){ tg.t=(y.length>1?`${y[0]} / ${y[1]}`:y[0])+" هـ"; n++; } return; }
      if(key===nz("الفصل الدراسي")){ const tg=R[ri+1]&&R[ri+1][ci]; const w=termHit("",x.term); if(tg&&w&&/☐/.test(tg.t)&&!/☒/.test(tg.t)){ tg.t=tg.t.replace(new RegExp("☐(\\s*"+w+")"),"☒$1"); n++; } return; }
      const fn=LVn[key]; if(!fn) return; const v=fn(x,F); if(!v) return;
      const nx=row[ci+1], dn=R[ri+1]&&R[ri+1].length===row.length?R[ri+1][ci]:null;
      const free=cc=>cc&&!cc.h&&!(cc.lb&&FL.isLabel(cc.t))&&emptyC(cc);
      if(free(nx)){ nx.t=String(v); n++; } else if(free(dn)){ dn.t=String(v); n++; } }));
  });
  return n; };
/* ---------- print + PDF (same pages as the preview) ---------- */
FL.pagesFor=async(F,doc,o)=>{ const r=await FL.build(F,doc,{...o,edit:false,grow:false}); return r; };
const pageSel=(r,o)=>{ const i=(o&&+o.page)||0; return i>0&&i<=r.n?[r.pages[i-1]]:r.pages; };
FL.print=async function(F,doc,o){ const r=await FL.pagesFor(F,doc,o); const sel=pageSel(r,o); const {W,H}=r.ch; const f=document.createElement("iframe"); f.style.cssText="position:fixed;width:0;height:0;border:0;right:0;bottom:0"; document.body.appendChild(f); const d=f.contentWindow.document;
  d.open(); d.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${$esc(fileSafe(F.title))}</title><style>@page{size:${W}px ${H}px;margin:0}html,body{margin:0;padding:0;background:#fff}.fpg{break-after:page;page-break-after:always;break-inside:avoid}.fpg:last-child{break-after:auto;page-break-after:auto}${FL.css()}</style></head><body>${sel.join("")}</body></html>`); d.close();
  const imgs=[...d.images]; await Promise.all(imgs.map(i=>i.complete?1:new Promise(ok=>{ i.onload=i.onerror=ok; })));
  setTimeout(()=>{ try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){ toast("تعذرت الطباعة من هذا المتصفح","bad"); } setTimeout(()=>f.remove(),60000); },400); return r.n; };
FL.raster=async function(html,W,H){ const host=document.createElement("div"); host.innerHTML=html; const el=host.firstElementChild; const xml=new XMLSerializer().serializeToString(el); let fc=""; try{ fc=await ntFontCss(); }catch(e){}
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" dir="rtl" style="width:${W}px;height:${H}px;background:#fff"><style><![CDATA[${fc}\n${FL.css()}]]></style>${xml}</div></foreignObject></svg>`;
  const img=new Image(); img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg); await img.decode(); const SC=2, cv=document.createElement("canvas"); cv.width=W*SC; cv.height=H*SC; const cx=cv.getContext("2d"); cx.fillStyle="#fff"; cx.fillRect(0,0,cv.width,cv.height); cx.drawImage(img,0,0,cv.width,cv.height);
  const b=await new Promise((ok,no)=>cv.toBlob(x=>x?ok(x):no(new Error("jpg")),"image/jpeg",.92)); return {jpeg:new Uint8Array(await b.arrayBuffer()),w:cv.width,h:cv.height}; };
FL.pdf=async function(F,doc,o){ const r=await FL.pagesFor(F,doc,o); const sel=pageSel(r,o); const {W,H}=r.ch; const PW=W*.75, PH=H*.75; const pages=[];
  for(const h of sel){ const x=await FL.raster(h,W,H); pages.push({...x,dw:PW,dh:PH,ox:0,links:[]}); } return {blob:ntMakePdf(pages,PW,PH),n:sel.length}; };
/* ---------- the editor / preview modal ---------- */
const tick=ms=>new Promise(r=>setTimeout(r,ms));
FL.open=async function(fid,opt){ opt=opt||{}; await FL.load(); const F=FL.byId(fid); if(!F){ toast("النموذج غير موجود","bad"); return; } await FL.assets();
  const cfg=FL.cfg(), mgr=!!(FL.srv&&FL.srv.mgr), canSave=ctlCan("dash",2)||ctlCan("guide",2);
  const slots=FL.slots(); const key0=opt.key||opt.inst&&opt.inst.ctx&&opt.inst.ctx.slot||(slots.length?ctlCurSlot():"");
  const st={F,d0:opt.inst?clone(opt.inst.body):FL.norm(opt.tpl?opt.tpl:F.body),pe:false,blank:!!opt.blank&&!opt.inst&&!opt.tplMode,docs:[],di:0,key:key0,cid:opt.cid||(opt.inst&&opt.inst.ctx&&opt.inst.ctx.com)||"",sid:opt.sid||(opt.inst&&opt.inst.ctx&&opt.inst.ctx.sid)||"",gr:opt.gr||(opt.inst&&opt.inst.ctx&&opt.inst.ctx.gr)||"",
    o:{paper:(opt.inst&&opt.inst.o&&opt.inst.o.paper)||cfg.paper,orient:(opt.inst&&opt.inst.o&&opt.inst.o.orient)||"auto",bw:!!(opt.inst&&opt.inst.o&&opt.inst.o.bw),page:0,edit:!!opt.edit,unlock:!!opt.tplMode},id:opt.inst?opt.inst.id:"",tplMode:!!opt.tplMode,cur:null,dirty:false,k:1};
  /* st.doc is the sheet being edited; in "a sheet per subject and grade" mode there are several (st.docs) and st.all() is what is previewed, printed and made into PDF */
  Object.defineProperty(st,"doc",{get(){ return st.pe?(st.docs[st.di]||st.docs[0]):st.d0; },set(v){ if(st.pe) st.docs[st.di]=v; else st.d0=v; }}); st.all=()=>st.pe?st.docs:st.d0;
  st.exs=()=>(FL.ok()&&!st.tplMode&&!st.blank&&!opt.inst&&F.perExam&&st.key)?FL.exams(st.key):[];
  st.mk=()=>{ const X=st.exs(); st.docs=X.map(e=>{ const d=FL.norm(F.body); FL.fill(F,d,FL.ctxOf(st.key,st.cid,st.sid,e.id,st.gr),st.o); return d; }); st.di=0; };
  const m=mModal(`<div class="mh fe-h"><h3 id="feT"></h3><span class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm ghost" data-x>إغلاق</button></span></div><div class="mb fe-b" style="padding:0">
   <div class="fe-bar" id="feBar"></div><div class="fe-stage" id="feSt"></div></div>`,1180); m.classList.add("fe-m"); m.querySelector(".box").classList.add("fe-box");
  const $=s=>m.querySelector(s); $("#feT").textContent=(st.tplMode?"تعديل قالب: ":"")+F.title; const stage=$("#feSt");
  const comOpts=()=>{ const x=FL.ctxOf(st.key); return (x.coms||[]).map(c=>`<option value="${$esc(c.id)}" ${c.id===st.cid?"selected":""}>لجنة ${$esc(c.no)}</option>`).join(""); };
  const stuList=()=>{ if(F.student==="late") return FL.dayLate((FL.ctxOf(st.key).date)||""); if(F.student==="abs") return FL.dayAbs((FL.ctxOf(st.key).date)||""); return []; };
  function bar(){ const ctxOn=FL.ok()&&!st.tplMode, ctxF=ctxOn&&!st.blank, sl=slots, canCom=ctxF&&(F.needCom!==false), stu=F.student;
    const stuName=st.sid?(((S.ctl.studs||[]).find(x=>x.id===st.sid)||{}).name||""):"";
    $("#feBar").innerHTML=`<div class="fe-r"><div class="seg"><button data-md="pv" class="${st.o.edit?"":"on"}">👁 معاينة</button><button data-md="ed" class="${st.o.edit?"on":""}">✎ تعديل البيانات</button></div>
      ${ctxF&&sl.length?`<label>الاختبار <select id="feSl" class="in">${sl.map(s=>`<option value="${$esc(s.key)}" ${s.key===st.key?"selected":""}>${$esc(ctlSlotLbl(s))}</option>`).join("")}</select></label>`:""}
      ${ctxF&&!st.pe&&FL.slotGrades(st.key).length>1?`<label title="المناسب لاختبار يُعقد لأكثر من صف في الفترة نفسها">الصف <select id="feGr" class="in"><option value="">— اختر الصف —</option>${FL.slotGrades(st.key).map(g=>`<option value="${$esc(g.id)}" ${g.id===st.gr?"selected":""}>${$esc(g.name)}</option>`).join("")}</select></label>`:""}
      ${canCom?`<label>اللجنة <select id="feCm" class="in"><option value="">—</option>${comOpts()}</select></label>`:""}
      ${ctxF&&stu?`<button class="btn sm" id="feSd">🎓 ${stuName?$esc(stuName):"اختيار الطالب"}</button>`:""}
      ${ctxOn?`<button class="btn sm pri" id="feAf" title="تعبئة من بيانات المنصة">↻ تعبئة تلقائية</button>`:""}${ctxOn&&!opt.inst?`<label class="chk fe-bl" title="يفتح النموذج كما هو بلا يوم ولا صف ولا تاريخ ولا أسماء، لتكتبها بيدك"><input type="checkbox" id="feBl" ${st.blank?"checked":""}> نموذج فارغ (بدون بيانات تلقائية)</label>`:""}${ctxF&&st.exs().length>1?`<label class="chk fe-pe" title="كل مادة وكل صف في ورقة مستقلة"><input type="checkbox" id="fePe" ${st.pe?"checked":""}> 📑 ورقة مستقلة لكل مادة وصف (${st.exs().length})</label>`:""}</div>
     <div class="fe-r"><label>الورق <select id="fePp" class="in"><option value="A4" ${st.o.paper==="A4"?"selected":""}>A4</option><option value="A3" ${st.o.paper==="A3"?"selected":""}>A3</option></select></label>
      <label>الاتجاه <select id="feOr" class="in"><option value="auto" ${st.o.orient==="auto"?"selected":""}>حسب النموذج (${F.orient==="l"?"عرضي":"طولي"})</option><option value="p" ${st.o.orient==="p"?"selected":""}>طولي</option><option value="l" ${st.o.orient==="l"?"selected":""}>عرضي</option></select></label>
      <div class="seg"><button data-bw="0" class="${st.o.bw?"":"on"}">🎨 ملوّن</button><button data-bw="1" class="${st.o.bw?"on":""}">⚫ أبيض وأسود</button></div>
      <label>الصفحات <select id="fePg" class="in"><option value="0">كل الصفحات</option>${Array.from({length:st.n||1},(_,i)=>`<option value="${i+1}" ${st.o.page===i+1?"selected":""}>صفحة ${i+1}</option>`).join("")}</select></label></div>
     ${st.o.edit?`<div class="fe-r"><button class="btn sm" id="feAr">＋ صف بعد الحالي</button><button class="btn sm" id="feDr">🗑 حذف الصف</button><button class="btn sm" id="feAl">＋ سطر نصي</button>${mgr?`<label class="chk"><input type="checkbox" id="feUn" ${st.o.unlock?"checked":""}> فتح النص الرسمي للتعديل</label>`:""}<span class="muted small">النص الرسمي والعناوين محمية؛ عدّل البيانات فقط. ☐ تُنقر لتحديدها.</span></div>`:""}
     <div class="fe-r fe-act"><span id="feInfo" class="muted small"></span>
      ${st.tplMode?`<button class="btn pri" id="feSt2">💾 حفظ القالب في المكتبة</button>`:`${canSave&&!st.pe?`<button class="btn" id="feSv">💾 حفظ النموذج</button>`:""}<button class="btn" id="fePd">⬇ PDF</button><button class="btn pri" id="fePr">🖨 طباعة</button>`}
      ${!st.tplMode&&mgr?`<button class="btn sm ghost" id="feTp" title="تعديل القالب الأصلي">⚙ القالب</button>`:""}
      ${F.pages&&F.pages.length&&!F.custom?`<button class="btn sm ghost" id="feOg">📄 الأصل</button>`:""}</div>`; }
  async function draw(keep){ const y=stage.scrollTop; const o={...st.o,grow:st.o.edit};
    const r=await FL.build(F,st.all(),{...o,edit:st.o.edit}); st.n=r.n; st.ch=r.ch; const W=r.ch.W; const aw=Math.max(300,stage.clientWidth-24); st.k=Math.min(1,aw/W);
    stage.innerHTML=`<div class="fe-pgs ${st.o.edit?"edm":""}" style="--z:${st.k.toFixed(4)}">${r.pages.map((h,i)=>{ const ex=st.pe&&st.exs()[r.di[i]]; return `<div class="fe-pw" data-di="${r.di[i]}"><div class="fe-pn">${ex?`${$esc(ex.subj)} • ${$esc(ctlG(ex.grade).name)} — `:""}صفحة ${i+1} من ${r.n}</div>${h}</div>`; }).join("")}</div>`;
    $("#feInfo").textContent=`${r.n} ${r.n===1?"صفحة":"صفحات"} • ${st.o.paper} ${r.ch.W>r.ch.H?"عرضي":"طولي"}`; const sel=$("#fePg"); if(sel&&sel.options.length-1!==r.n){ bar(); wire(); }
    if(keep) stage.scrollTop=y; }
  function setCell(el){ const a=el.dataset.c, p=el.dataset.p, l=el.dataset.l; const tx=el.innerText.replace(/\u00a0/g," ").replace(/\n+$/,"");
    if(a){ const [b,r,c]=a.split(".").map(Number); const cell=st.doc[b]&&st.doc[b].rows[r]&&st.doc[b].rows[r][c]; if(cell) cell.t=tx; }
    else if(p!==undefined){ const b=st.doc[+p]; if(b) b.t=tx; } else if(l){ const [b,i]=l.split(".").map(Number); if(st.doc[b]) st.doc[b].items[i]=tx; } st.dirty=true; }
  function autofill(msg){ if(st.blank) return; let n=0; if(st.pe){ const X=st.exs(); if(X.length!==st.docs.length) st.mk(); X.forEach((e,i)=>{ n+=FL.fill(F,st.docs[i],FL.ctxOf(st.key,st.cid,st.sid,e.id,st.gr),st.o); }); } else { const x=FL.ctxOf(st.key,st.cid,st.sid,"",st.gr); n=FL.fill(F,st.doc,x,st.o); } st.dirty=true; if(msg!==false) toast(n?`تمت تعبئة ${n} ${n===1?"حقل":"حقلاً"} من بيانات المنصة`:"لا توجد بيانات إضافية لتعبئتها (اختر الاختبار أو اللجنة أو الطالب)"); return n; }
  async function setBlank(on){ on=!!on; if(on===st.blank) return; if(on&&st.dirty&&!confirm("سيُفرَّغ النموذج من البيانات المعبّأة ومن تعديلاتك. متابعة؟")){ bar(); wire(); return; }
    st.blank=on; st.o.page=0; st.d0=FL.norm(opt.tpl?opt.tpl:F.body);
    if(on){ st.pe=false; st.docs=[]; st.di=0; st.cid=""; st.sid=""; st.gr=""; st.dirty=false; }
    else if(F.perExam&&st.exs().length>1){ st.pe=true; st.mk(); st.dirty=true; } else if(st.key||st.sid) autofill(false);
    bar(); wire(); await draw(true); }
  function wire(){ $("#feBar").onclick=async e=>{ const t=e.target.closest("button"); if(!t) return;
      if(t.dataset.md){ st.o.edit=t.dataset.md==="ed"; bar(); wire(); await draw(true); return; } if(t.dataset.bw!==undefined){ st.o.bw=t.dataset.bw==="1"; bar(); wire(); await draw(true); return; }
      if(t.id==="feAf"){ if(st.blank){ await setBlank(false); return; } autofill(); await draw(true); return; }
      if(t.id==="feSd"){ pickStudent(); return; }
      if(t.id==="feAr"){ addRow(); return; } if(t.id==="feDr"){ delRow(); return; } if(t.id==="feAl"){ addLine(); return; }
      if(t.id==="feSv"){ await save(t); return; } if(t.id==="feSt2"){ await saveTpl(t); return; }
      if(t.id==="fePr"){ await qnBusy(t,async()=>{ const n=await FL.print(F,st.all(),st.o); use(); toast(`تُجهَّز ${n} ${n===1?"صفحة":"صفحات"} للطباعة…`); }); return; }
      if(t.id==="fePd"){ await qnBusy(t,async()=>{ toast("جارٍ إنشاء ملف PDF…"); const r=await FL.pdf(F,st.all(),st.o); await dlSave(r.blob,fileSafe(F.title+(st.label()?" - "+st.label():""))+".pdf"); use(); }); return; }
      if(t.id==="feOg"){ FL.showOriginal(F); return; }
      if(t.id==="feTp"){ tplMenu(); return; } };
    $("#feBar").onchange=async e=>{ const t=e.target; if(t.id==="feBl"){ await setBlank(t.checked); return; } if(t.id==="fePe"){ st.pe=t.checked; if(st.pe){ st.mk(); } st.o.page=0; bar(); wire(); await draw(true); return; }
      if(t.id==="feGr"){ st.gr=t.value; if(!opt.inst&&!st.pe){ st.d0=FL.norm(opt.tpl?opt.tpl:F.body); } autofill(false); await draw(true); return; }
      if(t.id==="feSl"){ st.key=t.value; st.cid=""; st.sid=""; if(!FL.slotGrades(st.key).some(g=>g.id===st.gr)) st.gr=""; if(st.pe){ if(st.exs().length>1) st.mk(); else st.pe=false; } else autofill(false); bar(); wire(); await draw(true); }
      else if(t.id==="feCm"){ st.cid=t.value; autofill(false); await draw(true); } else if(t.id==="fePp"){ st.o.paper=t.value; await draw(true); } else if(t.id==="feOr"){ st.o.orient=t.value; await draw(true); }
      else if(t.id==="fePg"){ st.o.page=+t.value; } else if(t.id==="feUn"){ st.o.unlock=t.checked; await draw(true); } }; }
  st.label=()=>{ if(st.blank) return "نموذج فارغ"; const x=FL.ctxOf(st.key,st.cid,st.sid,"",st.gr); return [x.hijri||x.date||"",x.period?"الفترة "+x.period:"",x.gr&&!x.student?ctlG(x.gr).name:"",x.student?x.student.name:""].filter(Boolean).join(" • "); };
  const use=()=>{ if(!st.tplMode) FL.pref(F.id,{used:true}); };
  function pickStudent(){ const list=stuList(); const m2=mModal(`<div class="mh"><h3>اختيار الطالب</h3><button class="btn sm ghost" data-x>إغلاق</button></div><div class="mb stack"><input class="in" id="fsQ" type="search" placeholder="ابحث باسم الطالب أو رقم الجلوس…" autocomplete="off"><div id="fsR" class="fe-pk"></div></div>`,520);
    const R=m2.querySelector("#fsR"), Q=m2.querySelector("#fsQ"); const show=()=>{ const q=nz(Q.value); let L=[];
      if(list.length&&!q) L=list.map(r=>({id:r.sid,name:r.name,sub:`${ctlG(r.grade).name} • ${r.subj||""}`,slot:r.slot,com:r.com})); else { const rows=(S.ctl.studs||[]).filter(s=>!s.ex&&(!q||nz(s.name).includes(q)||String(s.seat||"")===q)).slice(0,30); L=rows.map(s=>({id:s.id,name:s.name,sub:`${ctlG(s.grade).name} • ${s.cls||""} • جلوس ${s.seat||"—"}`,slot:"",com:s.com})); }
      R.innerHTML=(list.length&&!q?`<div class="muted small">${F.student==="late"?"المتأخرون":"الغائبون"} في هذا اليوم — أو اكتب للبحث في كل الطلاب</div>`:"")+(L.length?L.map(x=>`<button class="fe-pi" data-id="${$esc(x.id)}" data-sl="${$esc(x.slot)}" data-cm="${$esc(x.com||"")}"><b>${$esc(x.name)}</b><small>${$esc(x.sub)}</small></button>`).join(""):'<div class="empty">لا نتائج</div>'); };
    Q.oninput=show; show(); R.onclick=async e=>{ const b=e.target.closest(".fe-pi"); if(!b) return; st.sid=b.dataset.id; if(b.dataset.sl) st.key=b.dataset.sl; if(b.dataset.cm) st.cid=b.dataset.cm; m2.remove(); autofill(); bar(); wire(); await draw(true); }; }
  function curTb(){ if(!st.cur) { toast("اضغط داخل صف في الجدول أولاً"); return null; } const tb=st.doc[st.cur.b]; return tb&&tb.k==="t"?tb:null; }
  function addRow(){ const tb=curTb(); if(!tb) return; const ri=st.cur.r, row=tb.rows[ri]; if(ri<(tb.hr||0)||row.some(c=>c.rs>1)||tb.rows.some((r,i)=>i<ri&&r.some(c=>c.rs>1&&i+c.rs>ri))){ toast("لا يمكن إضافة صف بعد هذا الصف (صف عناوين أو خلايا مدمجة)","bad"); return; }
    const num=isNumTxt(row[0].t); const nr=cloneRow(row,num?+row[0].t+1:0); tb.rows.splice(ri+1,0,nr); if(num) for(let i=ri+2;i<tb.rows.length;i++){ const c=tb.rows[i][0]; if(c&&isNumTxt(c.t)) c.t=String(+c.t+1); } st.dirty=true; draw(true); }
  function delRow(){ const tb=curTb(); if(!tb) return; const ri=st.cur.r, row=tb.rows[ri]; if(ri<(tb.hr||0)||tb.rows.length<=(tb.hr||0)+1||row.some(c=>c.rs>1)||tb.rows.some((r,i)=>i<ri&&r.some(c=>c.rs>1&&i+c.rs>ri))){ toast("لا يمكن حذف هذا الصف","bad"); return; }
    const num=isNumTxt(row[0].t); tb.rows.splice(ri,1); if(num) for(let i=ri;i<tb.rows.length;i++){ const c=tb.rows[i][0]; if(c&&isNumTxt(c.t)) c.t=String(+c.t-1); } st.cur=null; st.dirty=true; draw(true); }
  function addLine(){ const at=st.cur?st.cur.b:st.doc.length-1; st.doc.splice(at+1,0,{k:"p",t:""}); st.dirty=true; draw(true); }
  async function save(btn){ await qnBusy(btn,async()=>{ const x=FL.ctxOf(st.key,st.cid,st.sid,"",st.gr); const r=await ctlApi("form",{op:"save",id:st.id||undefined,fid:F.id,title:F.title,label:st.label(),body:st.doc,o:{paper:st.o.paper,orient:st.o.orient,bw:st.o.bw},ctx:{slot:st.blank?"":st.key,com:st.cid,sid:st.sid,gr:st.gr||""}});
      st.id=r.id; st.dirty=false; toast(`حُفظ النموذج • ${r.by||""} • ${new Date(r.at).toLocaleString("ar-SA-u-ca-gregory",{dateStyle:"short",timeStyle:"short"})}`); FL.load(true).then(()=>FL.refresh&&FL.refresh()); }); }
  async function saveTpl(btn){ await qnBusy(btn,async()=>{ const body=st.doc; await ctlApi("form",{op:"tpl",id:F.id,title:F.title,cat:F.cat,phase:F.phase,orient:F.orient,no:F.no,kw:F.kw,tags:F.tags,custom:!!F.custom,body}); toast("حُفظ القالب. النسخة الأصلية محفوظة ويمكن استعادتها."); await FL.load(true); FL.refresh&&FL.refresh(); m.remove(); }); }
  function tplMenu(){ const m2=mModal(`<div class="mh"><h3>قالب «${$esc(F.title)}»</h3><button class="btn sm ghost" data-x>إغلاق</button></div><div class="mb stack"><div class="small muted">${F.ov?`عُدّل القالب بواسطة ${$esc(F.ov.by||"")} بتاريخ ${$esc(String(F.ov.at||"").slice(0,10))}. النسخة الأصلية من الدليل محفوظة دائماً.`:"هذا هو القالب الأصلي من الدليل."}</div>
      <button class="btn pri" id="tpE">✎ تعديل القالب (النص الثابت والجداول)</button>${F.ov&&!F.custom?`<button class="btn" id="tpR">↩ استعادة النسخة الأصلية</button>`:""}${F.custom?`<button class="btn" id="tpD" style="color:#b91c1c">🗑 حذف هذا النموذج المضاف</button>`:""}</div>`,480);
    m2.querySelector("#tpE").onclick=()=>{ m2.remove(); m.remove(); FL.open(F.id,{tplMode:true,edit:true,tpl:F.body}); };
    const R=m2.querySelector("#tpR"); if(R) R.onclick=e=>qnBusy(e.target,async()=>{ await ctlApi("form",{op:"tplDel",id:F.id}); await FL.load(true); toast("استُعيدت النسخة الأصلية"); m2.remove(); m.remove(); FL.refresh&&FL.refresh(); });
    const D=m2.querySelector("#tpD"); if(D) D.onclick=e=>{ if(!confirm("حذف هذا النموذج من المكتبة؟")) return; qnBusy(e.target,async()=>{ await ctlApi("form",{op:"tplDel",id:F.id}); await FL.load(true); toast("حُذف النموذج"); m2.remove(); m.remove(); FL.refresh&&FL.refresh(); }); }; }
  const sheetOf=el=>{ const w=el.closest("[data-di]"); if(w) st.di=+w.dataset.di||0; };
  stage.addEventListener("input",e=>{ const el=e.target.closest("[contenteditable]"); if(el){ sheetOf(el); setCell(el); } });
  stage.addEventListener("focusin",e=>{ sheetOf(e.target); const el=e.target.closest("[data-c]"); if(el){ const [b,r]=el.dataset.c.split(".").map(Number); st.cur={b,r}; } else { const q=e.target.closest("[data-p]"); if(q) st.cur={b:+q.dataset.p,r:-1}; } });
  stage.addEventListener("click",e=>{ const cb=e.target.closest("[data-cb]"); if(!cb) return; const host=cb.closest("[data-c],[data-p]"); const was=cb.textContent==="☒"; cb.textContent=was?"☐":"☒"; if(host){ sheetOf(host); setCell(host); } });
  /* first fill: from the platform, unless an already-filled form or a template is being opened */
  if(!opt.inst&&!st.tplMode&&!st.blank&&FL.ok()&&(opt.fill!==false)){ if(F.perExam&&opt.pe!==false&&st.exs().length>1){ st.pe=true; st.mk(); } else if(st.key||st.sid) autofill(false); }
  bar(); wire(); await tick(30); await draw(); m.addEventListener("keydown",e=>{ if(e.key==="Escape"&&st.dirty&&!confirm("لديك تعديلات غير محفوظة. إغلاق؟")) e.stopPropagation(); },true);
  if(opt.print){ await tick(100); const n=await FL.print(F,st.all(),st.o); use(); toast(`تُجهَّز ${n} ${n===1?"صفحة":"صفحات"} للطباعة…`); }
  return {m,st,draw}; };
FL.showOriginal=F=>{ const m=mModal(`<div class="mh"><h3>الأصل: ${$esc(F.title)}</h3><button class="btn sm ghost" data-x>إغلاق</button></div><div class="mb" style="padding:0;max-height:82vh;overflow:auto">${(F.pages||[]).map(p=>`<img src="/guide/forms/o/${p}.webp" alt="صفحة ${p} من الدليل الأصلي" style="display:block;width:100%;height:auto;background:#fff;border-bottom:6px solid #e5e9f4">`).join("")}<div class="small muted" style="padding:8px">${$esc(F.src||"")} — صفحة ${(F.pages||[]).join("، ")}</div></div>`,860); return m; };
/* ---------- preferences (favourites / most used / recent) ---------- */
FL.pref=function(id,o){ const P=FL.srv&&FL.srv.pref; if(!P) return; if(o.fav!==undefined){ P.fav=o.fav?[...new Set([id,...(P.fav||[])])]:(P.fav||[]).filter(x=>x!==id); }
  if(o.used){ P.use=P.use||{}; P.use[id]=(P.use[id]||0)+1; P.recent=[id,...(P.recent||[]).filter(x=>x!==id)].slice(0,12); }
  ctlApi("form",{op:"pref",id,...(o.fav!==undefined?{fav:!!o.fav}:{}),...(o.used?{used:true}:{})}).catch(()=>{}); };
/* ---------- referenced in the plan but not part of the file ---------- */
FL.missing=[{no:7},{no:8},{no:18},{no:22},{no:23},{no:24},{no:25},{no:38,cat:"hand"},{no:39,cat:"hand"},{no:41,cat:"hand"}].map(x=>({...x,cat:x.cat||"follow",title:`النموذج رقم (${x.no}) — مذكور في خطة السير وغير مرفق في الملف`,kw:x.cat==="hand"?"استلام تسليم اوراق الاجابة اجابات ورقة":"",missing:true}));
FL.tools=[{tab:"papers",label:"أوراق الإجابة",desc:"استلام وتسليم أوراق الإجابة وتتبّعها",kw:"تسليم استلام اوراق الاجابة اجابات ورقة ظرف مظروف"},{tab:"route",label:"خط سير الورقة",desc:"مسار ورقة الإجابة من اللجنة حتى الرصد",kw:"تسليم استلام اوراق الاجابة اجابات سير ورقة مسار"},{tab:"abs",label:"غياب الطلاب",desc:"تسجيل الغياب وتقارير الغائبين",kw:"غياب غائب الغائبين تسجيل"},{tab:"run",label:"سير اللجان",desc:"تسجيل الغياب والتأخر والمخالفات داخل اللجنة",kw:"غياب تاخر مخالفة غش لجنة"}];
/* ---------- search ---------- */
const SYN=[["غياب","غايب","غائب","تغيب","غيب"],["تاخر","متاخر","تاخير"],["غش","غاش","تغشيش"],["تسليم","استلام","تسلم","استلم","تسليم"],["اجابه","اجابات","ورقه","اوراق","اجاب"],["مخالفه","مخالفات","اخلال"],["ملاحظ","مراقب","ملاحظين","مراقبين","ملاحظه","مراقبه"],["لجنه","لجان"],["تصحيح","مراجعه","تدقيق","تصحح"],["طالب","طلاب","طلبه"],["مظروف","ظرف","مظاريف"],["كشف","بيان","قائمه"]];
const SYNS=SYN.map(g=>g.map(w=>stem(w)));
const alts=t=>{ const s=stem(t); for(const g of SYNS) if(g.some(w=>w===s||(s.length>=3&&w.length>=3&&(w.startsWith(s)||s.startsWith(w))))) return [...new Set([s,...g])]; return [s]; };
const textOf=b=>(b||[]).map(x=>x.k==="p"?x.t:x.k==="t"?x.rows.map(r=>r.map(c=>c.t).join(" ")).join(" "):x.items.join(" ")).join(" ");
FL.ix=f=>f._ix||(f._ix={t:nz(f.title),k:nz((f.kw||"")+" "+(f.tags||[]).join(" ")),c:nz(FL.cat(f.cat)),b:nz(textOf(f.body)).slice(0,6000)});
FL.search=function(q){ const nq=nz(q); if(!nq) return {forms:[],tools:[],miss:[]}; const toks=nq.split(" ").filter(Boolean).filter(w=>!/^(نموذج|محضر|رقم|بند)$/.test(w)||nq.split(" ").length===1); const nums=toks.filter(w=>/^\d+$/.test(w)); const words=toks.filter(w=>!/^\d+$/.test(w)).map(alts);
  const out=[]; (FL.forms||[]).forEach(f=>{ const ix=FL.ix(f); let sc=0;
    if(nums.length){ if(nums.some(n=>String(f.no)===n||String(f.refNo||"")===n)) sc+=(words.length?40:100); else if(!words.length) return; }
    for(const A of words){ let best=0; A.forEach((a,i)=>{ const own=i===0?1.5:0; if(ix.t.includes(a)) best=Math.max(best,4+own); else if(ix.k.includes(a)) best=Math.max(best,3+own); else if(ix.c.includes(a)) best=Math.max(best,2); else if(ix.b.includes(a)) best=Math.max(best,1); }); if(!best){ sc=-1; break; } sc+=best; }
    if(sc>0){ if(words.length>1&&ix.t.includes(words.map(A=>A[0]).join(" "))) sc+=6; if(words.length&&ix.t.includes(nq)) sc+=6; sc-=ix.t.length*.004; if(f.cat==="ref") sc-=1; out.push({f,sc:sc+((FL.srv&&FL.srv.pref&&FL.srv.pref.use&&FL.srv.pref.use[f.id])||0)*.01}); } });
  out.sort((a,b)=>b.sc-a.sc||a.f.no-b.f.no);
  const hit=o=>{ const ix=nz((o.kw||"")+" "+(o.title||o.label||"")+" "+(o.desc||"")); return (words.length&&words.every(A=>A.some(a=>ix.includes(a))))||(!words.length&&nums.some(n=>String(o.no)===n)); };
  return {forms:out.map(x=>x.f),tools:FL.tools.filter(hit),miss:FL.missing.filter(hit)}; };
FL.hitsHtml=function(q){ const r=FL.search(q); if(!r.forms.length&&!r.tools.length&&!r.miss.length) return ""; const mgr=FL.srv&&FL.srv.mgr;
  return `<div class="art res fl-hits"><div class="ahd"><div><h2>🗂 النماذج المطابقة لـ «${$esc(q)}»</h2><div class="pg">${r.forms.length} ${r.forms.length===1?"نموذج":"نماذج"} من مكتبة النماذج</div></div></div>
   ${r.forms.slice(0,12).map(f=>FL.cardHtml(f,{compact:1})).join("")}${r.forms.length>12?`<div class="muted small">و ${r.forms.length-12} نماذج أخرى — افتح تبويب «النماذج» لعرضها كلها.</div>`:""}
   ${r.tools.length?`<div class="fl-tools"><b>أدوات الكنترول المرتبطة:</b> ${r.tools.map(t=>`<button class="btn sm" data-ftab="${t.tab}" title="${$esc(t.desc)}">${$esc(t.label)} ←</button>`).join(" ")}</div>`:""}
   ${r.miss.length?`<div class="fl-miss">${r.miss.map(x=>`<div class="fl-mi"><span>${$esc(x.title)}</span>${mgr?`<button class="btn sm" data-fnew="${x.no}|${x.cat}">➕ إضافته للمكتبة</button>`:""}</div>`).join("")}</div>`:""}</div>`; };
/* ---------- a form card ---------- */
FL.badge=f=>`<span class="fl-no" title="رقم النموذج في الدليل">${f.no?"نموذج "+f.no:"جديد"}</span>`;
FL.cardHtml=function(f,o){ o=o||{}; const P=(FL.srv&&FL.srv.pref)||{}; const fav=(P.fav||[]).includes(f.id); const why=o.why?`<div class="fl-why ${o.hot?"hot":""}">${$esc(o.why)}</div>`:"";
  return `<div class="fl-card ${o.hot?"hot":""}" data-f="${$esc(f.id)}"><div class="fl-h">${FL.badge(f)}<b>${$esc(f.title)}</b><button class="fl-star ${fav?"on":""}" data-fav="${$esc(f.id)}" title="${fav?"إزالة من المفضلة":"إضافة للمفضلة"}">${fav?"★":"☆"}</button></div>
   <div class="fl-m"><span>${CATS_ICON[f.cat]||"📄"} ${$esc(FL.cat(f.cat))}</span>${f.phase&&f.phase!=="any"?`<span>⏱ ${PH_NAME[f.phase]}</span>`:""}${f.orient==="l"?"<span>↔ عرضي</span>":""}${f.pages&&f.pages.length?`<span>صفحة ${f.pages.join("–")} من الدليل</span>`:""}${f.ov?`<span class="mod">عُدّل</span>`:""}${f.custom?`<span class="mod">أضافته الإدارة</span>`:""}</div>${why}
   <div class="fl-b"><button class="btn sm pri" data-fo="${$esc(f.id)}">فتح</button><button class="btn sm" data-fo="${$esc(f.id)}" data-pv="1">معاينة</button><button class="btn sm" data-fo="${$esc(f.id)}" data-ed="1">تعديل</button><button class="btn sm" data-fo="${$esc(f.id)}" data-pr="1">🖨 طباعة</button></div></div>`; };
/* ---------- today's exams → suggested forms ---------- */
const SUG={before:[["f28","كشف الملاحظين والاحتياط لهذه الفترة"],["f04","تعليمات للملاحظين"],["f11","فتح مظروف الأسئلة قبل البدء بـ 15 دقيقة"],["f30","تأمين الاحتياجات"],["f31","متابعة الاستعدادات"]],
  during:[["f23","محضر غياب طالب"],["f12","محضر تأخر طالب (أكثر من 15 دقيقة)"],["f13","تعهد طالب تأخر (لا يتجاوز 15 دقيقة)"],["f35","محضر غش"],["f22","محضر مخالفة"],["f26","محضر الإخلال بسير الاختبارات"],["f27","محضر الإخلال بسرية الأسئلة"],["f32","متابعة أثناء الاختبارات"]],
  after:[["f20","بيان الغائبين حسب المواد"],["f21","كشف الغياب اليومي"],["f24","بيان المتأخرين (أكثر من 15 دقيقة)"],["f25","بيان المتأخرين (لا يتجاوز 15 دقيقة)"],["f34","محضر تصحيح الأسئلة"],["f10","إعادة تصحيح ورقة"],["f33","متابعة ما بعد الاختبارات"]]};
FL.today=function(key){ const x=FL.ctxOf(key); if(!x.slot) return null; const D=S.ctl; let abs=0,late=0,obs=0,studs=0; (x.coms||[]).forEach(c=>{ const A=ctlAttOf(key,c.id)||{}; abs+=(A.abs||[]).length; late+=(A.late||[]).length; obs+=(((ctlObsOf(key).coms||{})[c.id])||[]).length; studs+=ctlInCom(c.id,x.slot.grades).length; });
  const dayAbs=FL.dayAbs(x.date), dayLate=FL.dayLate(x.date); const g={before:[],during:[],after:[]};
  Object.keys(SUG).forEach(ph=>SUG[ph].forEach(([id,why])=>{ const f=FL.byId(id); if(!f) return; let hot=false,w=why;
    if(id==="f23"&&abs){ hot=true; w=`${abs} غائب في هذه الفترة — ${why}`; } else if((id==="f12"||id==="f13")&&late){ hot=true; w=`${late} متأخر في هذه الفترة — ${why}`; }
    else if((id==="f20"||id==="f21")&&dayAbs.length){ hot=true; w=`${dayAbs.length} غائب اليوم — ${why}`; } else if((id==="f24"||id==="f25")&&dayLate.length){ hot=true; w=`${dayLate.length} متأخر اليوم — ${why}`; }
    else if(id==="f28"&&(x.coms||[]).length){ w=`${x.coms.length} لجنة • ${obs} ملاحظاً — ${why}`; }
    g[ph].push({f,why:w,hot}); })); Object.values(g).forEach(L=>L.sort((a,b)=>(b.hot?1:0)-(a.hot?1:0)));
  return {x,abs,late,obs,studs,dayAbs,dayLate,g}; };
/* ---------- print several forms at once (favourites / most used) ---------- */
FL.printPages=async function(pages,W,H,title){ const f=document.createElement("iframe"); f.style.cssText="position:fixed;width:0;height:0;border:0;right:0;bottom:0"; document.body.appendChild(f); const d=f.contentWindow.document;
  d.open(); d.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${$esc(fileSafe(title))}</title><style>@page{size:${W}px ${H}px;margin:0}html,body{margin:0;padding:0;background:#fff}.fpg{break-after:page;page-break-after:always;break-inside:avoid}.fpg:last-child{break-after:auto;page-break-after:auto}${FL.css()}</style></head><body>${pages.join("")}</body></html>`); d.close();
  const imgs=[...d.images]; await Promise.all(imgs.map(i=>i.complete?1:new Promise(ok=>{ i.onload=i.onerror=ok; })));
  setTimeout(()=>{ try{ f.contentWindow.focus(); f.contentWindow.print(); }catch(e){ toast("تعذرت الطباعة من هذا المتصفح","bad"); } setTimeout(()=>f.remove(),60000); },400); return pages.length; };
FL.pdfPages=async function(pages,W,H){ const PW=W*.75, PH=H*.75, out=[]; for(const h of pages){ const x=await FL.raster(h,W,H); out.push({...x,dw:PW,dh:PH,ox:0,links:[]}); } return ntMakePdf(out,PW,PH); };
/* one sheet set per chosen form, filled from the chosen exam / grade / committee, then grouped by page shape (portrait together, landscape together) */
FL.bulkBuild=async function(ids,c,o){ const groups=new Map(); const order=ids.map(id=>FL.byId(id)).filter(Boolean).sort((a,b)=>(+a.no||0)-(+b.no||0));
  for(const F of order){ let doc; const ctxOn=FL.ok()&&c.key&&!c.blank; const exs=(ctxOn&&F.perExam)?FL.exams(c.key).filter(e=>!c.gr||String(e.grade)===String(c.gr)):[];
    if(exs.length>1){ doc=exs.map(e=>{ const d=FL.norm(F.body); FL.fill(F,d,FL.ctxOf(c.key,c.cid,"",e.id),o); return d; }); }
    else { doc=FL.norm(F.body); if(ctxOn) FL.fill(F,doc,FL.ctxOf(c.key,c.cid,"","",c.gr),o); }
    const r=await FL.pagesFor(F,doc,o); const k=r.ch.W+"x"+r.ch.H; if(!groups.has(k)) groups.set(k,{W:r.ch.W,H:r.ch.H,pages:[],forms:[],land:r.ch.W>r.ch.H}); const g=groups.get(k); g.pages.push(...r.pages); g.forms.push(F.id); }
  return [...groups.values()].sort((a,b)=>(a.land?1:0)-(b.land?1:0)); };
FL.bulk=async function(ids,opt){ opt=opt||{}; await FL.load(); await FL.assets(); const P=(FL.srv&&FL.srv.pref)||{}, ok=id=>!!FL.byId(id);
  const favs=(P.fav||[]).filter(ok), used=Object.entries(P.use||{}).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).filter(ok).slice(0,8);
  const all=(FL.forms||[]).slice().sort((a,b)=>(+a.no||0)-(+b.no||0));
  const c={key:FL.keySel||"",cid:"",gr:"",blank:!!FL.blank}, o={paper:(FL.cfg().paper)||"A4",orient:"auto",bw:false}, sel=new Set((ids&&ids.length?ids:favs).filter(ok));
  const slots=FL.slots(), ctxOn=FL.ok()&&slots.length;
  const m=mModal(`<div class="mh"><h3>🖨 طباعة عدة نماذج دفعة واحدة</h3><button class="btn sm ghost" data-x>إغلاق</button></div><div class="mb stack fl-bk">
    <div class="muted small">اختر الاختبار والصف مرة واحدة، فتُعبَّأ كل النماذج المحددة تلقائياً وتُطبع في ملف واحد.</div>
    <div class="fe-r" id="bkCtx"></div>
    <div class="fe-r"><button class="btn sm" data-set="fav">★ المفضلة (${favs.length})</button><button class="btn sm" data-set="use">الأكثر استخداماً</button><button class="btn sm ghost" data-set="none">إلغاء التحديد</button><b id="bkN" style="margin-inline-start:auto"></b></div>
    <div class="fl-bkl" id="bkL"></div>
    <div id="bkRes"></div>
    <div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn pri" id="bkPr">🖨 طباعة</button><button class="btn" id="bkPd">⬇ ملف PDF</button></div></div>`,720);
  const $q=s=>m.querySelector(s); const gradesOf=()=>ctxOn&&c.key&&!c.blank?FL.slotGrades(c.key):[];
  const ctxHtml=()=>{ const gs=gradesOf(), x=ctxOn&&c.key&&!c.blank?FL.ctxOf(c.key):null;
    return `${ctxOn?`<label>الاختبار <select id="bkSl" class="in"><option value="__blank" ${c.blank?"selected":""}>— نماذج فارغة (بدون تعبئة تلقائية) —</option>${slots.map(s=>`<option value="${$esc(s.key)}" ${s.key===c.key&&!c.blank?"selected":""}>${$esc(ctlSlotLbl(s))}</option>`).join("")}</select></label>`:""}
    ${gs.length>1?`<label>الصف <select id="bkGr" class="in"><option value="">— اختر الصف —</option>${gs.map(g=>`<option value="${$esc(g.id)}" ${g.id===c.gr?"selected":""}>${$esc(g.name)}</option>`).join("")}</select></label>`:""}
    ${ctxOn&&x&&(x.coms||[]).length?`<label>اللجنة <select id="bkCm" class="in"><option value="">—</option>${x.coms.map(k=>`<option value="${$esc(k.id)}" ${k.id===c.cid?"selected":""}>لجنة ${$esc(k.no)}</option>`).join("")}</select></label>`:""}
    <label>الورق <select id="bkPp" class="in"><option value="A4" ${o.paper==="A4"?"selected":""}>A4</option><option value="A3" ${o.paper==="A3"?"selected":""}>A3</option></select></label>
    <div class="seg"><button data-bw="0" class="${o.bw?"":"on"}">🎨 ملوّن</button><button data-bw="1" class="${o.bw?"on":""}">⚫ أبيض وأسود</button></div>`; };
  const list=()=>{ const fv=new Set(favs); const row=f=>`<label class="fl-bki"><input type="checkbox" data-id="${$esc(f.id)}" ${sel.has(f.id)?"checked":""}> <span class="fl-no">نموذج ${$esc(f.no)}</span> <b>${$esc(f.title)}</b>${f.orient==="l"?` <small class="muted">(عرضي)</small>`:""}</label>`;
    $q("#bkL").innerHTML=(favs.length?`<div class="fl-bkh">★ المفضلة</div>${favs.map(id=>FL.byId(id)).map(row).join("")}<div class="fl-bkh">بقية النماذج</div>`:"")+all.filter(f=>!fv.has(f.id)).map(row).join("");
    $q("#bkN").textContent=`المحدد: ${sel.size} نموذج`; };
  const ctx=()=>{ $q("#bkCtx").innerHTML=ctxHtml(); };
  ctx(); list();
  m.addEventListener("change",e=>{ const t=e.target;
    if(t.dataset&&t.dataset.id){ t.checked?sel.add(t.dataset.id):sel.delete(t.dataset.id); $q("#bkN").textContent=`المحدد: ${sel.size} نموذج`; return; }
    if(t.id==="bkSl"){ c.blank=t.value==="__blank"; if(!c.blank) c.key=t.value; else if(!c.key) c.key=""; c.cid=""; if(!FL.slotGrades(c.key).some(g=>g.id===c.gr)) c.gr=""; ctx(); } else if(t.id==="bkGr") c.gr=t.value; else if(t.id==="bkCm") c.cid=t.value; else if(t.id==="bkPp") o.paper=t.value; });
  m.addEventListener("click",async e=>{ const t=e.target.closest("button"); if(!t) return;
    if(t.dataset.bw!==undefined){ o.bw=t.dataset.bw==="1"; ctx(); return; }
    if(t.dataset.set){ sel.clear(); (t.dataset.set==="fav"?favs:t.dataset.set==="use"?used:[]).forEach(id=>sel.add(id)); list(); return; }
    if(t.id!=="bkPr"&&t.id!=="bkPd"&&!t.dataset.g) return;
    if(!sel.size) return toast("حدّد نموذجاً واحداً على الأقل","bad");
    const pdf=t.id==="bkPd"||t.dataset.k==="pd";
    await qnBusy(t,async()=>{ const G=m._groups&&t.dataset.g!==undefined?m._groups:await FL.bulkBuild([...sel],c,o); m._groups=G;
      const lbl=g=>g.land?"عرضي":"طولي", name=g=>fileSafe("نماذج مختارة"+(G.length>1?" - "+lbl(g):"")+(c.key&&!c.blank?" - "+(((FL.slots().find(s=>s.key===c.key)||{}).date)||""):""));
      const run=async g=>{ if(pdf){ toast("جارٍ إنشاء ملف PDF…"); await dlSave(await FL.pdfPages(g.pages,g.W,g.H),name(g)+".pdf"); } else { await FL.printPages(g.pages,g.W,g.H,name(g)); toast(`تُجهَّز ${g.pages.length} صفحة للطباعة…`); } };
      if(G.length>1&&t.dataset.g===undefined){ $q("#bkRes").innerHTML=`<div class="fl-bkr">النماذج بأحجام صفحات مختلفة، لذا تُطبع في ملفين منفصلين:<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">${G.map((g,i)=>`<button class="btn sm pri" data-g="${i}" data-k="${pdf?"pd":"pr"}">${pdf?"⬇ PDF":"🖨 طباعة"} ${lbl(g)} (${g.forms.length} نموذج • ${g.pages.length} صفحة)</button>`).join("")}</div></div>`; return; }
      const g=t.dataset.g!==undefined?G[+t.dataset.g]:G[0]; await run(g); g.forms.forEach(id=>FL.pref(id,{used:true})); }); }); };
/* ---------- the library screen ---------- */
FL.cur=FL.cur||{cat:"all",q:"",quick:"fav"};
FL.mgr=()=>!!(FL.srv&&FL.srv.mgr);
FL.mount=function(host){ FL.host=host; const P=(FL.srv&&FL.srv.pref)||{}, mgr=FL.mgr(), F=FL.forms||[], cur=FL.cur;
  const slots=FL.slots(); if(!FL.keySel||!slots.some(s=>s.key===FL.keySel)) FL.keySel=slots.length?ctlCurSlot():""; const T=FL.keySel?FL.today(FL.keySel):null;
  const byIds=L=>L.map(id=>FL.byId(id)).filter(Boolean);
  const quick={fav:byIds(P.fav||[]),use:byIds(Object.entries(P.use||{}).sort((a,b)=>b[1]-a[1]).map(x=>x[0])).slice(0,8),recent:byIds(P.recent||[]).slice(0,8)};
  const cats=FL.cats||[], cnt=id=>F.filter(f=>f.cat===id).length+FL.missing.filter(f=>f.cat===id).length; const list=cur.cat==="all"?F:F.filter(f=>f.cat===cur.cat);
  const todayHtml=()=>{ if(!FL.ok()) return `<div class="muted small">بيانات الكنترول غير محمّلة بعد.</div>`; if(FL.blank) return `<div class="fl-ctx"><label>الاختبار <select id="flSl" class="in"><option value="__blank" selected>— نماذج فارغة (بدون تعبئة تلقائية) —</option>${slots.map(s=>`<option value="${$esc(s.key)}">${$esc(ctlSlotLbl(s))}${s.date===S.ctl.today?" (اليوم)":""}</option>`).join("")}</select></label><div class="muted small" style="margin-top:6px">✔ تُفتح النماذج وتُطبع فارغة: لا يوم ولا صف ولا تاريخ ولا أسماء. تكتبها بيدك أو من «تعديل البيانات». اختر اختباراً لتعود التعبئة التلقائية.</div></div>`; if(!slots.length) return `<div class="muted small">لا يوجد جدول اختبارات بعد — أضفه من «الإعداد والجدول» لتظهر هنا نماذج اليوم مرتبطة به. يمكنك تصفح كل النماذج أدناه.</div>`; if(!T) return "";
    const x=T.x; const ph=["before","during","after"];
    const stu=(L,fid,label)=>L.length?`<div class="fl-stu"><b>${label}:</b> ${L.slice(0,10).map(r=>`<button class="fl-chip" data-fabs="${fid}|${$esc(r.slot)}|${$esc(r.com)}|${$esc(r.sid)}" title="فتح ${$esc(FL.byId(fid)?FL.byId(fid).title:"")}">${$esc(r.name)}</button>`).join("")}${L.length>10?`<span class="muted small"> و ${L.length-10} آخرين</span>`:""}</div>`:"";
    return `<div class="fl-ctx"><label>الاختبار <select id="flSl" class="in"><option value="__blank">— نماذج فارغة (بدون تعبئة تلقائية) —</option>${slots.map(s=>`<option value="${$esc(s.key)}" ${s.key===FL.keySel?"selected":""}>${$esc(ctlSlotLbl(s))}${s.date===S.ctl.today?" (اليوم)":""}</option>`).join("")}</select></label>
      <div class="fl-chs"><span>📅 ${$esc(x.day)} ${$esc(x.hijri||x.date)}</span><span>⏰ الفترة ${$esc(x.period)}${x.from?" • "+$esc(x.from)+(x.to?" – "+$esc(x.to):""):""}</span><span>📘 ${$esc((x.subjects||[]).join("، ")||"—")}</span><span>🎓 ${$esc((x.grades||[]).join("، ")||"—")}</span><span>🏛 ${(x.coms||[]).length} لجنة</span><span>👁 ${T.obs} ملاحظ</span><span class="${T.abs?"bad":""}">🚫 ${T.abs} غائب</span><span class="${T.late?"bad":""}">⏳ ${T.late} متأخر</span></div></div>
      ${stu(T.dayAbs,"f23","محضر غياب لطالب غائب اليوم")}${stu(T.dayLate,"f12","محضر تأخر لطالب متأخر اليوم")}
      <div class="fl-ph">${ph.map(p=>`<div class="fl-col"><h4>${p==="before"?"⏱ قبل الاختبار":p==="during"?"▶ أثناء الاختبار":"✔ بعد الاختبار"}</h4>${T.g[p].map(s=>FL.cardHtml(s.f,{why:s.why,hot:s.hot,compact:1})).join("")}</div>`).join("")}</div>
      <div class="fl-hand"><b>📦 استلام وتسليم أوراق الإجابة:</b> نماذج التسليم (38، 39، 41) مذكورة في خطة السير ولم تُرفق في الملف المصدر. استخدم <button class="btn sm" data-ftab="papers">أوراق الإجابة</button> <button class="btn sm" data-ftab="route">خط سير الورقة</button> ${mgr?`أو أضف النموذج بنفسك من «➕ نموذج جديد».`:""}</div>`; };
  host.innerHTML=`<div class="art fl"><div class="ahd"><div><h2>🗂 مكتبة النماذج</h2><div class="pg">${F.length} نموذجاً مستخرجة من «دليل خطة سير الاختبارات 1448هـ» — ابحث، عبّئ تلقائياً من بيانات المنصة، عدّل، عاين واطبع${FL.offline?" (وضع القراءة: تعذر الاتصال بالخادم)":""}</div></div>
     <div class="acts">${mgr?`<button class="btn" id="flNew">➕ نموذج جديد</button><button class="btn" id="flDes">🎨 تصميم النماذج</button>`:""}</div></div>
    <section class="fl-sec fl-today"><h3>📅 اختبارات اليوم — نماذج مقترحة</h3>${todayHtml()}</section>
    <section class="fl-sec"><div class="fl-qt"><button data-qk="fav" class="${cur.quick==="fav"?"on":""}">★ المفضلة (${quick.fav.length})</button><button data-qk="use" class="${cur.quick==="use"?"on":""}">الأكثر استخداماً</button><button data-qk="recent" class="${cur.quick==="recent"?"on":""}">آخر ما استخدمت</button><button data-qk="mine" class="${cur.quick==="mine"?"on":""}">💾 نماذجي المحفوظة (${((FL.srv&&FL.srv.inst)||[]).length})</button><button class="btn sm pri" id="flBulk" title="طباعة عدة نماذج في ملف واحد">🖨 طباعة عدة نماذج دفعة واحدة</button></div>
      <div id="flQk" class="fl-grid">${cur.quick==="mine"?FL.instHtml():(quick[cur.quick].length?quick[cur.quick].map(f=>FL.cardHtml(f)).join(""):`<div class="muted small">${cur.quick==="fav"?"ضع نجمة ★ على أي نموذج ليظهر هنا للوصول السريع.":"سيظهر هنا ما تستخدمه."}</div>`)}</div></section>
    <section class="fl-sec"><h3>كل النماذج</h3><div class="fl-cats"><button data-fc="all" class="${cur.cat==="all"?"on":""}">الكل <i>${F.length}</i></button>${cats.map(c=>`<button data-fc="${c[0]}" class="${cur.cat===c[0]?"on":""}">${CATS_ICON[c[0]]||""} ${$esc(c[1])} <i>${cnt(c[0])}</i></button>`).join("")}</div>
      <div class="fl-grid">${list.map(f=>FL.cardHtml(f)).join("")}${(cur.cat==="all"||cur.cat==="hand"||true)?FL.missing.filter(m=>cur.cat==="all"||m.cat===cur.cat).map(m=>`<div class="fl-card miss"><div class="fl-h"><span class="fl-no">نموذج ${m.no}</span><b>${$esc(m.title)}</b></div><div class="fl-m"><span>${CATS_ICON[m.cat]||""} ${$esc(FL.cat(m.cat))}</span></div>${mgr?`<div class="fl-b"><button class="btn sm" data-fnew="${m.no}|${m.cat}">➕ إضافته للمكتبة</button></div>`:""}</div>`).join(""):""}</div></section></div>`; };
FL.instHtml=()=>{ const L=(FL.srv&&FL.srv.inst)||[]; return L.length?L.map(i=>`<div class="fl-card"><div class="fl-h"><b>${$esc(i.title)}</b></div><div class="fl-m"><span>${$esc(i.label||"")}</span><span>${$esc(i.by||"")}</span><span>${$esc(String(i.at||"").slice(0,16).replace("T"," "))}</span></div><div class="fl-b"><button class="btn sm pri" data-fi="${$esc(i.id)}">فتح</button><button class="btn sm" data-fi="${$esc(i.id)}" data-pr="1">🖨 طباعة</button><button class="btn sm ghost" data-fid="${$esc(i.id)}" style="color:#b91c1c">🗑</button></div></div>`).join(""):`<div class="muted small">لم تحفظ أي نموذج معبّأ بعد. افتح نموذجاً وعبّئه ثم اضغط «💾 حفظ النموذج».</div>`; };
FL.refresh=()=>{ if(FL.host&&FL.host.isConnected) FL.mount(FL.host); };
/* one click handler for everything the library draws (used by the tab and by the search results) */
FL.bind=function(root){ if(root._flb) return; root._flb=1; root.addEventListener("click",async e=>{ const t=e.target.closest("[data-fo],[data-fav],[data-ftab],[data-fnew],[data-fabs],[data-fi],[data-fid],[data-fc],[data-qk],#flNew,#flDes,#flBulk"); if(!t||!FL.ready) return;
    if(t.dataset.fo){ e.stopPropagation(); FL.open(t.dataset.fo,{key:FL.keySel||"",blank:!!FL.blank,edit:!!t.dataset.ed,print:!!t.dataset.pr}); return; }
    if(t.dataset.fav){ e.stopPropagation(); const id=t.dataset.fav, on=!((FL.srv.pref.fav||[]).includes(id)); FL.pref(id,{fav:on}); toast(on?"أُضيف إلى المفضلة ★":"أُزيل من المفضلة"); FL.refresh(); document.querySelectorAll(`[data-fav="${id}"]`).forEach(b=>{ b.classList.toggle("on",on); b.textContent=on?"★":"☆"; }); return; }
    if(t.dataset.ftab){ e.stopPropagation(); location.hash="#ctl-"+t.dataset.ftab; return; }
    if(t.dataset.fnew){ const [no,cat]=t.dataset.fnew.split("|"); FL.builder({no:+no,cat}); return; }
    if(t.dataset.fabs){ const [fid,key,cid,sid]=t.dataset.fabs.split("|"); FL.open(fid,{key,cid,sid}); return; }
    if(t.dataset.fi){ const r=await ctlApi("form",{op:"get",id:t.dataset.fi}).catch(()=>null); if(!r) return toast("تعذر فتح النموذج المحفوظ","bad"); FL.open(r.inst.fid,{inst:r.inst,print:!!t.dataset.pr}); return; }
    if(t.dataset.fid){ if(!confirm("حذف هذا النموذج المحفوظ؟")) return; await ctlApi("form",{op:"del",id:t.dataset.fid}).then(()=>FL.load(true)).then(()=>FL.refresh()).catch(()=>toast("تعذر الحذف","bad")); return; }
    if(t.dataset.fc){ FL.cur.cat=t.dataset.fc; FL.refresh(); return; } if(t.dataset.qk){ FL.cur.quick=t.dataset.qk; FL.refresh(); return; }
    if(t.id==="flBulk"){ const P=(FL.srv&&FL.srv.pref)||{}; const q=FL.cur.quick; FL.bulk(q==="use"?Object.entries(P.use||{}).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,8):q==="recent"?(P.recent||[]).slice(0,8):(P.fav||[])); return; } if(t.id==="flNew"){ FL.builder(); return; } if(t.id==="flDes"){ FL.design(); return; } });
  root.addEventListener("change",e=>{ if(e.target.id==="flSl"){ if(e.target.value==="__blank") FL.blank=true; else { FL.blank=false; FL.keySel=e.target.value; } FL.refresh(); } }); };
/* ---------- add a new form (gets categories, search, identity and print settings automatically) ---------- */
FL.builder=function(pre){ pre=pre||{}; const cats=FL.cats||[]; const nextNo=Math.max(100,...(FL.forms||[]).map(f=>f.no||0))+(pre.no?0:1);
  const FIELDS=["اليوم","التاريخ","الفترة","المادة","الصف","اللجنة","اسم الطالب","رقم الجلوس"];
  const m=mModal(`<div class="mh"><h3>➕ نموذج جديد في المكتبة</h3><button class="btn sm ghost" data-x>إغلاق</button></div><div class="mb stack">
   <label class="f">اسم النموذج<input class="in" id="nbT" maxlength="150" value="${pre.no?$esc("النموذج رقم ("+pre.no+")"):""}" placeholder="مثال: محضر استلام أوراق الإجابة"></label>
   <div class="grid2"><label class="f">التصنيف<select class="in" id="nbC">${cats.map(c=>`<option value="${c[0]}" ${c[0]===(pre.cat||"follow")?"selected":""}>${$esc(c[1])}</option>`).join("")}</select></label><label class="f">المرحلة الزمنية<select class="in" id="nbP"><option value="any">أي وقت</option><option value="before">قبل الاختبار</option><option value="during">أثناء الاختبار</option><option value="after">بعد الاختبار</option></select></label>
   <label class="f">رقم النموذج<input class="in" id="nbN" type="number" min="1" value="${pre.no||nextNo}"></label><label class="f">الاتجاه<select class="in" id="nbO"><option value="p">طولي</option><option value="l">عرضي</option></select></label></div>
   <label class="f">كلمات للبحث<input class="in" id="nbK" maxlength="300" placeholder="مثال: استلام تسليم اوراق الاجابة"></label>
   <div><div class="small muted">بيانات الترويسة (تُعبّأ تلقائياً من المنصة)</div><div class="fl-ck">${FIELDS.map((f,i)=>`<label><input type="checkbox" value="${f}" ${i<5?"checked":""}> ${f}</label>`).join("")}</div></div>
   <label class="f">نص تمهيدي (اختياري)<textarea class="in" id="nbI" rows="2" maxlength="600"></textarea></label>
   <div class="grid2"><label class="f">أعمدة الجدول (افصل بفاصلة)<input class="in" id="nbL" value="م,اسم الطالب,الصف,الملاحظات"></label><label class="f">عدد الصفوف<input class="in" id="nbR" type="number" min="1" max="60" value="12"></label></div>
   <label class="f">خانات الاعتماد (افصل بفاصلة)<input class="in" id="nbS" value="رئيس لجنة الاختبارات"></label>
   <button class="btn pri" id="nbGo">إنشاء النموذج وفتحه</button></div>`,640);
  m.querySelector("#nbGo").onclick=e=>qnBusy(e.target,async()=>{ const g=id=>m.querySelector(id).value.trim(); const title=g("#nbT"); if(!title) return toast("اكتب اسم النموذج","bad");
    const fields=[...m.querySelectorAll(".fl-ck input:checked")].map(i=>i.value), cols=g("#nbL").split(/[,،\n]/).map(x=>x.trim()).filter(Boolean).slice(0,12), n=Math.max(1,Math.min(60,+g("#nbR")||10)), sig=g("#nbS").split(/[,،\n]/).map(x=>x.trim()).filter(Boolean).slice(0,6);
    const body=[]; if(g("#nbI")) body.push({k:"p",t:g("#nbI")});
    if(fields.length){ const rows=[]; for(let i=0;i<fields.length;i+=2){ const a=fields[i], b=fields[i+1]; rows.push([{t:a,cs:1,lb:1,al:"c"},{t:"",cs:1,al:"c"},{t:b||"",cs:1,lb:b?1:0,al:"c"},{t:"",cs:1,al:"c"}].map(c=>c.lb===0?{t:"",cs:1,al:"c"}:c)); } body.push({k:"t",w:[17,33,17,33],hr:0,rows}); }
    if(cols.length){ const w=cols.map((c,i)=>c==="م"?6:(100-(cols.includes("م")?6:0))/(cols.length-(cols.includes("م")?1:0))); const rows=[cols.map(c=>({t:c,cs:1,h:1,al:"c"}))]; for(let i=1;i<=n;i++) rows.push(cols.map((c,j)=>({t:c==="م"?String(i):"",cs:1,al:"c"}))); body.push({k:"t",w,hr:1,rows}); }
    if(sig.length){ body.push({k:"p",t:"الاعتماد:",b:1}); body.push({k:"t",w:[32,36,32],hr:0,rows:sig.map(s=>[{t:"الاسم:",cs:1},{t:"الصفة: "+s,cs:1},{t:"التوقيع:",cs:1}])}); }
    const id="c_"+Math.random().toString(36).slice(2,8); const no=Math.max(1,+g("#nbN")||nextNo);
    await ctlApi("form",{op:"tpl",id,custom:true,title,cat:g("#nbC"),phase:g("#nbP"),orient:g("#nbO"),no,kw:g("#nbK"),tags:[],body}); await FL.load(true); m.remove(); FL.refresh(); toast("أُضيف النموذج إلى المكتبة بتصنيفه وبحثه وهويته"); FL.open(id,{edit:true}); }); };
/* ---------- the design of all forms (colours, watermark, letterhead) ---------- */
FL.design=function(){ const c0=FL.cfg(); const draft={...c0};
  const m=mModal(`<div class="mh"><h3>🎨 تصميم النماذج</h3><button class="btn sm ghost" data-x>إغلاق</button></div><div class="mb"><div class="fl-ds"><div class="stack">
   <div class="small muted">يُطبَّق على كل النماذج (الحالية والمستقبلية) في المعاينة والطباعة وPDF.</div>
   <div class="fl-cl">${[["c1","اللون الأساسي (العناوين)"],["c2","لون الجداول والحدود"],["c3","لون التمييز"],["c4","لون الاعتماد والتوقيع"],["c5","لون الأرقام والشارات"]].map(([k,l])=>`<label>${l}<input type="color" data-k="${k}" value="${c0[k]}"></label>`).join("")}</div>
   <label class="f">شفافية العلامة المائية: <b id="dsWv">${Math.round(c0.wm*100)}%</b><input type="range" data-k="wm" min="2" max="20" step="1" value="${Math.round(c0.wm*100)}"></label>
   <div class="grid2"><label class="f">الورق الافتراضي<select class="in" data-k="paper"><option ${c0.paper==="A4"?"selected":""}>A4</option><option ${c0.paper==="A3"?"selected":""}>A3</option></select></label><label class="f">هامش علوي (مم)<input class="in" type="number" data-k="mt" min="4" max="25" value="${c0.mt}"></label></div>
   <label class="f">اسم المدرسة<input class="in" data-k="school" maxlength="80" value="${$esc(c0.school)}"></label><label class="f">سطر الترويسة 1<input class="in" data-k="l1" maxlength="80" value="${$esc(c0.l1)}"></label><label class="f">سطر الترويسة 2<input class="in" data-k="l2" maxlength="80" value="${$esc(c0.l2)}"></label><label class="f">سطر الترويسة 3<input class="in" data-k="l3" maxlength="80" value="${$esc(c0.l3)}"></label>
   <label class="chk"><input type="checkbox" data-k="moe" ${c0.moe?"checked":""}> إظهار شعار وزارة التعليم</label><label class="chk"><input type="checkbox" data-k="art" ${c0.art?"checked":""}> زخرفة التذييل الرسمية (في الطباعة الملونة)</label>
   <div class="row" style="gap:6px"><button class="btn pri" id="dsS">حفظ التصميم</button><button class="btn" id="dsR">استعادة الافتراضي</button></div></div><div class="fl-dp" id="dsP"></div></div></div>`,1040);
  m.classList.add("fe-m"); const P=m.querySelector("#dsP"); let tm; const prev=async()=>{ const old=FL.srv.cfg; FL.srv.cfg=draft; FL.styleOn(); try{ const F=FL.byId("f23")||FL.forms[0]; const r=await FL.build(F,FL.norm(F.body),{paper:draft.paper,orient:"auto"}); P.innerHTML=`<div style="zoom:.42">${r.pages[0]}</div>`; }finally{ FL.srv.cfg=old; } };
  const read=el=>{ const k=el.dataset.k; if(!k) return; if(el.type==="checkbox") draft[k]=el.checked?1:0; else if(k==="wm"){ draft.wm=+el.value/100; m.querySelector("#dsWv").textContent=el.value+"%"; } else if(el.type==="number") draft[k]=+el.value; else draft[k]=el.value; clearTimeout(tm); tm=setTimeout(prev,250); };
  m.addEventListener("input",e=>read(e.target)); m.addEventListener("change",e=>read(e.target)); prev();
  m.querySelector("#dsS").onclick=e=>qnBusy(e.target,async()=>{ const r=await ctlApi("form",{op:"fcfg",cfg:draft}); FL.srv.cfg=r.cfg; FL.styleOn(); toast("حُفظ تصميم النماذج"); m.remove(); FL.refresh(); });
  m.querySelector("#dsR").onclick=e=>qnBusy(e.target,async()=>{ const r=await ctlApi("form",{op:"fcfg",cfg:{}}); FL.srv.cfg=r.cfg; FL.styleOn(); toast("استُعيد التصميم الافتراضي"); m.remove(); FL.refresh(); }); };
/* ---------- chrome of the library + editor (inherits the platform palette) ---------- */
FL.uiCss=()=>`
.fl h3{margin:0 0 8px;color:#133986;font-size:15px}.fl-sec{margin:14px 0;padding:12px;border:1px solid rgba(10,100,173,.2);border-radius:14px;background:linear-gradient(180deg,rgba(0,168,208,.05),rgba(255,255,255,0))}
.fl-today{border-color:rgba(0,168,208,.45);background:linear-gradient(135deg,rgba(0,168,208,.09),rgba(152,72,144,.05))}
.fl-ctx{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}.fl-chs{display:flex;flex-wrap:wrap;gap:6px}.fl-chs span,.fl-m span{background:#fff;border:1px solid rgba(10,100,173,.25);border-radius:99px;padding:1px 9px;font-size:12px;color:#133986}.fl-chs .bad{border-color:#D86060;color:#b4232c;font-weight:700}
.fl-stu{margin:6px 0;font-size:13px}.fl-chip{margin:2px;border:1px solid #984890;color:#984890;background:#fff;border-radius:99px;padding:2px 10px;cursor:pointer;font:inherit;font-size:12.5px}.fl-chip:hover{background:#984890;color:#fff}
.fl-ph{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:8px}.fl-col h4{margin:0 0 6px;color:#0A64AD;font-size:13px}
.fl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px}
.fl-card{background:#fff;border:1px solid rgba(10,100,173,.28);border-inline-start:5px solid #0A64AD;border-radius:12px;padding:9px 10px;margin:6px 0;display:flex;flex-direction:column;gap:5px}.fl-grid .fl-card{margin:0}
.fl-card.hot{border-inline-start-color:#D86060;box-shadow:0 0 0 1px rgba(216,96,96,.35)}.fl-card.miss{border-inline-start-color:#aab4c8;background:#f7f8fb;border-style:dashed}
.fl-h{display:flex;gap:7px;align-items:flex-start}.fl-h b{flex:1;font-size:13.5px;line-height:1.5;color:#133986}.fl-no{background:#133986;color:#fff;border-radius:99px;padding:0 9px;font-size:11.5px;font-weight:700;white-space:nowrap;border:2px solid #D86060}
.fl-star{border:0;background:none;font-size:20px;cursor:pointer;color:#c4a000;line-height:1}.fl-star.on{color:#e0a800}
.fl-m{display:flex;flex-wrap:wrap;gap:4px}.fl-m .mod{border-color:#984890;color:#984890}.fl-why{font-size:12px;color:#0A64AD}.fl-why.hot{color:#b4232c;font-weight:700}
.fl-b{display:flex;gap:5px;flex-wrap:wrap}.fl-cats,.fl-qt{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.fl-cats button,.fl-qt button{border:1px solid rgba(10,100,173,.35);background:#fff;border-radius:99px;padding:3px 12px;cursor:pointer;font:inherit;font-size:13px;color:#133986}.fl-cats button.on,.fl-qt button.on{background:linear-gradient(90deg,#133986,#0A64AD);color:#fff;border-color:#133986}.fl-cats i{font-style:normal;opacity:.75;font-size:11.5px}
.fl-hand,.fl-tools,.fl-mi{margin-top:8px;font-size:13px;padding:8px 10px;border-radius:10px;background:rgba(152,72,144,.07);border:1px solid rgba(152,72,144,.3)}.fl-mi{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:4px 0}
.fl-ck{display:flex;flex-wrap:wrap;gap:10px}.fl-ds{display:grid;grid-template-columns:1fr 1fr;gap:14px}.fl-dp{background:#e9edf6;border-radius:10px;padding:8px;overflow:auto;max-height:70vh}.fl-cl{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.fe-m{grid-template-columns:minmax(0,1fr)}.fe-m .box{max-height:calc(100vh - 24px);margin-block:0;display:flex;flex-direction:column;width:min(1180px,100%)}.fe-b{display:flex;flex-direction:column;min-height:0;flex:1}.fe-bar{padding:8px 12px;border-bottom:1px solid rgba(10,100,173,.2);background:#f4f7fd}.fe-r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:3px 0}.fe-r label{display:flex;gap:5px;align-items:center;font-size:12.5px;color:#133986}.fe-r .in{width:auto;padding:3px 6px}.fe-act{justify-content:flex-end}.fe-act #feInfo{margin-inline-end:auto}
.seg{display:inline-flex;border:1px solid #133986;border-radius:9px;overflow:hidden}.seg button{border:0;background:#fff;padding:4px 12px;cursor:pointer;font:inherit;font-size:13px;color:#133986}.seg button.on{background:#133986;color:#fff}
.fe-stage{overflow:auto;background:#e3e8f3;padding:12px;flex:1;min-height:300px;max-height:calc(96vh - 200px)}.fe-pgs{display:flex;flex-direction:column;align-items:center;gap:14px}.fe-pw{position:relative}.fe-pn{font-size:11px;color:#516080;text-align:center;margin-bottom:3px}.fe-pgs .fpg{zoom:var(--z,1);box-shadow:0 2px 14px rgba(19,57,134,.28)}
.fl-bkl{display:flex;flex-direction:column;gap:3px;max-height:42vh;overflow:auto;border:1px solid rgba(10,100,173,.25);border-radius:9px;padding:6px;background:#fff}.fl-bki{display:flex;gap:6px;align-items:center;padding:3px 4px;border-radius:6px;cursor:pointer;font-size:13px}.fl-bki:hover{background:#eef4ff}.fl-bkh{font-weight:700;color:#133986;font-size:12.5px;margin:4px 0 2px}.fl-bkr{background:#f4f7fd;border:1px dashed #0A64AD;border-radius:9px;padding:8px}.fe-pk{display:flex;flex-direction:column;gap:4px;max-height:50vh;overflow:auto}.fe-pi{display:flex;flex-direction:column;align-items:flex-start;border:1px solid rgba(10,100,173,.3);background:#fff;border-radius:9px;padding:6px 10px;cursor:pointer;font:inherit}.fe-pi:hover{background:#eef4ff}.fe-pi small{color:#0A64AD}
@media (max-width:820px){.fl-ph{grid-template-columns:1fr}.fl-ds{grid-template-columns:1fr}.fe-stage{padding:6px;max-height:calc(96vh - 260px)}.fl-grid{grid-template-columns:1fr}}
`;
FL.ensure=FL.load;
})();
