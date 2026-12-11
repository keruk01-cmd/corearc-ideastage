import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import rhino from 'rhino3dm';
import {assemblyParts} from '../src/assemblies.mjs';
import {applyPlan,compileObject,output} from '../src/mesh-core.mjs';
import {rhino8Bytes} from '../src/rhino-export.mjs';
import {validatePlan} from '../server/model-api.mjs';
import {buildingSources,checkResearch,explicitBuildingResearch,reviewedBuildingReferences} from '../server/building-sources.mjs';
import reviewedBuildings from '../server/reviewed-buildings.json' with {type:'json'};
import sketchPrecedents from '../server/sketch-precedents.json' with {type:'json'};
import {referenceOutlines} from '../src/reference-outline.mjs';
const base={id:'structure',name:'structure',size:[12,6,9],rotation:[0,15,0],position:[3,3,4]};
test('architectural member counts and authoritative export match the layout',async()=>{
 const r=await rhino();
 for(const [member,count] of [['columns',24],['beamsX',6],['beamsZ',8],['wallsX',6],['wallsZ',8],['slabs',2]]){
  const o={...base,kind:'structureGrid',baysX:3,baysZ:2,floors:2,member,thickness:[.08,.1,.08]};
  assert.equal(assemblyParts(o).length,count);const doc=r.File3dm.fromByteArray(rhino8Bytes(r,[compileObject(o)]));
  try{assert.equal(doc.objects().count,count);}finally{doc.delete();}
 }
 const stairs=assemblyParts({...base,kind:'stairFlight',steps:12,solid:true,treadRatio:1});
 assert.equal(stairs.length,12);assert.equal(stairs.at(-1).size[1],6);
 const tiers=assemblyParts({...base,kind:'massStack',tiers:[[1,.5,1,0,0],[.5,.5,.5,.25,0]]});assert.equal(tiers[1].center[0],3);
});
test('glue gun parameters compile a bounded editable set of distinct parts',()=>{
 const p={type:'glueGun',summary:'fixture',length:.16,height:.11,width:.03,nozzleLength:.025,gripWidth:.024,gripDepth:.03,gripAngle:18,stand:true,vents:3,housingColor:'#ee9900',gripColor:'#222222',triggerColor:'#ffaa44'};
 const plan=validatePlan(p,{current:[],target:'all'}),model=output(applyPlan(plan));assert.equal(model.objects.length,14);
 assert.equal(plan.objects.find(o=>o.id==='nozzle').kind,'lathe');assert.equal(plan.objects.find(o=>o.id==='grip').rotation[2],-18);
 const visual=validatePlan({status:'plan',summary:'recognized',objects:[p],edits:[],finishes:[]},{current:[],target:'all'});assert.deepEqual(visual.objects,plan.objects);
 assert.throws(()=>validatePlan({...p,nozzleLength:2},{current:[],target:'all'}));
});
test('building research records provider evidence and rejects absent sources when required',()=>{
 const data={output:[{type:'web_search_call',results:[{source_website_url:'https://example.org/plan',title:'Plan'}]}]};
 assert.ok(explicitBuildingResearch('빌라 사보아 재현'));assert.equal(explicitBuildingResearch('빌라 사보아 느낌'),false);
 assert.equal(buildingSources(data)[0].title,'Plan');checkResearch(data,true);assert.throws(()=>checkResearch({output:[]},true));
 const annotation={type:'message',content:[{annotations:[{type:'url_citation',url:'https://example.org/plan'}]}]};
 assert.throws(()=>checkResearch({output:[annotation]},true));
});
test('each reviewed project resolves to its own sketch and comparison in the public archive index',()=>{
 const file=new URL('../../../docs/research/architectural-references/catalogue.jsonl',import.meta.url);
 const projects=new Map(readFileSync(file,'utf8').trim().split('\n').map(line=>{const row=JSON.parse(line);return [row.url,row];}));
 for(const record of reviewedBuildings){
  const [match]=reviewedBuildingReferences(record.ko+' 스케치와 실물 비교');
  assert.equal(match.url,record.url);
  const items=projects.get(match.url).records;
  assert.equal(items.find(item=>item.id===match.sketch)?.type,'sketch');
  assert.notEqual(match.comparison,match.sketch);
  assert.ok(items.some(item=>item.id===match.comparison));
 }
 assert.equal(reviewedBuildingReferences("Compare Jyvaskyla Workers' Club")[0].title,"Jyväskylä Workers' Club");
 assert.deepEqual(reviewedBuildingReferences('search for a terraced house'),[]);
});
test('named practice studies preserve drawing type and resolve separate design and built records',()=>{
 const file=new URL('../../../docs/research/architectural-references/practice-galleries.jsonl',import.meta.url);
 const galleries=new Map(readFileSync(file,'utf8').trim().split('\n').map(line=>{
  const {url,items}=JSON.parse(line);
  return [url,new Set(items.map(({id})=>url+'/'+id))];
 }));
 for(const record of sketchPrecedents){
  const matches=reviewedBuildingReferences(record.ko+' 설계 도판과 준공 사진 비교');
  assert.deepEqual(matches.map(m=>m.title),[record.title]);
  assert.equal(matches[0].designType,record.designType);
  assert.notEqual(record.designSource,record.comparisonSource);
  const gallery=galleries.get(record.url);
  if(gallery)for(const link of [record.designSource,record.comparisonSource])assert.ok(gallery.has(link));
 }
 assert.deepEqual(reviewedBuildingReferences('안도 다다오 느낌으로 내 스케치를 모델링'),[]);
 assert.deepEqual(reviewedBuildingReferences('비교해 본 다음 내 스케치대로 매스 생성'),[]);
});
test('image-fitted glue gun has only its measured parts, including a circular foot and a sub-millimetre collar',()=>{
 const part={shape:'turned',z:0,stations:[[0,.24,.24,0,2],[1,.21,.21,0,2]],material:'plaster',color:'#dddddd',opacity:1,roughness:.4,ior:1.5};
 const p={type:'observedProduct',status:'plan',summary:'fixture',referenceLength:.17,parts:[
  {...part,name:'housing',start:[0,.72],end:[1,.72]}, {...part,name:'foot',start:[.39,0],end:[.39,.05]},
  {...part,name:'rear face',start:[-.001,.72],end:[0,.72]}]};
 const plan=validatePlan(p,{current:[],target:'all'});
 assert.deepEqual(plan.objects.map(x=>x.name),['housing','foot','rear face']);
 assert.equal(output(applyPlan(plan)).objects.length,3);
 assert.ok(Math.abs(plan.objects[0].rotation[2]+90)<.00001);
 assert.ok(Math.abs(plan.objects[1].rotation[2])<.00001);
 assert.ok(plan.objects[2].size[1]<.001);
});
test('indexed silhouette hints keep grip offsets and match sampled video frames after image selection',()=>{
 const mask=left=>({ok:true,top:0,bottom:16,min:0,max:100,left:Array(17).fill(left),right:Array(17).fill(left+20)});
 const a={kind:'video',times:[1,5],frames:['a','c'],outlines:[mask(5),mask(30),mask(65)]};
 assert.deepEqual(referenceOutlines([a],['c'])[0].rows[7],[8,65,85]);
});
