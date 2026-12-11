// Paid, opt-in. Pass a previous media guide for a guide-only comparison.
// Add the matching previous model-api.mjs to compare planner instructions as well.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {PNG} from 'playwright-core/lib/utilsBundle';
import {handleAPI} from '../server/model-api.mjs';
import {applyPlan,compileObject} from '../src/mesh-core.mjs';
import assert from 'node:assert/strict';

const model=process.env.OPENAI_MODEL||'gpt-6.2-astra';
function diagram(lines){
 const width=480,height=260,png=new PNG({width,height});png.data.fill(255);
 for(const [points,ink=32,radius=1] of lines){
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i],steps=Math.max(Math.abs(u-x),Math.abs(v-y),1);
   for(let j=0;j<=steps;j++){
    const cx=Math.round(x+(u-x)*j/steps),cy=Math.round(y+(v-y)*j/steps);
    for(let a=cx-radius;a<=cx+radius;a++)for(let b=cy-radius;b<=cy+radius;b++){
     if(a<0||a>=width||b<0||b>=height)continue;
     const k=(b*width+a)*4;png.data.fill(ink,k,k+3);
    }
   }
  }
 }
 return 'data:image/png;base64,'+PNG.sync.write(png).toString('base64');
}
const nestedRectangles=[[[[60,40],[420,40],[420,220],[60,220],[60,40]]],
 [[[180,100],[300,100],[300,160],[180,160],[180,100]]]];
const nestedPrompt='같은 중심의 두 사각형을 그린 평면이야. 바깥 매스는 폭 12m, 깊이 6m, 높이 3m. 평면 중심은 X=0, Z=0, 바닥은 Y=0이야. ';
const cases=[
 {name:'section-with-sightlines',axis:1,
  prompt:'이 건축 단면을 깊이 4m로 돌출한 단일 매스로 만들어줘. 단면의 전체 폭은 12m, 높이는 6m. 좌우 중심은 X=0, 지면은 Y=0이야. 회색은 시선 표기야.',
  lines:[[[[60,200],[60,20],[420,20],[420,200],[345,200],[345,65],[135,65],[135,200],[60,200]]],
   [[[70,195],[380,70]],160,0],[[[70,195],[320,72]],160,0]],
  probes:[[0,1,false],[0,3,false],[1.5,2,false],[-5,1,true],[5,1,true],[0,5.5,true]]},
 {name:'plan-and-elevation-on-one-sheet',axis:2,
  prompt:'같은 건축물의 평면(왼쪽)과 정면(오른쪽)이야. 한 개의 매스로 만들어줘. 평면 장변은 12m, 전체 높이는 3m, 평면 경계상자 중심은 원점, 오른쪽 +X 아래쪽 +Z야.',
  lines:[[[[25,40],[205,40],[205,100],[85,100],[85,190],[25,190],[25,40]]],
   [[[265,140],[445,140],[445,185],[265,185],[265,140]]]],
  probes:[[-4,3,true],[4,-3,true],[-4,-3,true],[4,3,false],[1,2,false],[9,0,false]]},
 {name:'wall-with-single-offset-slit',axis:1,
  prompt:'손으로 그린 정면이야. 폭 12m, 높이 4m, 두께 1m로 이 벽을 만들어줘. 벽 가운데가 X=0, Z=0이고 바닥은 Y=0이야.',
  lines:[[[[60,185],[60,65],[420,65],[420,185],[315,185],[315,95],[285,95],[285,185],[60,185]]]],
  probes:[[2,1,false],[2,2.6,false],[2,3.6,true],[1,1,true],[3,1,true],
   ...[-5,-4,-3,-2,-1,0,4,5].flatMap(x=>[.6,1.6,2.6,3.6].map(y=>[x,y,true])),
   ...[-5,-3,0,3,5].map(x=>[x,4.3,false])],
  otherView:{axis:2,probes:[-5,-3,0,3,5].flatMap(x=>[[x,.8,false],[x,-.8,false]])}},
 {name:'same-outline-open-court',axis:2,lines:nestedRectangles,
  prompt:nestedPrompt+'안쪽 사각형은 바닥까지 비워 둔 중정이야.',
  probes:[[0,0,false],[-1.6,.7,false],[1.6,-.7,false],[-4,0,true],[4,0,true],[0,-2,true],[0,2,true]],
  otherView:{axis:1,probes:[[0,2,true],[0,4,false],[4,4,false]]}},
 {name:'same-outline-raised-center',axis:2,lines:nestedRectangles,
  prompt:nestedPrompt+'안쪽 사각형은 지붕 위로 2m 더 높이 솟은 매스야.',
  probes:[[0,0,true],[-1.6,.7,true],[1.6,-.7,true],[-4,0,true],[4,0,true],[0,-2,true],[0,2,true]],
  otherView:{axis:1,probes:[[0,2,true],[0,4,true],[-1.6,4.6,true],[4,4,false],[0,5.5,false]]}},
];
// Orthographic silhouette test at interior probes; edge-on triangles have no area.
function covered(meshes,axis,x,y){
 for(const m of meshes)for(let i=0;i<m.indices.length;i+=3){
  const p=m.indices.slice(i,i+3).map(k=>[m.positions[k*3],m.positions[k*3+axis]]);
  const crosses=p.map(([a,b],j)=>{const [c,d]=p[(j+1)%3];return (c-a)*(y-b)-(d-b)*(x-a);});
  if(Math.abs(crosses.reduce((a,b)=>a+b,0))>1e-8 && (crosses.every(c=>c>=-1e-8)||crosses.every(c=>c<=1e-8)))return true;
 }
 return false;
}
const current=new URL('../server/media-modeling.md',import.meta.url);
function evaluate(c,meshes){
 return [...c.probes.map(([x,y,wanted])=>covered(meshes,c.axis,x,y)===wanted),
  ...(c.otherView?.probes||[]).map(([x,y,wanted])=>covered(meshes,c.otherView.axis,x,y)===wanted)];
}
if(process.argv[2]==='--self-check'){
 const box=(size,position)=>compileObject({kind:'box',id:'fixture',name:'fixture',size,position,rotation:[0,0,0]});
 const solids=[
  [box([2.5,6,4],[-4.75,3,0]),box([2.5,6,4],[4.75,3,0]),box([7,1.5,4],[0,5.25,0])],
  [box([12,3,4],[0,1.5,-3]),box([4,3,6],[-4,1.5,2])],
  [box([7.5,4,1],[-2.25,2,0]),box([3.5,4,1],[4.25,2,0]),box([1,1,1],[2,3.5,0])],
  [box([4,3,6],[-4,1.5,0]),box([4,3,6],[4,1.5,0]),box([4,3,2],[0,1.5,-2]),box([4,3,2],[0,1.5,2])],
  [box([12,3,6],[0,1.5,0]),box([4,2,2],[0,4,0])]
 ];
 for(const [i,c] of cases.entries()){
  assert.ok(evaluate(c,solids[i]).every(Boolean));
  assert.ok(evaluate(c,[box([12,6,10],[0,3,0])]).includes(false));
 }
 const wall=solids[2],slit=cases[2];
 for(const addition of [box([1,3,1],[2,1.5,0]),box([2,.6,1],[0,4.3,0]),box([2,.2,2],[0,2,0])]){
  assert.ok(evaluate(slit,[...wall,addition]).includes(false));
 }
 assert.ok(evaluate(cases[3],solids[4]).includes(false));
 assert.ok(evaluate(cases[4],solids[3]).includes(false));
 console.log('Five synthetic sketch checks passed against fixed meshes, including conflicting readings of the same outlines and unsolicited additions.');
 process.exit(0);
}
const args=process.argv.slice(2);
const useStudioKey=args[0]==='--ideastage';
if(useStudioKey)args.shift();
if(args.length>2)throw Error('Expected an optional previous guide and planner path.');
let key=process.env.OPENAI_API_KEY;
if(useStudioKey){
 const {readLocalKey}=await import('../server/local-runtime.mjs');
 key=process.env.IDEASTAGE_OPENAI_API_KEY||readLocalKey(new URL('../../../ideastage api key.txt',import.meta.url));
}
if(!key)throw Error('Server-side API key required.');
const previousPlanner=args[1]?(await import(pathToFileURL(args[1]).href)).handleAPI:handleAPI;
const variants=args[0]?[['before',args[0],previousPlanner],['after',current,handleAPI]]:[['current',current,handleAPI]];
runCases: for(const c of cases)for(const [variant,path,planner] of variants){
 const referenceGuide=await readFile(path,'utf8');
 const input={requestId:crypto.randomUUID(),prompt:c.prompt,images:[diagram(c.lines)],current:[],target:'all',designRules:3,supportsFacade:true,effort:'low'};
 const request=new Request('https://local.invalid/api/model-plan',{method:'POST',headers:{origin:'https://local.invalid','content-type':'application/json','oai-authenticated-user-id':'eval'},body:JSON.stringify(input)});
 const result=await (await planner(request,{OPENAI_API_KEY:key,OPENAI_MODEL:model},{referenceGuide,ledger:{reserve:async()=>1,finish:async()=>{}}})).json();
 if(result.plan?.status!=='plan'){
  console.log(JSON.stringify({case:c.name,variant,model,status:result.code||result.plan?.status||'failed',message:result.error}));
  process.exitCode=1;
  if(result.code==='request_failed')break runCases;
  continue;
 }
 let meshes;
 try{meshes=applyPlan(result.plan);}catch{
  console.log(JSON.stringify({case:c.name,variant,model,status:'mesh_compilation_failed'}));
  process.exitCode=1;continue;
 }
 const passed=evaluate(c,meshes);
 if(passed.includes(false))process.exitCode=1;
 console.log(JSON.stringify({case:c.name,variant,model,passed,meshCount:meshes.length,usage:result.provenance.usage}));
}
