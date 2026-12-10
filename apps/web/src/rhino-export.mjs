import {validateMeshes} from './mesh-core.mjs';

export function rhino8Bytes(r,meshes){
 validateMeshes(meshes);
 const doc=new r.File3dm(),options=new r.File3dmWriteOptions();let check;
 try{
  doc.settings().modelUnitSystem=r.UnitSystem.Millimeters;
  options.version=8;
  for(const source of meshes){
   const mesh=new r.Mesh(),attributes=new r.ObjectAttributes();
   try{
    for(let i=0;i<source.positions.length;i+=3){const [x,y,z]=source.positions.slice(i,i+3);mesh.vertices().add(x*1000,-z*1000,y*1000);}
    for(let i=0;i<source.indices.length;i+=3){const [a,b,c]=source.indices.slice(i,i+3);mesh.faces().addTriFace(a,b,c);}
    mesh.normals().computeNormals();
    if(!mesh.isValid)throw Error('유효하지 않은 메시를 내보낼 수 없습니다.');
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
    if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(source.id))attributes.id=source.id;
    doc.objects().add(mesh,attributes);
   }finally{mesh.delete();attributes.delete();}
  }
  const bytes=doc.toByteArrayOptions(options);
  check=r.File3dm.fromByteArray(bytes);
  if(!check||check.archiveVersion!==80||check.objects().count!==meshes.length)throw Error('Rhino 8 파일 검증에 실패했습니다.');
  for(let i=0;i<meshes.length;i++){const item=check.objects().get(i),geometry=item.geometry();try{if(!(geometry instanceof r.Mesh)||!geometry.isValid||geometry.vertices().count!==meshes[i].positions.length/3||geometry.faces().count!==meshes[i].indices.length/3)throw Error('Rhino 메시 검증에 실패했습니다.');}finally{geometry.delete();item.delete();}}
  return bytes;
 }finally{check?.delete();options.delete();doc.delete();}
}
