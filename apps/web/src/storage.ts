import {hosted,workspaceKey} from './hosted';
import {stamp} from './workspace-layout';
import type { Note } from './types';
const DB_NAME='ideation-preview-v1';
async function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 const req=indexedDB.open(workspaceKey(DB_NAME),hosted?2:1);
 req.onupgradeneeded=()=>{
  const store=req.result.objectStoreNames.contains('notes')?req.transaction!.objectStore('notes'):req.result.createObjectStore('notes');
  if(!hosted)return;
  store.createIndex('sync-stamp','cloudStamp');
  const scan=store.openCursor();scan.onsuccess=()=>{const c=scan.result;if(c){if(hasContent(c.value))c.update({...c.value,cloudStamp:noteStamp(c.value)});c.continue();}};
 };
 req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};req.onerror=()=>reject(req.error);
});}
export async function readNote(id:string):Promise<Note|undefined>{const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('notes','readonly');const req=tx.objectStore('notes').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();});}
// Older clients used the literal "create" for the initial draft on every device.
export async function initialHostedChat(hasLegacyModel:boolean,last:string|null){
 const pref=workspaceKey('ideastage-initial-chat');
 const id=localStorage.getItem(pref)||'chat:'+crypto.randomUUID();
 localStorage.setItem(pref,id);
 if(!hasLegacyModel){
  const db=await database();
  try{await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('notes','readwrite'),store=tx.objectStore('notes'),r=store.get('ai:create');
   r.onsuccess=()=>{const old=r.result;if(!old||!hasContent(old))return;
    const target=store.get('ai:'+id);target.onsuccess=()=>{if(!target.result){store.put(old,'ai:'+id);store.delete('ai:create');}};};
   tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
  });}finally{db.close();}
 }
 return last||id;
}
type SyncedNote=Note & {cloudStamp?:string};
export const noteStamp=(note:SyncedNote)=>note.cloudStamp||String(Date.parse(note.updatedAt)||0).padStart(13,'0')+'-legacy';
function hasContent(n:Note){return Boolean(n.text||n.strokes.length||n.assets?.length||n.views?.length||n.snapshot);}
export async function writeNote(id:string,note:Note,remoteStamp?:string){
 const db=await database();
 return new Promise<boolean>((resolve,reject)=>{
  const tx=db.transaction('notes','readwrite'),store=tx.objectStore('notes'),request=store.get(id);let changed=false;
  request.onsuccess=()=>{
   const prior=request.result as SyncedNote|undefined;
   if(remoteStamp&&prior&&noteStamp(prior)>=remoteStamp)return;
   if(!remoteStamp&&hosted){
    if(!hasContent(note)&&!prior)return;
    if(prior&&note.updatedAt<prior.updatedAt)return;
    if(prior&&JSON.stringify(note.exchanges)===JSON.stringify(prior.exchanges)&&note.text===prior.text&&note.stylePreset===prior.stylePreset&&note.snapshot===prior.snapshot&&JSON.stringify(note.camera)===JSON.stringify(prior.camera)&&note.aspect===prior.aspect&&JSON.stringify(note.strokes)===JSON.stringify(prior.strokes)&&JSON.stringify(note.views)===JSON.stringify(prior.views)&&JSON.stringify((note.assets||[]).map(a=>a.id))===JSON.stringify((prior.assets||[]).map(a=>a.id)))return;
   }
   store.put({...note,cloudStamp:remoteStamp||stamp(Date.parse(note.updatedAt)||Date.now())},id);changed=true;
  };
  tx.oncomplete=()=>{db.close();if(hosted&&changed&&!remoteStamp)window.dispatchEvent(new Event('ideastage-local-change'));resolve(changed);};
  tx.onabort=tx.onerror=()=>{db.close();reject(tx.error);};
 });
}

import type {ModelVersion} from './design';
async function designs():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open(workspaceKey('ideation-designs-v1'),1);req.onupgradeneeded=()=>req.result.createObjectStore('versions',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export function versionSummary(v:ModelVersion):ModelVersion {
 return {...v,referenceCount:v.assets?.reduce((n,a)=>n+a.frames.length,0)??v.referenceCount??0,assets:undefined,intent:{...v.intent,assets:undefined,views:undefined,snapshot:undefined}};
}
export async function listVersions():Promise<ModelVersion[]>{const db=await designs();return new Promise((resolve,reject)=>{const tx=db.transaction('versions','readonly');const rows:ModelVersion[]=[];const request=tx.objectStore('versions').openCursor();request.onsuccess=()=>{const cursor=request.result;if(cursor){rows.push(versionSummary(cursor.value));cursor.continue();}else resolve(rows);};tx.onerror=()=>reject(tx.error);tx.oncomplete=()=>db.close();});}
export async function publishVersion(version:ModelVersion){const db=await designs();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('versions','readwrite');tx.objectStore('versions').add(version);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error);};});}

export async function listChatDrafts(){
 const db=await database();
 return new Promise<{id:string;title:string;updatedAt:string}[]>((resolve,reject)=>{
  const rows:{id:string;title:string;updatedAt:string}[]=[];
  const tx=db.transaction('notes');
  const pending=tx.objectStore('notes').openCursor(IDBKeyRange.bound('followup:','followup:\uffff'));
  const questions=new Map<string,{id:string;title:string;updatedAt:string}>();
  pending.onsuccess=()=>{
   const c=pending.result;if(!c)return;
   const id=String(c.key).slice('followup:'.length),n=c.value as Note;
   if((id==='create'||id.startsWith('chat:'))&&n.text)questions.set(id,{id,title:n.exchanges?.[0]?.request.slice(0,40)||n.text.slice(0,40),updatedAt:n.updatedAt});
   c.continue();
  };
  const legacy=tx.objectStore('notes').get('ai:create');
  legacy.onsuccess=()=>{const n=legacy.result as Note|undefined;if(n&&(n.text.trim()||n.assets?.length||n.strokes.length))rows.push({id:'create',title:n.text.trim().slice(0,40)||'첨부한 아이디어',updatedAt:n.updatedAt});};
  const cursor=tx.objectStore('notes').openCursor(IDBKeyRange.bound('ai:chat:','ai:chat:\uffff'));
  cursor.onsuccess=()=>{
   const item=cursor.result;
   if(!item)return;
   const note=item.value as Note;
   if(note.text.trim()||note.assets?.length||note.strokes.length)
    rows.push({id:String(item.key).slice(3),title:note.text.trim().slice(0,40)||'첨부한 아이디어',updatedAt:note.updatedAt});
   item.continue();
  };
  tx.oncomplete=()=>{db.close();resolve([...rows,...[...questions.values()].filter(q=>!rows.some(r=>r.id===q.id))]);};
  tx.onabort=()=>{db.close();reject(tx.error);};
 });
}

export async function localVersionIds(){
 const db=await designs();try{return await new Promise<string[]>((resolve,reject)=>{
  const r=db.transaction('versions').objectStore('versions').getAllKeys();r.onsuccess=()=>resolve(r.result as string[]);r.onerror=()=>reject(r.error);
 });}finally{db.close();}
}
export async function fullVersion(id:string){
 const db=await designs();try{return await new Promise<ModelVersion|undefined>((resolve,reject)=>{
  const r=db.transaction('versions').objectStore('versions').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });}finally{db.close();}
}
export async function localNoteStamps(){
 const db=await database();try{return await new Promise<Map<string,string>>((resolve,reject)=>{
  const items=new Map<string,string>(),r=db.transaction('notes').objectStore('notes').index('sync-stamp').openKeyCursor();
  r.onsuccess=()=>{const c=r.result;if(!c){resolve(items);return;}items.set(String(c.primaryKey),String(c.key));c.continue();};
  r.onerror=()=>reject(r.error);
 });}finally{db.close();}
}
