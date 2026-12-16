import * as T from 'three'
import {sampled,planarTrim} from './display-geometry.mjs'
import {digest,fail} from './diagnostics.mjs'
import {inspectSteps} from './native.mjs'
import initRhino from '../public/cad/rhino3dm.module.js'

let runtime
export function rhino(){
  return runtime??=Promise.resolve().then(()=>initRhino({locateFile:file=>'https://corearc.kr/ideastage/cad/'+file})).catch(()=>{runtime=null;fail('V01')})
}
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
async function readRhino(r,bytes,group,progress){
  progress('3DM 해석 중')
  await repaint()
  let doc
  try{doc=r.File3dm.fromByteArray(bytes)}catch(e){if(e instanceof RangeError||/out of memory|cannot enlarge memory/i.test(e.message))fail('S01');fail('M01')}
  if(!doc)fail('M01')
  group.userData.archiveVersion=doc.archiveVersion
  let wires=0
  const images=new Map()
  let missingTexture=false
  const paths=doc.embeddedFilePaths()
  const kinds=new Set()
  let samples=0
  try{
    const objects=doc.objects()
    let next=0
    const update=async (count,label='곡면 처리 중')=>{
      progress(label,count,objects.count)
      await repaint()
      next=performance.now()+70
    }
    for(const count of inspectSteps(r,doc)){
      if(performance.now()>=next)await update(count,'모델 검사 중')
    }
    next=0
    for(let i=0;i<objects.count;i++){
      if(performance.now()>=next)await update(i)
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
              if(performance.now()>=next)await update(i+j/faces.count)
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
    progress('곡면 처리 중',objects.count,objects.count)
  }finally{doc.delete()}
  group.userData.kind='3DM · '+([...kinds].join(' + ')||'곡면')
  return [missingTexture&&'일부 텍스처 미포함',wires&&'일부 트림 면은 모서리만 표시'].filter(Boolean).join(' · ')
}
// Give the browser time to paint before CPU-heavy Rhino calls.
const repaint=()=>new Promise(resolve=>setTimeout(resolve,24))
function readBytes(blob,progress){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onprogress=e=>progress('파일 읽는 중',e.loaded,blob.size)
    reader.onload=()=>resolve(new Uint8Array(reader.result))
    reader.onerror=()=>reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}
export async function readOriginal(blob,name='',progress=()=>{},expectedHash){
  if(!blob.size)fail('M01')
  const bytes=await readBytes(blob,progress)
  if(!new TextDecoder().decode(bytes.slice(0,24)).startsWith('3D Geometry File Format'))fail('M01')
  progress('원본 검증 중')
  const key=await digest(bytes)
  if(expectedHash!=null&&(typeof expectedHash!=='string'||key!==expectedHash.toLowerCase()))fail('T07')
  progress('Rhino 모듈 준비 중')
  if(!/\.3dm$/i.test(name))name='model.3dm'
  const group=new T.Group()
  const warning=await readRhino(await rhino(),bytes,group,progress)
  const box=new T.Box3().setFromObject(group)
  if(box.isEmpty()||!Number.isFinite(box.getSize(new T.Vector3()).length())||box.min.equals(box.max))fail('M05')
  return {group,original:blob,name,key,warning}
}
