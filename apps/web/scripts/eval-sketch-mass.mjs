// Opt-in live evaluation. Run from apps/web with a server-side OPENAI_API_KEY.
import {PNG} from 'playwright-core/lib/utilsBundle';
import {readFile} from 'node:fs/promises';
import {handleAPI} from '../server/model-api.mjs';
import {applyPlan} from '../src/mesh-core.mjs';
import {sketchMass} from '../src/sketch-mass.mjs';

if(!process.env.OPENAI_API_KEY)throw Error('Set OPENAI_API_KEY to run the paid sketch evaluation.');
const model=process.env.OPENAI_MODEL||'gpt-6.2-astra';
const vertices=[[24,24],[224,24],[224,74],[124,74],[124,174],[24,174],[24,24]];
const raster=new PNG({width:256,height:256});
raster.data.fill(255);
for(let i=1;i<vertices.length;i++){
 const [x,z]=vertices[i-1],[u,v]=vertices[i];
 for(let j=Math.min(z,v)-1;j<=Math.max(z,v)+1;j++)for(let k=Math.min(x,u)-1;k<=Math.max(x,u)+1;k++){
  raster.data.fill(24,(j*256+k)*4,(j*256+k)*4+3);
 }
}
const image='data:image/png;base64,'+PNG.sync.write(raster).toString('base64');
const stroke={points:vertices.map(([x,y])=>({x:x/256,y:y/256}))};
const outline=sketchMass([stroke],1).profile.map(p=>p.map(n=>n/20));
const guide=await readFile(new URL('../server/media-modeling.md',import.meta.url),'utf8');

function footprint(meshes){
 const triangles=[];
 for(const mesh of meshes){
  for(let i=0;i<mesh.indices.length;i+=3){
   const [a,b,c]=mesh.indices.slice(i,i+3).map(k=>[mesh.positions[k*3],mesh.positions[k*3+2]]);
   const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   if(Math.abs(cross)>1e-8)triangles.push(cross>0?[a,b,c]:[a,c,b]);
  }
 }
 // The reference and generated projection share world coordinates and scale.
 let union=0,intersection=0;
 for(let i=0;i<120;i++)for(let j=0;j<120;j++){
  const x=(i+.5)/4-15,z=(j+.5)/4-15;
  const expected=Math.abs(x)<10&&Math.abs(z)<7.5&&(x<0||z< -2.5);
  const actual=triangles.some(t=>t.every(([ax,az],k)=>{
   const [bx,bz]=t[(k+1)%3];return (bx-ax)*(z-az)-(bz-az)*(x-ax)>=-1e-8;
  }));
  if(expected||actual)union++;
  if(expected&&actual)intersection++;
 }
 return intersection/union;
}
for(const variant of ['image','image-and-outline']){
 const view={image:1,colors:['#181818'],aspect:1,...(variant==='image-and-outline'?{planOutline:outline}:{})};
 const input={requestId:crypto.randomUUID(),prompt:'이 건축 평면 외곽선을 그대로 올려 한 개의 매스로 만들어줘. 긴 변은 20m, 바운딩 박스의 평면 중심은 원점, +X는 오른쪽, +Z는 아래쪽이야.',
  projectGuidance:'별도 요청이 없으면 매스 높이는 4.5m로 한다.',images:[image],imageOrigins:['current'],sketchViews:[view],
  current:[],target:'all',designRules:3,supportsFacade:true,effort:'low'};
 const request=new Request('https://local.invalid/api/model-plan',{method:'POST',headers:{origin:'https://local.invalid','content-type':'application/json','oai-authenticated-user-id':'eval'},body:JSON.stringify(input)});
 const started=performance.now();
 const response=await handleAPI(request,{OPENAI_API_KEY:process.env.OPENAI_API_KEY,OPENAI_MODEL:model},{referenceGuide:guide,ledger:{reserve:async()=>1,finish:async()=>{}}});
 const result=await response.json(),seconds=(performance.now()-started)/1000;
 if(result.plan?.status!=='plan'){console.log({variant,seconds,status:result.code||result.plan?.status||response.status});process.exitCode=1;continue;}
 const meshes=applyPlan(result.plan),heights=meshes.flatMap(m=>m.positions.filter((_,i)=>i%3===1));
 console.log({variant,model,seconds,footprintIoU:footprint(meshes),heightM:Math.max(...heights)-Math.min(...heights),objects:meshes.length,usage:result.provenance.usage});
}
