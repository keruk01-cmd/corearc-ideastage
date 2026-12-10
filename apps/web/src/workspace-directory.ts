import type {ModelVersion} from './design';
import type {Note} from './types';

export type VersionHead=Pick<ModelVersion,'id'|'parent'|'draftId'|'createdAt'|'title'>;
export type DraftHead={id:string;title:string;updatedAt:string};
export type Directory={versions:VersionHead[];drafts:DraftHead[]};
export type Row={item:string;stamp:string;parts:number;directory_stamp?:string;directory?:{
 title?:string;createdAt?:string;parent?:string;draftId?:string;updatedAt?:string;value?:unknown
}};
export function directoryEntry(item:string,value:unknown):Row['directory']{
 if(item.startsWith('version:')){
  const {title,createdAt,parent,draftId}=value as ModelVersion;
  return {title,createdAt,parent,draftId};
 }
 if(item.startsWith('setting:')&&!item.startsWith('setting:material/'))return {value};
 if(!/^note:(ai|followup):(create|chat:.+)$/.test(item))return;
 const n=value as Note;
 const content=n.text.trim()||n.assets?.length||n.strokes.length;
 const title=(item.startsWith('note:followup:')?n.exchanges?.[0]?.request:n.text)?.trim().slice(0,40);
 return {title:content?(title||'첨부한 아이디어'):'',updatedAt:n.updatedAt};
}
export function readDirectory(rows:Iterable<Row>):Directory{
 const versions:VersionHead[]=[],drafts=new Map<string,DraftHead>();
 for(const row of rows){
  const d=row.directory;
  if(!d||row.stamp!==row.directory_stamp||typeof d.title!=='string')continue;
  if(row.item.startsWith('version:')&&d.createdAt){
   versions.push({id:row.item.slice(8),title:d.title,createdAt:d.createdAt,parent:d.parent,draftId:d.draftId});continue;
  }
  const draft=/^note:(ai|followup):(create|chat:.+)$/.exec(row.item);
  if(draft&&d.title&&d.updatedAt&&(!drafts.has(draft[2])||draft[1]==='ai'))drafts.set(draft[2],{id:draft[2],title:d.title,updatedAt:d.updatedAt});
 }
 return {versions,drafts:[...drafts.values()]};
}
