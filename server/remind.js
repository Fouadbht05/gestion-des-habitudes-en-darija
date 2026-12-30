// Every minute: whose habit is due now, on their own clock, and not done yet?
const local=(t,tz)=>{const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(t).map(x=>[x.type,x.value]));return{day:`${p.year}-${p.month}-${p.day}`,min:+p.hour*60+ +p.minute}};
module.exports=async(db,send,now=Date.now())=>{
 db.run("DELETE FROM sent WHERE day<?",new Date(now-3*864e5).toISOString().slice(0,10));
 const rows=db.all(`SELECT s.endpoint,s.sub,s.tz,s.user,d.k,d.v FROM subs s JOIN docs d ON d.user=s.user AND d.k LIKE 'h\\_%' ESCAPE '\\' AND json_extract(d.v,'$.time')!=''`);
 await Promise.allSettled(rows.map(async x=>{const h=JSON.parse(x.v),m=/^(\d\d):(\d\d)$/.exec(h.time);if(!m||!Array.isArray(h.days))return;
  const l=local(now,x.tz),late=l.min-(+m[1]*60+ +m[2]);if(late<0||late>5||!h.days.includes(new Date(l.day+"T12:00Z").getUTCDay()))return; // five minutes of grace after a restart
  const d=db.get("SELECT v FROM docs WHERE user=? AND k=?",x.user,"d_"+l.day);if(d&&JSON.parse(d.v).done?.[x.k])return;
  if(!db.run("INSERT OR IGNORE INTO sent VALUES(?,?,?)",x.endpoint,x.k,l.day).changes)return;
  try{await send(JSON.parse(x.sub),JSON.stringify({title:String(h.name).slice(0,100),body:String(h.tiny||"").slice(0,200),tag:x.k}))}
  catch(e){if(e.statusCode===404||e.statusCode===410)db.run("DELETE FROM subs WHERE endpoint=?",x.endpoint);else console.error("push",e.statusCode||e.message)}}))};
