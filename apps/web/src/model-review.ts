import type {ModelVersion} from './design';

// Quote user text as literal Markdown, including any embedded backtick runs.
function excerpt(title:string,value?:string){
 const text=value?.trim();
 if(!text)return '';
 const longest=Math.max(2,...Array.from(text.matchAll(/`+/g),m=>m[0].length));
 const fence='`'.repeat(longest+1);
 return '### '+title+'\n\n'+fence+'text\n'+text+'\n'+fence+'\n\n';
}

export function reviewSection(v:ModelVersion,feedback:string){
 let section='## 모델 버전 '+v.id+'\n\n';
 section+=excerpt('모델 이름',v.title);
 section+='생성 시각 · '+v.createdAt+'\n\n';
 if(v.parent)section+='이전 버전 '+v.parent+'\n\n';
 section+=excerpt(v.parent?'이 버전에 반영을 요청한 수정':'처음 요청한 모델',v.intent.text);
 const media=new Set<string>(),views=new Set<string>();
 for(const asset of v.assets||[]){
  if(asset.strokes?.length){
   media.add('스케치');
   if(asset.camera?.mode)views.add(asset.camera.mode);
  }else if(asset.kind==='video')media.add('영상');
  else if(asset.kind==='image')media.add('이미지');
 }
 for(const sketch of [v.intent,...(v.intent.views||[])]){
  if(!sketch.strokes?.length)continue;
  media.add('스케치');
  if(sketch.camera?.mode)views.add(sketch.camera.mode);
 }
 if(media.size)section+='참고 자료 · '+[...media].join(', ')+'\n\n';
 if(views.size)section+=excerpt('스케치 시점',[...views].join(', '));
 section+=excerpt('생성 결과 요약',v.summary);
 section+=excerpt('결과를 본 뒤 남긴 피드백',feedback);
 return section;
}

export async function reviewDocument(id:string,load:(id:string)=>Promise<{version:ModelVersion;feedback:string}|undefined>,guidance:string){
 const sections:string[]=[],seen=new Set<string>();
 let childObjects:ModelVersion['objects']|undefined;
 while(id){
  if(seen.has(id))throw Error('버전 연결을 확인할 수 없습니다.');
  seen.add(id);
  const entry=await load(id);
  if(!entry){
   if(!sections.length)throw Error('선택한 모델을 읽지 못했습니다.');
   sections.push(excerpt('보관된 모델이 없는 이전 버전',id));
   break;
  }
  const {version,feedback}=entry;
  if(version.id!==id)throw Error('버전 기록을 확인할 수 없습니다.');
  if(childObjects){
   const before=new Map(version.objects.map(o=>[o.id,o]));
   const changes:string[]=[];
   for(const next of childObjects){
    const prior=before.get(next.id);
    if(!prior)changes.push('추가 · '+next.name);
    else if(JSON.stringify(prior.bounds)!==JSON.stringify(next.bounds))changes.push('경계 상자 변경 · '+next.name);
    before.delete(next.id);
   }
   for(const removed of before.values())changes.push('삭제 · '+removed.name);
   sections[sections.length-1]+=excerpt('모델 데이터에서 확인한 변경',changes.join('\n'));
  }
  sections.push(reviewSection(version,feedback));
  childObjects=version.objects;
  id=version.parent||'';
 }
 return '# idea stage 모델 피드백\n\n'+excerpt('현재 프로젝트 설계 기준',guidance)+sections.reverse().join('');
}
