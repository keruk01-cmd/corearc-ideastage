import {Folder,FolderOpen,FolderPlus,Pin,PinOff,MessageSquare,Pencil} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {loadLayout,storeLayout,type ProjectLayout as Meta} from './workspace-layout';
import SidebarRow,{type Destination} from './SidebarRow';

type Chat={key:string;id:string;title:string;active:boolean};
type Edit={type:'new'|'project'|'chat';id:string;name:string;guidance?:string};

export default function ChatProjects({unread,chats,disabled,choose,revision}:{revision?:{chat:string;text:string};unread:string[];chats:Chat[];disabled:boolean;choose:(id:string)=>void}){
 const [meta,set]=useState(loadLayout),[opened,setOpened]=useState(''),[edit,setEdit]=useState<Edit|null>(null),[error,setError]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const read=()=>set(loadLayout());window.addEventListener('ideastage-layout',read);return()=>window.removeEventListener('ideastage-layout',read);},[]);
 useEffect(()=>{if(edit&&!dialog.current?.open){dialog.current?.showModal();dialog.current?.querySelector('input')?.select();}},[edit]);
 function save(next:Meta){try{storeLayout(next);set(next);setError('');}catch{setError('프로젝트 구성을 저장하지 못했습니다.');}}
 const ranks=new Map(meta.order.map((id,i)=>[id,i]));
 const sorted=chats.filter(c=>!meta.removed?.includes(c.key)).sort((a,b)=>(ranks.get(a.key)??Infinity)-(ranks.get(b.key)??Infinity));
 function moveChat(key:string,to:Destination){
  if(key===to.chat)return;
  const order=sorted.map(c=>c.key).filter(id=>id!==key);
  order.splice(to.chat?order.indexOf(to.chat):order.length,0,key);
  save({...meta,closed:meta.closed?.filter(id=>id!==to.group),order,groups:{...meta.groups,[key]:!to.group&&to.chat?(meta.groups[key]||''):to.group}});
 }
 function moveProject(id:string,to:Destination){
  const item=meta.projects.find(p=>p.id===id);
  if(!item||!to.group||id===to.group)return;
  const projects=meta.projects.filter(p=>p.id!==id);
  projects.splice(projects.findIndex(p=>p.id===to.group),0,item);
  save({...meta,projects});
 }
 function remove(id:string,project:boolean){
  if(project)save({...meta,guidance:Object.fromEntries(Object.entries(meta.guidance||{}).filter(([key])=>key!==id)),projects:meta.projects.filter(p=>p.id!==id),groups:Object.fromEntries(Object.entries(meta.groups).filter(([,value])=>value!==id))});
  else{save({...meta,removed:[...(meta.removed||[]),id]});if(chats.find(c=>c.key===id)?.active)choose('chat:'+crypto.randomUUID());}
  setOpened('');
 }
 function submit(){
  const name=edit?.name.trim();if(!edit||!name)return;
  const latest=loadLayout();
  if(edit.type==='new'){const id=crypto.randomUUID();save({...latest,projects:[...latest.projects,{id,name}],guidance:{...latest.guidance,[id]:edit.guidance?.trim()||''}});}
  if(edit.type==='project')save({...latest,guidance:{...latest.guidance,[edit.id]:edit.guidance?.trim()||''},projects:latest.projects.map(p=>p.id===edit.id?{...p,name}:p)});
  if(edit.type==='chat')save({...meta,names:{...meta.names,[edit.id]:name}});
  setEdit(null);
 }
 const projects=[...meta.projects.filter(p=>meta.pinned?.includes(p.id)),...meta.projects.filter(p=>!meta.pinned?.includes(p.id)),{id:'',name:'최근 채팅'}];
 return <section className="recent-chats" aria-label="최근 채팅">
  <button disabled={disabled} onClick={()=>setEdit({type:'new',id:'',name:''})}><FolderPlus size={18}/>새 프로젝트</button>
  {projects.map(p=>{
   const pinned=meta.pinned?.includes(p.id),closed=meta.closed?.includes(p.id);
   return <div key={p.id}>
    {p.id?<SidebarRow row={p.id} group={p.id} open={opened===p.id} reveal={v=>setOpened(v?p.id:'')} disabled={disabled} move={to=>moveProject(p.id,to)} remove={()=>remove(p.id,true)}>
     <h2><button data-row-name="" aria-label={p.name} aria-expanded={!closed} onClick={()=>save({...meta,closed:closed?meta.closed?.filter(k=>k!==p.id):[...(meta.closed||[]),p.id]})}>{closed?<Folder size={18}/>:<FolderOpen size={18}/>}<span>{p.name}</span></button></h2>
     <button className="row-action" disabled={disabled} aria-pressed={!!pinned} aria-label={p.name+(pinned?' 상단 고정 해제':' 상단 고정')} onClick={()=>save({...meta,pinned:pinned?meta.pinned?.filter(id=>id!==p.id):[...(meta.pinned||[]),p.id]})}>{pinned?<PinOff/>:<Pin/>}</button>
     <button className="row-action" disabled={disabled} aria-label={p.name+' 이름 변경'} onClick={()=>setEdit({type:'project',id:p.id,name:p.name,guidance:meta.guidance?.[p.id]})}><Pencil/></button>
    </SidebarRow>:<h2 data-destination="" data-group="">최근 채팅</h2>}
    {sorted.filter(c=>!p.id||!closed&&meta.groups[c.key]===p.id).map(c=>{
     const row=p.id+'/'+c.key,name=meta.names[c.key]||c.title;
     return <SidebarRow key={row} row={row} group={p.id} chat={c.key} open={opened===row} reveal={v=>setOpened(v?row:'')} disabled={disabled} move={to=>moveChat(c.key,to)} remove={()=>remove(c.key,false)}>
      <button data-row-name="" disabled={disabled} aria-current={c.active?'page':undefined} onClick={()=>choose(c.id)}>{p.id&&<MessageSquare size={14}/>}<span>{name}</span>{unread.includes(c.key)&&<i className="unread-dot" aria-label="읽지 않은 모델"/>}</button>
      <button className="row-action" disabled={disabled} aria-label="채팅 이름 변경" onClick={()=>setEdit({type:'chat',id:c.key,name})}><Pencil/></button>
     </SidebarRow>;
    })}
   </div>;
  })}
  {error&&<p role="alert">{error}</p>}
  {edit&&<dialog ref={dialog} className="rename-dialog" aria-labelledby="rename-title" onCancel={()=>setEdit(null)}>
   <form onSubmit={e=>{e.preventDefault();submit();}}><h2 id="rename-title">{edit.type==='new'?'새 프로젝트':edit.type==='chat'?'채팅 이름 변경':'프로젝트 편집'}</h2>
   <input autoFocus aria-label="이름" maxLength={100} value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/>
   {edit.type!=='chat'&&<label className="project-guidance">프로젝트 설계 기준<textarea maxLength={800} rows={3} value={edit.guidance||''} placeholder="예: 중정은 비워 두고, 매스 수정 시 주 출입구를 유지" onChange={e=>setEdit({...edit,guidance:e.target.value})}/></label>}
   {edit.type==='project'&&revision?.text&&meta.groups[revision.chat]===edit.id&&<button type="button" disabled={(edit.guidance||'').split('\n').includes(revision.text)||(edit.guidance||'').length+revision.text.length+1>800} onClick={()=>setEdit({...edit,guidance:[edit.guidance?.trim(),revision.text].filter(Boolean).join('\n')})}>이번 수정 지시 추가</button>}
   <footer><button type="button" onClick={()=>setEdit(null)}>취소</button><button disabled={!edit.name.trim()} type="submit">저장</button></footer></form>
  </dialog>}
 </section>;
}
