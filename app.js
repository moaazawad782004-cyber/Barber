import {db,doc,getDoc,auth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from './fb.js';
function login(){
  app.innerHTML=`<h2>أهلًا بيك 👋</h2><p class="mute">سجّل دخولك بحساب جوجل عشان تحجز ميعاد، أو تدير المحل لو إنت الحلاق.</p><div class="err" id="le"></div><button class="btn" onclick="gl()">تسجيل الدخول بجوجل</button>`;
}
window.gl=async()=>{try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){const el=document.getElementById('le');if(el)el.textContent='معرفناش نسجّل الدخول، جرّب تاني. ('+(e.code||'خطأ')+')'}};
window.out=async()=>{await signOut(auth);location.reload()};
onAuthStateChanged(auth,async u=>{
  if(!u){$('who').innerHTML='';login();return}
  const own=!!u.email&&u.email.toLowerCase()===SHOP.ownerEmail.toLowerCase();
  $('who').innerHTML=`<span class="mute">${esc(u.displayName||u.email)}${own?' · الحلاق':''}</span> <button class="btn s l" onclick="out()">خروج</button>`;
  try{
    let d=null;try{const s=await getDoc(doc(db,'settings','shop'));if(s.exists())d=s.data()}catch(e){}
    setCfg(d);
    const m=await import(own?'./admin.js':'./customer.js');m.start(u);
  }catch(e){app.innerHTML='<div class="err">حصلت مشكلة في التحميل، حدّث الصفحة.</div>'}
});
