import {enableCompletionSound} from './completion';
import {timeRange} from './time-estimate';
import {InkColor} from './ColorSpectrum';
import {useEffect,useRef,useState} from 'react';
import {History,Paperclip,Mic,Square,Camera,Pencil,ArrowUp,X} from 'lucide-react';
import Markup from './Markup';
import ModelPicker from './ModelPicker';
import {useVoiceInput} from './useVoiceInput';
import {useChatGPTSession} from './SessionGate';
import {prepareMedia,sketchImage} from './media';
import type {InputAsset} from './media';
import type {Note,Stroke} from './types';
import {readNote,writeNote} from './storage';
function SketchThumbnail({view}:{view:Pick<Note,'strokes'|'snapshot'>}){
 const [src,setSrc]=useState('');
 useEffect(()=>{let active=true;void sketchImage(view.strokes,view.snapshot).then(url=>{if(active)setSrc(url);}).catch(()=>{});return()=>{active=false;};},[view.strokes,view.snapshot]);
 return src?<img src={src} alt="스케치 미리보기"/>:null;
}
export type AIInput={footprintAspect?:number;scanHeight?:number;model:string;effort:string;stylePreset:string;prompt:string;images:string[];assets:InputAsset[];strokes:Stroke[]};
export default function AIComposer({question,stopGeneration,progress,onHistory,context,intent,busy,onSubmit,onError,onActivity,onSketch,onRemoveSketch,onDraftChange}:{question:string;stopGeneration?:()=>void;progress:string;onHistory:()=>void;context:string;intent?:Note;busy:boolean;onSubmit:(input:AIInput)=>Promise<void|'question'>;onError:(s:string)=>void;onActivity:(busy:boolean)=>void;onSketch?:(index?:number)=>void;onRemoveSketch?:(index?:number)=>void;onDraftChange?:(dirty:boolean)=>void}){
 const [prompt,setPrompt]=useState(''),[assets,setAssets]=useState<InputAsset[]>([]),[strokes,setStrokes]=useState<Stroke[]>([]),[drawing,setDrawing]=useState(false),[loading,setLoading]=useState(true),[processing,setProcessing]=useState(false),[live,setLive]=useState(false),[recording,setRecording]=useState(false);
 const camera=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),recorder=useRef<MediaRecorder|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),mounted=useRef(true),draft=useRef<Note>({text:'',strokes:[],updatedAt:''});
 const [aspect,setAspect]=useState<number>();
 const [scan,setScan]=useState(false),[height,setHeight]=useState("");
 const [erase,setErase]=useState(false);const [ink,setInk]=useState("#394b3b");
 const tablet=navigator.maxTouchPoints>1&&/Mac|iPad/.test(navigator.platform);
 const [typing,setTyping]=useState(false);
 const inputRef=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{if(typing)inputRef.current?.focus();},[typing]);
 useEffect(()=>{const viewport=window.visualViewport;if(!viewport)return;const sync=()=>document.documentElement.style.setProperty('--keyboard-inset',typing?Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px':'0px');sync();viewport.addEventListener('resize',sync);viewport.addEventListener('scroll',sync);return()=>{viewport.removeEventListener('resize',sync);viewport.removeEventListener('scroll',sync);document.documentElement.style.removeProperty('--keyboard-inset');};},[typing]);
 const acquisition=useRef(0);
 const saveSequence=useRef(0);const {status}=useChatGPTSession();
 const loaded=useRef(false);loaded.current=!loading;
 useEffect(()=>()=>{if(loaded.current)void writeNote('ai:'+context,draft.current).catch(()=>{});},[context]);
 useEffect(()=>{
  let active=true;
  const receive=(e:Event)=>{if((e as CustomEvent).detail!=='ai:'+context||document.activeElement===inputRef.current)return;
   void readNote('ai:'+context).then(n=>{if(active&&n&&n.updatedAt>=draft.current.updatedAt){setPrompt(n.text);setAssets(n.assets||[]);setStrokes(n.strokes);setAspect(n.aspect);}});};
  window.addEventListener('ideastage-remote-note',receive);
  return()=>{active=false;window.removeEventListener('ideastage-remote-note',receive);};
 },[context]);
 const voice=useVoiceInput(text=>setPrompt(p=>(p+(p?'\n':'')+text).slice(0,12000)),onError);
 const preset='default';const levels=status?.model==='gpt-6.1-sol'?['none','low','medium','high','xhigh']:['low','medium','high','xhigh','max'];const [depth,setDepth]=useState(()=>Number(localStorage.getItem('ideastage-depth')??2));
 const [modelChanging,setModelChanging]=useState(false);
 const blocked=busy||loading||processing||recording||voice.listening||modelChanging;
 useEffect(()=>{onActivity(processing||live||recording||voice.listening||modelChanging);return()=>onActivity(false);},[processing,live,recording,voice.listening,modelChanging]);
 useEffect(()=>{mounted.current=true;let stale=false;readNote('ai:'+context).then(n=>{if(!stale){setPrompt(n?.text||intent?.text||'');setAssets((n?.assets||[]).filter(a=>a.kind!=='audio'));setStrokes(n?.strokes||[]);setAspect(n?.aspect);}}).catch(()=>onError('AI 입력 초안을 읽지 못했습니다.')).finally(()=>{if(!stale)setLoading(false);});return()=>{stale=true;mounted.current=false;stream.current?.getTracks().forEach(t=>t.stop());if(recorder.current?.state==='recording')recorder.current.stop();if(timer.current)clearTimeout(timer.current);};},[context]);
 useEffect(()=>{if(loading)return;const sequence=++saveSequence.current;onDraftChange?.(true);draft.current={text:prompt,strokes,aspect,assets,stylePreset:preset,updatedAt:new Date().toISOString()};const t=setTimeout(()=>{void writeNote('ai:'+context,draft.current).then(()=>{if(sequence===saveSequence.current)onDraftChange?.(false);}).catch(()=>onError('첨부 초안 저장에 실패했습니다. 저장 공간을 확인해 주세요.'));},400);return()=>clearTimeout(t);},[prompt,strokes,aspect,assets,preset,loading,context]);
 const add=async(files:File[])=>{if(!files.length)return;setProcessing(true);try{const additions:InputAsset[]=[];for(const f of files)additions.push(await prepareMedia(f));const combined=[...assets,...additions];if(combined.length>8||combined.reduce((n,a)=>n+(a.blob?.size||0),0)>100*1024*1024)throw Error('첨부는 최대 8개, 총 100MB까지 가능합니다.');if(mounted.current)setAssets(combined);}catch(e){if(mounted.current)onError(e instanceof Error?e.message:'첨부를 읽지 못했습니다.');}finally{if(mounted.current)setProcessing(false);}};
 const stop=()=>{acquisition.current++;if(recorder.current?.state==='recording')recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setLive(false);};
 useEffect(()=>{if(!status?.connected){stop();voice.stop();}},[status?.connected]);
 const start=async()=>{const generation=++acquisition.current;try{setLive(true);const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});if(!mounted.current||generation!==acquisition.current){s.getTracks().forEach(t=>t.stop());return;}stream.current=s;if(camera.current){camera.current.srcObject=s;await camera.current.play();}}catch{stop();onError('카메라를 사용할 수 없습니다. 권한을 확인하거나 파일을 첨부해 주세요.');}};
 const photo=()=>{const v=camera.current;if(!v?.videoWidth)return;const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d')!.drawImage(v,0,0);c.toBlob(blob=>{if(blob)void add([new File([blob],'촬영.jpg',{type:'image/jpeg'})]);},'image/jpeg',.9);stop();};
 const record=()=>{if(!stream.current||!window.MediaRecorder){onError('이 브라우저는 영상 녹화를 지원하지 않습니다. 파일 촬영을 사용해 주세요.');return;}try{const r=new MediaRecorder(stream.current),chunks:BlobPart[]=[];let bytes=0;recorder.current=r;r.ondataavailable=e=>{bytes+=e.data.size;if(bytes>100*1024*1024){r.stop();return;}chunks.push(e.data);};r.onstop=()=>{if(timer.current)clearTimeout(timer.current);stream.current?.getTracks().forEach(t=>t.stop());if(!mounted.current)return;setRecording(false);setLive(false);if(bytes>100*1024*1024){onError('영상은 100MB 이하로 촬영해 주세요.');return;}void add([new File(chunks,'촬영.'+(r.mimeType.includes('mp4')?'mp4':'webm'),{type:r.mimeType})]);};r.start(1000);setRecording(true);timer.current=setTimeout(()=>{if(r.state==='recording')r.stop();},55000);}catch{onError('영상 촬영을 시작하지 못했습니다.');stop();}};
 const scanAvailable=!intent&&assets.length===1&&(assets[0].outlines?.length||0)>=16;
 const canSend=(!scanAvailable||!scan||height===''||Number(height)>0&&Number(height)<=20000)&&!blocked&&!live&&!!(prompt.trim()||assets.some(a=>a.kind!=='audio')||strokes.length||intent?.strokes.length||intent?.views?.length);
 const plainSketch=!intent&&!question&&!prompt.trim()&&!assets.length;
 const fastMass=plainSketch&&strokes.length>0&&!!aspect;
 const submit=async(footprint=false)=>{enableCompletionSound();setProcessing(true);try{await writeNote('ai:'+context,draft.current);const images=assets.flatMap(a=>a.frames),savedAssets=[...assets];if(strokes.length){const image=await sketchImage(strokes,undefined,aspect);images.push(image);savedAssets.push({id:crypto.randomUUID(),name:'입력 스케치',kind:'image',frames:[image],times:[0],aspect,strokes:structuredClone(strokes)});}for(const view of [...(intent?.views||[]),...(intent?.strokes.length?[intent]:[])]){const image=await sketchImage(view.strokes,view.snapshot);images.push(image);savedAssets.push({id:crypto.randomUUID(),name:'모델 스케치',kind:'image',frames:[image],times:[0],camera:view.camera,aspect:view.aspect,strokes:view.strokes});}
 if(images.length>48){const sketchCount=savedAssets.filter(a=>a.strokes?.length).length;const room=48-sketchCount;const photos=images.splice(0,images.length-sketchCount);images.unshift(...Array.from({length:room},(_,i)=>photos[Math.round(i*(photos.length-1)/Math.max(1,room-1))]));}const result=await onSubmit({footprintAspect:footprint&&fastMass?aspect:undefined,scanHeight:scanAvailable&&scan?(height===""?1:Number(height)/100):undefined,model:status?.model||"default",effort:levels[depth],prompt,images,assets:savedAssets,strokes,stylePreset:preset});if(result==='question'&&mounted.current)setPrompt('');}catch(e){onError(e instanceof Error?e.message:'입력을 처리하지 못했습니다.');}finally{if(mounted.current)setProcessing(false);}};
 const [sketchPreview,setSketchPreview]=useState('');
 useEffect(()=>{let stale=false;const lines=intent?.strokes.length?intent.strokes:strokes;if(!lines.length){setSketchPreview('');return;}void sketchImage(lines,intent?.strokes.length?intent.snapshot:undefined,aspect).then(image=>{if(!stale)setSketchPreview(image);}).catch(()=>{if(!stale)setSketchPreview('');});return()=>{stale=true;};},[strokes,aspect,intent?.strokes,intent?.snapshot]);
 return <div className="ai-composer" onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect=blocked?'none':'copy';}}} onDrop={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();if(!blocked&&!live)void add(Array.from(e.dataTransfer.files));}}}>
 {(intent?.views?.length||0)>0&&<div className="dock-attachments">{intent!.views!.map((v,i)=><div className="attachment sketch-thumbnail" key={i}><button disabled={blocked} onClick={()=>onSketch?.(i)}><SketchThumbnail view={v}/>스케치 {i+1} 편집</button><button disabled={blocked} aria-label={'스케치 '+(i+1)+' 삭제'} onClick={()=>onRemoveSketch?.(i)}><X/></button></div>)}</div>}
 {!drawing&&sketchPreview&&<div className="sketch-card"><button className="sketch-preview" aria-label="스케치 편집" disabled={blocked} onClick={()=>onSketch?onSketch(-1):setDrawing(true)}><img src={sketchPreview} alt="스케치 미리보기"/></button><button className="sketch-remove" aria-label="스케치 첨부 삭제" disabled={blocked} onClick={()=>{setStrokes([]);onRemoveSketch?.();setSketchPreview('');setDrawing(false);}}><X size={18}/></button></div>}
 {drawing&&<><InkColor value={ink} change={v=>{setErase(false);setInk(v);}}/><button type="button" aria-pressed={erase} onClick={()=>setErase(!erase)}>지우개</button><div className="input-sketch"><Markup erase={erase} strokes={strokes} onChange={setStrokes} active={!blocked} color={ink} onAspect={setAspect}/></div><button className="text-button" disabled={blocked} onClick={()=>setStrokes(s=>s.slice(0,-1))}>스케치 실행 취소</button></>}
 {(fastMass||(drawing&&plainSketch))&&<button type="button" className="secondary wide" disabled={!fastMass||blocked||live} onClick={()=>void submit(true)}>평면 매스 바로 만들기 · 긴 변 20 m, 높이 3 m</button>}
 {scanAvailable&&<div className="scan-option"><label><input type="checkbox" checked={scan} onChange={e=>setScan(e.target.checked)}/>회전 영상 외형 복원 · 고정 카메라, 한 바퀴</label>{scan&&<label>실제 높이(cm)<input type="number" placeholder="미입력 시 100" value={height} min=".01" max="20000" onChange={e=>setHeight(e.target.value)}/></label>}</div>}
 {assets.length>0&&<div className="dock-attachments">{assets.map(a=><div className="attachment" key={a.id}>{a.kind==='audio'?<Mic/>:<img src={a.frames[0]} alt="첨부 미리보기"/>}<span>{a.name}<small>{a.kind==='video'?'영상 참고':a.kind==='audio'?'음성 · 텍스트로 전달':'이미지 참고'}</small></span><button aria-label={`${a.name} 삭제`} disabled={blocked} onClick={()=>setAssets(s=>s.filter(x=>x.id!==a.id))}><X/></button></div>)}</div>}
 {live&&<div className="live-capture"><video ref={camera} autoPlay playsInline muted/><div className="input-grid">{recording?<button onClick={()=>recorder.current?.stop()}>촬영 완료</button>:<><button disabled={blocked} onClick={photo}>사진 찍기</button><button disabled={blocked} onClick={record}>영상 촬영</button></>}<button onClick={stop}>카메라 닫기</button></div></div>}
 {question&&!busy&&<p className="voice-status" role="status">{question}</p>}
 {voice.listening&&<p role="status" className="voice-status">{voice.interim||'듣고 있어요…'}<small>브라우저 음성 인식으로 텍스트를 입력합니다.</small></p>}
 {tablet&&!typing?<button className="draft-entry" disabled={blocked} onPointerDown={e=>{if(e.pointerType==="pen")e.preventDefault();}} onClick={e=>{if((e.nativeEvent as PointerEvent).pointerType!=="pen")setTyping(true);}}>{prompt||"메시지 입력"}</button>:<textarea ref={inputRef} onBlur={()=>setTyping(false)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.nativeEvent.keyCode!==229){e.preventDefault();if(canSend&&!e.repeat)void submit();}}} aria-label="AI 요청" rows={1} maxLength={12000} value={prompt} disabled={blocked} onChange={e=>setPrompt(e.target.value)} placeholder="어떤 형태를 만들까요? 바꾸고 싶은 점도 말해주세요."/>}
 <div className="composer-tools"><label className="composer-icon file-button" title="사진·영상 첨부"><Paperclip/><input aria-label="사진·영상 첨부" type="file" accept="image/png,image/jpeg,image/webp,video/*" multiple disabled={blocked||live} onChange={e=>{void add(Array.from(e.target.files||[]));e.target.value='';}}/></label>
 <button className="composer-icon" aria-label={voice.listening?'음성 입력 완료':'음성 입력'} title="음성 입력" disabled={!voice.listening&&(blocked||live)} onClick={()=>voice.listening?voice.stop():void voice.start()}>{voice.listening?<Square/>:<Mic/>}</button>
 <button className="composer-icon" aria-label="직접 촬영" title="사진·영상 촬영" disabled={blocked||live} onClick={()=>void start()}><Camera/></button>
 <button className="composer-icon" aria-label={drawing?'스케치 닫기':'스케치 그리기'} title="스케치" disabled={blocked||live} onClick={()=>onSketch?onSketch():setDrawing(!drawing)}><Pencil/></button>
 <label className="effort-control">사고 {["빠름","보통","깊게","매우 깊게","최대"][depth]}<input type="range" aria-label="사고 깊이" min={0} max={4} value={depth} onChange={e=>{setDepth(+e.target.value);localStorage.setItem("ideastage-depth",e.target.value);}}/></label><small className="generation-estimate">{scanAvailable&&scan?"기기에서 복원 · AI 호출 없음":timeRange(status?.model||"default",levels[depth],Math.min(48,assets.reduce((n,a)=>n+a.frames.length,0)+(intent?.views?.length||0)+(intent?.strokes.length||strokes.length?1:0)))}</small><ModelPicker disabled={blocked||live} onChanging={setModelChanging} onError={onError}/>
 <button className="composer-icon" aria-label="채팅 히스토리" disabled={busy} onClick={onHistory}><History/></button>{busy?<button className="composer-send" aria-label="생성 중지" disabled={!stopGeneration} onClick={stopGeneration}><Square/></button>:<button className="composer-send" aria-label="보내기" title="보내기" disabled={!canSend} onClick={()=>void submit()}><ArrowUp/></button>}</div>{busy&&<small role="status">{progress}</small>}
 </div>;
}
