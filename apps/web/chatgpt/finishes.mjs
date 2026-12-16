import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export function studio(renderer,scene,group,bounds){
  // A studio backdrop, reflections and a shadow catcher. Never add them to the model.
  renderer.toneMapping=T.AgXToneMapping
  renderer.toneMappingExposure=1.22
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  const wash=ctx.createRadialGradient(232,152,32,252,226,380)
  wash.addColorStop(0,'#fcfcfb');wash.addColorStop(.65,'#eceef0');wash.addColorStop(1,'#d5d9de')
  ctx.fillStyle=wash;ctx.fillRect(0,0,512,512)
  scene.background=new T.CanvasTexture(canvas)
  scene.background.colorSpace=T.SRGBColorSpace
  const key=new T.DirectionalLight(0xfff3e4,2.15)
  key.position.set(-2.7,-3.5,5)
  const rim=new T.DirectionalLight(0xd9eaff,1.6)
  rim.position.set(2.2,3,2)
  const hemi=new T.HemisphereLight(0xffffff,0xe2d6c6,1.25)
  hemi.position.set(0,0,1)
  scene.add(key,rim,hemi)
  if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))return
  let room,pmrem
  try{
    room=new RoomEnvironment()
    pmrem=new T.PMREMGenerator(renderer)
    scene.environment=pmrem.fromScene(room,.045).texture
    scene.environmentRotation.set(Math.PI/2,0,.55)
    scene.environmentIntensity=.68
    hemi.intensity=.6
  }catch{scene.environment=null}
  finally{room?.dispose();pmrem?.dispose();renderer.setRenderTarget(null)}
  if(renderer.capabilities.maxTextureSize<2048)return
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-1.25,right:1.25,top:1.25,bottom:-1.25,near:3,far:10})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.002
  key.shadow.bias=-.00025
  key.shadow.radius=4
  for(const item of group.children)if(item.isMesh){
    item.castShadow=item.material.opacity>.45
    item.receiveShadow=true
  }
  const floor=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShadowMaterial({color:0x29354a,opacity:.21,depthWrite:false}))
  floor.position.z=(bounds.min.z-bounds.max.z)/(2*bounds.getBoundingSphere(new T.Sphere()).radius)-.001
  floor.receiveShadow=true
  scene.add(floor)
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
  const fill=new T.MeshBasicMaterial({color:0xffffff,depthWrite:false,transparent:true,opacity:.17,
    side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const line=new T.LineBasicMaterial({color:0x181818,depthWrite:false})
  const overlays=[]
  const select=items=>{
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
  select.visible=on=>{for(const item of overlays)item.visible=on}
  return select
}
