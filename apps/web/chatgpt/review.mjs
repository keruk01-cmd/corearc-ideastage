import * as T from 'three'
import {sampled,planarTrim} from './display-geometry.mjs'
import {TransferError} from './transfer.mjs'
import {inspectNative,required} from './native.mjs'
import initRhino from '../public/cad/rhino3dm.module.js'

let runtime
export function rhino(){
  return runtime??=initRhino({locateFile:file=>'https://corearc.kr/ideastage/cad/'+file}).catch(()=>{runtime=null;throw new TransferError('Rhino 3DM 모듈 로딩 실패 · 네트워크와 WebAssembly 지원을 확인하세요.')})
}
const limit=64*1024*1024
const material=(color=0xfaf9f5,opacity=1)=>new T.MeshStandardMaterial({
  color,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1,roughness:.8
})
function meshGeometry(mesh){
  const vertices=mesh.vertices(),faces=mesh.faces(),xyz=[],indices=[]
  for(let i=0;i<vertices.count;i++)xyz.push(...vertices.get(i))
  for(let i=0;i<faces.count;i++){
    const [a,b,c,d]=faces.get(i)
    indices.push(a,b,c)
    if(c!==d)indices.push(a,c,d)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  const colors=mesh.vertexColors()
  if(colors.count&&colors.count===vertices.count){
    const rgb=[]
    for(let i=0;i<colors.count;i++){
      const {r,g,b}=colors.get(i)
      rgb.push(...new T.Color((r<<16)+(g<<8)+b).toArray())
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  }
  geo.setIndex(indices)
  const ns=mesh.normals(),uv=mesh.textureCoordinates()
  if(ns.count===vertices.count){
    const values=[]
    for(let i=0;i<ns.count;i++)values.push(...ns.get(i))
    geo.setAttribute('normal',new T.Float32BufferAttribute(values,3))
  }else geo.computeVertexNormals()
  if(uv.count===vertices.count){
    const values=[]
    for(let i=0;i<uv.count;i++)values.push(...uv.get(i).slice(0,2))
    geo.setAttribute('uv',new T.Float32BufferAttribute(values,2))
  }
  return geo
}
function wire(curve,color=0x454746){
  const [a,b]=curve.domain
  const steps=curve.isLinear(1e-8)?1:96
  const points=Array.from({length:steps+1},(_,i)=>new T.Vector3(...curve.pointAt(a+(b-a)*i/steps)))
  return new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color}))
}
async function readRhino(r,bytes,group){
  let doc
  try{doc=r.File3dm.fromByteArray(bytes)}catch{throw new TransferError('3DM 파일이 손상되었거나 지원하지 않는 형식입니다.')}
  if(!doc)throw Error('읽을 수 없는 3DM 파일입니다.')
  let wires=0
  const images=new Map()
  let missingTexture=false
  const paths=doc.embeddedFilePaths()
  const kinds=new Set()
  let samples=0
  try{
    inspectNative(r,doc)
    const objects=doc.objects()
    for(let i=0;i<objects.count;i++){
      const item=objects.get(i),attr=item.attributes(),g=item.geometry()
      const add=async geometry=>{
        samples+=geometry.attributes.position.count
        const layer=doc.layers().findIndex(attr.layerIndex)
        const index=attr.materialSource===r.ObjectMaterialSource.MaterialFromLayer?(layer?.renderMaterialIndex??-1):attr.materialIndex
        const mat=index>=0&&index<doc.materials().count?doc.materials().get(index):null
        const rgb=mat?.diffuseColor||(attr.colorSource===r.ObjectColorSource.ColorFromObject?attr.objectColor:layer?.color)
        const color=rgb?(rgb.r<<16)+(rgb.g<<8)+rgb.b:undefined
        const surface=material(geometry.attributes.color?0xffffff:color,mat?1-mat.transparency:1)
        surface.vertexColors=!!geometry.attributes.color
        surface.name=mat?.name||''
        if(mat){
          const p=mat.physicallyBased()
          if(p?.supported){
            const c=p.baseColor
            if(!surface.vertexColors)surface.color.setRGB(c.r,c.g,c.b,T.SRGBColorSpace)
            surface.roughness=p.roughness
            surface.metalness=p.metallic
            surface.opacity=p.opacity
            surface.transparent=p.opacity<1
            surface.depthWrite=!surface.transparent
          }else{
            surface.roughness=1-Math.min(1,mat.shine/255)
            surface.metalness=mat.reflectivity
          }
          p?.delete()
          const bitmap=mat.getBitmapTexture()
          if(bitmap?.enabled){
            const path=paths.find(path=>path===bitmap.fileName)
            if(path&&geometry.attributes.uv){
              if(!images.has(path)){
                const data=doc.getEmbeddedFileAsBase64(path)
                const mime=data?.startsWith('iVBOR')?'png':data?.startsWith('/9j/')?'jpeg':null
                images.set(path,mime&&data.length<16000000?
                  new T.TextureLoader().loadAsync('data:image/'+mime+';base64,'+data).catch(()=>null):null)
              }
              const map=await images.get(path)
              if(map){map.colorSpace=T.SRGBColorSpace;surface.map=map}
              else missingTexture=true
            }else missingTexture=true
          }
          bitmap?.delete()
        }
        const obj=new T.Mesh(geometry,surface)
        obj.name=attr.name||layer?.name||'부재'
        obj.userData.source=i
        group.add(obj)
        mat?.delete();layer?.delete()
      }
      try{
        if(!attr.visible||attr.isInstanceDefinitionObject)continue
        if(g instanceof r.Brep){
          kinds.add('Brep')
          const b=g
          let incomplete=false
          {
            const faces=b.faces()
            for(let j=0;j<faces.count;j++){
              const face=faces.get(j)
              let mesh,one,geometry
              try{
                one=face.duplicateFace(false)
                if(one?.isSurface){
                  try{geometry=sampled(face,samples>1800000?4096:80000)}catch{}
                }
                if(!geometry){
                  mesh=face.getMesh(r.MeshType.Render)||face.getMesh(r.MeshType.Any)
                  if(mesh?.faces().count)geometry=meshGeometry(mesh)
                  else if(one)geometry=planarTrim(face,one)
                }
                if(geometry)await add(geometry)
                else incomplete=true
              }finally{one?.delete();mesh?.delete();face.delete()}
            }
            if(incomplete){
              const edges=b.edges()
              for(let j=0;j<edges.count;j++){
                const edge=edges.get(j)
                try{group.add(wire(edge))}finally{edge.delete()}
              }
              wires++
            }
          }
        }else{
          kinds.add('NURBS')
          await add(sampled(g,samples>1800000?4096:80000))
        }

      }finally{g?.delete();attr.delete();item.delete()}
    }
  }finally{doc.delete()}
  group.userData.kind='3DM · '+([...kinds].join(' + ')||'곡면')
  return [missingTexture&&'일부 텍스처 미포함',wires&&'일부 트림 면은 모서리만 표시'].filter(Boolean).join(' · ')
}
export async function readOriginal(blob,name=''){
  if(!blob.size||blob.size>limit)throw Error('64MB 이하의 원본 3DM이 필요합니다.')
  const bytes=new Uint8Array(await blob.arrayBuffer())
  if(!new TextDecoder().decode(bytes.slice(0,24)).startsWith('3D Geometry File Format'))throw Error(required)
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  const key=Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')
  if(!/\.3dm$/i.test(name))name='model.3dm'
  const group=new T.Group()
  const warning=await readRhino(await rhino(),bytes,group)
  const box=new T.Box3().setFromObject(group)
  if(box.isEmpty()||!Number.isFinite(box.getSize(new T.Vector3()).length())||box.min.equals(box.max))throw Error('이 파일에 표시할 수 있는 형상이 없습니다.')
  return {group,original:blob,name,key,warning}
}
