import {db,collection,doc,getDocs,query,where,writeBatch,serverTimestamp} from './fb.js';
let U,c,busy=[],msg='',done=null,wa='',tab='bk',mine=[];
const act=()=>CFG.barbers.filter(b=>b.on);
const B=()=>act().find(b=>b.id==c.b)||act()[0];
const svs=()=>{const b=B();return CFG.services.filter(s=>!b||!b.sv||b.sv.includes(s.id))};
const sel=()=>svs().filter(s=>c.s.includes(s.id));
const can=b=>atOf(b.day,b.t)-Date.now()>60*60000;
const showAll=a=>a.every(s=>s.sh);
const bidOf=b=>b.bid??b.bi;
async function loadBusy(){try{const r=await getDocs(query(collection(db,'slots'),where('day','==',c.dt)));busy=r.docs.map(d=>d.data())}catch(e){busy=[]}vc()}
async function loadMine(){try{const r=await getDocs(query(collection(db,'bookings'),where('uid','==',U.uid)));mine=r.docs.map(d=>({id:d.id,...d.data()})).filter(b=>b.day>=today&&(b.status=='booked'||b.status=='done')).sort((a,b)=>a.day.localeCompare(b.day)||a.t-b.t)}catch(e){mine=[]}}
function firstOpen(b){for(let i=0;i<CFG.maxDays;i++){const d=new Date();d.setDate(d.getDate()+i);const v=ymd(d);if(openRange(b,v))return v}return today}
function pick(k,v){c[k]=v;c.t=null;msg='';if(k=='b'){c.dt=firstOpen(act().find(x=>x.id==v));c.s=sel().map(s=>s.id)}k=='dt'||k=='b'?loadBusy():vc()}
function tg(id){const k=c.s.indexOf(id);k<0?c.s.push(id):c.s.splice(k,1);c.t=null;msg='';vc()}
async function stab(t){tab=t;if(t=='my')await loadMine();vc()}
const bar=()=>`<div class="seg" style="margin-top:6px"><button class="${tab=='bk'?'on':''}" onclick="stab('bk')">احجز</button><button class="${tab=='my'?'on':''}" onclick="stab('my')">حجوزاتي</button></div>`;
function vm(){
  app.innerHTML=bar()+'<h2>حجوزاتي القادمة</h2>'+(mine.length?mine.map(b=>`<div class="card split"><div><b>${b.day==today?'النهارده':b.day} · ${tf(b.t)}</b><div class="mute">${esc(b.services)}${act().length>1?' · '+esc(b.barber):''}</div></div>${b.status=='done'?'<span class="tag">تم</span>':can(b)?`<button class="btn s l" onclick="cancelMine('${b.id}')">إلغاء الحجز</button>`:'<span class="mute">الإلغاء اتقفل (باقي أقل من ساعة)</span>'}</div>`).join(''):'<div class="empty">مفيش حجوزات قادمة.</div>');
}
async function cancelMine(id){
  const b=mine.find(x=>x.id==id);
  try{const w=writeBatch(db);w.update(doc(db,'bookings',id),{status:'cancelled'});covers(b.t,b.d).forEach(t=>w.delete(doc(db,'slots',sid(b.day,bidOf(b),t))));await w.commit();
    notify(`إلغاء حجز: ${b.name} | ${b.services} | ${b.day} الساعة ${tf(b.t)} | ${b.phone}`);await loadMine()}
  catch(e){alert('معرفناش نلغي الحجز، جرّب تاني.')}
  vm();
}
function vc(){
  if(tab=='my')return vm();
  if(done){app.innerHTML=bar()+`<h2>تم الحجز ✅</h2><div class="ok">${esc(done)}</div>${wa?`<a class="btn" style="display:block;text-align:center;text-decoration:none;margin-bottom:10px;background:var(--ok)" href="${wa}" target="_blank" rel="noopener">ابعت تأكيد للمحل على واتساب</a>`:''}<button class="btn" onclick="done=null;vc()">احجز ميعاد تاني</button>`;return}
  if(!act().length||!CFG.services.length){app.innerHTML=bar()+'<div class="empty">الحجز مش متاح دلوقتي. جرّب بعدين.</div>';return}
  const S=sel(),d0=sd(S)||30,b=B(),n=new Date(),nm=n.getHours()*60+n.getMinutes();
  let days='';for(let i=0;i<CFG.maxDays;i++){const d=new Date();d.setDate(d.getDate()+i);const v=ymd(d);
    days+=`<button class="chip ${c.dt==v?'on':''}" ${openRange(b,v)?'':'disabled'} onclick="pick('dt','${v}')">${i==0?'النهارده':i==1?'بكرة':d.toLocaleDateString('ar-EG',{weekday:'long'})}<small>${d.toLocaleDateString('ar-EG',{day:'numeric',month:'short'})}</small></button>`}
  const sl=slotsFor(b,c.dt,d0,busy,nm);
  const cl=CFG.closures.find(x=>x.day==c.dt&&(x.b=='all'||x.b==b.id)&&x.msg);
  app.innerHTML=bar()+`${act().length>1?`<h2>اختار الحلاق</h2><div class="row">${act().map(x=>`<button class="chip ${b.id==x.id?'on':''}" onclick="pick('b','${x.id}')">${esc(x.name)}</button>`).join('')}</div>`:''}<h2>اختار الخدمة (تقدر تختار أكتر من واحدة)</h2><div class="row">${svs().map(s=>`<button class="chip ${c.s.includes(s.id)?'on':''}" onclick="tg('${s.id}')">${esc(s.n)}<small>${s.sh?s.p+' ج · ':''}${s.d} دقيقة</small></button>`).join('')}</div>
  <div class="mute" style="margin-top:8px">${S.length?'الإجمالي: '+(showAll(S)?sp(S)+' ج · ':'')+sd(S)+' دقيقة':'اختار خدمة واحدة على الأقل'}</div>
  <h2>اليوم</h2><div class="row">${days}</div>
  ${cl?`<div class="err">${esc(cl.msg)}</div>`:''}
  <h2>الميعاد</h2>${sl.length?`<div class="slots">${sl.map(x=>`<button class="chip ${c.t===x.t?'on':''}" ${x.off?'disabled':''} onclick="c.t=${x.t};msg='';vc()">${tf(x.t)}</button>`).join('')}</div>`:'<div class="empty">إجازة في اليوم ده، اختار يوم تاني.</div>'}
  <h2>بياناتك</h2><input placeholder="الاسم" value="${esc(c.name)}" oninput="c.name=this.value">
  <input placeholder="رقم الموبايل (01xxxxxxxxx)" inputmode="numeric" value="${esc(c.ph)}" oninput="c.ph=this.value">
  <div class="mute" style="margin:6px 0">تقدر تلغي لحد ساعة قبل الميعاد. ولو اتأخرت ${CFG.lateMin||10} دقايق ممكن الميعاد يتحول لحد تاني.</div><div class="err">${msg}</div><button class="btn" onclick="book()">أكد الحجز</button>`;
}
async function book(){
  const S=sel(),d0=sd(S),b=B();
  if(!S.length)msg='اختار خدمة واحدة على الأقل.';
  else if(c.t===null)msg='اختار ميعاد من المواعيد المتاحة.';
  else if(!c.name.trim())msg='اكتب اسمك.';
  else if(!/^01\d{9}$/.test(c.ph.trim()))msg='رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 01.';
  else{
    try{
      const w=writeBatch(db);
      w.set(doc(collection(db,'bookings')),{day:c.dt,t:c.t,d:d0,bid:b.id,barber:b.name,services:sn(S),price:sp(S),name:c.name.trim(),phone:c.ph.trim(),status:'booked',uid:U.uid,at:atOf(c.dt,c.t),createdAt:serverTimestamp()});
      covers(c.t,d0).forEach(x=>w.set(doc(db,'slots',sid(c.dt,b.id,x)),{day:c.dt,bid:b.id,t:x,uid:U.uid}));
      await w.commit();
      try{localStorage.setItem('ph',c.ph.trim())}catch(e){}
      const when=`${c.dt==today?'النهارده':'يوم '+c.dt} الساعة ${tf(c.t)}`;
      done=`${sn(S)}${showAll(S)?' ('+sp(S)+' ج)':''} ${when}${act().length>1?' مع '+b.name:''}.`;
      const info=`حجز جديد: ${c.name.trim()} | ${sn(S)} | ${when}${act().length>1?' | '+b.name:''} | ${c.ph.trim()}`;
      wa=SHOP.ownerWa?'https://wa.me/'+SHOP.ownerWa+'?text='+encodeURIComponent(info):'';
      notify(info);
      Object.assign(c,{s:[],t:null});msg='';
    }catch(e){msg='الميعاد ده اتحجز لسه، أو في مشكلة في الاتصال. اختار ميعاد تاني.';c.t=null;loadBusy();return}
  }
  vc();
}
Object.defineProperty(window,'done',{get:()=>done,set:v=>{done=v}});
Object.defineProperty(window,'msg',{get:()=>msg,set:v=>{msg=v}});
Object.assign(window,{pick,tg,book,vc,stab,cancelMine});
export function start(u){
  U=u;let ph='';try{ph=localStorage.getItem('ph')||''}catch(e){}
  const f=act()[0];
  c={s:[],b:f?f.id:'',dt:f?firstOpen(f):today,t:null,name:u.displayName||'',ph};window.c=c;
  loadBusy();
}
