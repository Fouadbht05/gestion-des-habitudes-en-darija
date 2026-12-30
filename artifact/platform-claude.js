// The prototype inside claude.ai: Claude, storage and files come from the page's own capabilities.
const PLATFORM={account:null,
 async open({user,docs,fail}){if(!window.claude?.use)return null;const[db,u]=await Promise.all([claude.use("db"),claude.use("user")]);if(!db||!u)return null;
  const id=await u.id();if(!id)return null;user(id);const c=db.collection("data/users/"+id);
  c.onSnapshot(s=>{if(s.metadata?.fromCache)return;const seen={};s.docs.forEach(d=>seen[d.id]=d.data());setTimeout(()=>docs(seen))},fail);
  return{set:(k,v)=>c.doc(k).set(v),del:k=>c.doc(k).delete()}},
 async ask(kind,input,{data,today,onText}){const ai=window.claude?.use&&await claude.use("sample").catch(()=>null);if(!ai)throw{code:"not_granted"};
  const p=PROMPTS.make(kind,data,input,today),head=p.rules+"\n"+p.about+"\n"+p.text;
  if(p.chat)return(await ai([{role:"user",content:head},{role:"assistant",content:"مفهوم، راني معاك."},...p.chat],{cache:false,onText:({text})=>onText(text)})).text;
  const run=async q=>p.schema?await ai.json(q,{cache:false}):(await ai(q,{cache:false})).text,flat=x=>typeof x==="string"?x:JSON.stringify(x);
  const a=await run(head),w=PROMPTS.wrong(flat(a));if(!w.length)return a;
  try{const b=await run(head+"\n\n"+PROMPTS.retryNote(w));return PROMPTS.wrong(flat(b)).length<=w.length?b:a}catch{return a}},
 async file(){const d=window.claude?.use&&await claude.use("downloads");return d?(filename,data)=>d.save({filename,data}):null},
 async speech(){return window.claude?.use?claude.use("dictation"):null}};
