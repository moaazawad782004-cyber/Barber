import {db,collection,doc,addDoc,setDoc,getDocs,query,where,orderBy,limit,writeBatch,updateDoc} from './fb.js';
let tab='ap',bk=[],sl=[],cu=[],cw=[],payId=null,adDay=today,res=[],resMsg='';
const S={};
const rows=r=>r.docs.map(d=>({id:d.id,...d.data()}));
const wl=(b,t)=>'https://wa.me/20'+b.phone.slice(1)+'?text='+encodeURIComponent(t);
const bidOf=b=>b.bid??b.bi;
const tm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const resetS=()=>{Object.keys(S).forEach(k=>delete S[k]);Object.assign(S,clone(CFG))};
const nid=p=>p+Date.now().toString(36);
const D7=['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'];
async function load(){
  bk=rows(await getDocs(query(collection(db,'bookings'),where('day','==',adDay)))).filter(b=>b.status!='cancelled').sort((a,b)=>a.t-b.t);
  sl=rows(await getDocs(query(collection(db,'sales'),where('day','==',today))));
}
export async function start(){
  resetS();
  try{await load();vp()}
  catch(e){app.innerHTML='<div class="err">مفيش صلاحية أو في مشكلة اتصال. اتأكد إن إيميلك هو إيميل الحلاق في قواعد Firestore وفي settings.js.</div>'}
}
async function setTab(t){tab=t;payId=null;cw=[];
  if(t=='cu')await loadCu();
  vp()}
function vp(){const T=[['ap','المواعيد'],['ca','الكاشير'],['cu','العملاء'],['rp','التقرير'],['st','الإعدادات'],['cl','قفل طارئ']];
  app.innerHTML=`<div class="seg" style="margin-top:6px">${T.map(t=>`<button class="${tab==t[0]?'on':''}" onclick="setTab('${t[0]}')">${t[1]}</button>`).join('')}</div><div>${{ap:pAp,ca:pCa,cu:pCu,rp:pRp,st:pSt,cl:pCl}[tab]()}</div>`}
async function dayGo(n){const d=new Date(adDay+'T12:00:00');d.setDate(d.getDate()+n);adDay=ymd(d);try{await load()}catch(e){}vp()}
function pAp(){
  const n=new Date(),nm=n.getHours()*60+n.getMinutes(),lm=CFG.lateMin||10;
  const isLate=b=>b.status=='booked'&&b.day==today&&nm>=b.t+lm;
  const late=bk.filter(isLate).length;
  const nav=`<div class="split" style="margin-top:10px"><button class="btn s l" onclick="dayGo(-1)">▶ اليوم السابق</button><b>${adDay==today?'النهارده':adDay}</b><button class="btn s l" onclick="dayGo(1)">اليوم التالي ◀</button></div>`;
  if(!bk.length)return nav+'<div class="empty">مفيش مواعيد في اليوم ده.</div>';
  const multi=CFG.barbers.filter(b=>b.on).length>1;
  const al=late?`<div class="err" style="margin-top:8px">فيه ${late} حجز اتأخر أكتر من ${lm} دقايق. دوس "لم يحضر" عشان تحرّر الميعاد لحد تاني.</div>`:'';
  return nav+al+bk.map(b=>`<div class="card split"><div><b>${tf(b.t)}</b> · ${esc(b.name)}<div class="mute">${esc(b.services)}${multi?' · '+esc(b.barber):''} · ${b.price} ج · ${esc(b.phone)}</div>${b.status=='booked'?`<a href="${wl(b,'أهلًا '+b.name+'، تذكير بميعادك الساعة '+tf(b.t)+' ('+b.services+'). في انتظارك!')}" target="_blank" rel="noopener">ابعت تذكير واتساب</a>`:''}</div>
  ${b.status=='done'?'<span class="tag">اتدفع</span>':b.status=='noshow'?'<span class="tag" style="color:var(--red);border-color:var(--red)">لم يحضر</span>':payId==b.id?`<div class="row">${PM.map(m=>`<button class="btn s g" onclick="pay('${b.id}','${m}')">${m}</button>`).join('')}</div>`:`<div class="row"><button class="btn s g" onclick="payId='${b.id}';vp()">تحصيل</button>${isLate(b)?`<button class="btn s" onclick="noshow('${b.id}')">لم يحضر</button>`:''}<button class="btn s l" onclick="cancel('${b.id}')">إلغاء</button><a class="btn s l" style="text-decoration:none" href="${wl(b,'أهلًا '+b.name+'، للأسف اضطرينا نلغي ميعادك الساعة '+tf(b.t)+'. تقدر تحجز ميعاد تاني من التطبيق.')}" target="_blank" rel="noopener" onclick="cancel('${b.id}')">إلغاء وإبلاغ العميل</a></div>`}</div>`).join('')}
async function noshow(id){const x=bk.find(b=>b.id==id);try{const w=writeBatch(db);w.update(doc(db,'bookings',id),{status:'noshow'});covers(x.t,x.d).forEach(t=>w.delete(doc(db,'slots',sid(x.day,bidOf(x),t))));await w.commit();await load()}catch(e){alert('حصلت مشكلة، جرّب تاني')}vp()}
async function pay(id,m){const b=bk.find(x=>x.id==id);try{await addDoc(collection(db,'sales'),{day:today,services:b.services,barber:b.barber,price:b.price,method:m,name:b.name,phone:b.phone,bookingId:id});await updateDoc(doc(db,'bookings',id),{status:'done'});payId=null;await load()}catch(e){alert('حصلت مشكلة، جرّب تاني')}vp()}
async function cancel(id){const x=bk.find(b=>b.id==id);try{const w=writeBatch(db);w.update(doc(db,'bookings',id),{status:'cancelled'});covers(x.t,x.d).forEach(t=>w.delete(doc(db,'slots',sid(x.day,bidOf(x),t))));await w.commit();await load()}catch(e){}vp()}
function cwt(id){const k=cw.indexOf(id);k<0?cw.push(id):cw.splice(k,1)}
function pCa(){const names=CFG.barbers.filter(b=>b.on).map(b=>b.name);
  return`<h2>عملية جديدة (من غير حجز)</h2><div class="mute">اختار الخدمات:</div><div class="row" style="margin:6px 0 10px">${CFG.services.map(s=>`<button class="chip ${cw.includes(s.id)?'on':''}" onclick="this.classList.toggle('on');cwt('${s.id}')">${esc(s.n)}<small>${s.p} ج</small></button>`).join('')}</div>
  <select id="cb">${names.map((x,i)=>`<option value="${i}">${esc(x)}</option>`).join('')}</select><select id="cm">${PM.map((x,i)=>`<option value="${i}">${x}</option>`).join('')}</select><input id="cn" placeholder="اسم العميل (اختياري)"><input id="cp" placeholder="موبايل (اختياري)" inputmode="numeric">
  <button class="btn" onclick="walk()">سجل العملية</button><h2>آخر العمليات</h2>${sl.slice(-5).reverse().map(s=>`<div class="card split"><span>${esc(s.services)} · ${esc(s.barber)}</span><b>${s.price} ج <span class="mute">${s.method}</span></b></div>`).join('')||'<div class="empty">لسه مفيش عمليات.</div>'}`}
async function walk(){if(!cw.length)return;const SS=CFG.services.filter(s=>cw.includes(s.id)),names=CFG.barbers.filter(b=>b.on).map(b=>b.name);
  try{await addDoc(collection(db,'sales'),{day:today,services:sn(SS),barber:names[+$('cb').value]||'',price:sp(SS),method:PM[+$('cm').value],name:$('cn').value.trim()||'',phone:$('cp').value.trim()||''});cw=[];await load()}catch(e){alert('حصلت مشكلة، جرّب تاني')}vp()}
async function loadCu(){
  try{
    const [b,sa]=await Promise.all([getDocs(query(collection(db,'bookings'),orderBy('day','desc'),limit(1000))),getDocs(query(collection(db,'sales'),orderBy('day','desc'),limit(1000)))]);
    const m={};const g=(ph,nm)=>{if(!ph)return null;const o=m[ph]=m[ph]||{name:'',phone:ph,v:0,ns:0,last:'',nxt:0};if(nm&&!o.name)o.name=nm;return o};
    rows(sa).forEach(x=>{const o=g(x.phone,x.name);if(o){o.v++;if(x.day>o.last)o.last=x.day}});
    rows(b).forEach(x=>{const o=g(x.phone,x.name);if(!o)return;if(x.status=='noshow')o.ns++;if(x.status=='booked'&&x.day>=today)o.nxt++});
    cu=Object.values(m).sort((p,q)=>q.v-p.v||q.nxt-p.nxt);
  }catch(e){cu=[]}
}
const cuRow=u=>`<div class="card split"><div><b>${esc(u.name||'بدون اسم')}</b> <span class="tag">${u.v} زيارة</span>${u.ns?` <span class="tag" style="color:var(--red);border-color:var(--red)">${u.ns} غياب</span>`:''}<div class="mute">${esc(u.phone)}${u.last?' · آخر زيارة '+u.last:''}${u.nxt?' · عنده حجز جاي':''}</div></div><a href="https://wa.me/20${esc(u.phone.slice(1))}?text=${encodeURIComponent('وحشتنا! تحب تحجز ميعادك الجاي؟')}" target="_blank" rel="noopener">واتساب</a></div>`;
function pCu(){return`<h2>العملاء</h2><input id="cq" placeholder="دوّر بالاسم أو الرقم" oninput="cuF()"><div id="cul">${cu.map(cuRow).join('')||'<div class="empty">العملاء هيظهروا هنا أول ما يحجزوا.</div>'}</div>`}
function cuF(){const q=$('cq').value.trim().toLowerCase();$('cul').innerHTML=cu.filter(u=>(u.name||'').toLowerCase().includes(q)||u.phone.includes(q)).map(cuRow).join('')||'<div class="empty">مفيش نتيجة.</div>'}
function pRp(){const sum=a=>a.reduce((t,x)=>t+x.price,0);
  const by=(arr,f)=>arr.map(k=>{const q=sl.filter(x=>x[f]==k);return`<div class="card split"><span>${esc(k)}</span><b>${sum(q)} ج <span class="mute">(${q.length})</span></b></div>`}).join('');
  const names=[...new Set([...CFG.barbers.map(b=>b.name),...sl.map(x=>x.barber).filter(Boolean)])];
  const cnt={};sl.forEach(x=>x.services.split('، ').forEach(n=>cnt[n]=(cnt[n]||0)+1));const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
  return`<h2>إيراد النهارده</h2><div class="card"><div class="big">${sum(sl)} ج</div><div class="mute">${sl.length} عملية</div></div>
  <h2>كل حلاق</h2>${by(names,'barber')}<h2>طريقة الدفع</h2>${by(PM,'method')}<h2>الأكتر طلبًا</h2><div class="card">${top?esc(top[0])+' ('+top[1]+')':'لسه مفيش بيانات.'}</div>`}

/* ---------- الإعدادات ---------- */
function bhtml(b,i){
  return`<div class="card"><input placeholder="اسم الحلاق" value="${esc(b.name)}" oninput="S.barbers[${i}].name=this.value">
  <label class="split"><span>شغّال (بيظهر للعملاء)</span><input type="checkbox" style="width:auto" ${b.on?'checked':''} onchange="S.barbers[${i}].on=this.checked"></label>
  <div class="mute" style="margin-top:6px">الخدمات اللي بيقدمها:</div><div class="row">${S.services.map(s=>`<label class="chip" style="display:flex;gap:6px;align-items:center"><input type="checkbox" style="width:auto;margin:0" ${!b.sv||b.sv.includes(s.id)?'checked':''} onchange="tgBsv(${i},'${s.id}',this.checked)">${esc(s.n||'خدمة')}</label>`).join('')}</div>
  <div class="mute" style="margin-top:6px">مواعيد الشغل (شيل العلامة لو يوم إجازة أسبوعية):</div>
  ${b.hrs.map((h,k)=>`<div class="split" style="margin:4px 0"><label><input type="checkbox" style="width:auto" ${h.on?'checked':''} onchange="S.barbers[${i}].hrs[${k}].on=this.checked"> ${D7[k]}</label><span><input type="time" style="width:112px;margin:0" value="${tm(h.o)}" onchange="setT(${i},${k},'o',this.value)"> إلى <input type="time" style="width:112px;margin:0" value="${tm(h.c)}" onchange="setT(${i},${k},'c',this.value)"></span></div>`).join('')}
  <div class="mute" style="margin-top:8px">أيام إجازة خاصة:</div>
  <div class="row">${b.off.map((d,k)=>`<button class="chip" onclick="rmOff(${i},${k})">${d} ✕</button>`).join('')||'<span class="mute">مفيش</span>'}</div>
  <div class="row" style="margin-top:6px;flex-wrap:nowrap"><input type="date" id="off${i}" style="margin:0"><button class="btn s l" onclick="addOff(${i})">أضف إجازة</button></div>
  <button class="btn s l" style="margin-top:10px" onclick="delBr(${i})">حذف الحلاق</button></div>`}
function pSt(){
  return`<h2>الخدمات والأسعار</h2>${S.services.map((s,i)=>`<div class="card"><input placeholder="اسم الخدمة" value="${esc(s.n)}" oninput="S.services[${i}].n=this.value">
  <div class="row" style="flex-wrap:nowrap"><input type="number" inputmode="numeric" placeholder="السعر" value="${s.p}" oninput="S.services[${i}].p=+this.value||0"><select onchange="S.services[${i}].d=+this.value">${[30,60,90,120].map(m=>`<option value="${m}" ${s.d==m?'selected':''}>${m} دقيقة</option>`).join('')}</select></div>
  <label class="split"><span>اظهر السعر للعميل</span><input type="checkbox" style="width:auto" ${s.sh?'checked':''} onchange="S.services[${i}].sh=this.checked"></label>
  <button class="btn s l" onclick="delSv(${i})">حذف الخدمة</button></div>`).join('')}
  <button class="btn s l" onclick="addSv()">+ خدمة جديدة</button>
  <h2>الحلاقين</h2>${S.barbers.map(bhtml).join('')}<button class="btn s l" onclick="addBr()">+ حلاق جديد</button>
  <h2>مهلة التأخير (بالدقايق)</h2><div class="mute">لو العميل اتأخر المدة دي تقدر تحرّر ميعاده من تبويب المواعيد.</div><input type="number" inputmode="numeric" value="${S.lateMin??10}" oninput="S.lateMin=Math.min(60,Math.max(5,+this.value||10))">
  <h2>أيام الحجز المتاحة قدام</h2><input type="number" inputmode="numeric" value="${S.maxDays}" oninput="S.maxDays=Math.min(30,Math.max(1,+this.value||7))">
  <div class="err" id="stm"></div><button class="btn" onclick="saveSt()">حفظ الإعدادات</button>`}
function addSv(){const v={id:nid('s'),n:'',p:0,d:30,sh:true};S.services.push(v);S.barbers.forEach(b=>{if(b.sv)b.sv.push(v.id)});vp()}
function delSv(i){const id=S.services[i].id;S.services.splice(i,1);S.barbers.forEach(b=>{if(b.sv)b.sv=b.sv.filter(x=>x!=id)});vp()}
function tgBsv(i,id,on){const b=S.barbers[i];if(!b.sv)b.sv=S.services.map(s=>s.id);const k=b.sv.indexOf(id);if(on){if(k<0)b.sv.push(id)}else if(k>=0)b.sv.splice(k,1)}
function addBr(){S.barbers.push({id:nid('b'),name:'',on:true,hrs:clone(S.barbers[0]?S.barbers[0].hrs:defHrs()),off:[]});vp()}
function delBr(i){S.barbers.splice(i,1);vp()}
function setT(i,k,f,v){const [h,m]=v.split(':').map(Number);let x=h*60+m;if(f=='c'&&x==0)x=1440;S.barbers[i].hrs[k][f]=x}
function addOff(i){const v=$('off'+i).value;if(v&&!S.barbers[i].off.includes(v)){S.barbers[i].off.push(v);S.barbers[i].off.sort()}vp()}
function rmOff(i,k){S.barbers[i].off.splice(k,1);vp()}
async function saveSt(){
  const e=$('stm');e.style.color='var(--red)';
  if(!S.services.length||S.services.some(s=>!s.n.trim()||s.p<0)){e.textContent='اكتب اسم لكل خدمة وسعر صحيح.';return}
  if(!S.barbers.length||S.barbers.some(b=>!b.name.trim())){e.textContent='اكتب اسم لكل حلاق.';return}
  if(S.barbers.some(b=>b.on&&b.sv&&!b.sv.length)){e.textContent='كل حلاق شغّال لازم يقدّم خدمة واحدة على الأقل.';return}
  if(S.barbers.some(b=>b.hrs.some(h=>h.on&&h.c<=h.o))){e.textContent='وقت القفل لازم يكون بعد وقت الفتح.';return}
  const N=clone(S);N.closures=clone(CFG.closures);
  try{await setDoc(doc(db,'settings','shop'),N);setCfg(N);e.style.color='var(--ok)';e.textContent='اتحفظ ✅'}
  catch(x){e.textContent='معرفناش نحفظ، جرّب تاني.'}
}

/* ---------- القفل الطارئ ---------- */
const nameOf=id=>(CFG.barbers.find(b=>b.id==id)||{name:''}).name;
function pCl(){
  const nw=new Date(),nowT=tm(nw.getHours()*60+nw.getMinutes());
  return`<h2>قفل طارئ</h2><button class="btn" onclick="closeNow()">اقفل المحل النهارده لحد آخر اليوم</button>
  <div class="mute" style="margin:6px 0">هيلغي الحجوزات الباقية النهارده، وتظهرلك قائمة تبعت لكل عميل واتساب.</div>
  <h2>قفل لفترة محددة</h2><select id="clb"><option value="all">كل الحلاقين</option>${CFG.barbers.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select>
  <input type="date" id="cld" value="${today}"><div class="row" style="flex-wrap:nowrap"><input type="time" id="clf" value="${nowT}"><input type="time" id="clt" value="23:59"></div>
  <input id="clm" placeholder="رسالة تظهر للعميل (اختياري)"><div class="err" id="cle"></div><button class="btn" onclick="closeRange()">قفل الفترة دي</button>
  ${res.length?`<h2>الحجوزات اللي اتلغت (ابعت لكل عميل)</h2>${res.map(b=>`<div class="card split"><div><b>${esc(b.name)}</b><div class="mute">${b.day} · ${tf(b.t)} · ${esc(b.services)}</div></div><a href="${wl(b,'أهلًا '+b.name+'، للأسف اضطرينا نقفل المحل وتم إلغاء ميعادك '+(b.day==today?'النهارده':b.day)+' الساعة '+tf(b.t)+'. '+resMsg+' تقدر تحجز ميعاد تاني من التطبيق.')}" target="_blank" rel="noopener">واتساب</a></div>`).join('')}`:''}
  <h2>الاقفالات الحالية</h2>${CFG.closures.map(x=>`<div class="card split"><div>${x.day} · ${tf(x.from)} → ${x.to>=1440?'آخر اليوم':tf(x.to)}<div class="mute">${x.b=='all'?'كل الحلاقين':esc(nameOf(x.b))}</div></div><button class="btn s l" onclick="rmCl('${x.id}')">إلغاء القفل</button></div>`).join('')||'<div class="empty">مفيش اقفالات.</div>'}`}
async function doClose(x){
  const N=clone(CFG);x.id=nid('c');N.closures.push(x);
  try{
    await setDoc(doc(db,'settings','shop'),N);setCfg(N);S.closures=clone(CFG.closures);
    const r=rows(await getDocs(query(collection(db,'bookings'),where('day','==',x.day)))).filter(b=>b.status=='booked'&&(x.b=='all'||bidOf(b)==x.b)&&b.t<x.to&&x.from<b.t+b.d);
    if(r.length){const w=writeBatch(db);r.forEach(b=>{w.update(doc(db,'bookings',b.id),{status:'cancelled'});covers(b.t,b.d).forEach(t=>w.delete(doc(db,'slots',sid(b.day,bidOf(b),t))))});await w.commit()}
    res=r;resMsg=x.msg||'';await load();
  }catch(e){alert('معرفناش نكمّل القفل، جرّب تاني.')}
  vp();
}
function closeNow(){const n=new Date();doClose({b:'all',day:today,from:n.getHours()*60+n.getMinutes(),to:1440,msg:'المحل مقفول النهارده لظروف طارئة. بنعتذر!'})}
function closeRange(){
  const p=v=>{const [h,m]=v.split(':').map(Number);return h*60+m};
  const day=$('cld').value,f=p($('clf').value),to0=p($('clt').value),e=$("cle");
  if(!day){e.textContent='اختار اليوم.';return}
  const to=to0>=1439?1440:to0;
  if(!(to>f)){e.textContent='وقت النهاية لازم يكون بعد البداية.';return}
  doClose({b:$('clb').value,day,from:f,to,msg:$('clm').value.trim()});
}
async function rmCl(id){const N=clone(CFG);N.closures=N.closures.filter(x=>x.id!=id);try{await setDoc(doc(db,'settings','shop'),N);setCfg(N);S.closures=clone(CFG.closures)}catch(e){alert('معرفناش نلغي القفل.')}vp()}
Object.defineProperty(window,'payId',{get:()=>payId,set:v=>{payId=v}});
Object.assign(window,{S,noshow,tgBsv,cuF,setTab,vp,pay,cancel,cwt,walk,dayGo,addSv,delSv,addBr,delBr,setT,addOff,rmOff,saveSt,closeNow,closeRange,rmCl});
