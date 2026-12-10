import {useEffect,useState} from 'react';
import {Box,Upload} from 'lucide-react';
import type {MeshData} from './mesh';

export default function ModelExport({title,meshes}:{title:string;meshes:()=>Promise<MeshData[]>}){
 const [editable,setEditable]=useState(true),[faceted,setFaceted]=useState(false);
 const [file,setFile]=useState<File>(),[url,setUrl]=useState(''),[error,setError]=useState(''),[sharing,setSharing]=useState(false);
 useEffect(()=>{setFile(undefined);setUrl('');setError('');let stopped=false,objectUrl='';const worker=new Worker(new URL('./rhino-export.worker.ts',import.meta.url),{type:'module'});
 const fail=(message:string)=>{if(!stopped)setError(message);worker.terminate();};
 const timer=setTimeout(()=>fail('Rhino 파일 준비 시간이 초과되었습니다. 패널을 다시 열어 주세요.'),45000);
 worker.onmessage=({data})=>{clearTimeout(timer);if(stopped)return;if(data.error){fail(data.error);return;}const result=new File([data.bytes],`${title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,80)||'ideation'}.3dm`,{type:'application/octet-stream'});objectUrl=URL.createObjectURL(result);setFile(result);setUrl(objectUrl);worker.terminate();};
 worker.onerror=()=>{clearTimeout(timer);fail('Rhino 내보내기 엔진을 실행하지 못했습니다.');};
 meshes().then(value=>{if(!stopped){setFaceted(value.some(m=>!m.recipe));worker.postMessage({meshes:value,editable});}}).catch(()=>{clearTimeout(timer);fail('모델을 읽지 못했습니다.');});
 return()=>{stopped=true;clearTimeout(timer);worker.terminate();if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[editable]);
 const canShare=!!file&&!!navigator.canShare?.({files:[file]});
 const share=async()=>{if(!file||!canShare)return;setSharing(true);setError('');try{await navigator.share({files:[file],title});}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setError('파일 공유를 완료하지 못했습니다. 파일 저장을 이용해 주세요.');}finally{setSharing(false);}};
 return <><label className="field">Rhino 형상<select value={editable?"cad":"mesh"} onChange={e=>setEditable(e.target.value==="cad")}><option value="cad">편집용 곡면 · 기본</option><option value="mesh">원본 메시</option></select></label>{!file&&!error&&<p role="status">Rhino 8 파일 준비 중…</p>}{file&&<><a className="export-option" href={url} download={file.name}><Box/><span>Rhino 8 파일 저장 · .3dm</span></a><button className="export-option" onClick={()=>void share()} disabled={!canShare||sharing}><Upload/><span>다른 앱으로 공유</span></button><p className="context-note">{canShare?'공유 메뉴에서 카카오톡, Gmail, Google Drive 등 설치된 앱을 선택하세요.':'이 브라우저는 파일 공유를 지원하지 않습니다. 저장한 .3dm 파일을 카카오톡, Gmail 또는 Google Drive에 첨부하세요.'}</p><p className="context-note">{editable?(faceted?"원래 곡면 정보가 없는 부품은 메시로 보존 · mm":"편집용 Rhino 곡면 · 로프트는 개별 곡면 패치 · mm"):"원본 메시 · mm"}</p></>}{error&&<p role="alert">{error}</p>}</>;
}
