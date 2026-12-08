import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getFirestore,collection,doc,addDoc,getDocs,query,where,orderBy,limit,writeBatch,serverTimestamp,updateDoc} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {getAuth,signInWithEmailAndPassword,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {FBC} from './config.js';
const fbApp=initializeApp(FBC);
export const db=getFirestore(fbApp),auth=getAuth(fbApp);
export {collection,doc,addDoc,getDocs,query,where,orderBy,limit,writeBatch,serverTimestamp,updateDoc,signInWithEmailAndPassword,signOut,onAuthStateChanged};
