// The independent version: everything goes through our own server.
const PLATFORM=(()=>{
const api=async(path,body,method)=>{let r;try{r=await fetch("/api/"+path,{method:method||(body?"POST":"GET"),headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined})}catch{throw{code:"offline"}}
 const j=await r.json().catch(()=>({}));if(!r.ok)throw{code:j.error||"server"};return j};
const acc={me:null,info:{},changed:null,paid:null,pushOn:false,
 async refresh(){const r=await api("me");acc.me=r.me;acc.info=r.info;acc.changed?.();return r.me},
 async post(p,b){const r=await api(p,b);if("me"in r){acc.me=r.me;acc.changed?.()}return r},
 async pushOnNow(){if(!("serviceWorker"in navigator)||!("PushManager"in window)||!acc.info.push)throw{code:"unsupported"};
  if(await Notification.requestPermission()!=="granted")throw{code:"denied"};const g=await navigator.serviceWorker.ready;
  const key=Uint8Array.from(atob(acc.info.push.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
  const s=await g.pushManager.getSubscription()||await g.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  await api("push",{sub:s.toJSON(),tz:Intl.DateTimeFormat().resolvedOptions().timeZone});acc.pushOn=true},
 async pushOff(){const s=await(await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();if(s){await api("push",{endpoint:s.endpoint},"DELETE");await s.unsubscribe()}acc.pushOn=false}};
if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").then(async()=>{acc.pushOn=!!await(await navigator.serviceWorker.ready).pushManager?.getSubscription()}).catch(()=>{});
addEventListener("online",()=>acc.me?acc.pull?.():acc.reconnect?.());
return{account:acc,
 async open({user,docs}){const me=await acc.refresh();if(!me)return null;user(me.id);
  if(new URLSearchParams(location.search).has("paid")){history.replaceState(null,"",location.pathname+location.hash);(async()=>{for(let i=0;i<8;i++){const r=await api("pay/check",{}).catch(()=>null);if(r?.paid){await acc.refresh();return acc.paid?.(true)}await new Promise(r=>setTimeout(r,2500))}acc.paid?.(false)})()}
  let seq=0;const pull=async()=>{const n=seq,r=await api("docs");if(n!==seq)return pull();docs(r.docs)}; // a save during the read would be undone by its answer
  acc.pull=()=>pull().catch(()=>{});setTimeout(()=>pull().catch(()=>{}));
  if(!acc.watch){acc.watch=true;document.addEventListener("visibilitychange",()=>{if(!document.hidden&&acc.me)pull().catch(()=>{})});}
  const w=async p=>{seq++;try{return await p()}finally{seq++}};return{set:(k,v)=>w(()=>api("docs/"+k,v,"PUT")),del:k=>w(()=>api("docs/"+k,undefined,"DELETE"))}},
 async ask(kind,input,{today,onText}){if(!acc.me)throw{code:navigator.onLine?"login":"offline"};let r;
  try{r=await fetch("/api/ai/"+kind,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({input,today})})}catch{throw{code:"offline"}}
  if(!r.ok)throw{code:(await r.json().catch(()=>({}))).error||"server"};
  // One JSON object per line: {d:"piece"} while it writes, then {done:answer,left:n} or {error:code}.
  const rd=r.body.getReader(),dec=new TextDecoder();let buf="",text="",out;
  for(;;){const{done,value}=await rd.read();if(value)buf+=dec.decode(value,{stream:true});const l=buf.split("\n");buf=l.pop();
   for(const x of l){if(!x)continue;const m=JSON.parse(x);if(m.d){text+=m.d;onText?.(text)}if(m.error)throw{code:m.error};if("done"in m){out=m.done;if(acc.me)acc.me.left=m.left}}if(done)break}
  if(out===undefined)throw{code:"offline"};return out},
 async file(){return async(name,data)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type:name.endsWith("ics")?"text/calendar":"application/json"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}},
 async speech(){const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return null;const r=new R();r.lang="ar-DZ";r.interimResults=true;r.continuous=true;const h={};
  r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)(e.results[i].isFinal?h.f:h.p)?.({text:e.results[i][0].transcript})};r.onstart=()=>h.s?.({state:"listening"});r.onend=()=>h.s?.({state:"idle"});
  return{start:async()=>r.start(),stop:()=>r.stop(),onFinal:f=>h.f=f,onPartial:f=>h.p=f,onState:f=>h.s=f}}}})();
