import {Check,History,Undo2,Redo2} from 'lucide-react';
import type {ModelVersion} from './design';

export function chronologicalVersions<T extends Pick<ModelVersion,'id'|'createdAt'>>(versions:T[]){
 return [...versions].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
}

export default function VersionHistory({versions,selected,onChoose}:{versions:ModelVersion[];selected:string;onChoose:(id:string)=>void}){
 const ordered=chronologicalVersions(versions);
 const labels=new Map(ordered.map((v,i)=>[v.id,`V${String(i+1).padStart(3,'0')}`]));
 const current=ordered.find(v=>v.id===selected);
 const children=ordered.filter(v=>v.parent===selected);
 return <>
  {!ordered.length&&<p>아직 적용한 변경안이 없습니다.</p>}
  {current?.provenance?.sources?.length? <details><summary>건물 참고 출처 ({current.provenance.sources.length})</summary><ul>{current.provenance.sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul></details>:null}
  {current&&<div aria-label="버전 탐색">
   <p className="context-note">현재 {labels.get(current.id)}</p>
   {current.parent&&labels.has(current.parent)&&<button className="secondary wide" onClick={()=>onChoose(current.parent!)}><Undo2 size={18}/>이전 버전 · {labels.get(current.parent)}</button>}
   {current.parent&&!labels.has(current.parent)&&<p className="context-note">이전 버전이 이 기기에 없습니다.</p>}
   {children.length>1&&<p className="context-note">이어갈 분기를 선택하세요.</p>}
   {children.map(v=><button className="secondary wide" key={v.id} onClick={()=>onChoose(v.id)}><Redo2 size={18}/>{children.length>1?'분기 열기':'다음 버전'} · {labels.get(v.id)}</button>)}
  </div>}
  {[...ordered].reverse().map(v=><button className="library-row" key={v.id} aria-current={v.id===selected?'true':undefined} aria-label={`${labels.get(v.id)} · ${v.title}`} onClick={()=>onChoose(v.id)}>
   <History size={18}/><span>{labels.get(v.id)} · {v.title}<small>{v.parent?`${labels.get(v.parent)||'이전 버전 없음'}에서 이어짐`:'첫 버전'} · {new Date(v.createdAt).toLocaleString('ko-KR')}</small>{v.summary&&<small>{v.summary}</small>}{v.intent.text&&<small>{v.intent.text}</small>}</span>{selected===v.id&&<Check size={16}/>}
  </button>)}
 </>;
}
