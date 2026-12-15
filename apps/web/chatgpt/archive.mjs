import {Vector3} from 'three'
import {instances,finishes} from './surfaces.mjs'
function knots(list,degree){
  for(let i=0;i<list.count;i++)list.set(i,Math.floor(i/degree))
}
export function archive(r,parts,overrides={}){
  const doc=new r.File3dm(),opts=new r.File3dmWriteOptions(),expected=[],materials=new Map()
  let check
  try{
    doc.settings().modelUnitSystem=r.UnitSystem.Millimeters
    opts.version=8
    for(const {p,net:{grid,du,dv},rotation,center} of instances(parts)){
      const id=expected.length
      const key=overrides[id]||p.material||'white'
      const [label,rgb,opacity,rough,metal]=finishes[key]
      if(!materials.has(key)){
        const mat=new r.Material()
        mat.name=label;mat.transparency=1-opacity;mat.shine=128*(1-rough);mat.reflectivity=metal
        mat.diffuseColor={r:rgb>>16,g:(rgb>>8)&255,b:rgb&255,a:255}
        materials.set(key,doc.materials().count)
        doc.materials().add(mat);mat.delete()
      }
      const s=r.NurbsSurface.create(3,true,du+1,dv+1,grid.length,grid[0].length)
      const attr=new r.ObjectAttributes()
      try{
        knots(s.knotsU(),du);knots(s.knotsV(),dv)
        const pts=s.points()
        grid.forEach((row,i)=>row.forEach(([x,y,z,w],j)=>{
          const pos=new Vector3(x,y,z).applyEuler(rotation).add(center).multiplyScalar(1000*w)
          pts.set(i,j,[pos.x,pos.y,pos.z,w])
        }))
        if(!s.isValid)throw Error('NURBS 제어점 검증 실패')
        attr.name=p.shape+' '+(id+1)+' · '+label
        attr.materialIndex=materials.get(key)
        attr.materialSource=r.ObjectMaterialSource.MaterialFromObject
        doc.objects().add(s,attr)
        expected.push({material:attr.materialIndex,du,dv,solid:p.shape!=='roof'})
      }finally{s.delete();attr.delete()}
    }
    const bytes=doc.toByteArrayOptions(opts)
    check=r.File3dm.fromByteArray(bytes)
    if(check.archiveVersion!==80||check.objects().count!==expected.length||check.settings().modelUnitSystem!==r.UnitSystem.Millimeters)throw Error('Rhino 8 파일 검증 실패')
    expected.forEach(({material,du,dv,solid},i)=>{
      const item=check.objects().get(i),g=item.geometry()
      try{
        if(!(g instanceof r.NurbsSurface)||!g.isValid||g.degree(0)!==du||g.degree(1)!==dv||item.attributes().materialIndex!==material)throw Error('곡면 재검증 실패')
        if(solid){
          const brep=r.Brep.createFromSurface(g)
          try{if(!brep?.isValid||!brep.isSolid)throw Error('닫힌 곡면 검증 실패 '+i)}finally{brep?.delete()}
        }
      }finally{g.delete();item.delete()}
    })
    return bytes
  }finally{check?.delete();doc.delete();opts.delete()}
}
