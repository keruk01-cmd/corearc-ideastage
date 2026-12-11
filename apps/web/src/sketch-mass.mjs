import {polygon} from './mesh-core.mjs';

// Accept only a standalone absolute height with an explicit unit.
// Relative changes, extra instructions and multi-part models use the planner.
export function requestedMassHeight(text){
 const match=/^(?:매스\s*)?높이(?:를|는)?\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|미터)(?:\s*(?:으로|로))?\s*(?:설정|변경|수정|해줘|해주세요|해\s*줘)?(?:해\s*(?:줘|주세요))?[.!]?$/i.exec(text.trim());
 if(!match)return;
 const mm=Number(match[1])*({mm:1,cm:10,m:1000,'미터':1000}[match[2].toLowerCase()]);
 if(mm>=1&&mm<=200000)return mm;
}

// Split the closed path at its largest deviations until every discarded
// sample is within tolerance of the replacement segment.
function simplify(points,tolerance){
 const keep=new Set([0,points.length-1]),pending=[[0,points.length-1]];
 while(pending.length){
  const [a,b]=pending.pop(),[x,z]=points[a],dx=points[b][0]-x,dz=points[b][1]-z;
  const length=dx*dx+dz*dz;
  let farthest=-1,max=tolerance*tolerance;
  for(let i=a+1;i<b;i++){
   const px=points[i][0]-x,pz=points[i][1]-z;
   const t=length?Math.max(0,Math.min(1,(px*dx+pz*dz)/length)):0;
   const error=(px-t*dx)**2+(pz-t*dz)**2;
   if(error>max){max=error;farthest=i;}
  }
  if(farthest<0)continue;
  keep.add(farthest);
  if(keep.size>65)throw Error('윤곽이 복잡합니다. 보내기 버튼으로 스케치 해석을 요청해 주세요.');
  pending.push([a,farthest],[farthest,b]);
 }
 return [...keep].sort((a,b)=>a-b).slice(0,-1).map(i=>points[i]);
}

// Match endpoints in canvas proportions. A unique neighbour at every end
// and a single cycle are required before snapping any gaps closed.
function joinOutline(paths,tolerance){
 const endpoints=paths.flatMap(path=>[path[0],path.at(-1)]);
 const matches=Array.from({length:endpoints.length},()=>[]);
 const ambiguous='하나의 닫힌 외곽을 확인할 수 없습니다. 선 끝을 맞추거나 보내기로 스케치를 제출해 주세요.';
 for(let a=0;a<endpoints.length;a++){
  for(let b=a+1;b<endpoints.length;b++){
   if(Math.hypot(endpoints[a][0]-endpoints[b][0],endpoints[a][1]-endpoints[b][1])<=tolerance){
    matches[a].push(b);
    matches[b].push(a);
   }
  }
 }
 if(matches.some(neighbours=>neighbours.length!==1))throw Error(ambiguous);
 const joined=[];
 let entry=0,visited=0;
 do{
  visited++;
  const path=paths[Math.floor(entry/2)];
  const from=endpoints[entry],to=endpoints[matches[entry][0]];
  joined.push([(from[0]+to[0])/2,(from[1]+to[1])/2]);
  if(entry%2===0){
   for(let i=1;i<path.length-1;i++)joined.push(path[i]);
  }else{
   for(let i=path.length-2;i>0;i--)joined.push(path[i]);
  }
  const exit=entry%2===0?entry+1:entry-1;
  entry=matches[exit][0];
 }while(entry!==0);
 if(visited!==paths.length)throw Error(ambiguous);
 return joined;
}

export function sketchMass(strokes,aspect){
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('스케치의 화면 비율을 확인할 수 없습니다.');
 if(!strokes.length||strokes.length>64||strokes.some(s=>s.points.length<2)||
    strokes.reduce((n,s)=>n+s.points.length,0)>30000)throw Error('간단한 평면 외곽이 필요합니다. 복잡한 스케치는 보내기로 제출해 주세요.');
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 const paths=strokes.map(stroke=>stroke.points.map(({x,y})=>{
  if(![x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw Error('스케치 좌표를 읽을 수 없습니다.');
  const u=x*aspect;
  left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,y);bottom=Math.max(bottom,y);
  return [u,y];
 }));
 const span=Math.max(right-left,bottom-top);
 const points=paths.length===1?paths[0]:joinOutline(paths,span*.04);
 const first=points[0],last=points.at(-1);
 if(span<=0||(paths.length===1&&(points.length<4||Math.hypot(first[0]-last[0],first[1]-last[1])>span*.04)))throw Error('선의 양 끝을 연결하거나 보내기 버튼으로 자유 스케치를 제출해 주세요.');
 const corners=simplify([...points,first],span*.003);
 if(paths.length>1){
  const xs=corners.map(p=>p[0]),zs=corners.map(p=>p[1]);
  left=Math.min(...xs);right=Math.max(...xs);top=Math.min(...zs);bottom=Math.max(...zs);
 }
 const scale=20/Math.max(right-left,bottom-top);
 // X points right on the plan and +Z points down in the top view.
 const profile=polygon(corners.map(([x,z])=>[(x-(left+right)/2)*scale,(z-(top+bottom)/2)*scale]));
 return {kind:'extrude',id:'sketch-mass',name:'평면 매스',position:[0,0,0],rotation:[0,0,0],
  size:[(right-left)*scale,3,(bottom-top)*scale],profile,sections:[]};
}
