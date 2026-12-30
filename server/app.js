const express=require("express"),crypto=require("node:crypto"),path=require("node:path"),fs=require("node:fs"),{promisify}=require("node:util");
const PROMPTS=require("../public/prompts.js"),scrypt=promisify(crypto.scrypt);
const DAY=864e5,PUB=path.join(__dirname,"..","public"),KEY=/^(profile|chat|prog|progs|review|[dhns]_[\w-]{1,40})$/,HOST=/(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
const sha=s=>crypto.createHash("sha256").update(s).digest("hex"),same=(a,b)=>a.length===b.length&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
const hash=async p=>{const s=crypto.randomBytes(16).toString("hex");return s+":"+(await scrypt(p,s,64)).toString("hex")},check=async(p,h)=>{const[s,x]=h.split(":");return same((await scrypt(p,s,64)).toString("hex"),x)};
const bad=(code,status=400)=>Object.assign(Error(code),{code,status,mine:true});

module.exports=({cfg,db,ai,pay,mail,now=Date.now})=>{
 const app=express();app.disable("x-powered-by");if(cfg.proxy)app.set("trust proxy",cfg.proxy);
 app.use((q,r,n)=>{r.set({"Content-Security-Policy":"default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;font-src https://fonts.gstatic.com;img-src 'self' data:;connect-src 'self';frame-ancestors 'none';base-uri 'none';form-action 'self'","X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin",...(cfg.url.startsWith("https")?{"Strict-Transport-Security":"max-age=31536000"}:{})});n()});

 /* small in-memory limiter: many people share one address on Algerian mobile networks, so per-address limits are wide */
 const hits=new Map(),slow=(k,max,ms)=>{const t=now(),l=(hits.get(k)||[]).filter(x=>x>t-ms);if(l.length>=max)throw bad("slow",429);l.push(t);hits.set(k,l)};
 setInterval(()=>{for(const[k,l]of hits)if(l.at(-1)<now()-36e5)hits.delete(k)},6e5).unref();

 /* Chargily tells us about payments here: the signature covers the raw body */
 function settle(c){const p=db.get("SELECT * FROM payments WHERE id=?",c.id);if(!p)return false;if(p.status==="paid")return true;
  if(c.status!=="paid"){if(["failed","canceled"].includes(c.status))db.run("UPDATE payments SET status=? WHERE id=?",c.status,c.id);return false}
  if(c.amount!==p.amount||c.currency!=="dzd"){console.error("payment amount differs",c.id);return false}
  db.tx(()=>{if(db.run("UPDATE payments SET status='paid' WHERE id=? AND status!='paid'",c.id).changes)grant(p.user,p.plan==="year"?365:30)});return true}
 function grant(user,days){const u=db.get("SELECT until FROM users WHERE id=?",user);if(!u)return;const live=u.until>now();db.run("UPDATE users SET until=?,premium_from=CASE WHEN ? THEN premium_from ELSE ? END WHERE id=?",Math.max(u.until,now())+days*DAY,live?1:0,now(),user)}
 app.grant=grant;
 app.post("/api/pay/webhook",express.raw({type:()=>true,limit:"200kb"}),(q,r)=>{if(!pay||!Buffer.isBuffer(q.body)||!pay.verify(q.body,q.get("signature")||""))return r.sendStatus(403);
  const e=JSON.parse(q.body);if(e?.data?.id)settle(e.data);r.sendStatus(200)});

 app.use("/api",(q,r,n)=>{r.set("Cache-Control","no-store");
  if(!["GET","HEAD"].includes(q.method)){const o=q.get("origin");if(o&&o!==new URL(cfg.url).origin)throw bad("origin",403);if(q.method!=="DELETE"&&!q.is("application/json"))throw bad("type",415)}n()},express.json({limit:"400kb"}));
 const cookie=q=>/(?:^|; )sid=([\w-]+)/.exec(q.get("cookie")||"")?.[1];
 app.use("/api",(q,r,n)=>{const t=cookie(q);q.user=t?db.get("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?",sha(t),now()):null;n()});
 const need=(q,r,n)=>{if(!q.user)throw bad("login",401);n()};
 const enter=(r,id)=>{const t=crypto.randomBytes(32).toString("base64url");db.run("INSERT INTO sessions VALUES(?,?,?)",sha(t),id,now()+90*DAY);r.cookie("sid",t,{httpOnly:true,sameSite:"lax",secure:cfg.url.startsWith("https"),maxAge:90*DAY,path:"/"})};
 // Free: a few answers once. Subscribed: a fresh allowance every 30 days.
 const left=u=>{const pr=u.until>now();if(!pr)return Math.max(0,cfg.trial-db.get("SELECT count(*) n FROM uses WHERE user=? AND paid=0 AND counted=1",u.id).n);
  const from=u.premium_from+Math.floor((now()-u.premium_from)/(30*DAY))*30*DAY;return Math.max(0,cfg.quota-db.get("SELECT count(*) n FROM uses WHERE user=? AND paid=1 AND counted=1 AND at>=?",u.id,from).n)};
 const me=id=>{const u=db.get("SELECT * FROM users WHERE id=?",id);return u?{id:u.id,email:u.email,premium:u.until>now(),until:u.until,left:left(u)}:null};
 const info={trial:cfg.trial,quota:cfg.quota,month:cfg.month,year:cfg.year,pay:!!pay,push:cfg.vapidPublic,contact:cfg.contact};
 const creds=(b,both=true)=>{const email=String(b?.email||"").trim().toLowerCase(),password=String(b?.password||"");if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>200)throw bad("email");if(both&&(password.length<8||password.length>200))throw bad("short");return{email,password}};

 app.get("/api/me",(q,r)=>r.json({me:q.user&&me(q.user.id),info}));
 app.post("/api/signup",async(q,r)=>{slow("up"+q.ip,30,36e5);const{email,password}=creds(q.body),id=crypto.randomUUID(),h=await hash(password);
  if(db.run("INSERT OR IGNORE INTO users(id,email,pass,created) VALUES(?,?,?,?)",id,email,h,now()).changes===0)throw bad("taken",409);enter(r,id);r.json({me:me(id)})});
 const dummy=hash("x".repeat(12));
 app.post("/api/login",async(q,r)=>{const{email,password}=creds(q.body);slow("in"+q.ip,200,9e5);slow("in"+email,10,9e5);const u=db.get("SELECT * FROM users WHERE email=?",email);
  if(!await check(password,u?u.pass:await dummy)||!u)throw bad("bad",401);enter(r,u.id);r.json({me:me(u.id)})});
 app.post("/api/logout",(q,r)=>{const t=cookie(q);if(t)db.run("DELETE FROM sessions WHERE token=?",sha(t));r.clearCookie("sid",{path:"/"});r.json({})});
 app.post("/api/forgot",async(q,r)=>{if(!mail)throw bad("nomail",503);const{email}=creds(q.body,false);slow("fg"+q.ip,60,36e5);slow("fg"+email,4,36e5);const u=db.get("SELECT id FROM users WHERE email=?",email);
  if(u){const c=String(crypto.randomInt(1e6)).padStart(6,"0");db.run("INSERT OR REPLACE INTO codes VALUES(?,?,?,0)",u.id,sha(u.id+c),now()+15*6e4);mail(email,"عوايدي: الكود "+c,`الكود باش تتبدل كلمة السر: ${c}\nيخدم 15 دقيقة. إذا ما طلبتوش هذا الكود، ما تديرو والو.`).catch(e=>console.error("mail",e.message))}r.json({})});
 app.post("/api/reset",async(q,r)=>{const{email,password}=creds(q.body);slow("rs"+email,10,36e5);const c=db.get("SELECT c.* FROM codes c JOIN users u ON u.id=c.user WHERE u.email=?",email);
  if(!c||c.expires<now()||c.tries>=5)throw bad("code");db.run("UPDATE codes SET tries=tries+1 WHERE user=?",c.user);if(!same(c.code,sha(c.user+String(q.body.code||"").trim())))throw bad("code");
  const h=await hash(password);db.tx(()=>{db.run("DELETE FROM codes WHERE user=?",c.user);db.run("UPDATE users SET pass=? WHERE id=?",h,c.user);db.run("DELETE FROM sessions WHERE user=?",c.user)});enter(r,c.user);r.json({me:me(c.user)})});
 app.post("/api/delete",need,async(q,r)=>{slow("dl"+q.user.id,10,9e5);if(!await check(String(q.body.password||""),q.user.pass))throw bad("bad",403);const id=q.user.id;
  // Costs and payments stay for the accounts, without the person.
  db.tx(()=>{db.run("UPDATE uses SET user=NULL WHERE user=?",id);db.run("UPDATE payments SET user=NULL WHERE user=?",id);db.run("DELETE FROM users WHERE id=?",id)});r.clearCookie("sid",{path:"/"});r.json({})});

 const docs=id=>Object.fromEntries(db.all("SELECT k,v FROM docs WHERE user=?",id).map(x=>[x.k,JSON.parse(x.v)]));
 app.get("/api/docs",need,(q,r)=>r.json({docs:docs(q.user.id)}));
 app.put("/api/docs/:k",need,(q,r)=>{const k=q.params.k,b=q.body,v=JSON.stringify(b);if(!KEY.test(k)||!b||typeof b!=="object"||Array.isArray(b))throw bad("doc");
  if(Buffer.byteLength(v)>(k==="chat"?35e4:2e4))throw bad("big",413);if(!db.get("SELECT 1 FROM docs WHERE user=? AND k=?",q.user.id,k)&&db.get("SELECT count(*) n FROM docs WHERE user=?",q.user.id).n>=8000)throw bad("full",413);
  db.run("INSERT INTO docs VALUES(?,?,?,?) ON CONFLICT(user,k) DO UPDATE SET v=excluded.v,at=excluded.at",q.user.id,k,v,now());r.json({})});
 app.delete("/api/docs/:k",need,(q,r)=>{db.run("DELETE FROM docs WHERE user=? AND k=?",q.user.id,q.params.k);r.json({})});

 const running=new Set();
 app.post("/api/ai/:kind",need,async(q,r)=>{const u=q.user,kind=q.params.kind,i=q.body.input||{},t=String(q.body.today||"");
  if(!ai)throw bad("ai",503);if(!PROMPTS.kinds.includes(kind)||!/^\d{4}-\d\d-\d\d$/.test(t)||Math.abs(Date.parse(t)-now())>2*DAY)throw bad("bad");
  if(running.has(u.id))throw bad("rate_limited",429);if(!left(u))throw bad("quota",402);
  const midnight=Math.floor(now()/DAY)*DAY;if(db.get("SELECT total(usd) n FROM uses WHERE at>=?",midnight).n>=cfg.budget){console.error("daily AI budget reached");throw bad("budget",503)}
  const data=docs(u.id);let p;try{for(const k of["goal","event"])if(i[k]!=null)i[k]=String(i[k]).slice(0,1500);p=PROMPTS.make(kind,data,i,t)}catch{throw bad("bad")}
  if(p.chat&&p.chat.at(-1)?.role!=="user"||(p.rules+p.about+p.text+JSON.stringify(p.chat||"")).length>7e4)throw bad("bad");
  running.add(u.id);
  // Counted before the answer, given back only if we fail: closing the page does not make it free.
  const id=db.run("INSERT INTO uses(user,kind,at,paid) VALUES(?,?,?,?)",u.id,kind,now(),u.until>now()?1:0).lastInsertRowid,ctl=new AbortController();let gone=false;r.on("close",()=>{if(!r.writableEnded){gone=true;ctl.abort()}});
  r.set({"Content-Type":"application/x-ndjson; charset=utf-8","X-Accel-Buffering":"no"});r.flushHeaders();const say=x=>{if(!gone)r.write(JSON.stringify(x)+"\n")};
  try{const done=await ai(p,{signal:ctl.signal,onText:d=>say({d}),onCost:c=>db.run("UPDATE uses SET usd=usd+? WHERE id=?",c,id)});say({done,left:left(db.get("SELECT * FROM users WHERE id=?",u.id)||u)})}
  catch(e){if(!gone)db.run("UPDATE uses SET counted=0 WHERE id=?",id);if(!e.code)console.error(e);say({error:e.code==="rate_limited"?e.code:"ai"})}
  finally{running.delete(u.id);r.end()}});

 app.post("/api/pay",need,async(q,r)=>{if(!pay)throw bad("pay",503);const plan=q.body.plan==="year"?"year":"month",amount=cfg[plan];slow("py"+q.user.id,10,36e5);
  let c;try{c=await pay.create({amount,currency:"dzd",locale:"ar",description:plan==="year"?"عوايدي، عام":"عوايدي، 30 يوم",success_url:cfg.url+"/?paid=1",failure_url:cfg.url+"/",webhook_endpoint:cfg.url+"/api/pay/webhook",metadata:{user:q.user.id,plan}})}catch(e){console.error("chargily",e.message);throw bad("pay",502)}
  if(!c?.id||!String(c.checkout_url).startsWith("https://"))throw bad("pay",502);db.run("INSERT INTO payments VALUES(?,?,?,?,?,?)",c.id,q.user.id,plan,amount,"pending",now());r.json({url:c.checkout_url})});
 // Back from the payment page: ask Chargily ourselves in case its message is late.
 app.post("/api/pay/check",need,async(q,r)=>{slow("pc"+q.user.id,60,36e5);const p=db.get("SELECT * FROM payments WHERE user=? ORDER BY at DESC,rowid DESC LIMIT 1",q.user.id);if(!p)return r.json({paid:false});
  let ok=p.status==="paid";if(!ok&&pay)try{ok=settle(await pay.get(p.id))}catch(e){console.error("chargily",e.message)}r.json({paid:ok})});

 app.post("/api/push",need,(q,r)=>{const s=q.body.sub;let tz="Africa/Algiers",u;try{new Intl.DateTimeFormat("en",{timeZone:q.body.tz});tz=q.body.tz||tz}catch{}
  // Only the browsers' own push services, or the server could be made to call any address.
  try{u=new URL(s.endpoint)}catch{throw bad("bad")}if(u.protocol!=="https:"||!HOST.test(u.hostname)||!s.keys?.p256dh||!s.keys?.auth)throw bad("bad");
  db.run("INSERT OR REPLACE INTO subs VALUES(?,?,?,?)",s.endpoint,q.user.id,JSON.stringify({endpoint:s.endpoint,keys:{p256dh:String(s.keys.p256dh),auth:String(s.keys.auth)}}),tz);r.json({})});
 app.delete("/api/push",need,(q,r)=>{db.run("DELETE FROM subs WHERE endpoint=? AND user=?",String(q.body?.endpoint||""),q.user.id);r.json({})});

 app.use("/api",()=>{throw bad("none",404)});
 app.get("/healthz",(q,r)=>r.send("ok"));
 app.get("/privacy",(q,r)=>r.type("html").send(fs.readFileSync(path.join(PUB,"privacy.html"),"utf8").replace("{{CONTACT}}",cfg.contact.replace(/[<>&"]/g,""))));
 app.use(express.static(PUB,{setHeaders:(r,f)=>{r.set("Cache-Control",f.endsWith(".png")?"public, max-age=604800":"no-cache")}}));
 app.use((e,q,r,n)=>{if(!e.mine&&!(e.status<500))console.error(e);if(r.headersSent)return r.end();r.status(e.status||500).json({error:e.mine?e.code:e.status===413?"big":"server"})});
 return app};
