import test from 'node:test';
import assert from 'node:assert/strict';
import rhino from 'rhino3dm';
import {assemblyParts} from '../src/assemblies.mjs';
import {applyPlan,compileObject,output} from '../src/mesh-core.mjs';
import {rhino8Bytes} from '../src/rhino-export.mjs';
import {validatePlan} from '../server/model-api.mjs';
import {buildingSources,checkResearch,explicitBuildingResearch} from '../server/building-sources.mjs';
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
