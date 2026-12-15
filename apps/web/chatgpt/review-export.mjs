import {rhino} from './review.mjs'
import {inspectNative} from './native.mjs'

// Never serialize any Three.js display geometry. Edit a fresh copy of the source.
export async function reviewArchive(model,overrides){
  const r=await rhino()
  const doc=r.File3dm.fromByteArray(new Uint8Array(await model.original.arrayBuffer()))
  if(!doc)throw Error('읽을 수 없는 3DM 파일입니다.')
  const opts=new r.File3dmWriteOptions(),expected=new Map(),seen=new Set(),materials=new Map()
  let check
  try{
    const signature=inspectNative(r,doc)
    if(doc.archiveVersion===80&&!Object.keys(overrides).length)return model.original
    opts.version=8
    for(const [i,item] of model.group.children.entries()){
      const id=item.userData.source
      if(!overrides[i]||seen.has(id))continue
      if(!Number.isInteger(id)||id<0||id>=doc.objects().count)throw Error('원본 부재 확인 실패')
      seen.add(id)
      const source=doc.objects().get(id),attr=source.attributes()
      try{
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
        expected.set(id,attr.materialIndex)
      }finally{attr.delete();source?.delete()}
    }
    const bytes=doc.toByteArrayOptions(opts)
    check=r.File3dm.fromByteArray(bytes)
    if(check?.archiveVersion!==80||inspectNative(r,check)!==signature||!check.objects().count||check.objects().count!==doc.objects().count||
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
