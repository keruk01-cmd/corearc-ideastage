import {studioFetch,workspaceKey} from './hosted';
import {fullVersion,localVersionIds,localNoteStamps,noteStamp,publishVersion,readNote,writeNote,versionSummary} from './storage';
import {settingRecords,receiveSettings} from './workspace-layout';
import {packWorkspace,unpackWorkspace,fromBase64,toBase64} from './workspace-codec';
import type {ModelVersion} from './design';

type Row={item:string;stamp:string;parts:number};
type Events={status:(message:string)=>void;version:(v:ModelVersion)=>void;notes:()=>void;settings:()=>void};
export function startWorkspaceSync(events:Events){
 const owner=workspaceKey('').slice(1),controller=new AbortController(),signal=controller.signal;
 let active=false,queued=false,timer:ReturnType<typeof setTimeout>;
 async function api(action:string,body:unknown){
  if(signal.aborted)throw new Error('cancelled');
  const request=new AbortController(),cancel=()=>request.abort();
  const timeout=setTimeout(cancel,45000);
  signal.addEventListener('abort',cancel,{once:true});
  try{
   const r=await studioFetch('/api/workspace/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:request.signal},owner);
   if(!r.ok)throw new Error('HTTP '+r.status);
   const data=await r.json();if(signal.aborted)throw new Error('cancelled');return data;
  }finally{clearTimeout(timeout);signal.removeEventListener('abort',cancel);}
 }
 async function upload(item:string,stamp:string,value:unknown,version?:{requestId?:string;parent?:string}){
  const bytes=await packWorkspace(value),size=384*1024,parts=Math.ceil(bytes.length/size);
  for(let part=0;part<parts;part++){
   const result=await api('write',{item,stamp,part,parts,version,bytes:toBase64(bytes.subarray(part*size,(part+1)*size))});
   if(result.complete)return;
  }
  throw Error('incomplete upload');
 }
 async function download(row:Row){
  const chunks=[];
  for(let part=0;part<row.parts;part++){const {bytes}=await api('read',{item:row.item,stamp:row.stamp,part});chunks.push(fromBase64(bytes));}
  const value=await unpackWorkspace(chunks);if(signal.aborted)throw new Error('cancelled');return value;
 }
 async function sync(){
  if(signal.aborted)return;
  if(active){queued=true;return;}
  active=true;queued=false;
  try{
   events.status('계정 동기화 중…');
   const remote=new Map<string,Row>();
   let after='';for(;;){
    const page:Row[]=await api('list',{after});
    for(const row of page)remote.set(row.item,row);
    if(page.length<200)break;after=page[page.length-1].item;
   }
   const versions=new Set(await localVersionIds()),notes=await localNoteStamps(),settings=settingRecords();
   if(signal.aborted)throw new Error('cancelled');
   const failed:string[]=[];
   const run=async(label:string,work:()=>Promise<void>)=>{
    if(signal.aborted)throw Error('cancelled');
    try{await work();}catch(e){
     const code=e instanceof Error?e.message:'';
     if(signal.aborted||!navigator.onLine||code==='HTTP 401'||code==='HTTP 403')throw e;
     failed.push(label+(/^HTTP \d+$/.test(code)?' '+code:''));
    }
   };
   const pendingSettings:{id:string;stamp:string;value:any}[]=[];
   const missingModels:Row[]=[];
   let changedNotes=false;
   for(const row of remote.values()){
    const split=row.item.indexOf(':'),kind=row.item.slice(0,split),id=row.item.slice(split+1);
    if(kind==='version'&&!versions.has(id))missingModels.push(row);
    if(kind==='setting'){
     const local=settings.get(id);
     if(!local||local.stamp<row.stamp||local.stamp==='0000000000000-legacy'&&!localStorage.getItem(workspaceKey('layout-seen:'+id)))
      await run('프로젝트 받기',async()=>{pendingSettings.push({id,stamp:row.stamp,value:await download(row)});});
    }
   }
   if(pendingSettings.length){
    receiveSettings(pendingSettings);
    for(const s of pendingSettings)if(s.stamp==='0000000000000-legacy')localStorage.setItem(workspaceKey('layout-seen:'+s.id),'1');
    events.settings();
   }
   for(const [id,value] of settingRecords()){
    const key='setting:'+id;if(!remote.has(key)||remote.get(key)!.stamp<value.stamp)
     await run('프로젝트 보내기',()=>upload(key,value.stamp,value.value));
   }
   for(const row of remote.values()){
    if(!row.item.startsWith('note:'))continue;
    const id=row.item.slice(5),stamp=notes.get(id);
    if(!stamp||stamp<row.stamp)await run('채팅 받기',async()=>{
     if(await writeNote(id,await download(row),row.stamp)){
      if(signal.aborted)return;
      window.dispatchEvent(new CustomEvent('ideastage-remote-note',{detail:id}));changedNotes=true;
     }
    });
   }
   if(changedNotes)events.notes();
   for(const [id,stamp] of notes){
    const key='note:'+id;if(remote.has(key)&&remote.get(key)!.stamp>=stamp)continue;
    await run('채팅 보내기',async()=>{const value=await readNote(id);if(value&&noteStamp(value)===stamp)await upload(key,stamp,value);});
   }
   for(const id of versions){
    const key='version:'+id;if(remote.has(key))continue;
    await run('모델 보내기',async()=>{const v=await fullVersion(id);if(v)await upload(key,'0000000000000-version',v,{requestId:v.provenance?.requestId,parent:v.parent});});
   }
   for(const [i,row] of missingModels.entries()){
    events.status('모델 받는 중 · '+(i+1)+' / '+missingModels.length);
    await run('모델 받기',async()=>{
     const v:ModelVersion=await download(row);
     if('version:'+v.id!==row.item||!(v.glb instanceof Uint8Array))throw Error('invalid version');
     try{await publishVersion(v);}catch(e){if(!(e instanceof DOMException&&e.name==='ConstraintError'))throw e;}
     if(!signal.aborted)events.version(versionSummary(v));
    });
   }
   if(!signal.aborted)events.status(failed.length?failed[0]+' · '+failed.length+'건 재시도 대기':'계정 동기화 완료');
  }catch(e){if(!signal.aborted)events.status(e instanceof Error&&['HTTP 401','HTTP 403'].includes(e.message)?'계정 인증을 확인해 주세요.':'기기에 저장됨 · 계정 동기화 재시도 대기');}
  finally{active=false;if(queued&&!signal.aborted)schedule();}
 }
 function schedule(){clearTimeout(timer);if(!signal.aborted)timer=setTimeout(()=>void sync(),800);}
 function visible(){if(!document.hidden)schedule();}
 const retry=()=>void sync();
 window.addEventListener('ideastage-sync-now',retry);
 const interval=setInterval(visible,30000);
 window.addEventListener('focus',visible);window.addEventListener('online',schedule);window.addEventListener('ideastage-local-change',schedule);
 document.addEventListener('visibilitychange',visible);schedule();
 return ()=>{window.removeEventListener('ideastage-sync-now',retry);controller.abort();clearTimeout(timer);clearInterval(interval);window.removeEventListener('focus',visible);window.removeEventListener('online',schedule);window.removeEventListener('ideastage-local-change',schedule);document.removeEventListener('visibilitychange',visible);};
}
