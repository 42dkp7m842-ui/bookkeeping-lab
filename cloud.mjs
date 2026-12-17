import {merge,validate,fresh} from './model.mjs';
const config={apiKey:'AIzaSyAEsP_gIHzvL_IlalGgobI6PrMS-DHB__g',authDomain:'learning-lab-sync.firebaseapp.com',projectId:'learning-lab-sync',appId:'1:540438162675:web:46781e2b6226ddcde7db86'};
const OWNER='mSfrjoVothZeXox5dvUahlMR5Q42', SCOPE='bookkeeping', LIMIT=3*1024*1024, BASE='https://www.gstatic.com/firebasejs/12.11.0/';
const bytes=s=>new TextEncoder().encode(s).length;
function parts(s){let a=[];for(let i=0;i<s.length;){let end=Math.min(i+100000,s.length);if(end<s.length&&/[\uD800-\uDBFF]/.test(s[end-1]))end--;a.push(s.slice(i,end));i=end}return a}
let sdk,auth,db,loading;
export async function init(){if(!loading)loading=(async()=>{const [a,b,d]=await Promise.all([import(BASE+'firebase-app.js'),import(BASE+'firebase-auth.js'),import(BASE+'firebase-firestore.js')]);const app=a.initializeApp(config,'bookkeeping-lab');sdk={...b,...d};auth=b.getAuth(app);db=d.getFirestore(app);await auth.authStateReady();return auth})().catch(e=>{loading=null;throw e});return loading}
export async function login(email,password){await init();await sdk.setPersistence(auth,sdk.browserLocalPersistence);const result=await sdk.signInWithEmailAndPassword(auth,email,password);if(result.user.uid!==OWNER){await sdk.signOut(auth);throw Error('許可されたアカウントではありません')}return result.user}
export async function logout(){await init();await sdk.signOut(auth)}
export async function current(){await init();return auth.currentUser?.uid===OWNER}
export async function watchRevision(onChange,onError){
 await init();if(auth.currentUser?.uid!==OWNER)throw Error('本人アカウントでログインしてください');
 return sdk.onSnapshot(sdk.doc(db,'users',OWNER,'learningApps',SCOPE),{includeMetadataChanges:true},snap=>{if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;onChange(snap.exists()?snap.data().revision:null)},onError);
}
let syncedRevision=null;
export const lastSyncedRevision=()=>syncedRevision;
export async function sync(local){await init();if(auth.currentUser?.uid!==OWNER)throw Error('本人アカウントでログインしてください');validate(local);const meta=sdk.doc(db,'users',OWNER,'learningApps',SCOPE),part=i=>sdk.doc(db,'users',OWNER,'learningApps',SCOPE,'chunks',String(i));const result=await sdk.runTransaction(db,async tx=>{const h=await tx.get(meta);let remote=fresh(),old=[];if(h.exists()){const v=h.data();if(v.schema!==1||!Number.isInteger(v.parts)||v.parts<1||v.parts>40||!Number.isInteger(v.bytes)||v.bytes>LIMIT)throw Error('クラウド形式が不正です');const snaps=await Promise.all(Array.from({length:v.parts},(_,i)=>tx.get(part(i))));old=snaps.map(x=>{if(!x.exists()||typeof x.data().text!=='string')throw Error('クラウドの一部が欠損しています');return x.data().text});const s=old.join('');if(bytes(s)!==v.bytes)throw Error('クラウド容量が一致しません');remote=validate(JSON.parse(s))}const next=merge(local,remote),s=JSON.stringify(next);if(bytes(s)>LIMIT)throw Error('同期上限3MiBを超えました。データは端末に残ります');if(!next.events.length||s===old.join(''))return {next,revision:h.exists()?h.data().revision:null};const chunks=parts(s);if(chunks.length>40)throw Error('分割上限超過');chunks.forEach((c,i)=>{if(c!==old[i])tx.set(part(i),{text:c})});for(let i=chunks.length;i<old.length;i++)tx.delete(part(i));const revision=crypto.randomUUID();tx.set(meta,{schema:1,revision,parts:chunks.length,bytes:bytes(s),updatedAt:sdk.serverTimestamp()});return {next,revision}});syncedRevision=result.revision;return result.next}

export async function pdfToken(refresh=false){
 await init();
 const user=auth.currentUser;
 if(user?.uid!==OWNER)throw Error('設定で本人アカウントにログインしてください');
 return user.getIdToken(refresh);
}
