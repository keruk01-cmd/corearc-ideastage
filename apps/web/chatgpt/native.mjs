// Only top-level Rhino surface geometry is allowed. A Brep's render cache
// is display data, never a standalone mesh object.
export const required='NURBS 곡면 또는 Brep으로만 구성된 원본 3DM이 필요합니다.'
export function inspectNative(r,doc){
  if(!doc||!doc.objects().count)throw Error(required)
  const objects=doc.objects(),signature=[]
  for(let i=0;i<objects.count;i++){
    const obj=objects.get(i),g=obj.geometry(),a=obj.attributes()
    try{
      if(g instanceof r.Mesh)throw Error('메시 객체가 포함된 3DM입니다. '+required)
      if(!g?.isValid||a.isInstanceDefinitionObject)throw Error(required)
      const info=[a.id]
      if(g instanceof r.NurbsSurface){
        info.push('NURBS',g.degree(0),g.degree(1),g.spanCount(0),g.spanCount(1))
      }else if(g instanceof r.Brep){
        const faces=g.faces()
        if(!faces.count)throw Error(required)
        info.push('Brep',faces.count,g.edges().count,g.isSolid)
        for(let j=0;j<faces.count;j++){
          const face=faces.get(j)
          let nurbs
          try{
            nurbs=face.toNurbsSurface()
            if(!nurbs?.isValid)throw Error(required)
            info.push(nurbs.degree(0),nurbs.degree(1),nurbs.spanCount(0),nurbs.spanCount(1))
          }finally{nurbs?.delete();face.delete()}
        }
      }else throw Error(required)
      signature.push(info)
    }finally{g?.delete();a.delete();obj.delete()}
  }
  return JSON.stringify(signature)
}
