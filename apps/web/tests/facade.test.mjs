import assert from 'node:assert/strict';
import test from 'node:test';
import rhino from 'rhino3dm';
import {facadeParts} from '../src/facade.mjs';
import {applyPlan,output} from '../src/mesh-core.mjs';
import {rhino8Bytes} from '../src/rhino-export.mjs';
import {validatePlan} from '../server/model-api.mjs';

const row={repeat:1,weight:1,bays:12,openWidth:.7,sill:.2,head:.8,voidBays:[],solidBays:[]};
const recipe={kind:'facade',id:'south',name:'South',position:[0,0,0],rotation:[0,0,0],size:[36,15,.25],frameWidth:.05,rows:[{...row,repeat:5}]};
const plan=o=>({status:'plan',summary:'test',questions:[],objects:[o],edits:[],finishes:[]});
test('ten facade layouts retain openings, blank end bays and open ground bays',()=>{
 for(const [floors,bays] of [[1,4],[2,6],[3,5],[3,12],[4,8],[5,12],[6,9],[7,7],[8,6],[10,12]]){
  const rows=[{...row,bays,voidBays:[1],solidBays:[bays]},...(floors===1?[]:[{...row,bays,repeat:floors-1}])];
  const o={...recipe,size:[3*bays,3*floors,.25],rows};
  const p=validatePlan(plan(o),{target:'all',current:[]}),parts=facadeParts(o);
  assert.equal(parts.filter(b=>b.name.endsWith('frame left')).length,floors*bays-2);
  for(let f=0;f<floors;f++)for(let b=0;b<bays;b++){
   const x=(b+.5-bays/2)*3,y=(f+.5-floors/2)*3;
   const solid=parts.some(({center,size})=>Math.abs(x-center[0])<size[0]/2&&Math.abs(y-center[1])<size[1]/2);
   assert.equal(solid,f===0&&b===bays-1);
  }
  const built=output(applyPlan(p));assert.equal(built.objects.length,1);assert.ok(built.glb.length>0);
 }
 assert.throws(()=>facadeParts({...recipe,rows:[{...row,repeat:32,bays:64}]}));
});
test('floor-specific revision changes only the target floor and exports named editable solids',async()=>{
 const original=applyPlan(plan(recipe)),updated={...recipe,rows:[{...row,repeat:2},{...row,sill:.1,head:.7},{...row,repeat:2}]};
 const result=applyPlan({status:'plan',objects:[],edits:[{target:recipe.id,operation:'replace',object:updated,value:0}]},original);
 const parts=facadeParts(updated);
 assert.deepEqual(parts.filter(p=>!p.name.startsWith('3F')),facadeParts(recipe).filter(p=>!p.name.startsWith('3F')));
 assert.notDeepEqual(result[0].positions,original[0].positions);
 const r=await rhino(),doc=r.File3dm.fromByteArray(rhino8Bytes(r,result));
 try{assert.equal(doc.objects().count,480);const obj=doc.objects().get(0),shape=obj.geometry(),attr=obj.attributes();
 try{assert.ok(shape instanceof r.Brep&&shape.isSolid&&shape.isValid);assert.equal(attr.name,'South 1F B1 sill');}finally{attr.delete();shape.delete();obj.delete();}
 }finally{doc.delete();}
});
