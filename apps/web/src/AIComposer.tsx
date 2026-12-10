import {useEffect,useRef,useState} from 'react';
import {Paperclip,Mic,Square,Camera,Pencil,ArrowUp,X} from 'lucide-react';
import Markup from './Markup';
import ModelPicker from './ModelPicker';
import {stylePresets} from './style-presets.mjs';
import {useVoiceInput} from './useVoiceInput';
import {useChatGPTSession} from './SessionGate';
import {prepareMedia,sketchImage} from './media';
import type {InputAsset} from './media';
import type {Note,Stroke} from './types';
import {readNote,writeNote} from './storage';
export type AIInput={stylePreset:string;prompt:string;images:string[];assets:InputAsset[];strokes:Stroke[]};
export default function AIComposer({context,intent,busy,onSubmit,onError,onActivity,onSketch,onRemoveSketch,onDraftChange}:{context:string;intent?:Note;busy:boolean;onSubmit:(input:AIInput)=>Promise<void>;onError:(s:string)=>void;onActivity:(busy:boolean)=>void;onSketch?:()=>void;onRemoveSketch?:()=>void;onDraftChange?:(dirty:boolean)=>void}){
 const [prompt,setPrompt]=useState(''),[assets,setAssets]=useState<InputAsset[]>([]),[strokes,setStrokes]=useState<Stroke[]>([]),[drawing,setDrawing]=useState(false),[loading,setLoading]=useState(true),[processing,setProcessing]=useState(false),[live,setLive]=useState(false),[recording,setRecording]=useState(false);
 const camera=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),recorder=useRef<MediaRecorder|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),mounted=useRef(true),draft=useRef<Note>({text:'',strokes:[],updatedAt:''});
 const acquisition=useRef(0);
 const saveSequence=useRef(0);const {status}=useChatGPTSession();
 const loaded=useRef(false);loaded.current=!loading;
 useEffect(()=>()=>{if(loaded.current)void writeNote('ai:'+context,draft.current).catch(()=>{});},[context]);
 const voice=useVoiceInput(text=>setPrompt(p=>(p+(p?'\n':'')+text).slice(0,12000)),()=>{},onError);
 const [preset,setPreset]=useState('default');
 const [modelChanging,setModelChanging]=useState(false);
 const blocked=busy||loading||processing||recording||voice.listening||modelChanging;
 useEffect(()=>{onActivity(processing||live||recording||voice.listening||modelChanging);return()=>onActivity(false);},[processing,live,recording,voice.listening,modelChanging]);
 useEffect(()=>{mounted.current=true;let stale=false;readNote('ai:'+context).then(n=>{if(!stale){setPrompt(n?.text||intent?.text||'');setPreset(stylePresets.some(p=>p.id===n?.stylePreset)?n!.stylePreset!:'default');setAssets((n?.assets||[]).filter(a=>a.kind!=='audio'));setStrokes(n?.strokes||[]);}}).catch(()=>onError('AI 입력 초안을 읽지 못했습니다.')).finally(()=>{if(!stale)setLoading(false);});return()=>{stale=true;mounted.current=false;stream.current?.getTracks().forEach(t=>t.stop());if(recorder.current?.state==='recording')recorder.current.stop();if(timer.current)clearTimeout(timer.current);};},[context]);
 useEffect(()=>{if(loading)return;const sequence=++saveSequence.current;onDraftChange?.(true);draft.current={text:prompt,strokes,assets,stylePreset:preset,updatedAt:new Date().toISOString()};const t=setTimeout(()=>{void writeNote('ai:'+context,draft.current).then(()=>{if(sequence===saveSequence.current)onDraftChange?.(false);}).catch(()=>onError('첨부 초안 저장에 실패했습니다. 저장 공간을 확인해 주세요.'));},400);return()=>clearTimeout(t);},[prompt,strokes,assets,preset,loading,context]);
 const add=async(files:File[])=>{if(!files.length)return;setProcessing(true);try{const additions:InputAsset[]=[];for(const f of files)additions.push(await prepareMedia(f));const combined=[...assets,...additions];if(combined.length>8||combined.reduce((n,a)=>n+a.frames.length,0)>10||combined.reduce((n,a)=>n+a.blob.size,0)>100*1024*1024)throw Error('첨부는 최대 8개, 추출 이미지 10장, 총 100MB까지 가능합니다.');if(mounted.current)setAssets(combined);}catch(e){if(mounted.current)onError(e instanceof Error?e.message:'첨부를 읽지 못했습니다.');}finally{if(mounted.current)setProcessing(false);}};
 const stop=()=>{acquisition.current++;if(recorder.current?.state==='recording')recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setLive(false);};
 useEffect(()=>{if(!status?.connected){stop();voice.stop();}},[status?.connected]);
 const start=async()=>{const generation=++acquisition.current;try{setLive(true);const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});if(!mounted.current||generation!==acquisition.current){s.getTracks().forEach(t=>t.stop());return;}stream.current=s;if(camera.current){camera.current.srcObject=s;await camera.current.play();}}catch{stop();onError('카메라를 사용할 수 없습니다. 권한을 확인하거나 파일을 첨부해 주세요.');}};
 const photo=()=>{const v=camera.current;if(!v?.videoWidth)return;const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d')!.drawImage(v,0,0);c.toBlob(blob=>{if(blob)void add([new File([blob],'촬영.jpg',{type:'image/jpeg'})]);},'image/jpeg',.9);stop();};
 const record=()=>{if(!stream.current||!window.MediaRecorder){onError('이 브라우저는 영상 녹화를 지원하지 않습니다. 파일 촬영을 사용해 주세요.');return;}try{const r=new MediaRecorder(stream.current),chunks:BlobPart[]=[];let bytes=0;recorder.current=r;r.ondataavailable=e=>{bytes+=e.data.size;if(bytes>100*1024*1024){r.stop();return;}chunks.push(e.data);};r.onstop=()=>{if(timer.current)clearTimeout(timer.current);stream.current?.getTracks().forEach(t=>t.stop());if(!mounted.current)return;setRecording(false);setLive(false);if(bytes>100*1024*1024){onError('영상은 100MB 이하로 촬영해 주세요.');return;}void add([new File(chunks,'촬영.'+(r.mimeType.includes('mp4')?'mp4':'webm'),{type:r.mimeType})]);};r.start(1000);setRecording(true);timer.current=setTimeout(()=>{if(r.state==='recording')r.stop();},55000);}catch{onError('영상 촬영을 시작하지 못했습니다.');stop();}};
 const canSend=!blocked&&!live&&!!(prompt.trim()||assets.some(a=>a.kind!=='audio')||strokes.length||intent?.strokes.length);
 const submit=async()=>{setProcessing(true);try{await writeNote('ai:'+context,draft.current);const images=assets.flatMap(a=>a.frames),savedAssets=[...assets];if(strokes.length){const image=await sketchImage(strokes);images.push(image);savedAssets.push({id:crypto.randomUUID(),name:'입력 스케치',kind:'image',blob:await(await fetch(image)).blob(),frames:[image],times:[0],strokes:structuredClone(strokes)});}if(intent?.strokes.length)images.push(await sketchImage(intent.strokes,intent.snapshot));await onSubmit({prompt,images,assets:savedAssets,strokes,stylePreset:preset});}catch(e){onError(e instanceof Error?e.message:'입력을 처리하지 못했습니다.');}finally{if(mounted.current)setProcessing(false);}};
 const [sketchPreview,setSketchPreview]=useState('');
 useEffect(()=>{let stale=false;const lines=intent?.strokes.length?intent.strokes:strokes;if(!lines.length){setSketchPreview('');return;}void sketchImage(lines,intent?.strokes.length?intent.snapshot:undefined).then(image=>{if(!stale)setSketchPreview(image);}).catch(()=>{if(!stale)setSketchPreview('');});return()=>{stale=true;};},[strokes,intent?.strokes,intent?.snapshot]);
 return <div className="ai-composer">
 {sketchPreview&&<div className="sketch-card"><button className="sketch-preview" aria-label="스케치 편집" disabled={blocked} onClick={()=>onSketch?onSketch():setDrawing(true)}><img src={sketchPreview} alt="스케치 미리보기"/></button><button className="sketch-remove" aria-label="스케치 첨부 삭제" disabled={blocked} onClick={()=>{setStrokes([]);onRemoveSketch?.();setSketchPreview('');setDrawing(false);}}><X size={18}/></button></div>}
 {drawing&&<><div className="input-sketch"><Markup strokes={strokes} onChange={setStrokes} active={!blocked} color="#394b3b" onAspect={()=>{}}/></div><button className="text-button" disabled={blocked} onClick={()=>setStrokes(s=>s.slice(0,-1))}>스케치 실행 취소</button></>}
 {assets.length>0&&<div className="dock-attachments">{assets.map(a=><div className="attachment" key={a.id}>{a.kind==='audio'?<Mic/>:<img src={a.frames[0]} alt="첨부 미리보기"/>}<span>{a.name}<small>{a.kind==='video'?`영상 참고 · ${a.frames.length}장`:a.kind==='audio'?'음성 · 텍스트로 전달':'이미지 참고'}</small></span><button aria-label={`${a.name} 삭제`} disabled={blocked} onClick={()=>setAssets(s=>s.filter(x=>x.id!==a.id))}><X/></button></div>)}</div>}
 {live&&<div className="live-capture"><video ref={camera} autoPlay playsInline muted/><div className="input-grid">{recording?<button onClick={()=>recorder.current?.stop()}>촬영 완료</button>:<><button disabled={blocked} onClick={photo}>사진 찍기</button><button disabled={blocked} onClick={record}>영상 촬영</button></>}<button onClick={stop}>카메라 닫기</button></div></div>}
 {voice.listening&&<p role="status" className="voice-status">{voice.interim||'듣고 있어요…'}<small>브라우저 음성 인식으로 텍스트를 입력합니다.</small></p>}
 <div className="preset-options" role="group" aria-label="형태 스타일">{stylePresets.map(p=><button key={p.id} aria-pressed={preset===p.id} disabled={blocked||live} className={preset===p.id?'active':''} onClick={()=>setPreset(p.id)}>{p.name}</button>)}</div>
 <textarea onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.nativeEvent.keyCode!==229){e.preventDefault();if(canSend&&!e.repeat)void submit();}}} aria-label="AI 요청" rows={2} maxLength={12000} value={prompt} disabled={blocked} onChange={e=>setPrompt(e.target.value)} placeholder="어떤 형태를 만들까요? 바꾸고 싶은 점도 말해주세요."/>
 <div className="composer-tools"><label className="composer-icon file-button" title="사진·영상 첨부"><Paperclip/><input aria-label="사진·영상 첨부" type="file" accept="image/png,image/jpeg,image/webp,video/*" multiple disabled={blocked||live} onChange={e=>{void add(Array.from(e.target.files||[]));e.target.value='';}}/></label>
 <button className="composer-icon" aria-label={voice.listening?'음성 입력 완료':'음성 입력'} title="음성 입력" disabled={!voice.listening&&(blocked||live)} onClick={()=>voice.listening?voice.stop():void voice.start()}>{voice.listening?<Square/>:<Mic/>}</button>
 <button className="composer-icon" aria-label="직접 촬영" title="사진·영상 촬영" disabled={blocked||live} onClick={()=>void start()}><Camera/></button>
 <button className="composer-icon" aria-label={drawing?'스케치 닫기':'스케치 그리기'} title="스케치" disabled={blocked||live} onClick={()=>onSketch?onSketch():setDrawing(!drawing)}><Pencil/></button>
 <ModelPicker disabled={blocked||live} onChanging={setModelChanging} onError={onError}/>
 <button className="composer-send" aria-label="보내기" title="보내기" disabled={!canSend} onClick={()=>void submit()}><ArrowUp/></button></div>
 </div>;
}
