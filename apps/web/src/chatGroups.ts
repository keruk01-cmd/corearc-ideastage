import {chronologicalVersions} from './VersionHistory';
import type {VersionHead} from './workspace-directory';

export function chatGroups<T extends VersionHead>(versions:T[]){
 const byId=new Map(versions.map(v=>[v.id,v]));
 let legacyAssigned=false;
 const groups=new Map<string,{chatId:string; title:string; latest:T; ids:Set<string>}>();
 for(const version of chronologicalVersions(versions)){
  let root=version;
  const visited=new Set<string>();
  while(root.parent && byId.has(root.parent) && !visited.has(root.id)){
   visited.add(root.id);
   root=byId.get(root.parent)!;
  }
  let group=groups.get(root.id);
  if(!group){
   const legacy=root.draftId==='create';
   group={chatId:legacy&&legacyAssigned?root.id:root.draftId||root.id,title:root.title,latest:version,ids:new Set<string>()};
   if(legacy)legacyAssigned=true;
  }
  group.latest=version;
  group.ids.add(version.id);
  groups.set(root.id,group);
 }
 return [...groups.values()].reverse();
}
