const Anthropic=require("@anthropic-ai/sdk"),PROMPTS=require("../public/prompts.js");
// Dollars per million tokens: input, output, cache read. Writing the cache costs 1.25 x input.
const PRICE={"claude-opus-5-6":[4,20,.2],"claude-sonnet-5-6":[2,10,.1],"claude-haiku-5-5":[.1,.5,.01]};
const usd=(model,u)=>{const[i,o,r]=PRICE[model]||PRICE["claude-opus-5-6"];return((u.input_tokens||0)*i+(u.cache_creation_input_tokens||0)*i*1.25+(u.cache_read_input_tokens||0)*r+(u.output_tokens||0)*o)/1e6};
const fail=code=>Object.assign(Error(code),{code});
module.exports=(model,client=new Anthropic())=>{
 // onCost is told the price of every call, also of those that end badly.
 async function once(p,extra,onText,onCost,signal){
  const stream=client.beta.messages.stream({model,max_tokens:8000,
   // If a safety filter declines, another model answers inside the same call. Haiku has no such fallback.
   ...(model.includes("haiku")?{}:{betas:["server-side-fallback-2026-07-01"],fallbacks:"default"}),
   output_config:{effort:p.chat?"low":"medium",...(p.schema?{format:{type:"json_schema",schema:p.schema}}:{})},
   system:[{type:"text",text:p.rules,cache_control:{type:"ephemeral"}},{type:"text",text:p.about+(p.chat?"\n"+p.text:"")}],
   messages:p.chat||[{role:"user",content:p.text+(extra?"\n\n"+extra:"")}]},{signal});
  if(onText)stream.on("text",onText);
  let m;try{m=await stream.finalMessage()}catch(e){
   if(e instanceof Anthropic.RateLimitError||e?.status===529)throw fail("rate_limited");
   if(e instanceof Anthropic.AuthenticationError)console.error("ANTHROPIC_API_KEY is missing or refused");
   else console.error("ai",e?.status||"",e?.message);throw fail("ai")}
  onCost(usd(model,m.usage));
  if(m.stop_reason!=="end_turn"){console.error("ai stopped:",m.stop_reason);throw fail("ai")}
  const text=m.content.filter(b=>b.type==="text").map(b=>b.text).join("").trim();if(!text)throw fail("ai");
  if(!p.schema)return text;try{return JSON.parse(text)}catch{throw fail("ai")}}
 return async(p,{onText,onCost,signal})=>{if(p.chat)return once(p,"",onText,onCost,signal);
  const flat=x=>typeof x==="string"?x:JSON.stringify(x),a=await once(p,"",null,onCost,signal),w=PROMPTS.wrong(flat(a));if(!w.length)return a;
  try{const b=await once(p,PROMPTS.retryNote(w),null,onCost,signal);return PROMPTS.wrong(flat(b)).length<=w.length?b:a}catch{return a}}};
module.exports.usd=usd;
