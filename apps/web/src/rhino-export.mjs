import {assemblyParts,boxedKind,productSections} from './assemblies.mjs';
import {Matrix4,Euler} from 'three';
import {panelOutline,polygon,validateMeshes} from './mesh-core.mjs';

// Construct in local Rhino coordinates (X,-Z,Y), then apply the saved object pose in mm.
function loftPatches(r,o){
 const rings=o.sections.map(section=>polygon(section.points).map(([x,z])=>[x,-z,section.height]));
 const patches=[];
 try{
  for(let j=1;j<rings.length;j++)for(let i=0;i<rings[j].length;i++){
   const k=(i+1)%rings[j].length,a=new r.LineCurve(rings[j-1][i],rings[j-1][k]),b=new r.LineCurve(rings[j][i],rings[j][k]);
   try{const surface=r.NurbsSurface.createRuledSurface(a,b);try{patches.push(r.Brep.createFromSurface(surface));}finally{surface.delete();}}finally{a.delete();b.delete();}
  }
  for(const ring of [rings[0],rings.at(-1)]){
   const loop=new r.PolylineCurve([...ring,ring[0]]),plane=r.Plane.worldXY();plane.origin=ring[0];
   try{patches.push(r.Brep.createTrimmedPlane(plane,loop));}finally{loop.delete();}
  }
  return patches;
 }catch(e){patches.forEach(p=>p?.delete());throw e;}
}
function editableShape(r,o,mesh){
 const [x,h,d]=o.size;
 const owned=[];const own=v=>{if(v?.delete)owned.push(v);return v;};
 let shape;let sx=1,sy=1,sz=1;
 try{
  if(boxedKind(o.kind)){
   shape=[];for(const {center:[a,b,c],size:[w,h,d]} of assemblyParts(o)){
    const box=new r.BoundingBox([a-w/2,-c-d/2,b-h/2],[a+w/2,-c+d/2,b+h/2]);
    try{shape.push(r.Brep.createFromBoundingBox(box));}finally{box.delete();}
   }
  }else if(o.kind==='loft'||o.kind==='productShell')shape=loftPatches(r,o.kind==='loft'?o:{...o,sections:productSections(o)});
  else if(o.kind==='box')shape=r.Brep.createFromBoundingBox(own(new r.BoundingBox([-x/2,-d/2,-h/2],[x/2,d/2,h/2])));
  else if(o.kind==='sphere'){shape=r.Brep.createFromSphere(own(new r.Sphere([0,0,0],1)));sx=x/2;sy=d/2;sz=h/2;}
  else if(o.kind==='cylinder'){
   const circle=own(new r.Circle(x/2));circle.center=[0,0,-h/2];
   shape=r.Brep.createFromCylinder(own(new r.Cylinder(circle,h)),true,true);sy=d/x;
  }else if(o.kind==='cone'||o.kind==='lathe'){
   const cone=o.kind==='cone',section=cone?[[x/2,-h/2],[0,h/2]]:o.profile;
   const points=section.map(([radius,height])=>[radius,0,height]);
   const curve=own(points.length===2?new r.LineCurve(...points):new r.PolylineCurve(points));
   const axis=own(new r.Line([0,0,0],[0,0,1]));
   shape=r.Brep.createFromRevSurface(own(r.RevSurface.create(curve,axis,0,2*Math.PI)),true,true);
   if(cone)sy=d/x;
  }else if(o.kind==='extrude'||o.kind==='panelLine'){
   const points=(o.kind==='extrude'?o.profile:panelOutline(o)).map(([a,b])=>[a,-b,0]);
   const curve=own(new r.PolylineCurve([...points,points[0]]));
   shape=own(r.Extrusion.createWithPlane(curve,r.Plane.worldXY(),h,true)).toBrep(true);
  }else throw Error('지원하지 않는 Rhino 형상입니다.');
  const basis=new Matrix4().makeRotationX(Math.PI/2);
  const pose=new Matrix4().makeRotationFromEuler(new Euler(...o.rotation.map(v=>v*Math.PI/180),'XYZ')).setPosition(...o.position);
  const matrix=new Matrix4().makeScale(1000,1000,1000).multiply(basis).multiply(pose).multiply(basis.clone().invert()).multiply(new Matrix4().makeScale(sx,sy,sz));
  const xf=own(r.Transform.identity());for(let i=0;i<4;i++)for(let j=0;j<4;j++)xf['m'+i+j]=matrix.elements[j*4+i];
  if(!(Array.isArray(shape)?shape:[shape]).every(p=>p&&p.transform(xf)&&p.isValid))throw Error('Rhino 곡면 생성에 실패했습니다.');
  return shape;
 }catch(e){(Array.isArray(shape)?shape:[shape]).forEach(p=>p?.delete());throw e;}finally{for(const v of owned.reverse())v.delete();}
}
export function rhino8Bytes(r,meshes,editable=true){
 validateMeshes(meshes);
 const doc=new r.File3dm(),options=new r.File3dmWriteOptions();let check;const expected=[];
 try{
  doc.settings().modelUnitSystem=r.UnitSystem.Millimeters;
  options.version=8;
  for(const source of meshes){
   const mesh=new r.Mesh(),attributes=new r.ObjectAttributes();
   try{
    for(let i=0;i<source.positions.length;i+=3){const [x,y,z]=source.positions.slice(i,i+3);mesh.vertices().add(x*1000,-z*1000,y*1000);}
    for(let i=0;i<source.indices.length;i+=3){const [a,b,c]=source.indices.slice(i,i+3);mesh.faces().addTriFace(a,b,c);}
    mesh.normals().computeNormals();
    if(!mesh.isValid&&(!editable||!source.recipe))throw Error('유효하지 않은 메시를 내보낼 수 없습니다.');
    if(source.finish){
     const f=source.finish,material=new r.Material();
     try{
      const rgb=parseInt(f.color.slice(1),16);
      material.name=f.label;material.diffuseColor={r:rgb>>16,g:(rgb>>8)&255,b:rgb&255,a:255};
      material.indexOfRefraction=f.ior??1.5;material.transparency=1-f.opacity;material.shine=(1-f.roughness)*128;material.reflectivity=f.metalness;
      attributes.materialIndex=doc.materials().count;doc.materials().add(material);
      attributes.materialSource=r.ObjectMaterialSource.MaterialFromObject;
     }finally{material.delete();}
    }
    attributes.name=source.name;attributes.setUserString('ideation_object_id',source.id);
    if(editable&&source.recipe){
     const shape=editableShape(r,source.recipe,mesh),parts=Array.isArray(shape)?shape:[shape];
     const names=boxedKind(source.recipe.kind)?assemblyParts(source.recipe).map(p=>source.name+' '+p.name):null;
     try{for(const [i,part] of parts.entries()){if(names)attributes.name=names[i];doc.objects().add(part,attributes);expected.push({brep:true});}}finally{parts.forEach(p=>p.delete());}
    }else{doc.objects().add(mesh,attributes);expected.push({brep:false,source});}
   }finally{mesh.delete();attributes.delete();}
  }
  const bytes=doc.toByteArrayOptions(options);
  check=r.File3dm.fromByteArray(bytes);
  if(!check||check.archiveVersion!==80||check.objects().count!==expected.length)throw Error('Rhino 8 파일 검증에 실패했습니다.');
  for(let i=0;i<expected.length;i++){const item=check.objects().get(i),geometry=item.geometry();try{if(expected[i].brep){if(!(geometry instanceof r.Brep)||!geometry.isValid)throw Error('Rhino 곡면 검증에 실패했습니다.');}else if(!(geometry instanceof r.Mesh)||!geometry.isValid||geometry.vertices().count!==expected[i].source.positions.length/3||geometry.faces().count!==expected[i].source.indices.length/3)throw Error('Rhino 메시 검증에 실패했습니다.');}finally{geometry.delete();item.delete();}}
  return bytes;
 }finally{check?.delete();options.delete();doc.delete();}
}
