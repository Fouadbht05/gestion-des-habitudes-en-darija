// One 40x40 tile per day. lvl: null = not woven yet, 0 = plain, 0..1 = small motif, 1 = full motif.
const MOTIF={
 step:(a,b)=>`<path fill="${a}" d="M16 2h8v5h6v5h5v5h3v6h-3v5h-5v5h-6v5h-8v-5h-6v-5H5v-5H2v-6h3v-5h5V7h6z"/><path fill="${b}" d="M20 10l10 10-10 10-10-10z"/><path fill="${a}" d="M20 15l5 5-5 5-5-5z"/>`,
 star:(a,b)=>`<path fill="${a}" d="M20 1l6 8h9v9l4 2-4 3v8h-9l-6 8-6-8H5v-8l-4-3 4-2V9h9z"/><path fill="${b}" d="M20 9l11 11-11 11L9 20z"/><path fill="${a}" d="M17 17h6v6h-6z"/>`,
 fib:(a,b)=>`<path fill="${a}" d="M20 2l17 17H3zM20 38L3 21h34z"/><path fill="${b}" d="M20 9l7 7H13zM20 31l-7-7h14z"/>`,
 cross:(a,b)=>`<path fill="${a}" d="M14 2h12v12h12v12H26v12H14V26H2V14h12z"/><path fill="${b}" d="M20 8l12 12-12 12L8 20z"/><path fill="${a}" d="M20 14l6 6-6 6-6-6z"/>`,
 comb:(a,b)=>`<path fill="${a}" d="M3 17h34v6H3zM5 4h4v13H5zM13 4h4v13h-4zM23 4h4v13h-4zM31 4h4v13h-4zM5 23h4v13H5zM13 23h4v13h-4zM23 23h4v13h-4zM31 23h4v13h-4z"/><path fill="${b}" d="M20 11l9 9-9 9-9-9z"/>`};
const REGMOTIF={alg:"star",kab:"fib",orn:"cross",tlm:"star",cst:"step",ann:"comb",st:"step",se:"fib",sw:"cross"};
function carpet(cells,region,label){ // cells: [{lvl,day?,now?,sel?}], 7 per row, first cell at the right
 const rows=Math.ceil(cells.length/7),W=332,H=rows*40+52,k=MOTIF[REGMOTIF[region]]||MOTIF.step,cols=["#ffc21f","#fff6e0","#19a3a3"];
 let s="";
 for(let x=10;x<W-6;x+=8)s+=`<path d="M${x} 0v12M${x} ${H+12}v12" stroke="#fff6e0" stroke-width="3"/>`;
 s+=`<g transform="translate(0 12)"><path d="M5 5h${W}v${H}H5z" fill="#2b0a15" opacity=".28"/><path d="M0 0h${W}v${H}H0z" fill="#5e0a22"/>`;
 for(let i=0;i<22;i++){const x=i*15.1;s+=[2,H-14].map(y=>`<path d="M${x} ${y+12}l7.5-12 7.5 12z" fill="${cols[i%3]}"/>`).join("")}
 for(let i=0;i<Math.floor((H-32)/12);i++){const y=17+i*12;s+=`<path d="M4 ${y}l10 6-10 6zM${W-4} ${y}l-10 6 10 6z" fill="${cols[i%3]}"/>`}
 s+=`<path d="M20 20h292v${H-40}H20z" fill="#2b0a15"/>`;
 cells.forEach((c,i)=>{const r=i/7|0,x=266-(i%7)*40,y=26+r*40,a=cols[(r+i%7)%3],b=(r+i%7)%3==2?"#fff6e0":"#0b4a55";
  s+=`<g transform="translate(${x} ${y})"${c.day?` data-day="${c.day}"`:""}><path d="M0 0h40v40H0z" fill="${c.lvl===null?"#2b0a15":"#b0123a"}"/>`;
  if(c.lvl===null)s+=`<path d="M5 0v40M13 0v40M21 0v40M29 0v40M37 0v40" stroke="#fff6e0" stroke-opacity=".35" stroke-width="2"/>`;
  else if(c.lvl<=0)s+=`<path d="M20 17l3 3-3 3-3-3z" fill="#5e0a22"/>`;
  else if(c.lvl<1)s+=`<g transform="translate(9 9) scale(.55)">${k(a,b)}</g>`;
  else s+=k(a,b);
  if(c.sel)s+=`<path d="M1.5 1.5h37v37h-37z" fill="none" stroke="#fff" stroke-width="3"/>`;
  s+=`</g>`});
 return`<svg class="carpet" viewBox="0 0 ${W+6} ${H+26}" role="img" aria-label="${label}">${s}</g></svg>`}
