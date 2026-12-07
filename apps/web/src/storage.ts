import type { Note } from './types';
const DB_NAME='ideation-preview-v1';
async function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore('notes');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function readNote(id:string):Promise<Note|undefined>{const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('notes','readonly');const req=tx.objectStore('notes').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();});}
export async function writeNote(id:string,note:Note){const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('notes','readwrite');tx.objectStore('notes').put(note,id);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error);};});}

import type {ModelVersion} from './design';
async function designs():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open('ideation-designs-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('versions',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function listVersions():Promise<ModelVersion[]>{const db=await designs();return new Promise((resolve,reject)=>{const tx=db.transaction('versions','readonly');const request=tx.objectStore('versions').getAll();request.onsuccess=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.oncomplete=()=>db.close();});}
export async function publishVersion(version:ModelVersion){const db=await designs();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('versions','readwrite');tx.objectStore('versions').add(version);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error);};});}
