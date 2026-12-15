import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export function studio(renderer,scene){
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
  scene.environment=pmrem.fromScene(room,.035).texture
  scene.environmentIntensity=.52
  room.dispose()
  pmrem.dispose()
}

const patterns=new Map()
function texture(kind){
  if(patterns.has(kind))return patterns.get(kind)
  const size=256,bytes=new Uint8Array(size*size)
  let seed=837
  for(let i=0;i<bytes.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/4294967296
    const u=2*Math.PI*(i%size)/size,v=2*Math.PI*Math.floor(i/size)/size
    let value=noise
    if(kind==='wood')value=.45+.32*Math.sin(26*u+2*Math.sin(v*2)+Math.sin(u*5-v))+.16*noise
    if(kind==='textile')value=.42+.35*Math.sin(u*32)*Math.cos(v*32)+.15*noise
    if(kind==='leather')value=.36+.15*Math.sin(20*u+Math.sin(v*16))+.45*noise
    bytes[i]=Math.round(value*255)
  }
  const map=new T.DataTexture(bytes,size,size,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.repeat.set(4,4)
  map.needsUpdate=true
  patterns.set(kind,map)
  return map
}

export function relief(item,kind,amount){
  if(!amount)return
  const g=item.geometry
  if(!g.attributes.uv){
    g.computeBoundingBox()
    const size=g.boundingBox.getSize(new T.Vector3()).toArray()
    const [a,b]=[0,1,2].sort((a,b)=>size[b]-size[a])
    const p=g.attributes.position,uv=new Float32Array(p.count*2)
    for(let i=0;i<p.count;i++){
      uv[2*i]=p.getComponent(i,a)/(size[a]||1)
      uv[2*i+1]=p.getComponent(i,b)/(size[b]||1)
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
  }
  item.material.bumpMap=texture(kind||'grain')
  item.material.bumpScale=amount*.006
}

// Geometry and source materials remain untouched, including on export.
export function selection(){
  const fill=new T.MeshBasicMaterial({color:0x079eff,depthWrite:false,transparent:true,opacity:.12,
    side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const line=new T.LineBasicMaterial({color:0x0082ed,depthWrite:false})
  const overlays=[]
  return items=>{
    for(const o of overlays){o.removeFromParent();if(o.isLineSegments)o.geometry.dispose()}
    overlays.length=0
    for(const item of items){
      const layer=new T.Mesh(item.geometry,fill)
      layer.renderOrder=2
      item.add(layer);overlays.push(layer)
      if(item.geometry.attributes.position.count<30000){
        const edge=new T.LineSegments(new T.EdgesGeometry(item.geometry,30),line)
        edge.renderOrder=3
        item.add(edge);overlays.push(edge)
      }
    }
  }
}
