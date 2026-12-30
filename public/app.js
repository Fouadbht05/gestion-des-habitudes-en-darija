{
const ACC=PLATFORM.account;
const $=i=>document.getElementById(i),main=$("main"),dlg=$("dlg");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const pad=n=>String(n).padStart(2,"0"),ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const at=s=>{const[y,m,d]=s.split("-");return new Date(+y,m-1,+d,12)},add=(s,n)=>{const d=at(s);d.setDate(d.getDate()+n);return ymd(d)};
const today=()=>ymd(new Date()),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const DOW=["الأحد","الاثنين","الثلاثا","الأربعا","الخميس","الجمعة","السبت"],DS=["أحد","اثنين","ثلاثا","أربعا","خميس","جمعة","سبت"];
const MON=["جانفي","فيفري","مارس","أفريل","ماي","جوان","جويلية","أوت","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const nice=s=>{const d=at(s);return DOW[d.getDay()]+" "+d.getDate()+" "+MON[d.getMonth()]};

/* ---------- storage: this browser at once, then the person's private space ---------- */
const LS="awaydi.v1";let store={uid:null,data:{},dirty:[]};
try{const x=JSON.parse(localStorage.getItem(LS));if(x&&x.data)store=x}catch{}
const saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify(store))}catch{}};
let col=null,synced=false,chain={},guest=false;
function put(k,v){if(v===null)delete store.data[k];else store.data[k]=v;if(!store.dirty.includes(k))store.dirty.push(k);saveLocal();push(k)}
function push(k){if(!col||!synced)return;chain[k]=(chain[k]||Promise.resolve()).then(async()=>{
  if(!store.dirty.includes(k))return;const v=store.data[k],j=JSON.stringify(v);
  try{if(v===undefined)await col.del(k);else await col.set(k,JSON.parse(j));
   if(JSON.stringify(store.data[k])===j){store.dirty=store.dirty.filter(x=>x!==k);saveLocal()}}catch(e){console.warn("save",k,e)}})}
async function connect(){
 try{col=await PLATFORM.open({user:id=>{guest=!store.uid;if(store.uid&&store.uid!==id)store={uid:id,data:{},dirty:[]};store.uid=id;saveLocal()},
  docs:seen=>{ // the person's saved documents, by key
   if(guest&&seen.profile){store.dirty=store.dirty.filter(k=>k!=="profile");guest=false}
   for(const k in seen)if(!store.dirty.includes(k))store.data[k]=JSON.parse(JSON.stringify(seen[k]));
   for(const k in store.data)if(!seen[k]&&!store.dirty.includes(k))delete store.data[k];
   synced=true;saveLocal();store.dirty.slice().forEach(push);booted=true;softRender()},
  fail:e=>{console.warn("store",e);booted=true;softRender()}})}catch(e){console.warn("store",e)}
 if(!col){booted=true;softRender()}}
// What the coach reads must be what was just typed, so waiting saves go first.
const ask=async(kind,input,onText)=>{await Promise.all(Object.values(chain));try{return await PLATFORM.ask(kind,input||{},{data:store.data,today:today(),onText})}
 catch(e){if(ACC&&e?.code==="login")openAcc("signup");if(ACC&&e?.code==="quota")openAcc("plans");throw e}};

/* ---------- state ---------- */
let booted=!!store.data.profile,sel=today(),open=null,draft={},form=null,busy={},dict=null,dl=null,breath=0,lastDay=today();
const P=()=>store.data.profile,g=()=>(P()||draft.ob)?.sex==="f"?1:0,v=(m,f)=>loc(g()?f:m),L=()=>DIALECTS[P()?.dialect]||DIALECTS.alg;
const all=t=>Object.entries(store.data).filter(([,x])=>x.t===t).map(([k,x])=>({...x,k}));
const habits=()=>all("habit").sort((a,b)=>a.at-b.at),day=d=>store.data["d_"+d]||{t:"day",done:{}};
const due=(h,d)=>h.created<=d&&h.days.includes(at(d).getDay());
const lvl=d=>{const hs=habits().filter(h=>due(h,d));return hs.length?hs.filter(h=>day(d).done[h.k]).length/hs.length:0};
function stats(h){let cur=0,best=0,run=0,n=0,ok=0;const t=today();
 for(let d=h.created;d<=t;d=add(d,1)){if(!due(h,d))continue;const y=!!day(d).done[h.k];if(d===t&&!y)continue;run=y?run+1:0;best=Math.max(best,run);if(d>=add(t,-29)){n++;ok+=y}}
 cur=run;return{cur,best,n,ok,pct:n?Math.round(ok/n*100):0}}
const days=n=>n===0?"0 أيام":n===1?"نهار واحد":n===2?"يومين":n<=10?n+" أيام":n+" يوم";
// T`...` turns the fixed darija text into the person's regional one; inserted values are left alone.
const dia=()=>P()?.dialect||draft.ob?.d||WILAYAS.find(x=>x.n===draft.ob?.w)?.d||"alg";
const loc=s=>localize(s,dia()),T=(s,...x)=>s.reduce((o,p,i)=>o+loc(p)+(i<x.length?x[i]:""),"");
// 100 centimes to the dinar: people count in "alf" (10 DA) and "melyoun" (10 000 DA).
const money=n=>`${Math.round(n).toLocaleString("fr-FR")} دج`+(n>=10000?` (${(n/10000).toLocaleString("fr-FR",{maximumFractionDigits:1})} مليون)`:n>=10?` (${Math.round(n/10)} ألف)`:"");
const doneCount=h=>Object.entries(store.data).filter(([k,x])=>x.t==="day"&&k.slice(2)>=h.created&&x.done?.[h.k]).length;
const saved=h=>h.kind==="quit"&&h.cost>0?doneCount(h)*h.cost:0;
const struggling=h=>{const l=[];for(let d=add(today(),-1);d>=h.created&&l.length<4;d=add(d,-1))if(due(h,d))l.push(!!day(d).done[h.k]);return l.length===4&&l.filter(x=>!x).length>=3};

/* ---------- AI ---------- */
const aiErr=e=>e?.code==="login"?T`${v("ادخل","ادخلي")} ولا ${v("حل","حلي")} حساب باش يجاوبك المدرب.`:e?.code==="quota"?T`كملو الأجوبة تاعك. ${v("شوف","شوفي")} الاشتراك باش نكملو.`:e?.code==="budget"?T`المدرب عيا اليوم. ${v("عاود","عاودي")} غدوة، والعوايد تاعك راهم يخدمو نورمال.`:e?.code==="offline"?T`ما كاش كونيكسيون. ${v("عاود جرب","عاودي جربي")} كي ترجع.`:e?.code==="rate_limited"?T`المدرب عيا شوية. ${v("استنى دقيقة وعاود","استناي دقيقة وعاودي")}.`:e?.code==="not_granted"?T`المدرب ما عندوش الإذن باش يخدم هنا. ${v("تقدر تكمل","تقدري تكملي")} بلا بيه.`:T`ما وصلش الجواب. ${v("عاود جرب","عاودي جربي")}.`;
const str=x=>typeof x==="string"?x.trim().slice(0,400):"";

/* ---------- views ---------- */
const NAV=[["today","اليوم",'<path d="M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>'],["programs","البرامج",'<path d="M5 21V4h13l-3 4 3 4H5"/>'],["coach","المدرب",'<path d="M4 4h16v12H10l-5 4v-4H4zM8 9h8M8 12h5"/>'],["attitude","تصرفاتي",'<path d="M12 21C5 16 3 12 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 3.500-2 7.500-9 12.500z"/>'],["progress","حصيلتي",'<path d="M5 20v-7M12 20V5M19 20v-11"/>']];
const view=()=>NAV.some(n=>n[0]===location.hash.slice(1))?location.hash.slice(1):"today";
const FACES=[["تعبان","تعبانة","M14 31q8-9 16 0"],["مقلق","مقلقة","M14 30q8-4 16 0"],["نورمال","نورمال","M14 29h16"],["مليح","مليحة","M14 27q8 6 16 0"],["فرحان","فرحانة","M13 25q9 13 18 0z"]];
const face=p=>`<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" fill="#ffc21f"/><circle cx="15.500" cy="18" r="2.500" fill="#2b0a15"/><circle cx="28.500" cy="18" r="2.500" fill="#2b0a15"/><path d="${p}" fill="${p.endsWith("z")?"#2b0a15":"none"}" stroke="#2b0a15" stroke-width="2.500" stroke-linecap="round"/></svg>`;
const motif=i=>MOTIF[REGMOTIF[dia()]](["#ffc21f","#fff6e0","#19a3a3"][i%3],i%3==2?"#fff6e0":"#0b4a55");
const tick=(on,i)=>`<svg viewBox="-2 -2 44 44" aria-hidden="true"><path d="M0 0h40v40H0z" fill="${on?"#b0123a":"none"}" stroke="${on?"#b0123a":"var(--line)"}" stroke-width="3"/>${on?motif(i):'<path d="M20 12l8 8-8 8-8-8z" fill="none" stroke="var(--line)" stroke-width="3"/>'}</svg>`;
const weeks=n=>{const t=today(),end=add(t,6-at(t).getDay());return Array.from({length:n*7},(_,i)=>{const d=add(end,i-n*7+1);return{lvl:d>t?null:lvl(d),day:d<=t?d:"",sel:d===sel}})};
const ta=(id,ph,extra="")=>`<textarea id="${id}" placeholder="${esc(ph)}" ${extra}>${esc(draft[id])}</textarea>`;
const val=id=>(draft[id]||"").trim();
const err=s=>s?`<p class="err" role="alert">${esc(s)}</p>`:"";

function onboarding(){const s=draft.ob=draft.ob||{sex:"m",w:"",d:""},d=s.d||WILAYAS.find(x=>x.n===s.w)?.d;
 const demo=Array.from({length:28},(_,i)=>({lvl:i>23?null:[1,1,.5,1,1,0,1][i%7]}));
 return T`<section class="hero"><div class="wrap"><div><h1>عوايدك تتبدل، غرزة بغرزة</h1><p>كل نهار ${v("تدير","تديري")} فيه عوايدك، تتنسج نقشة في الزربية تاعك. والمدرب يهدر معاك بالدارجة تاع بلادك.</p></div>${carpet(demo,d||"cst",loc("مثال على زربية منسوجة"))}</div></section>
 <section class="sect"><form class="wrap" id="obForm"><h2>قبل ما نبداو</h2>
 <label for="obName">بواش نعيطلك؟ <small>(ماشي لازم)</small></label><input id="obName" autocomplete="given-name" maxlength="40" value="${esc(draft.obName)}">
 <fieldset><legend>كيفاش نهدر معاك؟</legend><div class="chips">${[["m","خويا"],["f","ختي"]].map(x=>`<button type="button" data-a="sex" data-v="${x[0]}" aria-pressed="${s.sex===x[0]}">${x[1]}</button>`).join("")}</div></fieldset>
 <label for="obW">من أي ولاية؟</label><select id="obW" required><option value="">${v("اختار","اختاري")} الولاية</option>${WILAYAS.map(x=>`<option value="${x.n}"${x.n===s.w?" selected":""}>${x.label}</option>`).join("")}</select>
 ${d?T`<fieldset><legend>هكذا تهدرو عندكم؟</legend><p class="say">${sampleLine(DIALECTS[d],g())}</p><p class="hint">إذا لالا، ${v("اختار","اختاري")} الهدرة القريبة ليك:</p><div class="chips">${Object.entries(DIALECTS).map(([k,x])=>`<button type="button" data-a="dial" data-v="${k}" aria-pressed="${k===d}">${x.name}</button>`).join("")}</div></fieldset>`:""}
 <p><button${d?"":" disabled"}>${loc("هيا نبداو")}</button>${ACC&&!ACC.me?` <button type="button" class="plain" data-a="acc" data-v="login">${loc("عندي حساب")}</button>`:""}</p></form></section>`}

function progCard(){const pr=store.data.prog;if(!pr)return"";const n=pr.done.length,fin=n>=7,did=pr.last===today(),i=did?n-1:n;
 return T`<section class="sect zone"><div class="wrap"><div class="row"><h2>${esc(pr.name)}</h2><span class="push hint">السمانة ${pr.week}، ${n} من 7</span></div><div class="seven" aria-hidden="true">${pr.days.map((_,j)=>`<i class="${j<n?"on":""}">${j<n?`<svg viewBox="0 0 40 40">${motif(j)}</svg>`:""}</i>`).join("")}</div>
 ${fin?T`<p class="say">سبع مهمات كاملين. ${v("كملتهم","كملتيهم")} بذراعك!</p><p>المدرب يقدر يوجدلك سمانة جديدة على حساب واش صرا في هذي.</p><div class="row"><button data-a="nextWeek"${busy.prog?" disabled":""}>${busy.prog?loc("راني نوجد…"):loc("وجدلي السمانة الجاية")}</button><button class="sec" data-a="endProg">نحبس هنا</button></div>`
 :T`<p class="hint">${did?loc("مهمة اليوم كملت. نتلاقاو غدوة."):T`مهمة اليوم`}</p><p class="say">${esc(pr.days[i])}</p>${did?"":T`<div class="row"><button data-a="mission">درتها</button><button class="sec" data-a="easier"${busy.prog?" disabled":""}>${busy.prog?loc("راني نخمم…"):loc("صعيبة عليا اليوم")}</button></div>`}`}${err(busy.progErr)}</div></section>`}

function vToday(){const p=P(),d=L(),t=today(),isT=sel===t,hs=habits(),du=hs.filter(h=>due(h,sel)),dn=du.filter(h=>day(sel).done[h.k]).length,D=day(sel);
 const miss=isT&&!dn&&hs.length&&lvl(add(t,-1))===0&&hs.some(h=>due(h,add(t,-1)));
 const line=!hs.length?T`الزربية مازالت فارغة. ${v("زيد","زيدي")} أول عادة ${v("وابدا","وابداي")} النسيج.`:!du.length?T`ما كاين حتى عادة في هذا النهار. ${v("ريّح","ريّحي")}.`:dn===du.length?T`${v("كملت","كملتي")} كلش! يعطيك الصحة.`:dn?T`${dn} من ${du.length}. هيا، ما بقاش بزاف.`:miss?T`البارح فاتت، ماشي مشكل. اليوم ${v("دير","ديري")} غير أصغر خطوة.`:isT?T`هيا نبداو ضرك بأصغر وحدة.`:T`${v("درت","درتي")} حاجة في هذاك النهار؟ ${v("علّم","علّمي")} عليها.`;
 const rd=Math.round((at(RAMADAN)-at(t))/864e5),ram=isT&&rd>0&&rd<=60&&store.data.prog?.id!=="ramadan";
 return T`<section class="hero"><div class="wrap"><div><h1>${d.hi[g()]}${p.name?" "+esc(p.name):""}؟</h1><p class="lead">${line}</p>
 <div class="row"><button class="sec" data-a="day" data-v="${add(sel,-1)}" aria-label="النهار لي قبل">قبل</button><strong>${isT?"اليوم، ":""}${nice(sel)}</strong><button class="sec" data-a="day" data-v="${add(sel,1)}" aria-label="النهار لي بعد"${isT?" disabled":""}>بعد</button>${isT?"":`<button class="plain" data-a="day" data-v="${t}">نرجع لليوم</button>`}</div></div>
 ${carpet(weeks(4),p.dialect,loc("زربية آخر أربع سمانات، كل نقشة نهار"))}</div></section>
 ${isT?progCard():""}
 <section class="sect"><div class="wrap"><div class="row"><h2>عوايدي</h2><button class="push" data-a="new">${v("زيد","زيدي")} عادة</button></div>
 ${du.length?`<ul class="list">${du.map((h,i)=>{const on=!!D.done[h.k],s=stats(h),wk=Math.min(3,Math.max(0,Math.floor((at(sel)-at(h.created))/6048e5))),sv=saved(h);return T`<li class="habit"><button class="tick${busy.pop===h.k?" pop":""}" data-a="tick" data-v="${h.k}" aria-pressed="${on}" aria-label="${esc(h.name)}">${tick(on,i)}</button><div><span class="name">${esc(h.name)}</span><span class="hint">${esc([h.time,h.when,h.tiny].filter(Boolean).join("، "))}</span>${sv?T`<span class="win">وفرت ${money(sv)}</span>`:""}<button class="plain small" data-a="open" data-v="${h.k}" aria-expanded="${open===h.k}">${open===h.k?v("خبّي الخطة","خبّي الخطة"):v("شوف الخطة","شوفي الخطة")}</button></div><div class="streak"><span class="big">${s.cur}</span><small>ورا بعض</small></div>
 ${isT&&struggling(h)&&!on?T`<div class="more"><p><strong>هذي العادة راهي صعيبة عليك.</strong> ماشي عيب، نصغروها ونكملو.</p><button data-a="shrink" data-v="${h.k}"${busy.shrink?" disabled":""}>${busy.shrink===h.k?loc("راني نخمم…"):loc("نصغروها")}</button>${err(busy.shrinkErr)}</div>`:""}
 ${open===h.k?T`<div class="more"><dl>${[["علاش",h.why],["خطوة هذي السمانة",h.steps?.[wk]],["واش يقدر يحبسك",h.obstacle],["إذا ما قدرتش اليوم",h.rescue,"إذا ما قدرتيش اليوم"]].filter(x=>x[1]).map(x=>`<dt>${v(x[0],x[2]||x[0])}</dt><dd>${esc(x[1])}</dd>`).join("")||T`<dd>ما كاين حتى خطة مكتوبة. ${v("كمّلها","كمّليها")} بالبوطونة لتحت.</dd>`}</dl><div class="row" style="margin-top:12px"><button class="sec" data-a="edit" data-v="${h.k}">${v("بدّل","بدّلي")}</button>${ACC&&h.time?T`<button class="sec" data-a="remind" data-v="${h.k}">تذكير في التيليفون</button>`:dl&&h.time?T`<button class="sec" data-a="ics" data-v="${h.k}">تذكير في التيليفون</button>`:""}<button class="sec" data-a="del" data-v="${h.k}">${v("امسح","امسحي")}</button></div></div>`:""}</li>`}).join("")}</ul>`:T`<p>واش ${v("حاب تبدّل","حابة تبدّلي")}؟ ${v("اختار","اختاري")} وحدة ولا ${v("اكتب","اكتبي")} تاعك:</p><div class="chips">${PRE.map((x,i)=>`<button data-a="new" data-v="${i}">${loc(x[0])}</button>`).join("")}</div>`}
 </div></section>
 ${ram?T`<section class="sect zone"><div class="wrap"><h2>تقريبا ${days(rd)} لرمضان</h2><p>نوجدولو من ضرك، حاجة صغيرة كل يوم. <span class="hint">(حساب فلكي، والهلال هو لي يحكم)</span></p><button data-a="start" data-v="ramadan">نوجد لرمضان</button></div></section>`:""}
 <section class="sect"><div class="wrap"><h2>${isT?v("كيفاش راك اليوم؟","كيفاش راكي اليوم؟"):v("كيفاش كنت هذاك النهار؟","كيفاش كنتي هذاك النهار؟")}</h2><div class="moods">${FACES.map((f,i)=>`<button data-a="mood" data-v="${i+1}" aria-pressed="${D.mood===i+1}">${face(f[2])}${v(f[0],f[1])}</button>`).join("")}</div>
 <label for="note">كلمة على نهارك <small>(تتسجل وحدها)</small></label><textarea id="note" maxlength="600" placeholder="واش صرا؟ واش فرحك؟">${esc(D.note)}</textarea></div></section>`}

function vProgs(){const pr=store.data.prog;
 return T`<section class="hero"><div class="wrap"><div><h1>سبع أيام، مهمة كل نهار</h1><p>${v("اختار","اختاري")} برنامج واحد برك. كي ${v("تكملو","تكمليه")}، المدرب يوجدلك السمانة لي من بعد على حسابك.</p></div><div class="tilerow" aria-hidden="true">${[0,1,2,3,4,5,6].map(i=>`<svg viewBox="0 0 40 40"><path d="M0 0h40v40H0z" fill="#b0123a"/>${motif(i)}</svg>`).join("")}</div></div></section>
 ${progCard()}
 <section class="sect"><div class="wrap"><h2>البرامج</h2><div class="progs">${PROGS.map(x=>T`<article><h3>${loc(x.name)}</h3><details><summary>${v("شوف","شوفي")} المهمات</summary><ol>${x.days.map(d=>`<li>${loc(d)}</li>`).join("")}</ol></details>${x.warn?`<p class="hint">${loc(x.warn)}</p>`:""}${pr?.id===x.id?T`<strong>${v("راك فيه ضرك","راكي فيه ضرك")}</strong>`:T`<button class="sec" data-a="start" data-v="${x.id}">نبدا هذا</button>`}</article>`).join("")}</div></div></section>
 <section class="sect zone"><div class="wrap"><h2>برنامج على قياسك</h2><label for="own">واش ${v("حاب توصل ليه","حابة توصلي ليه")} في سمانة؟</label>${ta("own",loc("مثلا: نحب ننظم وقتي بين الخدمة والدار"),'maxlength="600"')}<p><button data-a="ownProg"${busy.prog?" disabled":""}>${busy.prog?loc("راني نوجد…"):loc("وجدلي برنامج")}</button></p>${pr?"":err(busy.progErr)}</div></section>`}

function card(a){return T`<dl><dt>واش فهمت</dt><dd>${esc(a.see)}</dd><dt>الفكرة لي سبقت</dt><dd>${esc(a.thought)}</dd><dt>كيفاش نقدرو نشوفوها</dt><dd>${esc(a.other)}</dd><dt>${v("قول","قولي")} لروحك</dt><dd class="say">${esc(a.say)}</dd><dt>خطوة صغيرة</dt><dd>${esc(a.act)}</dd></dl><p><button class="sec" data-a="mk" data-v="${esc(a.act)}">نديرو منها عادة</button></p>`}
function vAtt(){const f=P().trait,tr=TR.find(x=>x[0]===f),log=all("note").sort((a,b)=>b.at-a.at);
 return T`<section class="hero"><div class="wrap"><div><h1>${v("بدّل","بدّلي")} ردة الفعل، ماشي روحك</h1><p>${v("اختار","اختاري")} حاجة وحدة ${v("تخدم","تخدمي")} عليها هذي السمانة.</p></div><div class="chips">${TR.map(x=>`<button data-a="trait" data-v="${x[0]}" aria-pressed="${f===x[0]}">${loc(x[1])}</button>`).join("")}</div></div></section>
 ${tr?T`<section class="sect zone"><div class="wrap"><h2>التمرين: ${loc(tr[1])}</h2><p class="say">${loc(tr[2])}</p><button data-a="mk" data-v="${loc(tr[2])}">نزيدوه للعوايد</button></div></section>`:""}
 <section class="sect"><div class="wrap"><h2>${loc("احكي")} موقف صرالك</h2><label for="ev">واش صرا، وواش ${v("درت","درتي")}؟</label>${ta("ev",loc("مثلا: خويا قالي كلمة وأنا زقيت عليه…"),'maxlength="1500"')}
 <p><button data-a="reframe"${busy.att?" disabled":""}>${busy.att?loc("راني نخمم…"):loc("نشوفوها مع بعض")}</button></p>${err(busy.attErr)}
 ${log.length?log.map((n,i)=>T`<article class="answer"><div class="row"><strong>${nice(n.day)}</strong><button class="plain push" data-a="delnote" data-v="${n.k}">${v("امسح","امسحي")}</button></div><p>${esc(n.event)}</p>${i?T`<details><summary>${v("شوف","شوفي")} الجواب</summary>${card(n)}</details>`:card(n)}</article>`).join(""):T`<p class="hint">المواقف لي ${v("تحكيهم","تحكيهم")} يبقاو هنا، ${v("تقدر ترجعلهم وتشوف","تقدري ترجعيلهم وتشوفي")} واش تبدل.</p>`}</div></section>`}

const chat=()=>store.data.chat?.msgs||[];
function vCoach(){const d=L(),m=chat(),st=["كيفاش نبدا نهاري مليح؟","اليوم ما درت والو، واش ندير؟","نحب نحبس حاجة وما قدرتش","راني عيان من الخدمة"].map((x,i)=>i===3&&g()?"راني عيانة من الخدمة":x).map(loc);
 return T`<div class="wrap"><div class="row" style="padding-top:18px"><h2>المدرب تاعك</h2>${m.length?T`<button class="plain push" data-a="clear">نبداو من جديد</button>`:""}</div>
 <div id="log" aria-live="polite">${m.length?"":T`<div class="msg ai">${d.hi[g()]}${P().name?" "+esc(P().name):""}؟ احكيلي، واش ${v("حاب تبدّل","حابة تبدّلي")}؟ نلقاو ضرك حاجة صغيرة ${v("تقدر","تقدري")} عليها.</div>`}${m.map((x,i)=>`<div class="msg ${x.role==="user"?"me":"ai"}">${esc(x.content)}${x.role==="user"?"":T`<span class="row"><button class="plain" data-a="mkmsg" data-v="${i}">نديرو منها عادة</button><button class="plain" data-a="words">ماشي هكذا نهدرو</button></span>`}</div>`).join("")}${busy.chat!=null?`<div class="msg ai" id="live">${esc(busy.chat||loc("راني نخمم…"))}</div>`:""}</div>
 ${err(busy.chatErr)}${m.length?"":`<div class="chips">${st.map(x=>`<button data-a="say" data-v="${esc(x)}">${x}</button>`).join("")}</div>`}
 ${ACC?.me?T`<p class="hint">الأجوبة لي باقيين: ${ACC.me.left}. <button class="plain small" data-a="acc" data-v="plans">الاشتراك</button></p>`:""}<p class="hint">المدرب ذكاء اصطناعي: يقدر يغلط، وماشي طبيب. في حالة خطر: الحماية المدنية 14 ولا 1021، البوليس 1548.</p>
 <form id="ask">${ta("msg",loc(g()?"اكتبي هنا، بالعربية ولا بالعربيزي":"اكتب هنا، بالعربية ولا بالعربيزي"),'aria-label="رسالتك" maxlength="3000"')}${dict?`<button type="button" class="sec" data-a="mic" aria-pressed="${!!busy.mic}">${busy.mic?v("حبّس","حبّسي"):v("اهدر","اهدري")}</button>`:""}<button${busy.chat!=null?" disabled":""}>${v("ابعت","ابعتي")}</button></form></div>`}

function vProg(){const hs=habits(),t=today(),md=Array.from({length:14},(_,i)=>add(t,i-13)),r=store.data.review,full=Array.from({length:42},(_,i)=>add(t,-i)).filter(d=>lvl(d)===1).length,sv=hs.reduce((a,h)=>a+saved(h),0),ss=all("sos"),ok=ss.filter(x=>x.ok).length,wins=store.data.progs?.list||[];
 const figs=[[full,"نهار كامل"],sv?[money(sv),"وفرتهم"]:0,ss.length?[ok,"لحظة صعيبة وفاتت"]:0,wins.length?[wins.length,"سمانة برنامج كملت"]:0].filter(Boolean);
 return T`<section class="hero"><div class="wrap"><div><h1>واش نسجت حتى ليوم</h1><div class="figs">${figs.map(x=>`<div><span class="big">${x[0]}</span>${loc(x[1])}</div>`).join("")}</div><p>النقشة الكبيرة نهار كامل، الصغيرة نص نهار، والبلاصة الفارغة نهار فات. ماشي مشكل، الزربية تكمل.</p></div>${carpet(weeks(6).map(x=>({...x,sel:false})),P().dialect,loc("زربية آخر ست سمانات"))}</div></section>
 <section class="sect"><div class="wrap two"><div><h2>كل عادة وحدها</h2>${hs.length?hs.map(h=>{const s=stats(h);return T`<div style="margin-top:16px"><div class="row"><strong>${esc(h.name)}</strong><span class="push">${s.pct}%</span></div><div class="bar"><i style="width:${s.pct}%"></i></div><span class="hint">${s.ok} من ${s.n} في آخر 30 يوم. أحسن رقم: ${days(s.best)} ورا بعض.</span></div>`}).join(""):T`<p>كي ${v("تزيد","تزيدي")} عادة، يبان هنا شحال من مرة ${v("درتها","درتيها")}.</p>`}</div>
 <div><h2>المورال في 14 يوم</h2>${md.some(d=>day(d).mood)?`<div class="mbars">${md.map(d=>`<div title="${nice(d)}"><i style="height:${(day(d).mood||0)*18}%"></i>${at(d).getDate()}</div>`).join("")}</div>`:T`<p>${v("سجّل","سجّلي")} المورال تاعك في صفحة اليوم، ويبان هنا.</p>`}</div></div></section>
 <section class="sect zone"><div class="wrap"><h2>حصيلة السمانة</h2><p>المدرب يشوف واش ${v("درت","درتي")}، يقولك واش مشى مليح، وواش نبدلو السمانة الجاية.</p><button data-a="review"${busy.rev||!hs.length?" disabled":""}>${busy.rev?loc("راني نشوف…"):v("اعطيني الحصيلة","اعطيني الحصيلة")}</button>${err(busy.revErr)}${r?`<div class="answer"><strong>${nice(r.day)}</strong><p style="white-space:pre-wrap">${esc(r.text)}</p></div>`:""}</div></section>`}

function render(){
 if(today()!==lastDay){if(sel===lastDay)sel=today();lastDay=today()}
 const p=P();$("nav").hidden=$("setBtn").hidden=$("sosBtn").hidden=!p;
 if(!p){if(booted)main.innerHTML=onboarding();return}
 $("sosBtn").textContent=loc("عاونّي ضرك");
 const w=view();$("nav").innerHTML=NAV.map(n=>`<a href="#${n[0]}"${n[0]===w?' aria-current="page"':""}><svg viewBox="0 0 24 24" aria-hidden="true">${n[2]}</svg>${n[1]}</a>`).join("");
 main.innerHTML={today:vToday,programs:vProgs,attitude:vAtt,coach:vCoach,progress:vProg}[w]()}
// A background update never takes the field someone is typing in.
function softRender(){if(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))return;render()}
function keep(fn){const a=document.activeElement,k=a?.dataset?.a&&[a.dataset.a,a.dataset.v];fn();if(k)[...document.querySelectorAll("[data-a]")].find(b=>b.dataset.a===k[0]&&b.dataset.v===k[1])?.focus({preventScroll:true})}
let tt;function toast(s,undo){const el=$("toast");el.textContent=loc(s);if(undo){const b=document.createElement("button");b.className="plain";b.textContent=v("رجّعها","رجّعيها");b.onclick=()=>{undo();el.textContent="";render()};el.append(b)}clearTimeout(tt);tt=setTimeout(()=>el.textContent="",undo?7000:3000)}

/* ---------- dialogs ---------- */
const blank=()=>({name:"",kind:"build",tiny:"",when:"",why:"",obstacle:"",rescue:"",time:"",cost:0,steps:["","","",""],days:[0,1,2,3,4,5,6]});
const show=()=>{if(!dlg.open)dlg.showModal()};
function openNew(i,text){form={step:1,h:blank(),k:null};draft.goal=text||"";const x=i!=null&&i!==""&&PRE[i];if(x){const y=x.map(loc);draft.goal=y[0];Object.assign(form.h,{name:y[0],kind:x[1],tiny:y[2],when:y[3],rescue:y[4]})}drawDlg();show()}
const bye=()=>T`<button type="button" class="plain push" data-a="close">${v("سكّر","سكّري")}</button>`;
function drawDlg(){if(form.acc)return drawAcc();if(form.set)return drawSet();if(form.sos)return drawSos();
 const h=form.h,fld=(id,l,k,hint="")=>`<label for="${id}">${loc(l)} ${hint?`<small>${hint}</small>`:""}</label><input id="${id}" data-f="${k}" maxlength="300" value="${esc(h[k])}">`;
 dlg.innerHTML=form.step===1?T`<form id="goalForm"><h2 id="dlgT">واش ${v("حاب تبدّل","حابة تبدّلي")}؟</h2><label for="goal">${v("اكتبها","اكتبيها")} كيما جات في راسك</label>${ta("goal",loc("مثلا: نحب نحبس السهر على التيليفون"),'maxlength="800"')}
 <div class="chips">${PRE.map((x,i)=>`<button type="button" data-a="new" data-v="${i}">${loc(x[0])}</button>`).join("")}</div>${err(form.err)}
 <div class="row"><button${form.busy?" disabled":""}>${form.busy?loc("راني نوجد في الخطة…"):loc("وجدلي خطة")}</button><button type="button" class="sec" data-a="manual">نكتبها وحدي</button>${bye()}</div></form>`
 :T`<form id="hForm"><h2 id="dlgT">${form.k?v("بدّل العادة","بدّلي العادة"):loc("هاهي الخطة")}</h2><p class="hint">${v("بدّل لي ما عجبكش","بدّلي لي ما عجبكش")}، غير الاسم لازم.</p>${fld("fName","العادة","name")}
 <fieldset><legend>النوع</legend><div class="chips">${[["build","عادة نبنيها"],["quit","عادة نحبسها"]].map(x=>`<button type="button" data-a="kind" data-v="${x[0]}" aria-pressed="${h.kind===x[0]}">${x[1]}</button>`).join("")}</div></fieldset>
 ${h.kind==="quit"?T`<label for="fCost">شحال تاكلك دراهم في النهار؟ <small>بالدينار، باش نحسبو واش ${v("وفرت","وفرتي")}</small></label><input id="fCost" data-f="cost" type="number" inputmode="numeric" min="0" max="1000000" value="${h.cost||""}">`:""}
 ${fld("fTiny","أصغر خطوة","tiny",v("تقدر عليها حتى في نهار صعيب","تقدري عليها حتى في نهار صعيب"))}${fld("fWhen","من بعد واش؟","when",v("اربطها بحاجة ديجا تديرها","اربطيها بحاجة ديجا تديريها"))}
 <label for="fTime">الساعة <small>(ماشي لازم) باش ${v("تقدر تحط","تقدري تحطي")} تذكير</small></label><input id="fTime" data-f="time" type="time" value="${esc(h.time)}">
 <fieldset><legend>في أي نهارات؟</legend><div class="days">${DS.map((x,i)=>`<button type="button" data-a="dow" data-v="${i}" aria-pressed="${h.days.includes(i)}">${x}</button>`).join("")}</div></fieldset>
 ${fld("fWhy","علاش مهمة ليك؟","why")}${fld("fObs","واش يقدر يحبسك؟","obstacle")}${fld("fRes","في نهار صعيب، ندير غير هذي","rescue")}
 <details${h.steps.some(Boolean)?" open":""}><summary style="margin-top:14px"><b>أربع سمانات، درجة بدرجة</b></summary>${h.steps.map((s,i)=>`<label for="fS${i}">السمانة ${i+1}</label><input id="fS${i}" data-s="${i}" maxlength="300" value="${esc(s)}">`).join("")}</details>
 ${err(form.err)}<div class="row" style="margin-top:18px"><button>${v("سجّل","سجّلي")}</button>${bye()}</div></form>`}
async function plan(){const goal=val("goal"),f=form;if(!goal){f.err=v("اكتب حاجة قبل.","اكتبي حاجة قبل.");return drawDlg()}f.busy=true;f.err="";drawDlg();
 try{const r=await ask("plan",{goal});
  if(form!==f)return;const h=f.h;for(const k of["name","tiny","when","why","obstacle","rescue"])h[k]=str(r?.[k]);h.kind=r?.kind==="quit"?"quit":"build";h.steps=[0,1,2,3].map(i=>str(r?.steps?.[i]));if(!h.name)throw 0;f.step=2}
 catch(e){console.warn(e);if(form!==f)return;f.err=aiErr(e)}f.busy=false;drawDlg();dlg.scrollTop=0}
function drawSet(){const sd=DIALECTS[draft.sD],sx=draft.sSex==="f"?1:0;dlg.innerHTML=T`<form id="setForm"><h2 id="dlgT">الإعدادات</h2>${ACC?`<p><button type="button" class="sec" data-a="acc" data-v="${ACC.me?"me":"signup"}">${ACC.me?loc("حسابي والاشتراك"):v("حل حساب ولا ادخل","حلي حساب ولا ادخلي")}</button></p>`:""}<label for="sName">الاسم</label><input id="sName" maxlength="40" value="${esc(draft.sName)}">
 <label for="sSex">نهدر معاك كيما</label><select id="sSex"><option value="m">خويا</option><option value="f"${sx?" selected":""}>ختي</option></select>
 <label for="sW">الولاية</label><select id="sW">${WILAYAS.map(x=>`<option value="${x.n}"${x.n===draft.sW?" selected":""}>${x.label}</option>`).join("")}</select>
 <label for="sD">الهدرة</label><select id="sD">${Object.entries(DIALECTS).map(([k,x])=>`<option value="${k}"${k===draft.sD?" selected":""}>${x.name}</option>`).join("")}</select><p class="say">${sampleLine(sd,sx)}</p>
 <label for="sWords">كيفاش تهدرو عندكم؟ <small>المدرب يتعلم منك. كلمة في كل سطر، مثلا: ما نقولوش «توا»، نقولو «ضرك»</small></label>${ta("sWords",loc("ما نقولوش … نقولو …"),'maxlength="1500"')}
 <p class="hint">${col&&synced?loc("معلوماتك مسجلة في المساحة الخاصة تاعك."):loc("معلوماتك مسجلة غير في هذا التيليفون ولا البيسي.")} كي ${v("تهدر","تهدري")} مع المدرب، العوايد والمورال والملاحظات تاعك يروحو لـ Claude باش يجاوبك.${ACC?v(" الكلمات لي تصححهم هنا نقراوهم باش نحسنو الهدرة تاع كل ولاية."," الكلمات لي تصححيهم هنا نقراوهم باش نحسنو الهدرة تاع كل ولاية."):""}</p>
 <div class="row"><button>${v("سجّل","سجّلي")}</button>${bye()}</div><p><button type="button" class="plain" data-a="wipe" style="color:var(--red);padding:0">${form.sure?v("متأكد؟ امسح كلش","متأكدة؟ امسحي كلش"):v("امسح معلوماتي","امسحي معلوماتي")}</button></p></form>`}

/* ---------- help right now: works without the AI ---------- */
function drawSos(){const s=form.sos,x=SOS[s.k],nm=(y)=>v(y.name,y.name2);
 dlg.innerHTML=!s.k?T`<h2 id="dlgT">${v("راك مليح هنا","راكي مليحة هنا")}. واش بيك ضرك؟</h2><div class="sosp">${Object.entries(SOS).map(([k,y])=>`<button data-a="sos" data-v="${k}">${nm(y)}</button>`).join("")}</div><p class="hint">إذا حياتك ولا حياة واحد في خطر، ما ${v("تستناش","تستنايش")}: الحماية المدنية <a href="tel:14">14</a> ولا <a href="tel:1021">1021</a>، البوليس <a href="tel:1548">1548</a>.</p><div class="row">${bye()}</div>`
 :s.st===0?T`<h2 id="dlgT">${nm(x)}</h2><p>${v(x.line,x.line2||x.line)}</p><div id="breath"><svg viewBox="0 0 40 40" aria-hidden="true">${motif(0)}</svg></div><p class="say center" id="bt" aria-live="polite">${v("اتنفس من نيفك","اتنفسي من نيفك")}</p><p class="center hint" id="bc">60</p><div class="row"><button class="sec" data-a="sosNext">نفوت للخطوات</button>${bye()}</div>`
 :T`<h2 id="dlgT">ثلاث خطوات، وحدة ورا وحدة</h2><ol class="big3">${x.steps.map(y=>`<li>${loc(y)}</li>`).join("")}</ol><p><strong>كيفاش ${v("راك","راكي")} ضرك؟</strong></p><div class="row"><button data-a="sosOk">خير شوية</button><button class="sec" data-a="sosCoach">مازال، نهدر مع المدرب</button>${bye()}</div>`;
 clearInterval(breath);if(s.k&&s.st===0){let n=0;const step=()=>{const el=$("breath");if(!el)return clearInterval(breath);if(n>=60){clearInterval(breath);s.st=1;return drawSos()}const inn=n%10<4;if(n%10===0||n%10===4){$("bt").textContent=inn?v("اتنفس من نيفك","اتنفسي من نيفك"):v("خرّج الهوا بشوية","خرّجي الهوا بشوية");el.className=inn?"in":"out"}$("bc").textContent=60-n;n++};setTimeout(step,60);breath=setInterval(step,1000)}}
const logSos=ok=>put("s_"+uid(),{t:"sos",at:Date.now(),day:today(),kind:form.sos.k,ok});

/* ---------- account, subscription and reminders: only in the independent version ---------- */
function openAcc(m){const b=form?.step?{...form,busy:false}:form?.back||null;form={acc:m,back:b};drawAcc();show();dlg.scrollTop=0}
const accErr=c=>({email:v("ثبّت في الإيميل، راهو غالط.","ثبّتي في الإيميل، راهو غالط."),short:loc("كلمة السر لازم فيها 8 حروف ولا أكثر."),taken:v("هذا الإيميل عندو حساب. ادخل بيه.","هذا الإيميل عندو حساب. ادخلي بيه."),bad:loc("الإيميل ولا كلمة السر غالطة."),code:loc("الكود غالط ولا فات وقتو."),slow:v("بزاف محاولات. استنى شوية وعاود.","بزاف محاولات. استناي شوية وعاودي."),offline:loc("ما كاش كونيكسيون."),pay:loc("الخلاص ما خدمش ضرك. دراهمك ما خرجوش."),nomail:loc("ما نقدروش نبعتو إيميلات ضرك. اهدرو معانا.")}[c]||v("صرا مشكل عندنا. عاود من بعد.","صرا مشكل عندنا. عاودي من بعد."));
const dz=n=>n.toLocaleString("fr-FR")+" دج",until=t=>{const d=new Date(t);return d.getDate()+" "+MON[d.getMonth()]+" "+d.getFullYear()};
function drawAcc(){const m=form.acc,me=ACC.me,f=form,dis=f.busy?" disabled":"",mail=T`<label for="aEmail">الإيميل</label><input id="aEmail" type="email" dir="ltr" autocomplete="email" required maxlength="200" value="${esc(f.email)}">`,pass=(l,ac)=>`<label for="aPass">${l}</label><input id="aPass" type="password" dir="ltr" autocomplete="${ac}" required minlength="8" maxlength="200">`,lk=(x,l)=>`<button type="button" class="plain" data-a="acc" data-v="${x}">${l}</button>`;
 dlg.innerHTML=m==="signup"?T`<form id="accForm"><h2 id="dlgT">${v("حل حساب","حلي حساب")} باطل</h2><p>العوايد تاعك يتسجلو، و${v("تجرب","تجربي")} المدرب ${ACC.info.trial} خطرات بلا ما ${v("تخلص","تخلصي")}.</p>${mail}${pass(loc("كلمة السر"),"new-password")}<p class="hint">كي ${v("تحل","تحلي")} حساب، ${v("راك موافق","راكي موافقة")} على <a href="/privacy" target="_blank">كيفاش نحفظو معلوماتك</a>.</p>${err(f.err)}<div class="row"><button${dis}>${v("حل الحساب","حلي الحساب")}</button>${lk("login",loc("عندي حساب"))}${bye()}</div></form>`
 :m==="login"?T`<form id="accForm"><h2 id="dlgT">${v("ادخل","ادخلي")} لحسابك</h2>${mail}${pass(loc("كلمة السر"),"current-password")}${err(f.err)}<div class="row"><button${dis}>${v("ادخل","ادخلي")}</button>${lk("signup",loc("ما عنديش حساب"))}${lk("forgot",v("نسيت كلمة السر","نسيت كلمة السر"))}${bye()}</div></form>`
 :m==="forgot"?T`<form id="accForm"><h2 id="dlgT">نسيت كلمة السر</h2><p>نبعتولك كود في الإيميل.</p>${mail}${err(f.err)}<div class="row"><button${dis}>ابعتولي الكود</button>${lk("login",loc("نرجع"))}${bye()}</div></form>`
 :m==="reset"?T`<form id="accForm"><h2 id="dlgT">${v("شوف","شوفي")} الإيميل تاعك</h2><p>إذا هذا الإيميل عندو حساب، راهو وصلو كود فيه 6 أرقام.</p><label for="aCode">الكود</label><input id="aCode" dir="ltr" inputmode="numeric" autocomplete="one-time-code" required maxlength="6">${pass(loc("كلمة سر جديدة"),"new-password")}${err(f.err)}<div class="row"><button${dis}>${v("بدّل كلمة السر","بدّلي كلمة السر")}</button>${bye()}</div></form>`
 :m==="plans"?T`<h2 id="dlgT">${me?.premium?v("راك مشترك","راكي مشتركة"):loc("المدرب ديما معاك")}</h2>${me?.premium?T`<p>الاشتراك يكمل نهار <strong>${until(me.until)}</strong>. الأجوبة لي باقيين في هذي الثلاثين يوم: ${me.left}.</p>`:T`<p>${me?T`التجارب الباطل لي باقيين: ${me.left} من ${ACC.info.trial}.`:""}</p>`}
  <div class="two plans"><div><h3>باطل، ديما</h3><ul><li>العوايد والزربية بلا حد</li><li>سبع برامج واجدين</li><li>«عاونّي ضرك» في اللحظة الصعيبة</li><li>التذكير وحساب الدراهم</li></ul></div><div><h3>بالاشتراك</h3><ul><li>${ACC.info.quota} جواب تاع المدرب كل 30 يوم</li><li>برنامج على قياسك، وكل سمانة وحدة جديدة</li><li>خطة لكل عادة، وتصغيرها كي تصعاب</li><li>حصيلة كل سمانة</li></ul></div></div>
  ${err(f.err)}${ACC.info.pay?T`<div class="row"><button data-a="pay" data-v="month"${dis}>30 يوم بـ ${dz(ACC.info.month)}</button><button class="sec" data-a="pay" data-v="year"${dis}>عام بـ ${dz(ACC.info.year)}</button>${bye()}</div><p class="hint">الخلاص بالذهبية ولا CIB. ما كاش اقتطاع وحدو: كي يكمل الوقت، ${v("تجدد إذا حبيت","تجددي إذا حبيتي")}.</p>`:T`<p>باش ${v("تشترك","تشتركي")}، ${v("ابعت","ابعتي")} لـ <span dir="ltr">${esc(ACC.info.contact)}</span>.</p><div class="row">${bye()}</div>`}`
 :T`<h2 id="dlgT">حسابي</h2><p><span dir="ltr">${esc(me?.email)}</span></p><p>${me?.premium?T`${v("مشترك","مشتركة")} حتى نهار ${until(me.until)}. الأجوبة لي باقيين: ${me.left}.`:T`حساب باطل. التجارب لي باقيين مع المدرب: ${me?.left}.`}</p>
  <div class="row"><button data-a="acc" data-v="plans">الاشتراك</button><button class="sec" data-a="push"${dis}>${ACC.pushOn?loc("نطفي التذكير"):loc("نشعل التذكير")}</button></div>${err(f.err)}
  <p class="hint">التذكير يجيك في الساعة لي ${v("حطيتها","حطيتيها")} لكل عادة. في الآيفون، لازم قبل ${v("تزيد","تزيدي")} «عوايدي» لشاشة التيليفون من بوطونة Partager.</p>
  <div class="row"><button class="plain" data-a="logout">نخرج من الحساب</button><button class="plain" data-a="export">نهبط معلوماتي</button><a href="/privacy" target="_blank">معلوماتك وحقك</a></div>
  <form id="delForm"><details><summary style="color:var(--red)">نمسح الحساب</summary><p>كلش يتمسح وما يرجعش، والاشتراك تاني.</p>${pass(loc("كلمة السر باش نتأكدو"),"current-password")}<p><button${dis}>${v("امسح الحساب للأبد","امسحي الحساب للأبد")}</button></p></details></form><div class="row">${bye()}</div>`}
async function accGo(fn){const f=form;f.busy=true;f.err="";if($("aEmail"))f.email=$("aEmail").value.trim();const pw=$("aPass")?.value,code=$("aCode")?.value;drawAcc();if($("aPass"))$("aPass").value=pw||"";
 try{await fn(f,pw,code)}catch(e){console.warn(e);if(form===f)f.err=accErr(e?.code)}
 f.busy=false;if(form===f)drawAcc()}
function accDone(f){connect();if(f.back){form=f.back;form.err="";drawDlg()}else dlg.close();softRender();toast(v("دخلت لحسابك. كلش يتسجل فيه.","دخلتي لحسابك. كلش يتسجل فيه."))}
const accSubmit=()=>accGo(async(f,password,code)=>{const m=f.acc,email=f.email;
 if(m==="signup"||m==="login"){await ACC.post(m,{email,password});return accDone(f)}
 if(m==="forgot"){await ACC.post("forgot",{email});form={acc:"reset",email,back:f.back};return drawAcc()}
 await ACC.post("reset",{email,code,password});accDone(f)});
const leave=()=>{try{localStorage.removeItem(LS)}catch{}store={uid:null,data:{},dirty:[]};location.href="/"};

/* ---------- actions ---------- */
const setDay=(d,x)=>put("d_"+d,{t:"day",done:{},...day(d),...x});
async function send(text){text=text.trim();if(!text||busy.chat!=null)return;draft.msg="";const hist=[...chat(),{role:"user",content:text}];put("chat",{t:"chat",msgs:hist.slice(-40)});busy.chat="";busy.chatErr="";render();end();
 try{const t=await ask("chat",{},text=>{busy.chat=text;const l=$("live");if(l){l.textContent=text;end()}});
  put("chat",{t:"chat",msgs:[...hist,{role:"assistant",content:t}].slice(-40)})}
 catch(e){console.warn(e);busy.chatErr=aiErr(e);put("chat",{t:"chat",msgs:hist.slice(0,-1)});if(!draft.msg)draft.msg=text}
 busy.chat=null;if(view()==="coach"){const f=document.activeElement?.id==="msg";render();if(f)$("msg").focus();end()}}
const end=()=>{if(view()==="coach")scrollTo(0,document.body.scrollHeight)};
async function work(flag,errKey,fn){if(busy[flag])return;busy[flag]=busy[flag+"V"]||true;busy[errKey]="";render();try{await fn()}catch(e){console.warn(e);busy[errKey]=aiErr(e)}busy[flag]=null;busy[flag+"V"]=null;softRender()}
const reframe=()=>{const ev=val("ev");if(!ev)return $("ev").focus();return work("att","attErr",async()=>{
  const r=await ask("reframe",{event:ev});
  const n={t:"note",at:Date.now(),day:today(),event:ev};for(const k of["see","thought","other","say","act"])n[k]=str(r?.[k]);if(!n.say)throw 0;put("n_"+uid(),n);if(val("ev")===ev)draft.ev=""})};
const review=()=>work("rev","revErr",async()=>{put("review",{t:"review",day:today(),text:await ask("review")})});
const newProg=(id,name,dd,week=1)=>({t:"prog",id,name,days:dd,week,start:today(),done:[],last:"",easy:[]});
function setProg(p){const o=store.data.prog;put("prog",p);busy.progErr="";if(view()!=="today")location.hash="today";render();scrollTo(0,0);toast("تسجل البرنامج. أول مهمة راهي تستنى.",o?()=>put("prog",o):null)}
const seven=r=>{const a=(r?.days||[]).map(str).filter(Boolean).slice(0,7);if(a.length<7)throw 0;return a};
const ownProg=()=>{const o=val("own");if(!o)return $("own").focus();return work("prog","progErr",async()=>{const r=await ask("prog",{goal:o}),d=seven(r);draft.own="";setProg(newProg("own",str(r.name)||loc("برنامجي"),d))})};
const finishWeek=()=>{const p=store.data.prog;put("progs",{t:"progs",list:[...(store.data.progs?.list||[]),{name:p.name,week:p.week,day:today()}].slice(-60)})};
const nextWeek=()=>work("prog","progErr",async()=>{const p=store.data.prog,r=await ask("next");setProg(newProg(p.id,p.name,seven(r),p.week+1))});
const easier=()=>work("prog","progErr",async()=>{const p=store.data.prog,i=p.done.length,old=p.days[i],r=await ask("easier"),n=str(r?.task);if(!n)throw 0;const c=store.data.prog;if(c?.start!==p.start||c.done.length!==i)return;put("prog",{...c,days:c.days.map((x,j)=>j===i?n:x),easy:[...c.easy,old]})});
const shrink=k=>{busy.shrinkV=k;return work("shrink","shrinkErr",async()=>{const h=store.data[k],r=await ask("shrink",{k});if(!str(r?.tiny))throw 0;form={step:2,k,h:{...blank(),...JSON.parse(JSON.stringify(h)),tiny:str(r.tiny),when:str(r.when)||h.when}};drawDlg();show()})};
function ics(k){const h=store.data[k],B=["SU","MO","TU","WE","TH","FR","SA"],e=s=>s.replace(/\\/g,"\\\\").replace(/\n/g," ").replace(/([,;])/g,"\\$1");let d=today();while(!h.days.includes(at(d).getDay()))d=add(d,1);
 const f=s=>{let o="",n=0;for(const c of s){const b=new TextEncoder().encode(c).length;if(n+b>73){o+="\r\n ";n=1}o+=c;n+=b}return o},stamp=new Date().toISOString().replace(/[-:]|\.\d+/g,"");
 return["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Awaydi//DZ","BEGIN:VEVENT",`UID:${k}@awaydi`,`DTSTAMP:${stamp}`,`DTSTART:${d.replace(/-/g,"")}T${h.time.replace(":","")}00`,"DURATION:PT10M",`RRULE:FREQ=WEEKLY;BYDAY=${h.days.map(i=>B[i]).join(",")}`,"SUMMARY:"+e(h.name),"DESCRIPTION:"+e(h.tiny||h.name),"BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:PT0M","DESCRIPTION:"+e(h.name),"END:VALARM","END:VEVENT","END:VCALENDAR",""].map(f).join("\r\n")}
const openSet=()=>{const p=P();form={set:true};Object.assign(draft,{sName:p.name,sSex:p.sex,sW:p.wilaya,sD:p.dialect,sWords:p.words||""});drawDlg();show()};

const A={
 sex:x=>{draft.ob.sex=x;render()},dial:x=>{draft.ob.d=x;render()},
 day:x=>{if(x<=today()){flush();sel=x;render()}},open:x=>{open=open===x?null:x;render()},
 tick:k=>{const d=day(sel),done={...d.done};if(done[k])delete done[k];else done[k]=1;setDay(sel,{done});busy.pop=done[k]?k:null;render();busy.pop=null;const hs=habits().filter(h=>due(h,sel));if(done[k])toast(hs.every(h=>done[h.k])?v("كملت نهارك! النقشة تنسجت.","كملتي نهارك! النقشة تنسجت."):v("صحّيت! وحدة أخرى تنسجت.","صحّيتي! وحدة أخرى تنسجت."))},
 mood:x=>{flush();setDay(sel,{mood:day(sel).mood===+x?0:+x});render()},
 new:x=>openNew(x),mk:x=>openNew(null,x),mkmsg:i=>openNew(null,chat()[i].content.slice(0,700)),
 edit:k=>{form={step:2,k,h:{...blank(),...JSON.parse(JSON.stringify(store.data[k]))}};drawDlg();show()},
 del:k=>{const o=store.data[k];put(k,null);open=null;render();toast("تمسحت.",()=>put(k,o))},
 delnote:k=>{const o=store.data[k];put(k,null);render();toast("تمسحت.",()=>put(k,o))},
 manual:()=>{form={step:2,k:null,h:form.h,err:""};if(!form.h.name)form.h.name=val("goal").slice(0,80);drawDlg()},
 kind:x=>{form.h.kind=x;drawDlg()},dow:x=>{const d=form.h.days,i=+x;form.h.days=d.includes(i)?d.filter(y=>y!==i):[...d,i].sort();drawDlg()},
 close:()=>dlg.close(),trait:x=>{put("profile",{...P(),trait:P().trait===x?"":x});render()},
 start:id=>{const x=PROGS.find(p=>p.id===id);setProg(newProg(id,loc(x.name),x.days.map(loc)))},ownProg,nextWeek,easier,shrink,
 mission:()=>{const p=store.data.prog;if(p.last===today()||p.done.length>=7)return;put("prog",{...p,done:[...p.done,today()],last:today()});if(p.done.length===6)finishWeek();render();toast(v("صحّيت! نهار آخر تنسج.","صحّيتي! نهار آخر تنسج."),()=>{put("prog",p);if(p.done.length===6)put("progs",{t:"progs",list:store.data.progs.list.slice(0,-1)})})},
 endProg:()=>{const o=store.data.prog;put("prog",null);render();toast("حبسنا البرنامج.",()=>put("prog",o))},
 acc:m=>openAcc(m),pay:p=>ACC.me?accGo(async()=>{const r=await ACC.post("pay",{plan:p});location.href=r.url}):openAcc("signup"),
 push:()=>accGo(async()=>{try{await(ACC.pushOn?ACC.pushOff():ACC.pushOnNow())}catch(e){toast(e?.code==="denied"?"التيليفون ما خلاناش نبعتو. الإذن في إعدادات المتصفح.":"التذكير ما يخدمش في هذا المتصفح.")}}),
 logout:async()=>{await Promise.all(Object.values(chain));if(store.dirty.length&&!form.sure){form.sure=true;return toast(v("كاين حوايج مازال ما تسجلوش. إذا تعاود تكليكي، يضيعو.","كاين حوايج مازال ما تسجلوش. إذا تعاودي تكليكي، يضيعو."))}try{await ACC.pushOff();await ACC.post("logout",{});leave()}catch(e){toast(v("ما كاش كونيكسيون. عاود من بعد.","ما كاش كونيكسيون. عاودي من بعد."))}},
 export:()=>dl("awaydi.json",JSON.stringify(store.data,null,1)),remind:()=>{if(!ACC.me)return openAcc("signup");if(ACC.pushOn)return toast("التذكير شاعل. يجيك في وقتو.");openAcc("me")},
 ics:k=>{dl("awaydi-tadkir.ics",ics(k)).then(()=>toast(v("حل الفيشي باش يدخل للكالوندريي.","حلي الفيشي باش يدخل للكالوندريي."))).catch(e=>{if(e?.code!=="declined")toast("ما قدرناش نسجلو الفيشي هنا.")})},
 words:()=>{openSet();$("sWords").focus()},
 sos:k=>{form.sos={k,st:0};drawSos()},sosNext:()=>{form.sos.st=1;drawSos()},sosOk:()=>{logSos(true);dlg.close();render();toast("يعطيك الصحة. هذي محسوبة ليك.")},
 sosCoach:()=>{const x=SOS[form.sos.k],t=v(x.name,x.name2);logSos(false);dlg.close();location.hash="coach";send(t+loc("، وتنفست ومازال."))},
 reframe,review,say:send,clear:()=>{const o=store.data.chat;put("chat",null);busy.chatErr="";render();toast("بدينا من جديد.",()=>put("chat",o))},
 wipe:()=>{if(!form.sure){form.sure=true;return drawDlg()}for(const k of Object.keys(store.data))put(k,null);draft={};booted=true;dlg.close();location.hash="today";render()},
 mic:()=>{if(busy.mic){dict.stop();return}dict.start().catch(e=>{if(e?.code==="not_granted"){dict=null;render()}else toast("الميكرو ما خدمش.")})}};
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&!b.disabled){keep(()=>A[b.dataset.a]?.(b.dataset.v));return}
 const c=e.target.closest(".hero [data-day]");if(c?.dataset.day&&P()){flush();sel=c.dataset.day;if(view()!=="today")location.hash="today";else render()}});
$("setBtn").onclick=openSet;$("sosBtn").onclick=()=>{form={sos:{k:"",st:0}};drawDlg();show()};
let nt;const flush=()=>{if(nt){clearTimeout(nt.t);const n=nt;nt=null;setDay(n.d,{note:n.x})}};
document.addEventListener("input",e=>{const t=e.target;if(!t.id)return;
 if(t.id==="note"){if(nt)clearTimeout(nt.t);nt={d:sel,x:t.value,t:setTimeout(flush,700)};return}
 if(t.dataset.f)form.h[t.dataset.f]=t.dataset.f==="cost"?Math.max(0,+t.value||0):t.value;else if(t.dataset.s)form.h.steps[t.dataset.s]=t.value;else if(!form?.acc)draft[t.id]=t.value});
document.addEventListener("change",e=>{const t=e.target;if(t.id==="note")flush();
 if(t.id==="obW"){draft.ob.w=t.value;draft.ob.d="";render();$("obW").focus()}
 if(t.id==="sW"){draft.sD=WILAYAS.find(x=>x.n===t.value).d;drawDlg();$("sW").focus()}if(t.id==="sD"||t.id==="sSex"){drawDlg();$(t.id).focus()}});
document.addEventListener("keydown",e=>{if(e.target.id==="msg"&&e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();send(draft.msg||"")}});
document.addEventListener("submit",e=>{e.preventDefault();const id=e.target.id;
 if(id==="obForm"){const s=draft.ob,w=WILAYAS.find(x=>x.n===s.w);if(!w)return;put("profile",{t:"profile",name:val("obName"),sex:s.sex,wilaya:w.n,dialect:s.d||w.d,at:Date.now()});draft={};render();scrollTo(0,0)}
 if(id==="accForm")accSubmit();if(id==="delForm")accGo(async(f,password)=>{await ACC.post("delete",{password});leave()});
 if(id==="ask")send(draft.msg||"");if(id==="goalForm"&&!form.busy)plan();
 if(id==="hForm"){const h=form.h;h.name=h.name.trim();form.err=!h.name?v("اكتب اسم العادة.","اكتبي اسم العادة."):!h.days.length?v("اختار نهار واحد على الأقل.","اختاري نهار واحد على الأقل."):"";if(form.err)return drawDlg();const n=!form.k;put(form.k||"h_"+uid(),n?{...h,t:"habit",created:today(),at:Date.now()}:h);dlg.close();draft.goal="";sel=today();if(n&&view()!=="today")location.hash="today";render();toast(n?"تزادت. ربي يعاونك!":"تسجلت.")}
 if(id==="setForm"){put("profile",{...P(),name:val("sName"),sex:draft.sSex,wilaya:draft.sW,dialect:draft.sD,words:val("sWords")});dlg.close();render();toast("تسجلت.")}});
dlg.addEventListener("close",()=>{clearInterval(breath);form=null});
addEventListener("hashchange",()=>{flush();render();if(view()==="coach"&&chat().length)end();else scrollTo(0,0)});
addEventListener("pagehide",flush);document.addEventListener("visibilitychange",()=>{if(document.hidden)flush();else softRender()});

/* ---------- start ---------- */
const hot=window.claude?.hot;hot?.snapshot?.(()=>{flush();return{draft,form:form&&{...form,busy:false},sel,open}});
const start=d=>{if(d?.draft){draft=d.draft;sel=d.sel||sel;open=d.open||null;form=d.form||null}render();if(form&&P()){drawDlg();show()}
 connect();setTimeout(()=>{if(!booted){booted=true;softRender()}},8000);
 PLATFORM.file().then(s=>{dl=s;if(s)softRender()}).catch(()=>{});
 PLATFORM.speech().then(x=>{if(!x)return;dict=x;x.onFinal(({text})=>{draft.msg=((draft.msg||"")+" "+text).trim();if($("msg"))$("msg").value=draft.msg});x.onPartial(({text})=>{if($("msg"))$("msg").value=((draft.msg||"")+" "+text).trim()});x.onState(({state})=>{busy.mic=state==="listening";if(view()==="coach")render()});if(view()==="coach")softRender()}).catch(()=>{})};
if(ACC)ACC.reconnect=connect;
if(ACC)ACC.changed=()=>{softRender();if(form?.acc&&!form.busy&&!dlg.contains(document.activeElement?.closest?.("input")))drawAcc()};
if(ACC)ACC.paid=ok=>toast(ok?"تم الخلاص، يعطيك الصحة! المدرب راهو معاك.":"مازال ما وصلناش تأكيد الخلاص. راهو يتثبت وحدو، يبان من بعد شوية.");
if(hot?.ready)hot.ready(start);else start(hot?.data);
}
