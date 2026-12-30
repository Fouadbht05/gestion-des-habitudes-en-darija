const cfg=require("./config"),db=require("./db")(cfg.dir),{ChargilyClient,verifySignature}=require("@chargily/chargily-pay");
if(cfg.url.startsWith("https")&&!cfg.contact)throw Error("CONTACT_EMAIL is needed before going online: the privacy page shows it");
const ai=process.env.ANTHROPIC_API_KEY||process.env.ANTHROPIC_AUTH_TOKEN||process.env.ANTHROPIC_PROFILE?require("./ai")(cfg.model):null;
let pay=null;if(cfg.chargilyKey){const c=new ChargilyClient({api_key:cfg.chargilyKey,mode:cfg.chargilyMode});pay={create:x=>c.createCheckout(x),get:id=>c.getCheckout(id),verify:(b,s)=>{try{return verifySignature(b,s,cfg.chargilyKey)}catch{return false}}}}
let mail=null;if(cfg.smtp){const t=require("nodemailer").createTransport(cfg.smtp);mail=(to,subject,text)=>t.sendMail({from:cfg.from,to,subject,text})}
const push=cfg.vapidPublic&&cfg.vapidPrivate;if(!push)cfg.vapidPublic="";
if(push){const w=require("web-push"),remind=require("./remind");w.setVapidDetails(cfg.contact?"mailto:"+cfg.contact:cfg.url,cfg.vapidPublic,cfg.vapidPrivate);
 let on=false;setInterval(async()=>{if(on)return;on=true;try{await remind(db,(s,m)=>w.sendNotification(s,m,{TTL:1800,timeout:1e4}))}catch(e){console.error("remind",e)}on=false},3e4)}
setInterval(()=>db.run("DELETE FROM sessions WHERE expires<?",Date.now()),36e5);
const s=require("./app")({cfg,db,ai,pay,mail}).listen(cfg.port,()=>{console.log("Awaydi: "+cfg.url);for(const[ok,n]of[[ai,"coach (ANTHROPIC_API_KEY)"],[pay,"payment (CHARGILY_KEY)"],[push,"reminders (VAPID_*)"],[mail,"password emails (SMTP_URL)"]])console.log(ok?"  on   ":"  off  ",n)});
for(const x of["SIGTERM","SIGINT"])process.on(x,()=>{s.close(()=>{db.close();process.exit(0)});setTimeout(()=>process.exit(0),8e3).unref()});
