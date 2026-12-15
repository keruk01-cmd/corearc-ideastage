import * as T from 'three'
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import initRhino from '../public/cad/rhino3dm.module.js'

let runtime
export function rhino(){
  return runtime??=initRhino({locateFile:file=>'https://corearc.kr/ideastage/cad/'+file}).catch(e=>{runtime=null;throw e})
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
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}
// Only sample the full parameter domain when it is the actual face boundary.
function sampled(surface){
  const [a,b]=surface.domain(0),[c,d]=surface.domain(1)
  const n=surface.degree(0)===1&&surface.degree(1)===1&&surface.isPlanar(1e-8)&&!surface.isClosed(0)&&!surface.isClosed(1)?4:48
  const positions=[],indices=[]
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    const k=positions.length/3
    positions.push(...surface.pointAt(a+(b-a)*i/n,c+(d-c)*j/n))
    if(i&&j)indices.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}
function wire(curve,color=0x454746){
  const [a,b]=curve.domain
  const steps=curve.isLinear(1e-8)?1:96
  const points=Array.from({length:steps+1},(_,i)=>new T.Vector3(...curve.pointAt(a+(b-a)*i/steps)))
  return new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color}))
}
function readRhino(r,bytes,group){
  const doc=r.File3dm.fromByteArray(bytes)
  if(!doc)throw Error('읽을 수 없는 3DM 파일입니다.')
  let wires=0,skipped=0
  try{
    const objects=doc.objects()
    for(let i=0;i<objects.count;i++){
      const item=objects.get(i),attr=item.attributes(),g=item.geometry()
      const add=geometry=>{
        const layer=doc.layers().findIndex(attr.layerIndex)
        const index=attr.materialSource===r.ObjectMaterialSource.MaterialFromLayer?(layer?.renderMaterialIndex??-1):attr.materialIndex
        const mat=index>=0&&index<doc.materials().count?doc.materials().get(index):null
        const rgb=mat?.diffuseColor||(attr.colorSource===r.ObjectColorSource.ColorFromObject?attr.objectColor:layer?.color)
        const color=rgb?(rgb.r<<16)+(rgb.g<<8)+rgb.b:undefined
        const surface=material(geometry.attributes.color?0xffffff:color,mat?1-mat.transparency:1)
        surface.vertexColors=!!geometry.attributes.color
        surface.name=mat?.name||''
        if(mat){surface.roughness=1-Math.min(1,mat.shine/255);surface.metalness=mat.reflectivity}
        const obj=new T.Mesh(geometry,surface)
        obj.name=attr.name||layer?.name||'부재'
        obj.userData.source=i
        group.add(obj)
        mat?.delete();layer?.delete()
      }
      try{
        if(!attr.visible||attr.isInstanceDefinitionObject)continue
        if(g instanceof r.Mesh)add(meshGeometry(g))
        else if(g instanceof r.Brep||g instanceof r.Extrusion){
          const b=g instanceof r.Brep?g:g.toBrep(true)
          let incomplete=false
          try{
            const faces=b.faces()
            for(let j=0;j<faces.count;j++){
              const face=faces.get(j),mesh=face.getMesh(r.MeshType.Any)
              try{
                if(mesh&&mesh.faces().count)add(meshGeometry(mesh))
                else{
                  const one=face.duplicateFace(false)
                  try{if(one?.isSurface)add(sampled(face));else incomplete=true}
                  finally{one?.delete()}
                }
              }finally{mesh?.delete();face.delete()}
            }
            if(incomplete||b.isSolid){
              const edges=b.edges()
              for(let j=0;j<edges.count;j++){
                const edge=edges.get(j)
                try{group.add(wire(edge))}finally{edge.delete()}
              }
              if(incomplete)wires++
            }
          }finally{if(b!==g)b.delete()}
        }else if(g instanceof r.Surface)add(sampled(g))
        else if(g instanceof r.Curve)group.add(wire(g))
        else skipped++
      }finally{g?.delete();attr.delete();item.delete()}
    }
  }finally{doc.delete()}
  return [wires&&'일부 트림 면은 모서리만 표시',skipped&&('미지원 객체 '+skipped+'개 생략')].filter(Boolean).join(' · ')
}
// Recover separate shells from anonymous OBJ exports using shared vertex indices.
// Coincident but independently indexed parts stay independent.
function shells(text){
  if(/^\s*(?:o|g|usemtl|l|p)\s+/m.test(text)||/\/-\d+/.test(text))return text
  const parent=[],faces=[],header=[]
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
    return i
  }
  for(const row of text.split(/\r?\n/)){
    const line=row.split('#')[0].trim()
    if(/^v\s/.test(line))parent.push(parent.length)
    if(!/^f\s/.test(line)){header.push(row);continue}
    const ids=line.split(/\s+/).slice(1).map(t=>Number(t.split('/')[0])-1)
    if(ids.some(i=>!Number.isInteger(i)||i<0||i>=parent.length))return text
    for(const i of ids)parent[root(i)]=root(ids[0])
    faces.push([ids[0],row])
  }
  const groups=new Map()
  for(const [i,row] of faces){
    const k=root(i)
    if(!groups.has(k))groups.set(k,[])
    groups.get(k).push(row)
    if(groups.size>512)return text
  }
  if(groups.size<2)return text
  let n=0
  for(const rows of groups.values())header.push('o 부재 '+(++n),rows.join('\n'))
  return header.join('\n')
}
function readObj(text,group,mtl){
  // Embedded MTL only. Never fetch external mtllib or map_Kd paths.
  const library=new Map()
  let entry,missing=false,texture=false
  for(const row of (text+'\n'+mtl).split(/\r?\n/)){
    const [op,...args]=row.trim().replace(/^#\s*/,'').replace(/\s+#.*$/,'').trim().split(/\s+/)
    if(op==='map_Kd')texture=true
    if(op==='newmtl'){entry={};library.set(args.join(' '),entry)}
    else if(entry&&['Kd','d','Tr','Pr','Pm'].includes(op)&&args.length&&args.every(v=>Number.isFinite(+v)))
      entry[op]=args.map(v=>T.MathUtils.clamp(+v,0,1))
  }
  const src=new OBJLoader().parse(shells(text))
  for(const obj of [...src.children]){
    if(obj.isLine){group.add(obj);continue}
    if(!obj.isMesh)continue
    const geo=obj.geometry,mats=[obj.material].flat()
    const ranges=geo.groups.length?geo.groups:[{start:0,count:geo.attributes.position.count,materialIndex:0}]
    for(const {start,count,materialIndex} of ranges){
      const part=new T.BufferGeometry()
      for(const [key,a] of Object.entries(geo.attributes))
        part.setAttribute(key,new T.BufferAttribute(a.array.subarray(start*a.itemSize,(start+count)*a.itemSize),a.itemSize))
      const name=mats[materialIndex]?.name||'',def=library.get(name)||(!name&&library.size===1?[...library.values()][0]:null)
      const hex=name.match(/(?:^|[_#-])([\da-f]{6})$/i)?.[1]
      const named=T.Color.NAMES[name.toLowerCase()]
      const color=def?.Kd?.length===3?new T.Color().setRGB(...def.Kd,T.SRGBColorSpace):hex?parseInt(hex,16):typeof named==='number'?named:undefined
      if(color===undefined&&!part.attributes.color)missing=true
      const mat=material(part.attributes.color?0xffffff:color,def?.d?.[0]??(1-(def?.Tr?.[0]??0)))
      mat.name=name
      mat.roughness=def?.Pr?.[0]??.8
      mat.metalness=def?.Pm?.[0]??0
      mat.vertexColors=!!part.attributes.color
      const mesh=new T.Mesh(part,mat)
      mesh.name=obj.name||name||'부재'
      group.add(mesh)
    }
  }
  if(texture)return '외부 텍스처는 포함되지 않아 재질 기본색만 표시합니다.'
  return missing?'색상 정보가 없는 부재는 기본색으로 표시됩니다.':''
}
export async function readOriginal(blob,name,mtl=''){
  if(!blob.size||blob.size>limit)throw Error('64MB 이하의 모델 파일을 선택하세요.')
  const bytes=new Uint8Array(await blob.arrayBuffer())
  const identity=mtl?await new Blob([bytes,'\0mtl\0',mtl]).arrayBuffer():bytes
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',identity))
  const key=Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')
  const group=new T.Group()
  let warning=''
  if(!/\.(obj|stl|3dm)$/i.test(name)){
    const prefix=new TextDecoder().decode(bytes.slice(0,4096))
    if(/^\s*solid\s/i.test(prefix)||bytes.length>=84&&84+50*new DataView(bytes.buffer).getUint32(80,true)===bytes.length)name='model.stl'
    else if(/^v\s+[-+.\d]/m.test(prefix))name='model.obj'
  }
  if(new TextDecoder().decode(bytes.slice(0,24)).startsWith('3D Geometry File Format')){
    if(!/\.3dm$/i.test(name))name='model.3dm'
    warning=readRhino(await rhino(),bytes,group)
  }else if(/\.obj$/i.test(name)){
    warning=readObj(new TextDecoder().decode(bytes),group,mtl)
  }else if(/\.stl$/i.test(name)){
    const geo=new STLLoader().parse(bytes.buffer),surface=material(geo.attributes.color?0xffffff:undefined)
    surface.vertexColors=!!geo.attributes.color
    group.add(new T.Mesh(geo,surface))
  }else throw Error('원본 형식을 확인하세요. 3DM · OBJ · STL을 열 수 있습니다.')
  const box=new T.Box3().setFromObject(group)
  if(box.isEmpty()||!Number.isFinite(box.getSize(new T.Vector3()).length())||box.min.equals(box.max))throw Error('이 파일에 표시할 수 있는 형상이 없습니다.')
  return {group,original:blob,name,key,warning}
}
