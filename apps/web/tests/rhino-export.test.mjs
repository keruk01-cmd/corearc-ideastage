import {test} from 'node:test';
import assert from 'node:assert/strict';
import rhino from 'rhino3dm';
import {rhino8Bytes} from '../src/rhino-export.mjs';
import {compileObject} from '../src/mesh-core.mjs';
test('Rhino 8 mesh roundtrip preserves objects, vertices, winding and mm Z-up coordinates',async()=>{
 const r=await rhino();const source=['box','sphere','extrude'].map((kind,i)=>compileObject({id:`part-${i}`,name:kind,kind,size:[4,3,2],position:[7,8,9],rotation:[0,0,0],profile:kind==='extrude'?[[0,0],[3,0],[3,1],[1,1],[1,3],[0,3]]:[],sections:[]}));
 const before=JSON.stringify(source),bytes=rhino8Bytes(r,source,false),doc=r.File3dm.fromByteArray(bytes);
 try{assert.equal(doc.archiveVersion,80);assert.equal(doc.settings().modelUnitSystem.value,r.UnitSystem.Millimeters.value);assert.equal(doc.objects().count,source.length);
 source.forEach((s,i)=>{const item=doc.objects().get(i),m=item.geometry(),a=item.attributes();try{assert.equal(a.name,s.name);assert.equal(a.getUserString('ideation_object_id'),s.id);for(let j=0;j<s.positions.length;j+=3){const [x,y,z]=s.positions.slice(j,j+3);const actual=m.vertices().get(j/3);[x*1000,-z*1000,y*1000].forEach((n,k)=>assert.ok(Math.abs(actual[k]-n)<.01));}for(let j=0;j<s.indices.length;j+=3)assert.deepEqual(m.faces().get(j/3).slice(0,3),s.indices.slice(j,j+3));}finally{m.delete();a.delete();item.delete();}});
 assert.equal(JSON.stringify(source),before);
 }finally{doc.delete();}
 assert.throws(()=>rhino8Bytes(r,[{...source[0],indices:[0,1,999999]}]));
});
test('assigned building finish is read back from the Rhino mesh attributes',async()=>{
 const r=await rhino();
 const mesh=compileObject({id:'panel',name:'panel',kind:'box',size:[2,1,1],position:[0,0,0],rotation:[0,0,0],profile:[],sections:[]});
 mesh.finish={label:'Glass',color:'#82aacd',roughness:.15,metalness:.1,opacity:.4};
 const doc=r.File3dm.fromByteArray(rhino8Bytes(r,[mesh]));
 const obj=doc.objects().get(0),attrs=obj.attributes(),material=doc.materials().findFromAttributes(attrs);
 try{assert.equal(material.name,'Glass');assert.equal(material.diffuseColor.r,130);assert.equal(material.diffuseColor.b,205);assert.ok(Math.abs(material.transparency-.6)<.001);}
 finally{material.delete();attrs.delete();obj.delete();doc.delete();}
});

test('default Rhino export creates editable surfaces, circular cylinder edges and compact loft patches',async()=>{
 const r=await rhino(),ring=[[0,0],[2,0],[2,1],[0,1]];
 const meshes=['cylinder','sphere','cone','box','extrude','lathe','loft','panelLine'].map(kind=>compileObject({id:kind,name:kind,kind,size:[2,3,2],position:[7,8,9],rotation:[13,24,35],profile:kind==='lathe'?[[0,0],[1,0],[1,2],[0,2]]:kind==='extrude'?ring:kind==='panelLine'?[[0,0],[4,0]]:[],sections:kind==='loft'?[{height:0,points:ring},{height:1,points:ring}]:[]}));
 const bytes=rhino8Bytes(r,meshes),doc=r.File3dm.fromByteArray(bytes);
 try{assert.equal(doc.objects().count,13);for(let i=0;i<13;i++){const obj=doc.objects().get(i),b=obj.geometry();try{assert.ok(b instanceof r.Brep&&b.isValid);if(i===0){assert.ok(b.isSolid);assert.equal(b.faces().count,3);assert.ok(b.edges().get(0).isCircle(.001));}}finally{b.delete();obj.delete();}}}finally{doc.delete();}
});
