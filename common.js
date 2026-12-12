const PM=['كاش','فيزا','محفظة'];
const $=id=>document.getElementById(id);
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=ymd(new Date());
const tf=m=>{const h=Math.floor(m/60)%24;return((h+11)%12+1)+':'+String(m%60).padStart(2,'0')+(h<12?' ص':' م')};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sn=a=>a.map(s=>s.n).join('، '),sp=a=>a.reduce((t,s)=>t+(+s.p||0),0),sd=a=>a.reduce((t,s)=>t+s.d,0);
const sid=(day,bid,t)=>day+'_'+bid+'_'+t;
const covers=(t,d)=>{const a=[];for(let x=t;x<t+d;x+=30)a.push(x);return a};
const atOf=(day,t)=>{const [Y,M,D]=day.split('-').map(Number);return new Date(Y,M-1,D,Math.floor(t/60),t%60)};
const clone=x=>JSON.parse(JSON.stringify(x));
/* ---- الإعدادات (بتتحمّل من Firestore، وده الافتراضي لو لسه متحفظتش) ---- */
let CFG=null;
const defHrs=()=>Array.from({length:7},()=>({on:true,o:SHOP.open*60,c:SHOP.close*60}));
const DEF=()=>({services:SV.map((s,i)=>({id:'s'+(i+1),n:s.n,p:s.p,d:s.d,sh:true})),barbers:BR.map((n,i)=>({id:'b'+(i+1),name:n,on:true,hrs:defHrs(),off:[]})),closures:[],maxDays:7,lateMin:10});
function setCfg(d){CFG=Object.assign(DEF(),d||{});CFG.barbers.forEach(b=>{b.hrs=b.hrs||defHrs();b.off=b.off||[]});CFG.closures=(CFG.closures||[]).filter(x=>x.day>=today)}
/* ---- المواعيد المتاحة ---- */
const dow=day=>new Date(day+'T12:00:00').getDay();
const openRange=(b,day)=>{const h=b.hrs[dow(day)];return h&&h.on&&!b.off.includes(day)?[h.o,h.c]:null};
const closedAt=(b,day,t,d)=>CFG.closures.some(x=>x.day==day&&(x.b=='all'||x.b==b.id)&&t<x.to&&x.from<t+d);
function slotsFor(b,day,d,busy,nowMin){
  const r=openRange(b,day),out=[];if(!r)return out;
  for(let t=r[0];t+d<=r[1];t+=30)out.push({t,off:closedAt(b,day,t,d)||covers(t,d).some(x=>busy.some(s=>s.bid==b.id&&s.t==x))||(day==today&&t<=nowMin)});
  return out;
}
function notify(txt){
  if(SHOP.tgToken&&SHOP.tgChat)fetch('https://api.telegram.org/bot'+SHOP.tgToken+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:SHOP.tgChat,text:txt})}).catch(()=>{});
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
