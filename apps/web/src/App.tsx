import ModelReview from './ModelReview';
import {reviewDocument} from './model-review';
import {branchHistory,conversationTurns,modelReferences,questionAssets} from './model-context';
import {requestedMassHeight} from './sketch-mass.mjs';
import {referenceOutlines} from './reference-outline.mjs';
import type {Directory} from './workspace-directory';
import {startWorkspaceSync} from './workspace-sync';
import {projectGuidance,loadFinishes,storeFinishes} from './workspace-layout';
import {cancelJob,pollJob,jobRequest} from './model-job';
import {playCompletion} from './completion';
import {timeRange,recordTime} from './time-estimate';
import {InkColor} from './ColorSpectrum';
import {frameColors} from './media';
import {workspaceKey,studioFetch,hosted} from './hosted';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ChevronDown,MessageCircle,SquarePen,Menu,Upload,X,Undo2,Redo2,Settings2,Check,Box} from 'lucide-react';
import ChatProjects from './ChatProjects';
import {chatGroups} from './chatGroups';
import ViewPanel from './ViewPanel';
import {defaultFinish,type Finishes,type Finish,finishes as finishPresets} from './finishes';
import Viewer from './Viewer';
import ModelExport from './ModelExport';
import VersionHistory,{chronologicalVersions} from './VersionHistory';
import Markup from './Markup';
import Install,{isIPad,isStandalone} from './Install';
import {initialHostedChat,listChatDrafts,readNote,writeNote,fullVersion,listVersions,publishVersion,versionSummary} from './storage';
import {useUpdates} from './useUpdates';
import {versionSample} from './design';
import {meshJob,importGLB} from './mesh';
import AIComposer from './AIComposer';
import {readModelResponse} from './model-response';
import ChatGPTConnection from './ChatGPTConnection';
import type {AIInput} from './AIComposer';
import type {ModelVersion,ModelObject} from './design';
import type {Sample,Stroke,Note,ViewerHandle,ViewMode} from './types';
import './studio.css';
const empty=():Note=>({text:'',strokes:[],updatedAt:''});
type Panel='chatHistory'|'library'|'history'|'export'|'settings'|null;
const panelNames={chatHistory:'채팅 히스토리',library:'라이브러리',history:'버전 이력',export:'내보내기',settings:'설정'};
export default function App(){
 const [samples,setSamples]=useState<Sample[]>([]),[versions,setVersions]=useState<ModelVersion[]>([]),[selected,setSelected]=useState('');
 const [panel,setPanel]=useState<Panel>(null),[install,setInstall]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
 const [erase,setErase]=useState(false);const [ink,setInk]=useState("#e97845");
 const [softness,setSoftness]=useState(25);const [shadows,setShadows]=useState(true);
 const [menu,setMenu]=useState(false),[aligning,setAligning]=useState(false);
 const [mode,setMode]=useState<ViewMode>('iso'),[grid,setGrid]=useState(true),[human,setHuman]=useState(true),[wire,setWire]=useState(false),[marking,setMarking]=useState(false),[measuring,setMeasuring]=useState(false);
 const [note,setNote]=useState<Note>(empty),[noteLoading,setNoteLoading]=useState(true),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false),[redo,setRedo]=useState<Stroke[]>([]);
 const [fov,setFov]=useState(38),[azimuth,setAzimuth]=useState(304),[elevation,setElevation]=useState(48),[edges,setEdges]=useState(false);
 const [appearance,setAppearance]=useState<Record<string,Finishes>>(()=>{try{return JSON.parse(localStorage.getItem(workspaceKey('ideation-finishes'))||'{}');}catch{return {};}});
 const materials=appearance[selected]||versions.find(v=>v.id===selected)?.finishes||{};
 const saveFinishes=(id:string,value:Finishes)=>{const next={...appearance,[id]:value};setAppearance(next);try{storeFinishes(next);}catch{setError('재질 설정을 기기에 저장하지 못했습니다.');}};
 const [target,setTarget]=useState('all'),[objects,setObjects]=useState<ModelObject[]>([]);
 const [newSample,setNewSample]=useState<Sample|null>(null),[folded,setFolded]=useState(false);
 const viewer=useRef<ViewerHandle>(null),viewport=useRef<HTMLDivElement>(null);const currentVersion=versions.find(v=>v.id===selected);const sourceSample=currentVersion?newSample:samples.find(s=>s.id===selected);const displayed=sourceSample;
 const [inputDirty,setInputDirty]=useState(false);
 const [drafts,setDrafts]=useState<Awaited<ReturnType<typeof listChatDrafts>>>([]);
 useEffect(()=>{if(!menu)return;let stale=false;listChatDrafts().then(rows=>{if(!stale)setDrafts(rows);}).catch(()=>setError('대화 초안을 읽지 못했습니다.'));return()=>{stale=true;};},[menu,inputDirty]);
 const [workspaceReady,setWorkspaceReady]=useState(!hosted);
 const [directory,setDirectory]=useState<Directory|null>(null);
 const sync=useRef<ReturnType<typeof startWorkspaceSync>|null>(null);
 const restoreReview=useCallback(async(key:string)=>{await sync.current?.restoreNote(key);},[]);
 const selectionSequence=useRef(0),[opening,setOpening]=useState(false);
 const [syncStatus,setSyncStatus]=useState('계정 동기화 대기 중');
 useEffect(()=>{
  if(!hosted||!workspaceReady)return;
  let mounted=true;
  const service=startWorkspaceSync({directory:setDirectory,status:setSyncStatus,version:v=>setVersions(old=>old.some(x=>x.id===v.id)?old:[...old,v]),
   notes:()=>{void listChatDrafts().then(rows=>{if(mounted)setDrafts(rows);});},
   settings:()=>{setAppearance(loadFinishes());window.dispatchEvent(new Event('ideastage-layout'));}});
  sync.current=service;return()=>{mounted=false;service.stop();sync.current=null;};
 },[workspaceReady]);
 useEffect(()=>{
  if(!hosted)return;
  const receive=(event:Event)=>{if((event as CustomEvent).detail===selected&&!dirty&&!marking)void readNote(selected).then(n=>{if(n)setNote(n);});};
  window.addEventListener('ideastage-remote-note',receive);return()=>window.removeEventListener('ideastage-remote-note',receive);
 },[selected,dirty,marking]);
 const heads=new Map((directory?.versions||[]).map(v=>[v.id,v]));
 for(const v of versions)heads.set(v.id,v);
 const groups=chatGroups([...heads.values()]);
 const chatKey=groups.find(g=>g.ids.has(selected))?.chatId||selected||'create';
 const jobs=useRef(new Map<string,{controller:AbortController;label:string;estimate:string;start:number;committing:boolean}>());
 const [,refresh]=useState(0);const redrawJobs=()=>refresh(n=>n+1);
 const visible=useRef(selected);visible.current=selected;
 const job=jobs.current.get(chatKey),busy=!!job,anyBusy=jobs.current.size>0;
 const [unread,setUnread]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem(workspaceKey('unread-chats'))||'[]');}catch{return [];}});
 useEffect(()=>{localStorage.setItem(workspaceKey('unread-chats'),JSON.stringify(unread));},[unread]);
 useEffect(()=>{const read=()=>{if(!document.hidden)setUnread(old=>old.includes(chatKey)?old.filter(k=>k!==chatKey):old);};document.addEventListener('visibilitychange',read);return()=>document.removeEventListener('visibilitychange',read);},[chatKey]);
 const [dark,setDark]=useState(()=>localStorage.getItem('ideastage-display')==='dark');
 const publishedDrafts=new Set([...heads.values()].map(v=>v.draftId));
 const draftHeads=new Map((directory?.drafts||[]).map(d=>[d.id,d]));
 for(const d of drafts)draftHeads.set(d.id,d);
 const chats=[...groups.map(g=>({key:g.chatId,id:g.latest.id,title:g.title,date:g.latest.createdAt,active:g.ids.has(selected)})),...[...draftHeads.values()].filter(d=>!publishedDrafts.has(d.id)).map(d=>({key:d.id,id:d.id==='create'?'':d.id,title:d.title,date:d.updatedAt,active:(selected||'create')===d.id}))].sort((a,b)=>b.date.localeCompare(a.date));
 const [mediaBusy,setMediaBusy]=useState(false);
 const workLabel=job?.label||'',estimated=job?.estimate||'',elapsed=job?Math.floor((Date.now()-job.start)/1000):0;
 useEffect(()=>{if(!anyBusy)return;const timer=setInterval(redrawJobs,1000);return()=>clearInterval(timer);},[anyBusy]);
 const update=useUpdates(dirty||marking||inputDirty,anyBusy||saving||mediaBusy);
 useEffect(()=>{fetch(import.meta.env.BASE_URL+'samples.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(setSamples).catch(()=>setError('라이브러리를 불러오지 못했습니다.'));listVersions().then(async v=>{
  setVersions(old=>[...v,...old.filter(model=>!v.some(found=>found.id===model.id))]);
  const last=localStorage.getItem(workspaceKey('ideation-last-model'));
  const initial=hosted?await initialHostedChat(v.some(model=>model.draftId==='create'),last):last;
  if(initial&&(initial.startsWith('chat:')||v.some(x=>x.id===initial)))setSelected(initial);
  setWorkspaceReady(true);
 }).catch(()=>{setError('이 기기의 작업을 읽지 못했습니다.');if(hosted)setWorkspaceReady(true);});if(isIPad()&&!isStandalone()&&!sessionStorage.getItem('installation-intro-dismissed'))setInstall(true);},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(t);},[toast]);
 useEffect(()=>{if(!currentVersion){setNewSample(null);return;}const s=versionSample(currentVersion);setNewSample(s);return()=>{URL.revokeObjectURL(s.glb);URL.revokeObjectURL(s.cad);};},[currentVersion]);
 useEffect(()=>{let stale=false;setNoteLoading(true);setDirty(false);setTarget('all');if(!selected){setObjects([]);setReady(false);}readNote(selected).then(n=>{if(!stale)setNote(n||empty());}).catch(()=>{if(!stale){setNote(empty());setError('수정 초안을 읽지 못했습니다.');}}).finally(()=>{if(!stale)setNoteLoading(false);});if(currentVersion)setObjects(currentVersion.objects);else if(sourceSample)fetch(sourceSample.manifest).then(r=>r.json()).then(m=>{if(!stale)setObjects(m.objects.map((o:any,i:number)=>({id:o.object_id,name:`매스 ${i+1}`,bounds:o.bounds_mm})));}).catch(()=>{if(!stale)setError('모델 정보를 불러오지 못했습니다.');});return()=>{stale=true;};},[selected,sourceSample?.manifest]);
 useEffect(()=>{if(!dirty||noteLoading)return;let alive=true;const t=setTimeout(()=>{setSaving(true);writeNote(selected,{...note,updatedAt:new Date().toISOString()}).then(()=>{if(alive)setDirty(false);}).catch(()=>{if(alive)setError('수정 초안 보관에 실패했습니다. 저장 공간을 확인해 주세요.');}).finally(()=>setSaving(false));},700);return()=>{alive=false;clearTimeout(t);};},[note,selected,dirty,noteLoading]);
 useEffect(()=>{const f=(e:BeforeUnloadEvent)=>{if(dirty||anyBusy){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',f);return()=>window.removeEventListener('beforeunload',f);},[dirty,anyBusy]);
 const edit=(v:Partial<Note>)=>{setNote(n=>({...n,...v}));setDirty(true);};
 const open=(p:Panel)=>{if(busy||mediaBusy)return;setError('');setMenu(false);setAligning(false);setPanel(panel===p?null:p);};
 const choose=async(id:string)=>{if(mediaBusy&&!busy)return;const seq=++selectionSequence.current;setOpening(false);const key=groups.find(g=>g.ids.has(id))?.chatId||id||'create';setUnread(old=>old.filter(k=>k!==key));if(id===selected){setMenu(false);setPanel(null);return;}try{
  if(hosted&&sync.current){setOpening(true);try{await sync.current.open(id);}catch{if(seq===selectionSequence.current)setError('채팅을 불러오지 못했습니다. 연결을 확인하고 다시 눌러 주세요.');return;}finally{if(seq===selectionSequence.current)setOpening(false);}}
  if(seq!==selectionSequence.current)return;
  if(dirty)await writeNote(selected,note);if(seq!==selectionSequence.current)return;setReady(false);visible.current=id;setSelected(id);setMenu(false);localStorage.setItem(workspaceKey('ideation-last-model'),id);setMarking(false);setMeasuring(false);setRedo([]);setPanel(null);setError('');}catch{setError('수정 초안 저장에 실패했습니다.');}};
 const [redoVersions,setRedoVersions]=useState<Record<string,string>>({});
 const undoTarget=currentVersion?.parent??(currentVersion?.draftId==='create'?'':currentVersion?.draftId);
 const redoTarget=redoVersions[selected]??versions.filter(v=>v.parent===selected).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]?.id;
 type MaterialChange={target:string;before?:Finish;after:Finish;gesture:number};
 const timelines=useRef(new Map<string,{entries:MaterialChange[];cursor:number}>());
 const gesture=useRef(Date.now());
 const historyKey=workspaceKey('material-history:'+selected);
 if(selected&&!timelines.current.has(selected)){
  let history:{entries:MaterialChange[];cursor:number}={entries:[],cursor:0};
  try{
   const saved=JSON.parse(localStorage.getItem(historyKey)||'null');
   if(Array.isArray(saved?.entries)&&Number.isInteger(saved.cursor)&&saved.cursor>=0&&saved.cursor<=saved.entries.length)history=saved;
  }catch{/* Local history can be rebuilt from subsequent edits. */}
  timelines.current.set(selected,history);
 }
 const timeline=timelines.current.get(selected);
 const persistHistory=()=>{try{localStorage.setItem(historyKey,JSON.stringify(timelines.current.get(selected)));}catch{/* Undo remains available in this session. */}};
 const materialTarget=ready&&target!=='all'&&objects.find(o=>o.id===target);
 const editMaterial=(next:Finish)=>{
  if(!materialTarget)return;
  const before=materials[target];
  if(JSON.stringify(before)===JSON.stringify(next))return;
  const history=timeline||{entries:[],cursor:0};
  history.entries.splice(history.cursor);
  const last=history.entries[history.cursor-1];
  if(last&&last.target===target&&last.gesture===gesture.current)last.after=next;
  else{history.entries.push({target,before,after:next,gesture:gesture.current});history.cursor++;}
  timelines.current.set(selected,history);
  setRedoVersions(old=>({...old,[selected]:''}));persistHistory();
  saveFinishes(selected,{...materials,[target]:next});
 };
 const replayMaterial=(forward:boolean)=>{
  if(!timeline)return false;
  const change=timeline.entries[timeline.cursor+(forward?0:-1)];
  if(!change)return false;
  const expected=forward?change.before:change.after;
  if(JSON.stringify(materials[change.target])!==JSON.stringify(expected)){
   timeline.entries=[];timeline.cursor=0;persistHistory();setToast('다른 기기에서 바뀐 재질을 유지했습니다.');return true;
  }
  const next={...materials},value=forward?change.after:change.before;
  if(value)next[change.target]=value;else delete next[change.target];
  timeline.cursor+=forward?1:-1;gesture.current++;persistHistory();
  saveFinishes(selected,next);return true;
 };
 const undoModel=()=>{if(replayMaterial(false))return;if(undoTarget===undefined)return;setRedoVersions(old=>({...old,[undoTarget]:selected}));void choose(undoTarget);};
 const startMarkup=(index?:number)=>{if(!ready||noteLoading)return;setMeasuring(false);setMenu(false);setAligning(false);setPanel(null);const views=[...(note.views||[])];const active={strokes:note.strokes,snapshot:note.snapshot,camera:note.camera,aspect:note.aspect};
 if(index!==undefined){const view=index<0?active:views.splice(index,1)[0];if(!view)return;if(index>=0&&active.strokes.length)views.push(active);edit({...view,views});if(view.camera){if(view.camera.fov)setFov(view.camera.fov);setMode(view.camera.mode as ViewMode);viewer.current?.restore(view.camera);}}
 else {if(active.strokes.length)views.push(active);if(views.length>=8){setError('한 번에 스케치 8장까지 추가할 수 있습니다.');return;}setRedo([]);const rect=viewport.current!.getBoundingClientRect();edit({views,strokes:[],snapshot:viewer.current?.capture(true),camera:viewer.current?.camera(),aspect:rect.width/rect.height});}setMarking(true);};
 const currentMeshes=async()=>{if(currentVersion?.meshes)return currentVersion.meshes;if(!sourceSample)throw Error('모델이 없습니다.');const r=await fetch(sourceSample.glb);if(!r.ok)throw Error('원본 모델을 읽지 못했습니다.');return (await importGLB(new Uint8Array(await r.arrayBuffer()))).meshes;};
 const correctionRoot=groups.find(g=>g.ids.has(selected));
 const original=correctionRoot&&versions.find(v=>correctionRoot.ids.has(v.id)&&!v.parent);
 const rememberCorrection=!!(currentVersion?.parent&&original?.approvedCandidate&&currentVersion.meshes?.length&&currentVersion.meshes.every(m=>m.recipe));
 const rememberModel=async()=>{
  let candidate=currentVersion?.approvedCandidate;
  if(rememberCorrection&&original?.approvedCandidate&&currentVersion?.meshes){
   const finishes=currentVersion.meshes.flatMap(m=>{
    const f=materials[m.id]||materials.all;if(!f)return [];const preset=finishPresets[f.kind];
    return [{id:m.id,finish:{kind:f.kind,color:f.color,opacity:f.opacity??preset.opacity,roughness:f.roughness??preset.roughness,ior:f.ior??1.5}}];
   });
   candidate={signature:original.approvedCandidate.signature,plan:{status:'plan',summary:currentVersion.summary||'승인한 수정 모델',questions:[],edits:[],objects:currentVersion.meshes.map(m=>m.recipe),finishes}};
  }
  if(!candidate)return;try{const r=await studioFetch('/api/memory-save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(candidate)});if(!r.ok)throw Error();setToast('이 입력의 모델을 내 계정에 기억했습니다.');}catch{setError('모델 기억을 저장하지 못했습니다.');}};
 const followupKey='followup:'+(selected||'create');
 const [question,setQuestion]=useState({key:'',text:''});
 useEffect(()=>{
  let active=true;
  const load=()=>readNote(followupKey).then(n=>{if(active)setQuestion({key:followupKey,text:n?.text||''});}).catch(()=>{});
  const receive=(e:Event)=>{if((e as CustomEvent).detail===followupKey)void load();};
  void load();window.addEventListener('ideastage-remote-note',receive);
  return()=>{active=false;window.removeEventListener('ideastage-remote-note',receive);};
 },[followupKey]);
 const stopGeneration=()=>{if(job){job.controller.abort();job.label='생성 중지 중…';redrawJobs();}};
 const aiProduce=async(input:AIInput)=>{if(jobs.current.has(chatKey))return;const controller=new AbortController();
 const task={controller,label:'',estimate:'',start:Date.now(),committing:false};jobs.current.set(chatKey,task);
 const stages:Record<string,number>={};let phase='prepare',mark=performance.now(),outcome='failed';const began=mark;
 const track=(next:string)=>{const now=performance.now();stages[phase]=(stages[phase]||0)+now-mark;phase=next;mark=now;};
 const progress=(key:string,label:string)=>{if(phase!==key)track(key);setWorkLabel(label);};
 const onState=(queued:boolean)=>progress(queued?'queue':'plan',queued?'AI 대기열에서 대기 중…':'AI 형상 계획 생성 중…');
 const setWorkLabel=(label:string)=>{task.label=label;redrawJobs();};const setEstimated=(estimate:string)=>{task.estimate=estimate;redrawJobs();};
 const signal=controller.signal;let ticket:string|undefined;const revise=!!sourceSample;setWorkLabel('입력과 참고 자료 준비 중…');setError('');try{
  if(input.footprintAspect&&!revise){
   progress('mesh','스케치 윤곽으로 매스 생성 중…');
   const output=await meshJob({type:'sketch-mass',strokes:input.strokes,aspect:input.footprintAspect},signal);
   signal.throwIfAborted();task.committing=true;progress('save','평면 매스 저장 중…');
   await commitVersion({...output,id:crypto.randomUUID(),draftId:selected||'create',title:'스케치 평면 매스',createdAt:new Date().toISOString(),
    source:'sketch-mass',intent:{...empty(),text:'스케치 평면을 매스로 만들기',strokes:input.strokes,aspect:input.footprintAspect},
    assets:input.assets,summary:'그린 평면 윤곽으로 만든 매스 · 가정한 긴 변 20 m, 높이 3 m'}, {},task.start);
   outcome='sketch-mass';return;
  }
  if(input.scanHeight&&input.assets[0]?.outlines){progress('mesh','회전 실루엣으로 외형 복원 중…');const output=await meshJob({type:'turntable',frames:input.assets[0].outlines,height:input.scanHeight},signal);signal.throwIfAborted();task.committing=true;progress('save','모델 저장 중…');await commitVersion({...output,id:crypto.randomUUID(),draftId:selected||'create',title:input.prompt.trim().slice(0,40)||'회전 영상 복원',createdAt:new Date().toISOString(),source:'turntable-hull',intent:{...empty(),text:input.prompt},assets:input.assets,summary:'회전 실루엣의 외형 근사 · 투영 윤곽 일치도 '+Math.round((output.agreement||0)*100)+'% · 기준 높이 '+input.scanHeight+' m'},{},task.start);outcome='scan';return;}
  const meshes=revise?await currentMeshes():[];
  const followup=await readNote(followupKey),pending=followup?.exchanges||[];
  const known=new Map(versions.map(v=>[v.id,v]));
  let parent=currentVersion?.parent;
  const visited=new Set<string>();
  while(sync.current&&parent&&!visited.has(parent)){
   visited.add(parent);
   if(!known.has(parent)){
    await sync.current.restoreVersion(parent);
    const prior=await fullVersion(parent);if(!prior)break;
    known.set(parent,versionSummary(prior));
   }
   parent=known.get(parent)?.parent;
  }
  const branch=branchHistory(currentVersion,[...known.values()]);
  const height=revise&&branch[0]?.source==='sketch-mass'&&!pending.length&&!followup?.text&&!input.assets.length&&!input.images.length&&meshes.length===1&&meshes[0].recipe?.kind==='extrude'&&meshes[0].recipe.rotation[0]===0&&meshes[0].recipe.rotation[2]===0?requestedMassHeight(input.prompt):undefined;
  if(height&&currentVersion){
   progress('mesh','평면을 유지하며 높이 변경 중…');
   const output=await meshJob({type:'transform',meshes,change:{target:meshes[0].id,operation:'height',value:height}},signal);
   signal.throwIfAborted();task.committing=true;progress('save','수정 버전 저장 중…');
   await commitVersion({...output,id:crypto.randomUUID(),parent:currentVersion.id,title:currentVersion.title,createdAt:new Date().toISOString(),
    source:'sketch-mass-edit',intent:{...empty(),text:input.prompt},summary:'평면 윤곽 유지 · 높이 '+height/1000+' m'},materials,task.start);
   outcome='sketch-mass';return;
  }
  const conversation=conversationTurns(branch,pending);
  const {images,imageOrigins,palettes,sketchViews}=await modelReferences(input.images,input.assets,followup?.assets||[],branch);
  setEstimated(timeRange(input.model,input.effort,images.length));const started=performance.now();
  signal.throwIfAborted();const guidance=projectGuidance(chatKey);
  let versionFeedback='';
  if(currentVersion){
   const key='review:'+currentVersion.id;
   await restoreReview(key);versionFeedback=(await readNote(key))?.text||'';
  }
  const payload={...(versionFeedback?{versionFeedback}:{}),...(guidance?{projectGuidance:guidance}:{}),designRules:3,supportsFacade:true,prompt:input.prompt,effort:input.effort,outlineHints:referenceOutlines(input.assets,images),stylePreset:input.stylePreset,images,framePalettes:await Promise.all(images.map(image=>palettes.get(image)??frameColors(image))),conversation,pendingTurnCount:Math.min(pending.length,conversation.length),imageOrigins,sketchViews,current:meshes.map(m=>({id:m.id,name:m.name,recipe:m.recipe||null,finish:materials[m.id]||materials.all||null,bounds:objects.find(o=>o.id===m.id)?.bounds})),target:'all',selectedHint:revise?target:null,camera:revise?note.camera:null};
  const startJob=(recovery=false)=>studioFetch(hosted?'/api/model-start':'/api/model-plan',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/x-ndjson','x-ideastage-model':input.model,'x-ideastage-chat':currentVersion?.draftId||groups.find(g=>g.ids.has(selected))?.chatId||selected||'create'},signal:hosted?AbortSignal.timeout(45000):signal,body:JSON.stringify({...payload,requestId:crypto.randomUUID(),effort:recovery?'low':payload.effort})});
  let signature='',reused=false,cached=null;
  if(hosted&&!revise){
   progress('memory','승인한 모델 확인 중…');
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([images.length?'reference-v2':'recipe-v1',input.model,payload])));
   signature=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
   try{const lookup=await studioFetch('/api/memory-get',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({signature}),signal:AbortSignal.any([signal,AbortSignal.timeout(2000)])});if(lookup.ok)cached=(await lookup.json()).plan;}catch{}
  }
  signal.throwIfAborted();reused=!!cached;
  progress('submit',reused?'승인한 모델 복원 중…':'AI 생성 요청 전송 중…');
  let r=cached?Response.json({plan:cached,provenance:{provider:'approved-memory',model:input.model}}):await startJob();
  if(hosted&&r.status===202){const pending=await r.json();ticket=pending.ticket;if(!ticket)throw Error('작업 번호를 받지 못했습니다.');progress('queue','AI 작업 상태 확인 중…');r=await pollJob(ticket,signal,onState);}
  if(!r.ok&&(await r.clone().json().catch(()=>({}))).code==='output_limit'){
   signal.throwIfAborted();ticket=undefined;track('recover');setWorkLabel('출력 한도 복구 중 · 원본 참고 자료로 다시 생성합니다…');r=await startJob(true);
   if(hosted&&r.status===202){ticket=(await r.json()).ticket;if(!ticket)throw Error('작업 번호를 받지 못했습니다.');progress('queue','AI 작업 상태 확인 중…');r=await pollJob(ticket,signal,onState);}
  }
  signal.throwIfAborted();if(!reused&&phase==='submit')progress('plan','AI 형상 계획 수신 중…');const result=await readModelResponse(r,event=>setWorkLabel(event.phase==='receiving'?`형상 정보 받는 중 · ${(event.characters||0).toLocaleString()}자`:event.phase==='validating'?'형상 계획 검증 중…':'AI가 3D 형태를 해석 중…'));
  const newTask=result.plan.turnRelation==='new_request';
  const continued=newTask?[]:pending,priorAssets=newTask?[]:followup?.assets||[];
  const activeAssets=newTask?input.assets.filter(a=>!followup?.assets?.some(p=>p.frames[0]===a.frames[0])):input.assets;
  if(result.plan.status==='needs_clarification'){
   const text=result.plan.questions?.find((q:string)=>q.trim())||result.plan.summary;
   const exchanges=conversationTurns([], [...continued,{request:input.prompt,question:text}]);
   await writeNote(followupKey,{...empty(),text,exchanges,assets:questionAssets(activeAssets,priorAssets,input.prompt,images),updatedAt:new Date().toISOString()});
   if(visible.current===selected)setQuestion({key:followupKey,text});
   outcome='clarification';return 'question' as const;
  }
  if(result.plan.status!=='plan')throw Error(result.plan.summary||'이 형상은 아직 지원하지 않습니다.');
  progress('mesh','3D 메시 생성·검증 중…');const meshStarted=performance.now();const output=await meshJob({type:'plan',plan:result.plan,meshes,target:'all'},signal);
  const v:ModelVersion={...output,...(signature?{approvedCandidate:{signature,plan:result.plan}}:{}),id:crypto.randomUUID(),draftId:!revise?(selected||'create'):undefined,parent:revise?selected:undefined,title:revise?sourceSample!.title:((continued[0]?.request||input.prompt).trim().slice(0,40)||'아이디어'),createdAt:new Date().toISOString(),source:(reused||result.provenance?.provider==='openai')?'ai-mesh':'test-fixture',intent:{...(revise?structuredClone(note):empty()),text:input.prompt,exchanges:continued,stylePreset:input.stylePreset,strokes:revise?structuredClone(note.strokes):input.strokes},assets:[...activeAssets.map(a=>({...a,instruction:priorAssets.find(b=>a.frames[0]===b.frames[0])?.instruction??a.instruction})),...priorAssets.filter(a=>!activeAssets.some(b=>a.frames[0]===b.frames[0]))],provenance:{...result.provenance,timing:{...result.provenance?.timing,meshMs:Math.round(performance.now()-meshStarted)}},summary:result.plan.summary};
  signal.throwIfAborted();task.committing=true;progress("save","모델 저장 중…");await commitVersion(v,{...materials,...Object.fromEntries((result.plan.finishes||[]).map((item:any)=>[item.id,item.finish]))},task.start);if(pending.length){await writeNote(followupKey,{...empty(),updatedAt:new Date().toISOString()});}outcome=reused?"reused":"done";if(!reused)recordTime(input.model,input.effort,images.length,(performance.now()-started)/1000);
 }catch(e){if(signal.aborted){outcome='cancelled';const confirmed=!ticket||await cancelJob(ticket);ticket=undefined;if(!confirmed)setError('중지 요청을 서버에서 확인하지 못했습니다. 이 결과는 적용되지 않습니다.');else setToast('생성을 중지했습니다.');}else setError(e instanceof Error?e.message:'AI 생성에 실패했습니다.');}finally{track('finished');if(hosted)void studioFetch('/api/timing',{method:'POST',headers:{'Content-Type':'application/json','x-ideastage-model':input.model},body:JSON.stringify({id:crypto.randomUUID(),effort:input.effort,outcome,stages:Object.fromEntries(Object.entries(stages).map(([k,v])=>[k,Math.round(v)])),total:Math.round(performance.now()-began)})}).catch(()=>{});if(ticket)void jobRequest('release',ticket).catch(()=>{});jobs.current.delete(chatKey);redrawJobs();}};
 const commitVersion=async(v:ModelVersion,finish:Finishes,start:number)=>{v.finishes=finish;await publishVersion(v);if(hosted)window.dispatchEvent(new Event('ideastage-local-change'));setRedoVersions(old=>({...old,[selected]:v.id}));setToast("모델 생성 완료 · "+Math.max(1,Math.round((Date.now()-start)/1000))+"초 소요");playCompletion();setVersions(old=>[...old,versionSummary(v)]);if(visible.current!==selected||document.hidden){setUnread(old=>[...new Set([...old,chatKey])]);if(visible.current!==selected)return;}visible.current=v.id;setMarking(false);setMeasuring(false);setPanel(null);setReady(false);setSelected(v.id);localStorage.setItem(workspaceKey('ideation-last-model'),v.id);setDirty(false);setNote(empty());};
 return <main className="canvas-app" data-theme={dark?"dark":"light"}>
  <section className="full-viewport" ref={viewport} aria-label="3D 작업 공간">
   {displayed&&<Viewer dark={dark} ref={viewer} sample={displayed} mode={mode} grid={grid} human={human} wire={wire} softness={softness} shadows={shadows} fov={fov} azimuth={azimuth} elevation={elevation} edges={edges} finishes={materials} locked={marking||measuring} measuring={measuring} aligning={aligning} onAligned={()=>{setMode('surface');setAligning(false);}} target={target} onSelect={id=>{if(!marking)setTarget(id);}} onReady={()=>setReady(true)} onError={setError}/>}
   {marking&&<div className="live-markup"><Markup erase={erase} strokes={note.strokes} onChange={strokes=>{edit({strokes});setRedo([]);}} color={ink} active onAspect={()=>{}}/></div>}
  </section>
  <ViewPanel ready={ready} fit={()=>viewer.current?.fit()} align={()=>{setAligning(true);setMeasuring(false);}} measure={()=>{setAligning(false);setMeasuring(!measuring);}} wire={wire} setWire={setWire} orbit={(dx,dy)=>viewer.current?.orbit(dx,dy)} orient={direction=>{setMode("surface");viewer.current?.orient(direction);}} softness={softness} setSoftness={setSoftness} mode={mode} setMode={v=>{setAligning(false);setMode(v);}} fov={fov} setFov={setFov} sun={shadows} setSun={setShadows} azimuth={azimuth} setAzimuth={setAzimuth} elevation={elevation} setElevation={setElevation} edges={edges} setEdges={setEdges} locked={marking} finish={materials[target]||materials.all||defaultFinish} targetName={materialTarget?materialTarget.name:''} beginEdit={()=>{gesture.current++;}} onFinish={editMaterial}/>
  {!marking&&<div className="model-undo glass"><button aria-label="모델 실행 취소" title="모델 실행 취소" disabled={(!timeline?.cursor&&undoTarget===undefined)||busy||mediaBusy} onClick={undoModel}><Undo2/></button><button aria-label="모델 다시 실행" title="모델 다시 실행" disabled={(!(timeline&&timeline.cursor<timeline.entries.length)&&!redoTarget)||busy||mediaBusy} onClick={()=>{if(!replayMaterial(true)&&redoTarget)void choose(redoTarget);}}><Redo2/></button></div>}
  <div className="unified-menu glass">
   <button className="menu-toggle" aria-label="메뉴" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu/></button>
   {menu&&<nav aria-label="작업 메뉴" className="menu-content">
    <button className="new-chat" disabled={mediaBusy&&!busy} onClick={()=>void choose('chat:'+crypto.randomUUID())}><SquarePen size={18}/>새 채팅</button>
    {hosted&&(opening||syncStatus!=='계정 동기화 완료')&&<p className="context-note" role="status">{opening?'선택한 채팅을 불러오는 중…':!directory&&syncStatus==='계정 동기화 중…'?'서버에서 채팅 목록을 불러오는 중…':syncStatus}{syncStatus.includes('재시도')&&<button onClick={()=>window.dispatchEvent(new Event('ideastage-sync-now'))}>다시 시도</button>}</p>}
    <ChatProjects revision={currentVersion?.parent?{chat:chatKey,text:currentVersion.intent.text.trim()}:undefined} unread={unread} chats={chats} disabled={mediaBusy&&!busy} choose={choose}/>
    <div className="menu-grid">{hosted&&(currentVersion?.approvedCandidate||rememberCorrection)&&<button onClick={()=>void rememberModel()}>{rememberCorrection?'원래 입력에 수정 결과 기억':'이 입력의 모델 기억'}</button>}
     <button onClick={()=>open('export')} disabled={!ready||busy}><Upload/>내보내기</button>
     <button aria-label="앱 정보와 업데이트" onClick={()=>open('settings')}><Settings2/>설정</button>
    </div>
   </nav>}
  </div>
  {aligning&&<div className="sketch-actions glass" role="status"><span>정렬할 면을 선택하세요</span><button onClick={()=>setAligning(false)}>취소</button></div>}
  {marking&&<div className="sketch-actions glass"><InkColor value={ink} change={v=>{setErase(false);setInk(v);}}/><button type="button" aria-pressed={erase} onClick={()=>setErase(!erase)}>지우개</button><button aria-label="마크업 실행 취소" disabled={!note.strokes.length} onClick={()=>{setRedo(r=>[...r,note.strokes.at(-1)!]);edit({strokes:note.strokes.slice(0,-1)});}}><Undo2 size={18}/></button><button aria-label="마크업 다시 실행" disabled={!redo.length} onClick={()=>{edit({strokes:[...note.strokes,redo.at(-1)!]});setRedo(r=>r.slice(0,-1));}}><Redo2 size={18}/></button><button onClick={()=>{setMarking(false);setPanel(null);}}>요청에 추가</button></div>}
  {panel&&<section className="floating-panel glass" role="dialog" aria-label={panelNames[panel]}>
   <div className="panel-title"><h2>{panelNames[panel]}</h2><button aria-label="패널 닫기" disabled={busy||mediaBusy} onClick={()=>setPanel(null)}><X size={20}/></button></div>

   {panel==='library'&&<><button className="secondary wide" onClick={()=>void choose('').then(()=>setPanel(null))}>빈 작업 열기</button>{chronologicalVersions(versions).reverse().map(v=><button className="library-row" key={v.id} onClick={()=>void choose(v.id)}><Box size={20}/><span>{v.title}<small>{new Date(v.createdAt).toLocaleString('ko-KR')}</small></span>{selected===v.id&&<Check size={17}/>}</button>)}</>}
   {(panel==='history'||panel==='chatHistory')&&<VersionHistory versions={panel==='history'?versions:versions.filter(v=>groups.find(g=>g.ids.has(selected))?.ids.has(v.id))} selected={selected} onChoose={id=>void choose(id)}/>}
   {(panel==='chatHistory'||panel==='history')&&currentVersion&&<ModelReview key={currentVersion.id} id={currentVersion.id} restore={restoreReview} document={()=>reviewDocument(currentVersion.id,async id=>{
    await sync.current?.restoreVersion(id);
    const key='review:'+id;await restoreReview(key);
    const version=await fullVersion(id);if(!version)return;
    return {version,feedback:(await readNote(key))?.text||''};
   },projectGuidance(chatKey))}/>}
   {panel==='export'&&sourceSample&&<><ModelExport key={selected+JSON.stringify(materials)} title={sourceSample.title} meshes={async()=>(await currentMeshes()).map(m=>{const f=materials[m.id]||materials.all;return f?{...m,finish:{...finishPresets[f.kind],...f}}:m;})}/></>}
   {panel==='settings'&&<><label className="setting-row">화면 모드<select value={dark?'dark':'light'} onChange={e=>{setDark(e.target.value==='dark');localStorage.setItem('ideastage-display',e.target.value);}}><option value="light">라이트</option><option value="dark">다크</option></select></label><button className="setting-row" onClick={()=>setPanel('history')}>버전 이력</button><ChatGPTConnection busy={busy||mediaBusy}/><button className="setting-row" aria-pressed={shadows} onClick={()=>setShadows(!shadows)}>그림자 {shadows?'켜짐':'꺼짐'}</button><button className="setting-row" onClick={()=>setGrid(!grid)}>그리드 {grid?'켜짐':'꺼짐'}</button><button className="setting-row" onClick={()=>setHuman(!human)}>인체 기준 {human?'켜짐':'꺼짐'}</button><button className="setting-row" onClick={()=>setWire(!wire)}>와이어프레임 {wire?'켜짐':'꺼짐'}</button><button className="setting-row" onClick={()=>setInstall(true)}>홈 화면에 설치</button><button className="secondary wide" disabled={update.status==='available'&&(anyBusy||dirty||marking||inputDirty||mediaBusy)} onClick={()=>void (update.status==='available'?update.apply():update.check())}>{update.status==='available'?'업데이트 적용':'업데이트 확인'}</button><p className="context-note">{update.status==='current'?'최신 버전':update.status==='offline'?'오프라인':update.status==='error'?'업데이트 확인 실패':update.status==='available'?'업데이트 대기':'업데이트 확인 중'}</p><p className="context-note" role="status">{hosted?syncStatus:'작업은 이 기기에 저장됩니다.'}</p>{hosted&&<button className="secondary wide" onClick={()=>window.dispatchEvent(new Event('ideastage-sync-now'))}>지금 동기화</button>}</>}
  </section>}
  <section className={"chat-dock glass"+(folded?" folded":"")} aria-label="모델 대화 입력" hidden={marking}>
   <button className="fold-chat" aria-label={folded?"채팅 열기":"접기"} aria-expanded={!folded} onClick={()=>setFolded(!folded)}>{folded?<MessageCircle/>:<ChevronDown/>}</button><div hidden={folded}>
   {workspaceReady&&<AIComposer question={question.key===followupKey?question.text:''} onHistory={()=>setPanel("chatHistory")} stopGeneration={job&&!job.committing&&!job.controller.signal.aborted?stopGeneration:undefined} progress={busy?[workLabel,estimated,elapsed+"초 경과"].filter(Boolean).join(" · "):""} key={selected||'create'} context={selected||'create'} intent={sourceSample?note:undefined} busy={busy} onSubmit={aiProduce} onError={setError} onActivity={setMediaBusy} onDraftChange={setInputDirty} onSketch={sourceSample?startMarkup:undefined} onRemoveSketch={index=>{if(index!==undefined&&index>=0){edit({views:note.views?.filter((_,i)=>i!==index)});return;}edit({strokes:[],snapshot:undefined,camera:undefined,aspect:undefined});setRedo([]);}}/>}</div>
  </section>
  {error&&<div className="floating-alert glass" role="alert"><span>{error}</span><button aria-label="오류 닫기" onClick={()=>setError('')}><X size={18}/></button></div>}
  {install&&<Install close={()=>{setInstall(false);sessionStorage.setItem('installation-intro-dismissed','1');}}/>}
  {toast&&<div className="toast" role="status">{toast}</div>}
 </main>;
}
