// Everything the AI is told. Used by the page inside claude.ai and by the server: one place to improve the coach.
const PROMPTS=(()=>{
const node=typeof module!=="undefined",D=node?require("./dialects.js"):{DIALECTS,localize},C=node?require("./content.js"):{TR,NOTDZ};
const RULES_ALL=`أنت «عوايدي»، مرافق جزائري يعاون الناس يبدلو عوايدهم وتصرفاتهم خطوة بخطوة.
اللغة: جاوب ديما بالدارجة الجزائرية بحروف عربية، بسيطة وقصيرة كيما يهدرو الناس في الدار ومع الصحاب.
- استعمل: راك/راني، ماشي، غير، برك، بصح، باش، كيما، لي (ماشي الذي)، هذا/هذي، ما ...ش، حاجة، شوية، خطرة، بلاصة، نخمم، نسقسي، نوض، روطار، ساهل، صعيب.
- ممنوع الفصحى (سوف، يجب، لكن، الآن، ماذا، جدا، هذه، الذي، يمكنك) والمغربية (دابا، ديال، واخا، زوين) والمصرية والشامية.
- الكلمات الفرنسية لي يستعملوهم الجزائريين مسموحة بحروف عربية (تيليفون، طونوبيل، ستراس، نورمال).
المستعمل يقدر يكتب بالعربية، بالفرنسية ولا بالعربيزي (3, 7, 9): افهمو وجاوب بالدارجة.
الواقع الجزائري: احسب بالدينار، راعي الدار المعمرة، الخدمة، الطرانسبور، القهوة، العايلة، ورمضان. ما تقترحش حوايج غالية ولا ما كاينش في الجزائر.
الطريقة: عادة صغيرة بزاف في الأول، مربوطة بحاجة ديجا كاينة في نهارو، خطة للنهار الصعيب، بلا لوم وبلا مواعظ. اقتراح واحد واضح خير من عشرة. احترم الدين والعايلة بلا ما تفتي وبلا ما تفرض.
الحدود: ما تشخصش مرض وما توصيش بدوا. إذا كاين إدمان، دير خطوات آمنة ووجهو لطبيب، وما تنصحش بحبس مفاجئ للكحول ولا الأدوية. إذا كاين خطر على حياتو ولا عنف، خلي العوايد على جنب، كلمو بحنان، وقولو يعيط للحماية المدنية 14 ولا 1021، ولا البوليس 1548 إذا واحد يهدد فيه، ويهدر مع واحد يثق فيه ضرك.`;
const at=s=>{const[y,m,d]=s.split("-");return new Date(+y,m-1,+d,12)},pad=n=>String(n).padStart(2,"0"),add=(s,n)=>{const d=at(s);d.setDate(d.getDate()+n);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const DOW=["الأحد","الاثنين","الثلاثا","الأربعا","الخميس","الجمعة","السبت"];
const day=(data,d)=>data["d_"+d]||{done:{}},due=(h,d)=>h.created<=d&&h.days.includes(at(d).getDay());
const habits=data=>Object.entries(data).filter(([,x])=>x.t==="habit").map(([k,x])=>({...x,k})).sort((a,b)=>a.at-b.at);
function person(data){const p=data.profile,f=p.sex==="f",d=D.DIALECTS[p.dialect]||D.DIALECTS.alg,loc=s=>D.localize(s,p.dialect);
 return `اللهجة: ${d.note}
الولاية: ${p.wilaya}. خاطب ${f?"المستعملة بصيغة المؤنث في كل الأفعال":"المستعمل بصيغة المذكر"}${p.name?"، الاسم: "+p.name:""}.
مثال على النبرة: «${loc(f?"ما عليهش، نهار فات ماشي مشكل. غدوة ابداي غير بخمس دقايق، ومبعد نشوفو.":"ما عليهش، نهار فات ماشي مشكل. غدوة ابدا غير بخمس دقايق، ومبعد نشوفو.")}»
${p.words?"كلمات صححها المستعمل، عندها الأولوية على اللهجة فوق:\n"+p.words+"\n":""}`}
function context(data,t){const hs=habits(data),pr=data.prog,ss=Object.values(data).filter(x=>x.t==="sos");
 const line=h=>{let cur=0,n=0,ok=0;for(let d=h.created>add(t,-400)?h.created:add(t,-400);d<=t;d=add(d,1)){if(!due(h,d))continue;const y=!!day(data,d).done?.[h.k];if(d===t&&!y)continue;cur=y?cur+1:0;if(d>=add(t,-29)){n++;ok+=y}}
  return `- ${h.name} (${h.kind==="quit"?"يحبسها":"يبنيها"})؛ أصغر خطوة: ${h.tiny||"؟"}؛ وقتاش: ${h.when||"؟"}؛ ورا بعض: ${cur}؛ آخر 30 يوم: ${ok}/${n}؛ اليوم: ${day(data,t).done?.[h.k]?"دارها":"مازال"}`};
 return "اليوم: "+DOW[at(t).getDay()]+" "+t+".\nالعوايد:\n"+(hs.map(line).join("\n")||"مازال ما زاد حتى عادة")
  +(pr?`\nالبرنامج: ${pr.name}، السمانة ${pr.week}، كمل ${pr.done.length} من 7.`:"")
  +(ss.length?`\nطلب عون في لحظة صعيبة ${ss.length} مرات، وتخطاها ${ss.filter(x=>x.ok).length}.`:"")
  +"\nالمورال في الأيام الأخيرة (1 تعبان، 5 فرحان):\n"+(Array.from({length:14},(_,i)=>add(t,-i)).filter(d=>day(data,d).mood).map(d=>`${d}: ${day(data,d).mood}${day(data,d).note?" / "+day(data,d).note:""}`).join("\n")||"ما كاين والو")+"\n"}
const S={type:"string"},obj=p=>({type:"object",additionalProperties:false,required:Object.keys(p),properties:p}),A={type:"array",items:S};
const TASKS="كل مهمة: جملة وحدة بصيغة المتكلم (نـ)، تتدار في نهار واحد، واقعية في الجزائر، بلا مصروف كبير، وتزيد شوية بشوية. المهمة 7 مراجعة واختيار واش نكملو بيه.";
const K={
 plan:(d,i)=>({text:`المستعمل قال على حاجة يحب يبدلها:\n«${i.goal}»\nوجد خطة عادة وحدة. رجع JSON فقط بهذا الشكل، والقيم كلها بالدارجة، بصيغة المتكلم (نـ)، وقصيرة (أقل من 15 كلمة):
{"name":"اسم العادة، 2 حتى 5 كلمات، بصيغة نـ","kind":"build ولا quit","tiny":"أصغر خطوة، أقل من دقيقتين","when":"من بعد واش نديرها","why":"علاش مهمة، من كلامو هو","obstacle":"أكبر حاجة تقدر تحبسني","rescue":"واش ندير في نهار صعيب","steps":["السمانة 1","السمانة 2","السمانة 3","السمانة 4"]}`,
  schema:obj({name:S,kind:{type:"string",enum:["build","quit"]},tiny:S,when:S,why:S,obstacle:S,rescue:S,steps:A})}),
 reframe:(d,i)=>{const tr=C.TR.find(x=>x[0]===d.profile.trait);return{text:(tr?`راه يخدم على: ${tr[1]}.\n`:"")+`موقف حكاه:\n«${i.event}»\nعاونو يشوفو بعين أخرى، بلا لوم. إذا الموقف فيه عنف ولا خطر عليه، ما تطلبش منو يصبر ولا يبدل نظرتو: ركز على الأمان والمساعدة. رجع JSON فقط، كل قيمة جملة ولا جملتين بالدارجة:
{"see":"واش فهمت من شعورو","thought":"الفكرة لي سبقت ردة الفعل","other":"نظرة أخرى واقعية","say":"جملة قصيرة يقولها لروحو، بصيغة المتكلم","act":"خطوة صغيرة يديرها، بصيغة المتكلم"}`,schema:obj({see:S,thought:S,other:S,say:S,act:S})}},
 review:(d,i,t)=>({text:"هذي السمانة:\n"+Array.from({length:7},(_,n)=>add(t,n-6)).map(x=>DOW[at(x).getDay()]+": "+(habits(d).filter(h=>due(h,x)).map(h=>h.name+(day(d,x).done?.[h.k]?" ✓":" ✗")).join("، ")||"والو")).join("\n")+"\nاكتب حصيلة قصيرة في ثلاث فقرات صغار: واش مشى مليح بالأرقام، واش وقف وعلاش يقدر يكون، وتبديل واحد برك للسمانة الجاية. بلا نجوم وبلا عناوين. ما تخترعش معلومات ما كاينش فوق."}),
 prog:(d,i)=>({text:`المستعمل يحب: «${i.goal}»\nوجد برنامج تاع 7 مهمات. ${TASKS}\nرجع JSON فقط: {"name":"اسم البرنامج، 2 حتى 5 كلمات","days":["…7 مهمات…"]}`,schema:obj({name:S,days:A})}),
 next:d=>{const p=d.prog;return{text:`كمل السمانة ${p.week} من برنامج «${p.name}». المهمات كانت:\n${p.days.join("\n")}\n${p.easy?.length?"هذو كانو صعاب عليه:\n"+p.easy.join("\n"):"ما قال على حتى وحدة صعيبة."}\nوجد 7 مهمات جدد للسمانة الجاية، تكمل على القديم وما تعاودوش، وأخف في الحوايج الصعاب. ${TASKS}\nرجع JSON فقط: {"days":["…7 مهمات…"]}`,schema:obj({days:A})}},
 easier:d=>({text:`مهمة اليوم: «${d.prog.days[d.prog.done.length]}». المستعمل قال صعيبة عليه. أعطي نسخة أسهل بزاف، تتدار في أقل من خمس دقايق، جملة وحدة بصيغة المتكلم. رجع JSON فقط: {"task":"…"}`,schema:obj({task:S})}),
 shrink:(d,i)=>{const h=d[i.k];return{text:`العادة «${h.name}» راهي توقف. أصغر خطوة كانت: «${h.tiny||h.name}»، وقتها: «${h.when||"؟"}»${h.obstacle?`، والعائق: «${h.obstacle}»`:""}. اقترح خطوة أصغر بالنص على الأقل ووقت أسهل. رجع JSON فقط، بصيغة المتكلم: {"tiny":"…","when":"…"}`,schema:obj({tiny:S,when:S})}},
 chat:d=>{const h=(d.chat?.msgs||[]).slice(-16);while(h.length&&h[0].role!=="user")h.shift();return{chat:h.map(m=>({role:m.role==="assistant"?"assistant":"user",content:String(m.content).slice(0,4000)})),text:"جاوب في 2 حتى 6 جمل قصار، بلا نجوم وبلا عناوين. سؤال واحد على الأكثر في الجواب."}}};
const kinds=Object.keys(K);
// {rules, about, text, schema?, chat?}: rules never change, about is this person and their numbers.
function make(kind,data,input,today){const r=K[kind](data,input||{},today);return{rules:RULES_ALL,about:person(data)+"\n"+context(data,today),...r}}
const wrong=s=>[...new Set([...s.matchAll(C.NOTDZ)].map(m=>m[2]))];
const retryNote=w=>`انتبه: في محاولة فاتت خرجو كلمات ماشي جزائرية: ${w.join("، ")}. ما تستعملهمش، اكتب كلش بالدارجة الجزائرية.`;
return{make,wrong,retryNote,kinds}})();
if(typeof module!=="undefined")module.exports=PROMPTS;
