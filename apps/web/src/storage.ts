import {workspaceKey} from './hosted';
import type { Note } from './types';
const DB_NAME='ideation-preview-v1';
async function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open(workspaceKey(DB_NAME),1);req.onupgradeneeded=()=>req.result.createObjectStore('notes');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function readNote(id:string):Promise<Note|undefined>{const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('notes','readonly');const req=tx.objectStore('notes').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();});}
export async function writeNote(id:string,note:Note){const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('notes','readwrite');tx.objectStore('notes').put(note,id);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error);};});}

import type {ModelVersion} from './design';
async function designs():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open(workspaceKey('ideation-designs-v1'),1);req.onupgradeneeded=()=>req.result.createObjectStore('versions',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export function versionSummary(v:ModelVersion):ModelVersion {
 return {...v,referenceCount:v.assets?.reduce((n,a)=>n+a.frames.length,0)??v.referenceCount??0,assets:undefined,intent:{...v.intent,assets:undefined,views:undefined,snapshot:undefined}};
}
export async function referenceFrames(id:string,palettes?:Map<string,string[]>):Promise<string[]> {
 const db=await designs();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('versions'),req=tx.objectStore('versions').get(id);
  req.onsuccess=()=>resolve((req.result as ModelVersion|undefined)?.assets?.flatMap(a=>{a.palettes?.forEach((colors,i)=>{if(a.frames[i]&&colors.length===9)palettes?.set(a.frames[i],colors);});return a.frames;})||[]);
  req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();
 });
}
export async function listVersions():Promise<ModelVersion[]>{const db=await designs();return new Promise((resolve,reject)=>{const tx=db.transaction('versions','readonly');const rows:ModelVersion[]=[];const request=tx.objectStore('versions').openCursor();request.onsuccess=()=>{const cursor=request.result;if(cursor){rows.push(versionSummary(cursor.value));cursor.continue();}else resolve(rows);};tx.onerror=()=>reject(tx.error);tx.oncomplete=()=>db.close();});}
export async function publishVersion(version:ModelVersion){const db=await designs();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('versions','readwrite');tx.objectStore('versions').add(version);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error);};});}

export async function listChatDrafts(){
 const db=await database();
 return new Promise<{id:string;title:string;updatedAt:string}[]>((resolve,reject)=>{
  const rows:{id:string;title:string;updatedAt:string}[]=[];
  const tx=db.transaction('notes');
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
  tx.oncomplete=()=>{db.close();resolve(rows);};
  tx.onabort=()=>{db.close();reject(tx.error);};
 });
}
