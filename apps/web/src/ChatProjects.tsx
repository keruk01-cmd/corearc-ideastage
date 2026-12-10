import {useState,type DragEvent} from 'react';
import {workspaceKey} from './hosted';
type Chat={key:string;id:string;title:string;active:boolean};
type Meta={projects:{id:string;name:string}[];names:Record<string,string>;groups:Record<string,string>;order:string[]};
const empty:Meta={projects:[],names:{},groups:{},order:[]};
const storage=()=>workspaceKey('ideastage-chat-projects');
export default function ChatProjects({chats,disabled,choose}:{chats:Chat[];disabled:boolean;choose:(id:string)=>void}){
 const [meta,set]=useState<Meta>(()=>{try{return JSON.parse(localStorage.getItem(storage())||'null')||empty;}catch{return empty;}});
 function save(next:Meta){try{localStorage.setItem(storage(),JSON.stringify(next));set(next);}catch{window.alert('프로젝트 구성을 저장하지 못했습니다.');}}
 const sorted=[...chats].sort((a,b)=>(meta.order.includes(a.key)?meta.order.indexOf(a.key):Infinity)-(meta.order.includes(b.key)?meta.order.indexOf(b.key):Infinity));
 function move(key:string,group:string,before?:string){
  if(key===before)return;
  const order=sorted.map(c=>c.key).filter(id=>id!==key);
  order.splice(before?order.indexOf(before):order.length,0,key);
  save({...meta,order,groups:{...meta.groups,[key]:group}});
 }
 function drop(e:DragEvent,group:string,before?:string){
  const chat=e.dataTransfer.getData('ideastage-chat'),project=e.dataTransfer.getData('ideastage-project');
  if(!chat&&!project)return;
  e.preventDefault();e.stopPropagation();
  if(chats.some(c=>c.key===chat))move(chat,group,before);
  else if(project!==group&&group){const item=meta.projects.find(p=>p.id===project);if(item){const projects=meta.projects.filter(p=>p!==item);projects.splice(projects.findIndex(p=>p.id===group),0,item);save({...meta,projects});}}
 }
 function rename(value:string){return window.prompt('이름',value)?.trim().slice(0,100);}
 return <section className="recent-chats" aria-label="최근 채팅"><button disabled={disabled} onClick={()=>{const name=rename('새 프로젝트');if(name)save({...meta,projects:[...meta.projects,{id:crypto.randomUUID(),name}]});}}>＋ 프로젝트</button>
 {[...meta.projects,{id:'',name:'최근 채팅'}].map(p=><div key={p.id} onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,p.id)}>
 <div className="project-row" draggable={!!p.id&&!disabled} onDragStart={e=>e.dataTransfer.setData('ideastage-project',p.id)}><h2>{p.name}</h2>{p.id&&<button aria-label={p.name+' 이름 변경'} onClick={()=>{const name=rename(p.name);if(name)save({...meta,projects:meta.projects.map(x=>x.id===p.id?{...x,name}:x)});}}>✎</button>}</div>
 {sorted.filter(c=>(meta.groups[c.key]||'')===p.id).map(c=><div className="project-row" key={c.key} draggable={!disabled} onDragStart={e=>e.dataTransfer.setData('ideastage-chat',c.key)} onDrop={e=>drop(e,p.id,c.key)}>
 <button disabled={disabled} aria-current={c.active?'page':undefined} onClick={()=>choose(c.id)}>{meta.names[c.key]||c.title}</button>
 <button aria-label="채팅 이름 변경" onClick={()=>{const name=rename(meta.names[c.key]||c.title);if(name)save({...meta,names:{...meta.names,[c.key]:name}});}}>✎</button>
 {!!meta.projects.length&&<select aria-label="프로젝트 이동" value={p.id} onChange={e=>move(c.key,e.target.value)}><option value="">미분류</option>{meta.projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>}
 </div>)}</div>)}</section>;
}
