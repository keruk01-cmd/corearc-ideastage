import {OrthographicCamera,PerspectiveCamera,Vector3} from 'three'

// OrbitControls keeps a Z-up eye and target for every projection. Use the same
// display camera for rendering, surface picking and the sketch background.
export function projections(source,target){
  const iso=new OrthographicCamera(-1,1,1,-1,source.near,source.far)
  const level=new PerspectiveCamera(source.fov,1,source.near,source.far)
  const offset=new Vector3()
  iso.up.copy(source.up)
  level.up.copy(source.up)
  return mode=>{
    source.updateMatrixWorld(true)
    if(mode==='perspective')return source
    offset.subVectors(source.position,target)
    const distance=offset.length()
    const halfHeight=distance*Math.tan(source.fov*Math.PI/360)/source.zoom
    if(mode==='iso'){
      iso.top=halfHeight
      iso.bottom=-halfHeight
      iso.right=halfHeight*source.aspect
      iso.left=-iso.right
      iso.position.copy(target).addScaledVector(offset,65/distance)
      iso.quaternion.copy(source.quaternion)
      iso.updateProjectionMatrix()
      iso.updateMatrixWorld(true)
      return iso
    }
    // Level the sightline and shift the lens to keep the target centered,
    // without changing either orbit height.
    const horizontal=Math.max(.000001,Math.hypot(offset.x,offset.y))
    level.position.copy(source.position)
    level.lookAt(target.x,target.y,source.position.z)
    level.aspect=source.aspect
    level.fov=source.fov
    level.zoom=source.zoom*horizontal/distance
    level.updateProjectionMatrix()
    const p=level.projectionMatrix.elements
    p[9]=-p[5]*offset.z/horizontal
    level.projectionMatrixInverse.copy(level.projectionMatrix).invert()
    level.updateMatrixWorld(true)
    return level
  }
}
