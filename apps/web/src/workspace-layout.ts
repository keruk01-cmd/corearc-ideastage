import {hosted,workspaceKey} from './hosted';
import type {Finishes} from './finishes';
export type ProjectLayout={guidance?:Record<string,string>;pinned?:string[];closed?:string[];removed?:string[];projects:{id:string;name:string}[];names:Record<string,string>;groups:Record<string,string>;order:string[]};
const projects='ideastage-chat-projects',materials='ideation-finishes',clock='ideastage-setting-clocks';
export const emptyLayout:ProjectLayout={projects:[],names:{},groups:{},order:[]};
function read<T>(key:string,fallback:T):T{return JSON.parse(localStorage.getItem(workspaceKey(key))||'null')??structuredClone(fallback);}
export function loadLayout(){return read(projects,emptyLayout);}
export function projectGuidance(chat:string){
 const layout=loadLayout(),id=layout.groups[chat];
 return layout.projects.some(p=>p.id===id)?layout.guidance?.[id]||'':'';
}
export function loadFinishes(){return read<Record<string,Finishes>>(materials,{});}
export function stamp(ms=Date.now()){return String(ms).padStart(13,'0')+'-'+crypto.randomUUID();}
function fields(meta:ProjectLayout,appearance:Record<string,Finishes>){
 const result=new Map<string,unknown>();
 meta.projects.forEach(p=>result.set('project/'+p.id,p.name));
 if(meta.projects.length)result.set('projectOrder',meta.projects.map(p=>p.id));
 if(meta.order.length)result.set('chatOrder',meta.order);
 for(const field of ['pinned','closed','removed'] as const)for(const id of meta[field]||[])result.set(field+'/'+id,true);
 for(const field of ['names','groups'] as const)for(const [id,v] of Object.entries(meta[field]))result.set(field+'/'+id,v);
 for(const [id,v] of Object.entries(meta.guidance||{}))if(v)result.set('guidance/'+id,v);
 for(const [id,v] of Object.entries(appearance))result.set('material/'+id,v);
 return result;
}
function writeLocal(key:string,value:unknown){
 if(hosted){
  const before=fields(loadLayout(),loadFinishes());
  const after=fields(key===projects?value as ProjectLayout:loadLayout(),key===materials?value as Record<string,Finishes>:loadFinishes());
  const clocks=read<Record<string,string>>(clock,{}),now=stamp();
  for(const id of new Set([...before.keys(),...after.keys()]))if(JSON.stringify(before.get(id))!==JSON.stringify(after.get(id)))clocks[id]=now;
  localStorage.setItem(workspaceKey(clock),JSON.stringify(clocks));
 }
 localStorage.setItem(workspaceKey(key),JSON.stringify(value));
 if(hosted)window.dispatchEvent(new Event('ideastage-local-change'));
}
export const storeLayout=(meta:ProjectLayout)=>writeLocal(projects,meta);
export const storeFinishes=(value:Record<string,Finishes>)=>writeLocal(materials,value);
export function settingRecords(){
 const values=fields(loadLayout(),loadFinishes()),clocks=read<Record<string,string>>(clock,{});
 return new Map([...new Set([...values.keys(),...Object.keys(clocks)])].map(id=>[id,{stamp:clocks[id]||'0000000000000-legacy',value:values.get(id)??null}]));
}
export function receiveSettings(changes:{id:string;stamp:string;value:any}[]){
 const clocks=read<Record<string,string>>(clock,{}),meta=loadLayout(),appearance=loadFinishes();
 let projectOrder=meta.projects.map(p=>p.id);
 for(const {id,stamp:incoming,value} of changes){
  if(clocks[id]&&clocks[id]>incoming)continue;
  const [field,key]=id.split('/');
  if(field==='project'){meta.projects=meta.projects.filter(p=>p.id!==key);if(value!==null)meta.projects.push({id:key,name:value});}
  if(field==='projectOrder')projectOrder=value||[];
  if(field==='chatOrder')meta.order=value||[];
  if(field==='names'||field==='groups'){if(value===null)delete meta[field][key];else meta[field][key]=value;}
  if(field==='pinned'||field==='closed'||field==='removed'){meta[field]=(meta[field]||[]).filter(k=>k!==key);if(value)meta[field].push(key);}
  if(field==='guidance'){meta.guidance??={};if(typeof value==='string'&&value.trim())meta.guidance[key]=value.trim().slice(0,800);else delete meta.guidance[key];}
  if(field==='material'){if(value===null)delete appearance[key];else appearance[key]=value;}
  clocks[id]=incoming;
 }
 const ranks=new Map(projectOrder.map((p,i)=>[p,i]));
 meta.projects.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));
 localStorage.setItem(workspaceKey(projects),JSON.stringify(meta));localStorage.setItem(workspaceKey(materials),JSON.stringify(appearance));
 localStorage.setItem(workspaceKey(clock),JSON.stringify(clocks));
}
