const fs=require("node:fs"),path=require("node:path");
const file=path.join(__dirname,"..",".env");
if(fs.existsSync(file))process.loadEnvFile(file);
const e=process.env,clean=s=>(s||"").trim(),num=(k,d)=>{const n=Number(clean(e[k])||d);if(!Number.isFinite(n)||n<0)throw Error(k+" must be a number");return n};
module.exports={url:clean(e.PUBLIC_URL||"http://localhost:3000").replace(/\/$/,""),contact:clean(e.CONTACT_EMAIL),
 model:clean(e.CLAUDE_MODEL)||"claude-opus-5-6",budget:num("AI_DAILY_BUDGET_USD",5),trial:num("TRIAL_ANSWERS",5),quota:num("PREMIUM_ANSWERS",150),
 month:num("PRICE_MONTH",790),year:num("PRICE_YEAR",6900),chargilyKey:clean(e.CHARGILY_KEY),chargilyMode:clean(e.CHARGILY_MODE)==="live"?"live":"test",
 vapidPublic:clean(e.VAPID_PUBLIC),vapidPrivate:clean(e.VAPID_PRIVATE),smtp:clean(e.SMTP_URL),from:clean(e.MAIL_FROM)||clean(e.CONTACT_EMAIL),
 port:num("PORT",3000),dir:path.resolve(clean(e.DATA_DIR)||path.join(__dirname,"..","data")),proxy:num("TRUST_PROXY",0)};
