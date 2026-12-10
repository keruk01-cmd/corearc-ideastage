import {Folder,FolderOpen,FolderPlus,Pin,PinOff,MessageSquare} from 'lucide-react';
﻿import {useRef,useState,type DragEvent,type PointerEvent as RowEvent} from 'react';
import {workspaceKey} from './hosted';
type Chat={key:string;id:string;title:string;active:boolean};
type Meta={pinned?:string[];closed?:string[];removed?:string[];projects:{id:string;name:string}[];names:Record<string,string>;groups:Record<string,string>;order:string[]};
const empty:Meta={projects:[],names:{},groups:{},order:[]};
const storage=()=>workspaceKey('ideastage-chat-projects');
export default function ChatProjects({unread,chats,disabled,choose}:{unread:string[];chats:Chat[];disabled:boolean;choose:(id:string)=>void}){
 const [meta,set]=useState<Meta>(()=>{try{return JSON.parse(localStorage.getItem(storage())||'null')||empty;}catch{return empty;}});
 function save(next:Meta){try{localStorage.setItem(storage(),JSON.stringify(next));set(next);}catch{window.alert('프로젝트 구성을 저장하지 못했습니다.');}}
 const sorted=chats.filter(c=>!meta.removed?.includes(c.key)).sort((a,b)=>(meta.order.includes(a.key)?meta.order.indexOf(a.key):Infinity)-(meta.order.includes(b.key)?meta.order.indexOf(b.key):Infinity));
 function move(key:string,group:string,before?:string){
  if(key===before)return;
  const order=sorted.map(c=>c.key).filter(id=>id!==key);
  order.splice(before?order.indexOf(before):order.length,0,key);
  save({...meta,closed:meta.closed?.filter(id=>id!==group),order,groups:{...meta.groups,[key]:!group&&before?(meta.groups[key]||''):group}});
 }
 function drop(e:DragEvent,group:string,before?:string){
  const chat=e.dataTransfer.getData('ideastage-chat'),project=e.dataTransfer.getData('ideastage-project');
  if(!chat&&!project)return;
  e.preventDefault();e.stopPropagation();
  if(chats.some(c=>c.key===chat))move(chat,group,before);
  else if(project!==group&&group){const item=meta.projects.find(p=>p.id===project);if(item){const projects=meta.projects.filter(p=>p!==item);projects.splice(projects.findIndex(p=>p.id===group),0,item);save({...meta,projects});}}
 }
 const [revealed,reveal]=useState('');
 const suppress=useRef(false);
 const point=useRef<{x:number;y:number;key:string}|null>(null);
 function swipe(key:string){return {onClickCapture:(e:React.MouseEvent)=>{if(suppress.current){e.preventDefault();e.stopPropagation();suppress.current=false;}},onPointerDown:(e:RowEvent)=>{suppress.current=false;if(!disabled)point.current={key,x:e.clientX,y:e.clientY};},onPointerUp:(e:RowEvent)=>{const start=point.current;point.current=null;if(start?.key===key&&Math.abs(e.clientY-start.y)<35&&e.clientX-start.x< -40){suppress.current=true;reveal(key);e.preventDefault();}},onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Delete')reveal(key);}};}
 function remove(key:string,project:boolean){if(project){save({...meta,projects:meta.projects.filter(p=>p.id!==key),groups:Object.fromEntries(Object.entries(meta.groups).filter(([,v])=>v!==key))});}else{save({...meta,removed:[...(meta.removed||[]),key]});if(chats.find(c=>c.key===key)?.active)choose('chat:'+crypto.randomUUID());}reveal('');}
 function handle(key:string,project:boolean){return <button className="move-grip" aria-label="순서 이동" onPointerDown={e=>{if(e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);}} onPointerUp={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;e.stopPropagation();const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-group]');if(!el)return;const group=el.dataset.group||'';if(!project)move(key,group,el.dataset.chat);else if(key!==group&&group){const projects=meta.projects.filter(p=>p.id!==key);projects.splice(projects.findIndex(p=>p.id===group),0,meta.projects.find(p=>p.id===key)!);save({...meta,projects});}}}>⠿</button>;}
 function rename(value:string){return window.prompt('이름',value)?.trim().slice(0,100);}
 return <section className="recent-chats" aria-label="최근 채팅"><button disabled={disabled} onClick={()=>{const name=rename('새 프로젝트');if(name)save({...meta,projects:[...meta.projects,{id:crypto.randomUUID(),name}]});}}><FolderPlus size={18}/>새 프로젝트</button>
 {[...meta.projects.filter(p=>meta.pinned?.includes(p.id)),...meta.projects.filter(p=>!meta.pinned?.includes(p.id)),{id:'',name:'최근 채팅'}].map(p=><div key={p.id} data-group={p.id} onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,p.id)}>
 <div className="project-row" {...swipe(p.id)} draggable={!!p.id&&!disabled} onDragStart={e=>e.dataTransfer.setData('ideastage-project',p.id)}><h2>{p.id?<button aria-label={p.name} aria-expanded={!meta.closed?.includes(p.id)} onClick={()=>save({...meta,closed:meta.closed?.includes(p.id)?meta.closed.filter(k=>k!==p.id):[...(meta.closed||[]),p.id]})}>{meta.closed?.includes(p.id)?<Folder size={18}/>:<FolderOpen size={18}/>}<span>{p.name}</span></button>:p.name}</h2>{p.id&&<button disabled={disabled} aria-pressed={!!meta.pinned?.includes(p.id)} aria-label={p.name+(meta.pinned?.includes(p.id)?" 상단 고정 해제":" 상단 고정")} onClick={()=>save({...meta,pinned:meta.pinned?.includes(p.id)?meta.pinned.filter(id=>id!==p.id):[...(meta.pinned||[]),p.id]})}>{meta.pinned?.includes(p.id)?<PinOff size={15}/>:<Pin size={15}/>}</button>}{p.id&&handle(p.id,true)}{p.id&&revealed===p.id&&<button onClick={()=>remove(p.id,true)}>삭제</button>}{p.id&&<button aria-label={p.name+' 이름 변경'} onClick={()=>{const name=rename(p.name);if(name)save({...meta,projects:meta.projects.map(x=>x.id===p.id?{...x,name}:x)});}}>✎</button>}</div>
 {sorted.filter(c=>!p.id||!meta.closed?.includes(p.id)&&meta.groups[c.key]===p.id).map(c=><div className={"project-row"+(p.id?" project-child":"")} key={c.key} data-chat={c.key} data-group={p.id} {...swipe(c.key)} draggable={!disabled} onDragStart={e=>e.dataTransfer.setData('ideastage-chat',c.key)} onDrop={e=>drop(e,p.id,c.key)}>
 <button disabled={disabled} aria-current={c.active?'page':undefined} onClick={()=>revealed===c.key?reveal(""):choose(c.id)}>{p.id&&<MessageSquare size={14}/>}<span>{meta.names[c.key]||c.title}</span>{unread.includes(c.key)&&<i className="unread-dot" aria-label="읽지 않은 모델"/>}</button>
 <button aria-label="채팅 이름 변경" onClick={()=>{const name=rename(meta.names[c.key]||c.title);if(name)save({...meta,names:{...meta.names,[c.key]:name}});}}>✎</button>
 {handle(c.key,false)}{revealed===c.key&&<button onClick={()=>remove(c.key,false)}>삭제</button>}
 </div>)}</div>)}</section>;
}
