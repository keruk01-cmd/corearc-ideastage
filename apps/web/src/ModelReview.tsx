import {useEffect,useState} from 'react';
import {readNote,writeNote} from './storage';

type Props={id:string;restore:(key:string)=>Promise<void>;document:()=>Promise<string>};
export default function ModelReview({id,restore,document:build}:Props){
 const key='review:'+id;
 const [text,setText]=useState(''),[saved,setSaved]=useState(''),[ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{
  let active=true;
  void restore(key).then(()=>readNote(key)).then(note=>{
   if(active){setText(note?.text||'');setSaved(note?.text||'');setReady(true);}
  }).catch(()=>{if(active)setStatus('피드백을 읽지 못했습니다. 이력을 다시 열어 주세요.');});
  return()=>{active=false;};
 },[key,restore]);
 async function save(){
  const prior=await readNote(key);
  if((prior?.text||'')!==saved)throw Error('다른 곳에서 피드백이 바뀌었습니다. 이력을 다시 열어 최신 내용을 확인해 주세요.');
  await writeNote(key,{text:text.trim(),strokes:[],updatedAt:new Date().toISOString()});
  setText(text.trim());setSaved(text.trim());
 }
 async function submit(download:boolean){
  setBusy(true);setStatus('');
  try{
   if(text!==saved)await save();
   if(download){
    const content=await build();
    const url=URL.createObjectURL(new Blob([content],{type:'text/markdown;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='ideastage-feedback-'+id+'.md';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   }
   setStatus(download?'Markdown 파일을 만들었습니다.':'이 버전에 피드백을 저장했습니다.');
  }catch(e){setStatus(e instanceof Error?e.message:'피드백을 처리하지 못했습니다.');}
  finally{setBusy(false);}
 }
 return <details><summary>모델 피드백</summary>
  <label className="project-guidance">이 버전의 검토 메모<textarea rows={2} maxLength={1200} disabled={!ready||busy}
   placeholder="예: 중정 비례는 좋고, 동쪽 차양은 스케치보다 깊다." value={text} onChange={e=>setText(e.target.value)}/></label>
  <button type="button" disabled={!ready||busy||text===saved} onClick={()=>void submit(false)}>메모 저장</button>
  <button type="button" disabled={!ready||busy} onClick={()=>void submit(true)}>피드백 MD 받기</button>
  {status&&<p role="status">{status}</p>}
 </details>;
}
