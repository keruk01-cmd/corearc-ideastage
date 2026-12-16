import * as T from 'three'
import {initPilot,pilotSample,submitSample,removeSample} from './pilot.mjs'
import {downloadOriginal,TransferError} from './transfer.mjs'
import {studio,relief,selection} from './finishes.mjs'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {base,decode} from './model.mjs'
import {reviewArchive} from './review-export.mjs'
import {readOriginal} from './review.mjs'
import {instances,preview,finishes} from './surfaces.mjs'
import {archive} from './archive.mjs'
const $=id=>document.getElementById(id)
const embedded=parent!==window
const root=document.querySelector('main'), ink=$('ink'), ctx=ink.getContext('2d')
let activeUrl, timer
let loading=false
let editing=()=>loading
let lastAction=0
let checking=false
async function update(){
  if(checking||document.hidden||editing()||Date.now()-lastAction<15000)return
  checking=true
  try{
    const response=await fetch('/ideastage/view-release.json',{cache:'no-store',credentials:'omit'})
    if(!response.ok)return
    const {version}=await response.json()
    const next=new URL(location.href)
    if(!/^[a-f0-9]{12}$/.test(version)||version===document.querySelector('meta[name=build]').content||next.searchParams.get('release')===version)return
    next.searchParams.set('release',version)
    const probe=await fetch(next,{cache:'reload',credentials:'omit'})
    if(!probe.ok||!(await probe.text()).includes('name="build" content="'+version+'"'))return
    if(!document.hidden&&!editing()&&Date.now()-lastAction>=15000)location.replace(next)
  }catch{
    // Offline or partial release. Leave the current viewer intact.
  }finally{checking=false}
}
function hint(text){
  $('hint').textContent=text
  $('hint').hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>$('hint').hidden=true,3500)
}
function finish(name='white'){
  const [,color,opacity,roughness,metalness]=finishes[name]
  return new T.MeshStandardMaterial({name:finishes[name][0],color,opacity,roughness,metalness,side:T.DoubleSide,transparent:opacity<1,depthWrite:opacity===1})
}
function build(parts){
  const group=new T.Group()
  const edge=new T.LineBasicMaterial({color:0x555651,transparent:true,opacity:0.62})
  const cache=new Map()
  for(const {p,net,rotation,center} of instances(parts)){
    if(!cache.has(net))cache.set(net,preview(net))
    const geo=cache.get(net)
    const part=new T.Mesh(geo,finish(p.material))
    part.rotation.copy(rotation)
    part.position.copy(center)
    part.userData.original=p.material||'white'
    if(p.shape!=='sphere'&&p.shape!=='torus')part.add(new T.LineSegments(new T.EdgesGeometry(geo,28),edge))
    group.add(part)
  }
  return group
}
function mount(model){
  document.body.classList.add('model')
  for(const target of [ink,$('scene')]){
    for(const name of ['touchstart','touchmove','touchend','gesturestart','gesturechange','wheel']){
      target.addEventListener(name,e=>{
        if(e.cancelable)e.preventDefault()
        e.stopPropagation()
      },{passive:false})
    }
    // OrbitControls tracks moves and releases on ownerDocument. Only contain ink events.
    if(target===ink)for(const name of ['pointerdown','pointermove','pointerup','pointercancel']){
      target.addEventListener(name,e=>e.stopPropagation())
    }
  }
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.001,200)
  camera.up.set(0,0,1)
  const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true})
  renderer.setClearColor(0xefefec)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.mouseButtons={LEFT:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}
  // Pencil uses the primary button. Keep Rhino mouse navigation unchanged.
  $('scene').addEventListener('pointerdown',e=>{
    controls.mouseButtons.LEFT=e.pointerType==='pen'?T.MOUSE.ROTATE:null
  },true)
  controls.maxDistance=60
  controls.minDistance=.025
  const group=model.original?model.group:build(model.parts)
  const originals=group.children.map(item=>item.material)
  const box=new T.Box3().setFromObject(group)
  const bounds=box.getBoundingSphere(new T.Sphere())
  group.scale.setScalar(1/bounds.radius)
  group.position.copy(bounds.center).multiplyScalar(-1/bounds.radius)
  const highlight=selection()
  studio(renderer,scene,group,box)
  $('kind').textContent=model.group?.userData.kind||'이전 설계 링크'
  scene.add(group)
  const render=()=>renderer.render(scene,camera)
  controls.addEventListener('change',render)
  let strokes=[], view, drawing=false, pointer, w,h
  let erasing=false,applying=false,busy=false
  const overrides={}
  editing=()=>Boolean(model.original)||drawing||strokes.length>0||pointer!==undefined||applying||Object.keys(overrides).length>0||$('cad').disabled
  function home(){
    controls.target.set(0,0,0)
    camera.position.set(4,-6,3.6).setLength(4.1/Math.min(camera.aspect,1))
    controls.update()
  }
  function paint(){
    ctx.clearRect(0,0,w,h)
    $('undo').disabled=!strokes.length
    $('send').disabled=!strokes.some(s=>!s.erase)||busy
    if(!drawing)return
    ctx.lineJoin=ctx.lineCap='round'
    for(const stroke of strokes){
      ctx.globalCompositeOperation=stroke.erase?'destination-out':'source-over'
      ctx.strokeStyle=stroke.color||'#e7391e'
      ctx.lineWidth=stroke.width||2.8
      ctx.beginPath()
      for(const [x,y] of stroke.points||stroke)ctx.lineTo(w/2+x*h,h/2+y*h)
      ctx.stroke()
    }
    ctx.globalCompositeOperation='source-over'
  }
  function resize(){
    const d=Math.min(devicePixelRatio,2)
    w=root.clientWidth;h=root.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(d)
    renderer.setSize(w,h)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    ink.width=w*d;ink.height=h*d
    ink.style.width=w+'px';ink.style.height=h+'px'
    ctx.setTransform(d,0,0,d,0,0)
    render();paint()
  }
  resize();home();render()
  new ResizeObserver(resize).observe(root)
  function mode(on,material=false){
    if(applying&&!material){highlight([]);render()}
    applying=material
    $('materials').setAttribute('aria-pressed',String(material))
    $('finishes').hidden=!material
    $('pens').hidden=!on
    document.body.classList.toggle('sketch',on)
    drawing=on
    pointer=undefined
    controls.enabled=!on&&!material
    ink.classList.toggle('on',on)
    $('draw').setAttribute('aria-pressed',String(on))
    $('orbit').setAttribute('aria-pressed',String(!on&&!material))
    $('draw').textContent=!on&&strokes.length?'스케치 •':'스케치'
    if(on&&strokes.length){
      camera.position.copy(view.position);controls.target.copy(view.target);controls.update()
    }else if(on){
      view={position:camera.position.clone(),target:controls.target.clone()}
    }
    paint()
  }
  $('orbit').onclick=()=>mode(false)
  $('draw').onclick=()=>mode(true)
  $('home').onclick=()=>{mode(false);home()}
  $('width').oninput=()=>$('weight').textContent=$('width').value
  function erase(on){
    erasing=on
    $('erase').setAttribute('aria-pressed',String(on))
  }
  $('erase').onclick=()=>erase(!erasing)
  $('color').oninput=()=>erase(false)
  for(const [key,[name]] of Object.entries(finishes))$('finish').add(new Option(name,key))
  const parts=new Map(),owner=new Map()
  group.children.forEach((item,i)=>{
    if(!item.isMesh)return
    const source=item.userData.source??('mesh'+i)
    if(!owner.has(source)){
      owner.set(source,i)
      parts.set(i,[])
      const label=[item.name,item.material.name].filter(Boolean)
      $('part').add(new Option((parts.size)+'. '+[...new Set(label)].join(' · '),i))
    }
    parts.get(owner.get(source)).push(i)
  })
  $('materials').disabled=!parts.size
  $('finish').add(new Option('원래 재질',''),0)
  const sliders=['transparency','gloss','grain'].map($)
  let selected
  function selectPart(id){
    if(selected!==id){
      selected=id
      highlight(parts.get(id).map(i=>group.children[i]))
      render()
    }
    const m=group.children[id].material
    const values=[1-m.opacity,1-m.roughness,m.bumpMap?m.bumpScale/.006:0]
    sliders.forEach((input,i)=>{
      input.value=Math.round(values[i]*100)
      input.nextElementSibling.textContent=input.value+'%'
    })
    $('part').value=String(id)
    $('finish').value=overrides[id]?.split(':')[0]||''
    $('tint').value='#'+group.children[id].material.color.getHexString()
  }
  $('part').onchange=()=>selectPart(Number($('part').value))
  $('materials').onclick=()=>{
    selected=undefined
    mode(false,true)
    selectPart(Number($('part').value))
    $('receipt').hidden=true
  }
  function apply(id,key){
    const item=group.children[id]
    if(typeof key!=='string'&&key!==undefined)return
    const [preset,tint,alpha,gloss,grain]=(key||'').split(':')
    if([alpha,gloss,grain].some(v=>v!==undefined&&!/^(100|[0-9]{1,2})$/.test(v)))return
    if(!item?.isMesh||preset&&!Object.hasOwn(finishes,preset)||tint&&!/^#[0-9a-f]{6}$/i.test(tint))return
    if(item.material!==originals[id])item.material.dispose()
    item.material=preset?finish(preset):key?originals[id].clone():originals[id]
    if(tint){item.material.color.set(tint);item.material.vertexColors=false}
    const m=item.material
    if(alpha!==undefined){
      m.opacity=1-alpha/100;m.transparent=m.opacity<1;m.depthWrite=!m.transparent
    }
    if(gloss!==undefined)m.roughness=1-gloss/100
    const strength=grain!==undefined?grain/100:({wood:.42,leather:.36,textile:.7,rubber:.18,concrete:.5,brick:.5}[preset]||0)
    if(model.original&&strength)relief(item,preset,strength)
    item.castShadow=m.opacity>.45
    if(!key||item.userData.original===key)delete overrides[id]
    else overrides[id]=key
  }
  function saveFinish(){
    render()
    try{sessionStorage.setItem('finish:'+activeUrl,JSON.stringify(overrides))}catch{}
  }
  $('scene').addEventListener('pointerdown',e=>{
    if(!applying||e.button!==0)return
    const ray=new T.Raycaster()
    ray.setFromCamera({x:2*e.offsetX/w-1,y:1-2*e.offsetY/h},camera)
    const hit=ray.intersectObjects(group.children,false).find(hit=>hit.object.isMesh)
    if(hit){
      const index=group.children.indexOf(hit.object)
      const id=owner.get(hit.object.userData.source??('mesh'+index))
      if(model.original)selectPart(id)
      else{apply(id,$('finish').value);saveFinish()}
    }
  })
  function changePart(key){
    const id=Number($('part').value)
    for(const i of parts.get(id))apply(i,key)
    selectPart(id);saveFinish()
  }
  $('finish').onchange=()=>changePart($('finish').value)
  $('tint').hidden=!model.original
  $('surfaceControls').hidden=!model.original
  function adjust(color){
    const active=overrides[Number($('part').value)]||''
    const tint=color?$('tint').value:(active.split(':')[1]||'')
    changePart([$('finish').value,tint,...sliders.map(s=>s.value)].join(':'))
  }
  $('tint').oninput=()=>adjust(true)
  for(const slider of sliders)slider.oninput=()=>adjust(false)
  $('resetFinish').onclick=()=>changePart('')
  try{
    const saved=decodeURIComponent(location.hash.split('!')[1]||'')||sessionStorage.getItem('finish:'+activeUrl)
    if(saved){
      for(const [id,key] of Object.entries(JSON.parse(saved)))if(/^\d+$/.test(id))apply(Number(id),key)
      render()
    }
  }catch{}
  // Retain the annotated viewpoint for a reload in this tab, scoped to this model.
  const draft='ideastage:ink:'+activeUrl
  function persist(){
    try{
      if(!strokes.length)sessionStorage.removeItem(draft)
      else sessionStorage.setItem(draft,JSON.stringify({strokes,position:view.position.toArray(),target:view.target.toArray()}))
    }catch{hint('이 탭에서는 스케치를 임시 저장할 수 없습니다.')}
  }
  try{
    const data=JSON.parse(sessionStorage.getItem(draft))
    if(data?.strokes?.length){
      view={position:new T.Vector3().fromArray(data.position),target:new T.Vector3().fromArray(data.target)}
      strokes=data.strokes
      mode(true)
    }
  }catch{}
  $('undo').onclick=()=>{strokes.pop();mode(true);persist()}
  const point=e=>[(e.offsetX-w/2)/h,(e.offsetY-h/2)/h]
  ink.onpointerdown=e=>{
    if(pointer!==undefined||e.button!==0)return
    ink.setPointerCapture(pointer=e.pointerId)
    const [x,y]=point(e)
    const size=Number($('width').value)
    strokes.push({color:$('color').value,width:erasing?Math.max(14,size*3):size,erase:erasing,points:[[x,y],[x+.001,y]]})
    paint()
  }
  ink.onpointermove=e=>{if(pointer===e.pointerId){strokes.at(-1).points.push(point(e));paint()}}
  ink.onlostpointercapture=e=>{if(pointer===e.pointerId){pointer=undefined;persist()}}
  function snapshot(){
    if(strokes.length)mode(true)
    render()
    const out=document.createElement('canvas')
    out.width=ink.width;out.height=ink.height
    const c=out.getContext('2d')
    c.drawImage(renderer.domElement,0,0)
    c.drawImage(ink,0,0)
    return out.toDataURL()
  }
  $('cad').onclick=async()=>{
    if(embedded){
      const url=activeUrl.replace('/view#','/view?download=3dm#')+'!'+encodeURIComponent(JSON.stringify(overrides))
      if(window.openai?.openExternal)window.openai.openExternal({href:url})
      else post('ui/open-link',{url},4)
      return
    }
    $('cad').disabled=true
    try{
      const {default:init}=await import('/ideastage/cad/rhino3dm.module.js')
      const r=await init({locateFile:file=>'/ideastage/cad/'+file})
      const bytes=archive(r,model.parts,overrides)
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}))
      a.download='IDEASTAGE-'+Date.now()+'.3dm'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),60000)
      hint('Rhino 8 파일 준비 완료 · 다운로드가 안 되면 3DM을 누르세요.')
    }catch{hint('3DM 검증 또는 저장 실패 · 연결과 모델을 확인해 주세요.')}
    finally{$('cad').disabled=false}
  }
  if(model.original){
    let dismissTimer
    function receipt(title,detail='',duration=6500){
      clearTimeout(dismissTimer)
      $('progress').textContent=title
      $('detail').textContent=detail
      $('receipt').hidden=false
      if(duration)dismissTimer=setTimeout(()=>$('receipt').hidden=true,duration)
    }
    $('dismiss').onclick=()=>$('receipt').hidden=true
    async function download(blob,name){
      const file=new File([blob],name,{type:blob.type||'application/octet-stream'})
      const info=name+' · '+(file.size<1048576?Math.ceil(file.size/1024)+' KB':(file.size/1048576).toFixed(1)+' MB')
      if(navigator.maxTouchPoints&&navigator.canShare?.({files:[file]})){
        try{
          receipt('공유 메뉴에서 ‘파일에 저장’을 선택하세요',info,0)
          await navigator.share({files:[file]})
          receipt('공유 메뉴로 전달했습니다',info)
          return
        }catch(e){
          if(e.name==='AbortError'){receipt('저장을 취소했습니다',name);return}
        }
      }
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob);a.download=name
      document.body.append(a);a.click();a.remove()
      setTimeout(()=>URL.revokeObjectURL(a.href),60000)
      receipt('다운로드 요청 · 다운로드 목록을 확인하세요',info)
    }
    $('original').hidden=false
    $('original').onclick=()=>download(model.original,model.name)
    $('cad').onclick=async()=>{
      $('cad').disabled=true
      $('cad').textContent='준비 중…'
      receipt('Rhino 8 파일 생성 및 검증 중…','',0)
      try{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        const blob=await reviewArchive(model,{...overrides})
        await download(blob,model.name.replace(/\.[^.]+$/,'')+'-IDEASTAGE.3dm')
      }catch{receipt('3DM 저장 실패','형상 또는 네트워크 연결을 확인한 뒤 다시 시도하세요.',0)}
      finally{$('cad').disabled=false;$('cad').textContent='3DM ↑'}
    }
    if(model.warning){$('notice').textContent=model.warning;$('notice').hidden=false}
  }else if(!embedded&&new URLSearchParams(location.search).get('download')==='3dm')$('cad').click()
  const imageBlob=data=>new Blob([Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'})
  if(embedded){$('feedback').hidden=false;initPilot()}
  let caseId
  let attachedBy
  const prior=window.openai?.widgetState?.privateContent
  if(embedded&&prior?.sketchId&&prior.model===activeUrl){
    attachedBy='widget'
    $('attachment').hidden=false
    $('send').textContent='다시 첨부'
    $('thumb').alt='첨부된 스케치'
    if(prior.preview?.startsWith('data:image/png;base64,'))$('thumb').src=prior.preview
  }
  async function stage(data,memo){
    const note='이 스케치는 현재 모델에 대한 수정 참고 이미지입니다. 사용자의 채팅 내용을 함께 참고하세요.'+(memo?'\n수정 메모 · '+memo:'')
    const api=window.openai
    if(api?.uploadFile&&api?.setWidgetState&&(!attachedBy||attachedBy==='widget')){
      const miniature=document.createElement('canvas')
      miniature.width=160;miniature.height=100
      const ratio=Math.min(160/ink.width,100/ink.height)
      const img=new Image()
      img.src=data
      await img.decode()
      miniature.getContext('2d').drawImage(img,(160-ink.width*ratio)/2,(100-ink.height*ratio)/2,ink.width*ratio,ink.height*ratio)
      const blob=imageBlob(data)
      const {fileId}=await api.uploadFile(new File([blob],'IDEASTAGE-sketch.png',{type:'image/png'}))
      if(!fileId)throw Error('upload')
      await api.setWidgetState({modelContent:note,privateContent:{model:activeUrl,sketchId:fileId,preview:miniature.toDataURL()},imageIds:[fileId]})
      attachedBy='widget'
    }else{
      await stageContext([{type:'text',text:note},{type:'image',mimeType:'image/png',data:data.split(',')[1]}])
      attachedBy='context'
    }
  }
  $('send').hidden=!embedded
  $('send').onclick=async()=>{
    if(busy)return
    busy=true;paint()
    let data
    try{
      data=snapshot()
      const memo=$('memo').value.trim()
      const sample=pilotSample(ink,memo)
      await stage(data,memo)
      $('thumb').src=data
      $('attachment').hidden=false
      $('send').textContent='다시 첨부'
      mode(false)
      hint('스케치를 첨부했습니다. 채팅에 수정 내용을 입력하세요.')
      try{
        const old=caseId
        caseId=await submitSample(sample)
        if(old)await removeSample(old)
        if(caseId)hint('스케치 첨부 · 연구 사례 공유됨')
      }catch{hint('스케치는 첨부됐지만 연구 사례 공유를 확인하지 못했습니다.')}
    }catch{
      try{
        if(attachedBy)throw Error('previous sketch active')
        const blob=imageBlob(data)
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob})])
        hint('자동 첨부 미지원 · 복사한 스케치를 채팅에 붙여넣으세요.')
      }catch{hint(attachedBy?'교체 실패 · 이전 스케치가 첨부되어 있습니다.':'스케치를 첨부할 수 없습니다. 스케치는 뷰어에 남아 있습니다.')}
    }finally{busy=false;paint()}
  }
  $('remove').onclick=async()=>{
    if(busy)return
    busy=true
    try{
      if(attachedBy==='widget')await window.openai.setWidgetState({modelContent:'',privateContent:{},imageIds:[]})
      else await stageContext([])
      attachedBy=null
      if(caseId){
        try{await removeSample(caseId);caseId=null}
        catch{hint('연구 사례 삭제 실패 · 연구 참여 메뉴에서 삭제해 주세요.')}
      }
      $('attachment').hidden=true
      $('thumb').removeAttribute('src')
      $('send').textContent='첨부'
    }catch{hint('첨부 해제 실패 · 다시 시도하세요.')}
    finally{busy=false;paint()}
  }
  $('status').hidden=true
  $('retry').hidden=true
  $('setup').hidden=true
  document.querySelector('nav').hidden=document.querySelector('aside').hidden=false
  if(!navigator.maxTouchPoints)hint('우클릭 드래그로 회전 · 휠로 확대')
}
function show(url){
  if(activeUrl||!url?.startsWith(base))return
  try{
    const model=decode(new URL(url).hash.split('!')[0])
    activeUrl=url
    mount(model)
  }catch{
    $('status').textContent='모델을 열 수 없습니다. 링크와 WebGL 지원 여부를 확인해 주세요.'
  }
}
let lastSource,toolInput,lastResult,lastMeta,pending
function picker(message){
  if(embedded){
    $('setup').hidden=true
    $('status').hidden=false
    $('status').textContent=message||'모델을 불러오는 중…'
    return
  }
  $('status').hidden=true
  $('setup').hidden=false
  $('library').hidden=!embedded||!window.openai?.selectFiles
  if(message)$('instruction').textContent=message
}
async function openFile(source){
  if(activeUrl||loading||!source)return
  lastSource=source
  $('retry').hidden=true
  loading=true
  $('choose').disabled=$('library').disabled=true
  let stage='transfer'
  picker('원본 3DM을 불러오는 중…')
  try{
    let file=source
    if(source.fileBytes){
      if(typeof source.fileBytes!=='string'||source.fileBytes.length>2800000)throw Error('원본 전송 크기 초과')
      file=new Blob([Uint8Array.from(atob(source.fileBytes),c=>c.charCodeAt(0))])
      if(source.sha256){
        const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))
        if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==source.sha256.toLowerCase())
          throw Error('원본 3DM 데이터가 일치하지 않습니다.')
      }
    }else if(source.fileId||source.url){
      file=await downloadOriginal(source,()=>Boolean(pending))
      if(pending)return
    }
    stage='archive'
    picker('3DM 곡면과 재질을 확인하는 중…')
    const model=await readOriginal(file,source.fileName||source.name||'')
    stage='graphics'
    activeUrl='sha256:'+model.key
    mount(model)
  }catch(e){
    activeUrl=null
    const invalid=/^(64MB|읽을 수 없는|NURBS|메시 객체|이 파일에|원본 3DM 데이터)/.test(e.message)
    const errors={
      transfer:'전달된 3DM 데이터가 불완전합니다. 원본 연결을 다시 시도하세요.',
      archive:'3DM의 곡면이나 재질을 해석하지 못했습니다.',
      graphics:'3D 화면을 초기화할 수 없습니다. WebGL 지원 상태를 확인하세요.'
    }
    picker(invalid||e instanceof TransferError?e.message:errors[stage])
    $('retry').hidden=!embedded||invalid
  }finally{
    loading=false
    $('choose').disabled=$('library').disabled=false
    if(pending){const next=pending;pending=null;if(!activeUrl)openFile(next)}
  }
}
$('retry').onclick=()=>openFile(lastSource)
$('choose').onclick=()=>$('file').click()
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''}
$('library').onclick=async()=>{
  try{const files=await window.openai.selectFiles();await openFile(files?.[0])}
  catch{picker('파일을 선택해 주세요.')}
}
function receive(data,meta){
  if(activeUrl)return
  if(data)lastResult=data
  if(meta)lastMeta=meta
  data=lastResult||{}
  meta=lastMeta||{}
  const args=toolInput||window.openai?.toolInput||{}
  const fileId=data.fileId||args.file?.file_id
  const fileName=data.fileName||args.file?.file_name
  const fileBytes=meta.fileBytes
  const url=args.file?.file_id===fileId?args.file?.download_url:undefined
  if(loading){
    if(!lastSource?.fileBytes&&(fileBytes||url&&!lastSource?.url))pending={fileId,fileName,fileBytes,url}
    return
  }
  if(fileBytes||fileId)return openFile({fileId,fileName,fileBytes,url})
  if(typeof args.base64==='string'&&args.base64.length<=1800000&&typeof args.sha256==='string'&&/^[a-f0-9]{64}$/i.test(args.sha256))
    return openFile({fileBytes:args.base64,sha256:args.sha256,fileName:'model.3dm'})
  if(data.preview||meta.obj||data.obj||args.obj||data.url||data.picker)
    picker('이전 미리보기에는 원본 3DM이 없습니다. NURBS 원본을 전달해야 합니다.')
}
function post(method,params,id){
  parent.postMessage({jsonrpc:'2.0',method,params,...(id?{id}:{})},'*')
}
let seq=10
function stageContext(content){
  return new Promise((resolve,reject)=>{
    const id=++seq
    const timeout=setTimeout(()=>done(false),6000)
    function done(ok){
      clearTimeout(timeout)
      window.removeEventListener('message',receiveReply)
      if(ok)resolve()
      else reject(Error('context'))
    }
    function receiveReply(e){
      if(e.source===parent&&e.data?.jsonrpc==='2.0'&&e.data.id===id)
        done(!!e.data.result&&!e.data.error&&!e.data.result.isError)
    }
    window.addEventListener('message',receiveReply)
    post('ui/update-model-context',{content},id)
  })
}
let display='inline'
function context(c){
  const insets=c?.safeAreaInsets||c?.safeArea?.insets
  for(const side of ['top','left','right','bottom']){
    if(Number.isFinite(insets?.[side]))root.style.setProperty('--host'+side[0].toUpperCase()+side.slice(1),insets[side]+'px')
  }
  if(c?.displayMode){
    display=c.displayMode
    document.body.classList.toggle('inline',display==='inline')
    document.body.classList.toggle('full',display==='fullscreen')
    $('expand').textContent=display==='fullscreen'?'축소':'확대'
  }
}
if(embedded){
  document.body.classList.add('inline')
  $('expand').hidden=false
  function requestMode(mode){
    post('ui/request-display-mode',{mode:display===mode?'inline':mode},2)
  }
  $('expand').onclick=()=>requestMode('fullscreen')
  window.addEventListener('message',e=>{
    if(e.source!==parent||e.data?.jsonrpc!=='2.0')return
    const {method,params,id,result,error}=e.data
    if(id===1&&result){
      post('ui/notifications/initialized',{})
      context(result.hostContext)
      post('ui/notifications/size-changed',{height:410})
    }
    if(id===2){
      if(error&&window.openai?.requestDisplayMode)window.openai.requestDisplayMode({mode:display==='fullscreen'?'inline':'fullscreen'})
      else if(error)hint('이 환경에서는 확대를 지원하지 않습니다.')
      else context({displayMode:result?.mode||result?.displayMode})
    }
    if(id===4&&error)hint('대화의 모델 링크를 열고 3DM을 누르세요.')
    if(method==='ui/notifications/host-context-changed')context(params)
    if(method==='ui/notifications/tool-input'){toolInput=params?.arguments;receive()}
    if(method==='ui/notifications/tool-result'){
      if(params?.isError&&!activeUrl)picker('모델 데이터가 전달되지 않았습니다. 원본에서 다시 내보내야 합니다.')
      else receive(params?.structuredContent,params?._meta)
    }
  })
  post('ui/initialize',{protocolVersion:'2026-01-26',appInfo:{name:'IDEASTAGE',version:'1.7.0'},appCapabilities:{availableDisplayModes:['inline','fullscreen']}},1)
  picker()
  const legacy=e=>{
    const host=e?.detail?.globals||window.openai
    context(host)
    if(host?.toolInput)toolInput=host.toolInput
    const result=host?.toolOutput
    if(host?.toolInput||result||host?.toolResponseMetadata)
      receive(result?.structuredContent||result,host?.toolResponseMetadata||result?._meta)
  }
  window.addEventListener('openai:set_globals',legacy);legacy()
  for(const delay of [250,1200,3500])setTimeout(()=>{
    if(!activeUrl&&!loading&&!lastSource)legacy()
  },delay)
  setTimeout(()=>{if(!activeUrl&&!loading&&!lastSource&&!lastResult&&!lastMeta&&$('retry').hidden)picker('모델 데이터가 아직 도착하지 않았습니다. NURBS 원본 3DM이 필요합니다.')},30000)
}else{
  if(location.protocol==='https:'){
    const manifest=document.createElement('link')
    manifest.rel='manifest';manifest.href='/ideastage/view.webmanifest'
    document.head.append(manifest)
    for(const event of ['pointerdown','pointermove','wheel','keydown'])window.addEventListener(event,()=>lastAction=Date.now(),{passive:true})
    document.addEventListener('visibilitychange',update)
    window.addEventListener('pageshow',update)
    setInterval(update,90000)
  }
  if(location.hash.startsWith('#v1.'))show(base+location.hash.slice(4))
  else picker()
  window.addEventListener('hashchange',()=>location.reload())
}
