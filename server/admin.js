const[,,cmd,a,b]=process.argv;
if(cmd==="keys"){const k=require("web-push").generateVAPIDKeys();console.log("VAPID_PUBLIC="+k.publicKey+"\nVAPID_PRIVATE="+k.privateKey);process.exit()}
const cfg=require("./config"),db=require("./db")(cfg.dir),now=Date.now(),D=864e5,one=(s,...x)=>db.get(s,...x).n;
if(cmd==="grant"){ // someone paid by CCP or BaridiMob, or is a tester
 const u=db.get("SELECT id FROM users WHERE email=?",String(a).toLowerCase()),n=Number(b);if(!u||!(n>0)){console.error("usage: npm run admin grant email days");process.exit(1)}
 require("./app")({cfg,db}).grant(u.id,n);console.log("subscribed until",new Date(db.get("SELECT until FROM users WHERE id=?",u.id).until).toLocaleDateString("fr-FR"))}
else if(cmd==="stats"){
 console.log({accounts:one("SELECT count(*) n FROM users"),active7days:one("SELECT count(DISTINCT user) n FROM docs WHERE at>?",now-7*D),subscribed:one("SELECT count(*) n FROM users WHERE until>?",now),paidDinars30days:one("SELECT total(amount) n FROM payments WHERE status='paid' AND at>?",now-30*D),aiDollars30days:+one("SELECT total(usd) n FROM uses WHERE at>?",now-30*D).toFixed(2)});
 console.log("Coach use, 30 days");console.table(db.all("SELECT kind,count(*) answers,count(DISTINCT user) people,round(avg(usd),4) dollarsEach FROM uses WHERE at>? AND counted=1 GROUP BY kind ORDER BY answers DESC",now-30*D).map(x=>({...x})));
 console.log("People who have");console.table(db.all("SELECT CASE WHEN k LIKE 'h_%' THEN 'habits' WHEN k LIKE 's_%' THEN 'help now' WHEN k LIKE 'n_%' THEN 'situations' WHEN k='prog' THEN 'a program' ELSE k END feature,count(DISTINCT user) people FROM docs WHERE k NOT LIKE 'd_%' AND k!='profile' GROUP BY 1 ORDER BY 2 DESC").map(x=>({...x})))}
else if(cmd==="words")for(const x of db.all("SELECT json_extract(v,'$.wilaya') w,json_extract(v,'$.dialect') d,json_extract(v,'$.words') t FROM docs WHERE k='profile' AND trim(coalesce(json_extract(v,'$.words'),''))!='' ORDER BY d,w"))console.log(`\n[${x.d}] ${x.w}\n${x.t}`);
else console.log("npm run admin keys | grant email days | stats | words");
