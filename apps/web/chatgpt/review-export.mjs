import {Color} from 'three'
import {rhino} from './review.mjs'

// Always write from the unscaled local coordinates. The display group's
// normalization and the camera are presentation-only.
function addMesh(r,doc,item,attr){
  const mesh=new r.Mesh()
  try{
    const {position,color}=item.geometry.attributes
    const vertices=mesh.vertices(),faces=mesh.faces(),colors=mesh.vertexColors()
    const rgb=new Color()
    for(let i=0;i<position.count;i++){
      vertices.add(position.getX(i),position.getY(i),position.getZ(i))
      if(color&&item.material.vertexColors){
        const c=rgb.fromBufferAttribute(color,i).getHex()
        colors.add(c>>16,(c>>8)&255,c&255)
      }
    }
    for(let i=0;i<position.count;i+=3)faces.addTriFace(i,i+1,i+2)
    mesh.normals().computeNormals()
    if(!mesh.isValid)throw Error('유효하지 않은 메시')
    doc.objects().add(mesh,attr)
  }finally{mesh.delete()}
}
export async function reviewArchive(model,overrides){
  const r=await rhino(),native=/\.3dm$/i.test(model.name)
  const doc=native?r.File3dm.fromByteArray(new Uint8Array(await model.original.arrayBuffer())):new r.File3dm()
  const opts=new r.File3dmWriteOptions(),expected=new Map(),seen=new Set(),materials=new Map()
  let check
  try{
    if(!native)doc.settings().modelUnitSystem=r.UnitSystem.Millimeters
    opts.version=8
    for(const [i,item] of model.group.children.entries()){
      if(native&&(!overrides[i]||seen.has(item.userData.source)))continue
      const id=native?item.userData.source:doc.objects().count
      seen.add(id)
      const source=native?doc.objects().get(id):null
      const attr=source?source.attributes():new r.ObjectAttributes()
      try{
        if(!native)attr.name=item.name||'부재 '+(i+1)
        if(!native&&item.isLine){
          const p=item.geometry.attributes.position
          for(let k=0;k+1<p.count;k+=item.isLineSegments?2:1){
            doc.objects().addLine([p.getX(k),p.getY(k),p.getZ(k)],[p.getX(k+1),p.getY(k+1),p.getZ(k+1)],attr)
          }
          continue
        }
        const m=item.material,c=m.color.getHex()
        const rgba={r:c>>16,g:(c>>8)&255,b:c&255,a:255}
        const label=m.name||attr.name||'재질 '+(i+1)
        const key=JSON.stringify([label,c,m.opacity,m.roughness,m.metalness])
        if(!materials.has(key)){
          const mat=new r.Material()
          try{
            mat.name=label;mat.diffuseColor=rgba;mat.transparency=1-m.opacity
            mat.shine=255*(1-m.roughness);mat.reflectivity=m.metalness
            mat.toPhysicallyBased()
            const p=mat.physicallyBased()
            p.baseColor={r:rgba.r/255,g:rgba.g/255,b:rgba.b/255,a:1}
            p.opacity=m.opacity;p.roughness=m.roughness;p.metallic=m.metalness
            p.delete()
            materials.set(key,doc.materials().count)
            doc.materials().add(mat)
          }finally{mat.delete()}
        }
        attr.materialSource=r.ObjectMaterialSource.MaterialFromObject
        attr.materialIndex=materials.get(key)
        attr.colorSource=r.ObjectColorSource.ColorFromObject
        attr.objectColor=rgba
        if(!native)addMesh(r,doc,item,attr)
        expected.set(id,attr.materialIndex)
      }finally{attr.delete();source?.delete()}
    }
    const bytes=doc.toByteArrayOptions(opts)
    check=r.File3dm.fromByteArray(bytes)
    if(check?.archiveVersion!==80||!check.objects().count||check.objects().count!==doc.objects().count||
       check.settings().modelUnitSystem!==doc.settings().modelUnitSystem)throw Error('3DM 검증 실패')
    for(let i=0;i<check.objects().count;i++){
      const obj=check.objects().get(i),g=obj.geometry(),a=obj.attributes()
      try{
        if(!g.isValid||expected.has(i)&&(a.materialIndex!==expected.get(i)||a.materialIndex>=check.materials().count))
          throw Error('형상 또는 재질 검증 실패')
      }finally{a.delete();g.delete();obj.delete()}
    }
    return new Blob([bytes],{type:'application/octet-stream'})
  }finally{check?.delete();opts.delete();doc.delete()}
}
