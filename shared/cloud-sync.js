// =========================
// SMART TOOLS CLOUD SYNC
// File: Smart-Tools/shared/cloud-sync.js
// =========================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup, reauthenticateWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  getFirestore,
  doc,
  runTransaction, getDocFromServer,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

// =========================
// FIREBASE CONFIG
// =========================
const firebaseConfig = {
  apiKey: "AIzaSyCyN0YMYoe8MYKnFXSGLSt6SObAGWr1pQM",
  authDomain: "smart-tools-sync.firebaseapp.com",
  projectId: "smart-tools-sync",
  storageBucket: "smart-tools-sync.firebasestorage.app",
  messagingSenderId: "162182388613",
  appId: "1:162182388613:web:d060a6360772907d6042ec"
};

// =========================
// INITIALIZE FIREBASE
// =========================
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
const legacy=new Set(["notes","carCare","qameti"]);
const observed=new Map(),opened=new Map();
// Map order can differ between cached and server snapshots.
const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function guardLegacy(uid,name,incoming,seen){
 const old=JSON.parse(seen);
 if(!old)return;
 const values=d=>name==='notes'?d.notes:name==='qameti'?d.qametiData:d.carData?.cars;
 const before=values(old),after=values(incoming);
 if(!Array.isArray(before)||!Array.isArray(after))throw Error("Unrecognized legacy document");
 if(after.some(x=>x?.id==null)||new Set(after.map(x=>String(x.id))).size!==after.length)throw Error("Invalid record identifiers");
 const deleted=name==="notes"?incoming.deletedNoteIds:name==="qameti"?incoming.deletedQametiIds:incoming.deletedCarCareIds?.cars;
 const kept=new Set([...after.map(v=>v.id),...(deleted||[])]);
 if(before.some(v=>!kept.has(v.id)))throw Error("Cloud contains unseen records. Load first.");
 const prior=opened.get(uid+"/"+name);
 if(prior&&prior!==seen&&canonical(before)!==canonical(after)){
   alert("Another device changed "+name+". Cloud save paused. Review the cloud copy before continuing.");
   throw Error("Concurrent cloud change");
 }
}
function requireLegacy(name){
 if(!legacy.has(name))throw Error("Unsupported application");
}
function bound(uid){
 if(!uid||auth.currentUser?.uid!==uid||(localStorage.st6Owner&&localStorage.st6Owner!==uid))throw Error("Account changed. Reconnect.");
}
function expanded(uid,name){
 bound(uid);
 if(!window.stRelease?.firestore||!Object.hasOwn(window.stReplica.sets,name))throw Error("Phase 7 rules approval required.");
 return doc(db,"users",uid,"apps","st6_"+name)
}
async function readReplica(uid,name){
 const snap=await getDocFromServer(expanded(uid,name));bound(uid);
 if(!snap.exists())return {revision:0,data:null};
 const x=snap.data();
 if(!Number.isSafeInteger(x.revision)||x.revision<1||x.appName!==name||!x.data)throw Error("Unrecognized cloud document");
 return {revision:x.revision,data:x.data}
}
async function writeReplica(uid,name,revision,data){
 const ref=expanded(uid,name);
 await runTransaction(db,async tx=>{
  const snap=await tx.get(ref);bound(uid);
  if((snap.exists()?snap.data().revision:0)!==revision)throw Error("Another device changed this collection. Retry.");
  tx.set(ref,{appName:name,data,revision:revision+1,updatedAt:serverTimestamp()})
 })
}
async function authorizeDrive(uid){
 bound(uid);
 if(!window.stRelease?.drive)throw Error("Drive setup approval required.");
 const google=new GoogleAuthProvider();
 google.addScope("https://www.googleapis.com/auth/drive.file");
 google.setCustomParameters({login_hint:auth.currentUser.email});
 const result=await reauthenticateWithPopup(auth.currentUser,google);
 bound(uid);
 const token=GoogleAuthProvider.credentialFromResult(result)?.accessToken;
 if(!token||result.user.uid!==uid)throw Error("Drive authorization unavailable");
 return token
}

let currentSmartToolsUser = null;
let smartToolsAuthReady = false;
let smartToolsAuthReadyResolvers = [];

// =========================
// MARK AUTH READY
// =========================
function markSmartToolsAuthReady() {
  smartToolsAuthReady = true;

  smartToolsAuthReadyResolvers.forEach(function(resolve) {
    resolve(currentSmartToolsUser);
  });

  smartToolsAuthReadyResolvers = [];
}

// =========================
// WAIT UNTIL FIREBASE AUTH IS READY
// =========================
function smartToolsWaitForAuthReady() {
  if (smartToolsAuthReady) {
    return Promise.resolve(currentSmartToolsUser);
  }

  return new Promise(function(resolve) {
    smartToolsAuthReadyResolvers.push(resolve);
  });
}

// =========================
// WATCH LOGIN STATE
// =========================
onAuthStateChanged(auth, function(user) {
  currentSmartToolsUser = user || null;
  markSmartToolsAuthReady();

  window.dispatchEvent(new CustomEvent("smartToolsCloudUserChanged", {
    detail: {
      user: currentSmartToolsUser
    }
  }));
});

// =========================
// SIGN IN WITH GOOGLE
// =========================
async function smartToolsSignInWithGoogle() {
  const result = await signInWithPopup(auth, provider);
  currentSmartToolsUser = result.user;
  return result.user;
}

// =========================
// SIGN OUT
// =========================
async function smartToolsSignOut() {
  await signOut(auth);
  currentSmartToolsUser = null;
}

// =========================
// GET CURRENT USER
// =========================
function smartToolsGetCurrentUser() {
  return currentSmartToolsUser || auth.currentUser || null;
}

// =========================
// SAVE ONE APP DATA
// Example appName: "notes", "carCare", "qameti"
// =========================
async function smartToolsSaveAppData(appName, data) {
  await smartToolsWaitForAuthReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in before saving cloud data.");
  }

  requireLegacy(appName);
  bound(user.uid);
  const ref = doc(db, "users", user.uid, "apps", appName);

  const key=user.uid+"/"+appName,seen=observed.get(key);
  if(!seen)throw Error("Read cloud data before saving.");
  guardLegacy(user.uid,appName,data,seen);
  await runTransaction(db,async tx=>{
    const fresh=await tx.get(ref);bound(user.uid);
    if(canonical(fresh.data()?.data??null)!==seen)throw Error("Cloud data changed. Reload first.");
    tx.set(ref,{appName,data,updatedAt:serverTimestamp()},{merge:true})
  });
  observed.delete(key);
  opened.set(key,canonical(data));
  try{localStorage.setItem("st6Last:"+key,String(Date.now()))}catch{}
  return true;
}

// =========================
// LOAD ONE APP DATA
// Example appName: "notes", "carCare", "qameti"
// =========================
async function smartToolsLoadAppData(appName) {
  await smartToolsWaitForAuthReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in before loading cloud data.");
  }

  requireLegacy(appName);
  bound(user.uid);
  const ref = doc(db, "users", user.uid, "apps", appName);
  const snap = await getDoc(ref);
  bound(user.uid);
  const key=user.uid+"/"+appName;
  if(snap.exists()&&!snap.data()?.data)throw Error("Invalid existing cloud document.");
  observed.set(key,canonical(snap.data()?.data??null));
  if(!opened.has(key))opened.set(key,observed.get(key));

  if (!snap.exists()) {
    return null;
  }

  const saved = snap.data();
  return saved.data || null;
}

// =========================
// LOAD ONE APP FULL CLOUD DOCUMENT
// Gives data + updatedAt if needed later
// =========================
async function smartToolsLoadAppDocument(appName) {
  await smartToolsWaitForAuthReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in before loading cloud data.");
  }

  requireLegacy(appName);
  bound(user.uid);
  const ref = doc(db, "users", user.uid, "apps", appName);
  const snap = await getDoc(ref);
  bound(user.uid);
  const key=user.uid+"/"+appName;
  if(snap.exists()&&!snap.data()?.data)throw Error("Invalid existing cloud document.");
  observed.set(key,canonical(snap.data()?.data??null));
  if(!opened.has(key))opened.set(key,observed.get(key));

  if (!snap.exists()) {
    return null;
  }

  return snap.data();
}

// =========================
// MAKE FUNCTIONS AVAILABLE TO HTML PAGES
// =========================
window.smartToolsCloud = {
  readReplica,writeReplica,authorizeDrive,
  signIn: smartToolsSignInWithGoogle,
  signOut: smartToolsSignOut,
  getCurrentUser: smartToolsGetCurrentUser,
  waitForAuthReady: smartToolsWaitForAuthReady,
  saveAppData: smartToolsSaveAppData,
  loadAppData: smartToolsLoadAppData,
  loadAppDocument: smartToolsLoadAppDocument
};
