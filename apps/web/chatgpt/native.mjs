// Only top-level Rhino surface geometry is allowed. A Brep's render cache
// is display data, never a standalone mesh object.
import {fail} from './diagnostics.mjs'
export function inspectNative(r,doc){
  const steps=inspectSteps(r,doc,true)
  let step
  do{step=steps.next()}while(!step.done)
  return step.value
}
// Export consumes the same checks synchronously. Opening a file yields between faces.
export function* inspectSteps(r,doc,record=false){
  if(!doc||!doc.objects().count)fail('M05')
  const objects=doc.objects(),signature=[]
  for(let i=0;i<objects.count;i++){
    yield i
    const obj=objects.get(i),g=obj.geometry(),a=obj.attributes()
    try{
      if(g instanceof r.Mesh)fail('M02')
      if(!g?.isValid)fail('M04')
      if(a.isInstanceDefinitionObject)fail('M03')
      const info=[a.id]
      if(g instanceof r.NurbsSurface){
        info.push('NURBS',g.degree(0),g.degree(1),g.spanCount(0),g.spanCount(1))
      }else if(g instanceof r.Brep){
        const faces=g.faces()
        if(!faces.count)fail('M04')
        info.push('Brep',faces.count,g.edges().count,g.isSolid)
        for(let j=0;j<faces.count;j++){
          if(j)yield i+j/faces.count
          const face=faces.get(j)
          let nurbs
          try{
            nurbs=face.toNurbsSurface()
            if(!nurbs?.isValid)fail('M04')
            if(record)info.push(nurbs.degree(0),nurbs.degree(1),nurbs.spanCount(0),nurbs.spanCount(1))
          }finally{nurbs?.delete();face.delete()}
        }
      }else fail('M03')
      if(record)signature.push(info)
    }finally{g?.delete();a.delete();obj.delete()}
  }
  return JSON.stringify(signature)
}
