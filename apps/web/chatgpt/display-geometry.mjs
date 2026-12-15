import * as T from 'three'

// Preserve knot boundaries. Probe several isocurves for local chord error.
function intervals(s,axis,tolerance){
  const knots=s.getSpanVector(axis),[a,b]=s.domain(1-axis),segments=[]
  const degree=s.degree(axis)
  const at=(u,t)=>axis?s.pointAt(t,u):s.pointAt(u,t)
  const limit=Math.max(1,Math.floor(256/Math.max(1,knots.length-1)))
  for(let k=1;k<knots.length;k++){
    const lo=knots[k-1],hi=knots[k]
    if(hi<=lo)continue
    let error=0
    if(degree>1){
      for(const f of [0,.15,.35,.5,.65,.85,1]){
        const t=a+(b-a)*f,p=at(lo,t),q=at(hi,t)
        for(const v of [.25,.5,.75]){
          const m=at(lo+(hi-lo)*v,t)
          error=Math.max(error,Math.hypot(...m.map((x,i)=>x-(p[i]*(1-v)+q[i]*v))))
        }
      }
    }
    const steps=degree===1?1:Math.min(limit,Math.max(4,Math.ceil(Math.sqrt(error/tolerance)*1.5)))
    segments.push({lo,hi,steps})
  }
  return segments
}
export function sampled(s,target=80000){
  const box=s.getBoundingBox()
  const d=new T.Vector3(...box.min).distanceTo(new T.Vector3(...box.max))
  box.delete?.()
  const tolerance=Math.max(d*.00008,1e-9)
  const U=intervals(s,0,tolerance),V=intervals(s,1,tolerance)
  const count=spans=>spans.reduce((n,span)=>n+span.steps+1,0)
  if(!U.length||!V.length||U.length*V.length>90000)throw Error('곡면 분할 한도 초과')
  // Reduce interior samples on very large models, never remove a knot or part.
  while(count(U)*count(V)>target){
    const axis=count(U)>count(V)?U:V
    const spans=axis.some(a=>a.steps>1)?axis:axis===U?V:U
    if(!spans.some(a=>a.steps>1))break
    for(const a of spans)a.steps=Math.max(1,Math.floor(a.steps*.8))
  }
  const xyz=[],normals=[],uv=[],indices=[]
  const [u0,u1]=s.domain(0),[v0,v1]=s.domain(1)
  for(const a of U)for(const b of V){
    const stride=b.steps+1
    for(let i=0;i<=a.steps;i++)for(let j=0;j<=b.steps;j++){
      const k=xyz.length/3
      const u=a.lo+(a.hi-a.lo)*i/a.steps,v=b.lo+(b.hi-b.lo)*j/b.steps
      xyz.push(...s.pointAt(u,v))
      // Approach creases from inside each span to avoid smoothing sharp edges.
      const nu=u+((a.lo+a.hi)/2-u)*1e-7,nv=v+((b.lo+b.hi)/2-v)*1e-7
      normals.push(...s.normalAt(nu,nv))
      uv.push((u-u0)/(u1-u0),(v-v0)/(v1-v0))
      if(i&&j)indices.push(k-stride-1,k-1,k,k-stride-1,k,k-stride)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  return geo
}

// For uncached planar trims, reconstruct only closed, unambiguous edge loops.
// Project to the actual face plane and triangulate with interior holes.
export function planarTrim(face,one){
  if(!face.isPlanar(1e-7))return
  const edges=one.edges(),paths=[]
  if(!edges.count||edges.count>2048)return
  const box=one.getBoundingBox()
  const tol=Math.max(1e-8,new T.Vector3(...box.min).distanceTo(new T.Vector3(...box.max))*1e-7)
  box.delete?.()
  const close=(a,b)=>a.distanceToSquared(b)<tol*tol
  for(let i=0;i<edges.count;i++){
    const e=edges.get(i)
    try{
      const [a,b]=e.domain,n=e.isLinear(tol)?1:160
      paths.push(Array.from({length:n+1},(_,j)=>new T.Vector3(...e.pointAt(a+(b-a)*j/n))))
    }finally{e.delete()}
  }
  const loops=[]
  while(paths.length){
    const loop=paths.pop()
    while(!close(loop[0],loop.at(-1))){
      const end=loop.at(-1)
      const matches=paths.filter(path=>close(path[0],end)||close(path.at(-1),end))
      if(matches.length!==1)return
      const path=paths.splice(paths.indexOf(matches[0]),1)[0]
      if(!close(path[0],end))path.reverse()
      loop.push(...path.slice(1))
    }
    loop.pop()
    if(loop.length<3)return
    loops.push(loop)
  }
  const normal=new T.Vector3(...face.normalAt(face.domain(0)[0],face.domain(1)[0])).normalize()
  const x=new T.Vector3(Math.abs(normal.x)<.8?1:0,Math.abs(normal.x)<.8?0:1,0).cross(normal).normalize()
  const y=new T.Vector3().crossVectors(normal,x)
  const rings=loops.map(points=>{
    const flat=points.map(p=>new T.Vector2(x.dot(p),y.dot(p)))
    return {points,flat,area:Math.abs(T.ShapeUtils.area(flat))}
  }).sort((a,b)=>b.area-a.area)
  const [outer,...holes]=rings
  const area=outer.area-holes.reduce((sum,r)=>sum+r.area,0)
  if(!(area>0))return
  const triangles=T.ShapeUtils.triangulateShape(outer.flat,holes.map(h=>h.flat))
  const flat=rings.flatMap(r=>r.flat)
  const actual=triangles.reduce((sum,t)=>sum+Math.abs(T.ShapeUtils.area(t.map(i=>flat[i]))),0)
  if(!triangles.length||Math.abs(actual-area)>area*1e-5)return
  const geo=new T.BufferGeometry().setFromPoints(rings.flatMap(r=>r.points))
  geo.setIndex(triangles.flat());geo.computeVertexNormals()
  return geo
}
