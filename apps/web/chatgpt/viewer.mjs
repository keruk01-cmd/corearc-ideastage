import * as T from 'three'
import {initPilot,pilotSample,submitSample,removeSample} from './pilot.mjs'
import {download,shareArchive} from './file-share.mjs'
import {remember,restore} from './retained.mjs'
import {widgetResult} from './widget-result.mjs'
import {downloadOriginal,inlineOriginal} from './transfer.mjs'
import {fail,known,ReviewError} from './diagnostics.mjs'
import {studio,relief,selection} from './finishes.mjs'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {projections} from './camera.mjs'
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
  let renderer
  try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true})}
  catch{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:false})}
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
  const displayCamera=projections(camera,controls.target)
  let projection='perspective'
  const render=()=>renderer.render(scene,displayCamera(projection))
  controls.addEventListener('change',render)
  let strokes=[], view, drawing=false, pointer, w,h
  let erasing=false,applying=false,busy=false,inkRevision=0
  const overrides={}
  editing=()=>Boolean(model.original)||drawing||strokes.length>0||pointer!==undefined||applying||Object.keys(overrides).length>0||$('cad').disabled
  function home(){
    controls.target.set(0,0,0)
    if(projection==='iso')camera.position.set(1,-1,1)
    else camera.position.set(4,-6,3.6)
    camera.position.setLength(4.1/Math.min(camera.aspect,1))
    controls.update();render()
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
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    $('status').hidden=false
    $('status').textContent=new ReviewError('V04').message
  })
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    try{resize();render();$('status').hidden=true}
    catch{$('status').textContent=new ReviewError('V03').message}
  })
  new ResizeObserver(resize).observe(root)
  function penSettings(open){
    $('penSettings').hidden=!open
    $('penToggle').setAttribute('aria-expanded',String(open))
  }
  let hideTimer
  function hideTools(){
    clearTimeout(hideTimer)
    $('cameras').hidden=$('pens').hidden=true
    for(const id of ['orbit','draw'])$(id).setAttribute('aria-expanded','false')
    penSettings(false)
  }
  function idle(){
    clearTimeout(hideTimer)
    if(!$('cameras').hidden||!$('pens').hidden)hideTimer=setTimeout(hideTools,2000)
  }
  function tools(id){
    hideTools()
    $(id).hidden=false
    $(id==='pens'?'draw':'orbit').setAttribute('aria-expanded','true')
    idle()
  }
  root.addEventListener('pointerdown',()=>clearTimeout(hideTimer),true)
  for(const name of ['pointerup','pointercancel','lostpointercapture','wheel','input','keydown','click']){
    window.addEventListener(name,idle,true)
  }
  window.addEventListener('blur',idle)
  const views=[...$('cameras').querySelectorAll('[data-view]')]
  function setProjection(next){
    projection=views.some(b=>b.dataset.view===next)?next:'perspective'
    for(const button of views)button.setAttribute('aria-pressed',String(projection===button.dataset.view))
    const limit=projection==='two-point'?.05:0
    controls.minPolarAngle=limit
    controls.maxPolarAngle=Math.PI-limit
    $('orbit').title='카메라 · '+views.find(b=>b.dataset.view===projection).textContent
  }
  for(const button of views)button.onclick=()=>{
    setProjection(button.dataset.view)
    if(projection==='iso'){
      const distance=camera.position.distanceTo(controls.target)
      camera.position.set(1,-1,1).setLength(distance).add(controls.target)
    }
    controls.update();render()
  }
  function mode(on,material=false){
    hideTools()
    if(applying&&!material){highlight([]);render()}
    applying=material
    $('materials').setAttribute('aria-pressed',String(material))
    $('finishes').hidden=!material
    document.body.classList.toggle('sketch',on)
    drawing=on
    pointer=undefined
    controls.enabled=!on&&!material
    ink.classList.toggle('on',on)
    $('draw').setAttribute('aria-pressed',String(on))
    $('orbit').setAttribute('aria-pressed',String(!on&&!material))
    $('draw').classList.toggle('hasInk',!on&&strokes.length>0)
    if(on&&strokes.length){
      setProjection(view.projection)
      camera.position.copy(view.position);controls.target.copy(view.target);controls.update();render()
    }else if(on){
      view={position:camera.position.clone(),target:controls.target.clone(),projection}
    }
    erase(erasing)
    paint()
  }
  $('orbit').onclick=()=>{
    if(embedded&&drawing&&inkRevision!==handledRevision&&pointer===undefined)finishSketch()
    mode(false);tools('cameras')
  }
  $('draw').onclick=()=>{
    const entering=!drawing
    mode(true);tools('pens')
    if(embedded&&entering)hint('카메라로 돌아가면 그린 스케치가 다음 메시지에 연결됩니다.')
  }
  $('home').onclick=()=>{mode(false);home()}
  $('width').oninput=()=>{erase(false);$('weight').textContent=$('width').value}
  const drawIcon=$('draw').querySelector('svg'),nib=drawIcon.innerHTML
  function erase(on){
    erasing=on
    const label=on?'지우개':'펜'
    $('activeTool').textContent=label
    drawIcon.innerHTML=drawing&&on?$('erase').querySelector('svg').innerHTML:nib
    $('draw').title=drawing?'스케치 · '+label:'스케치'
    $('draw').setAttribute('aria-label',$('draw').title)
    $('penToggle').setAttribute('aria-pressed',String(!on))
    $('erase').setAttribute('aria-pressed',String(on))
  }
  $('penToggle').onclick=()=>{
    erase(false)
    penSettings($('penSettings').hidden)
  }
  $('erase').onclick=()=>{penSettings(false);erase(true)}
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
    ray.setFromCamera({x:2*e.offsetX/w-1,y:1-2*e.offsetY/h},displayCamera(projection))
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
      else sessionStorage.setItem(draft,JSON.stringify({strokes,position:view.position.toArray(),target:view.target.toArray(),projection:view.projection}))
    }catch{hint('이 탭에서는 스케치를 임시 저장할 수 없습니다.')}
  }
  try{
    const data=JSON.parse(sessionStorage.getItem(draft))
    if(data?.strokes?.length){
      view={position:new T.Vector3().fromArray(data.position),target:new T.Vector3().fromArray(data.target),projection:data.projection}
      strokes=data.strokes
      mode(true)
    }
  }catch{}
  $('undo').onclick=()=>{if(pointer===undefined){strokes.pop();inkRevision++;paint();persist()}}
  const point=e=>[(e.offsetX-w/2)/h,(e.offsetY-h/2)/h]
  ink.onpointerdown=e=>{
    if(pointer!==undefined||e.button!==0)return
    penSettings(false)
    ink.setPointerCapture(pointer=e.pointerId)
    const [x,y]=point(e)
    const size=Number($('width').value)
    strokes.push({color:$('color').value,width:erasing?Math.max(14,size*3):size,erase:erasing,points:[[x,y],[x+.001,y]]})
    paint()
  }
  ink.onpointermove=e=>{
    if(pointer!==e.pointerId)return
    strokes.at(-1).points.push(point(e));paint()
  }
  ink.onlostpointercapture=e=>{if(pointer===e.pointerId){pointer=undefined;inkRevision++;persist()}}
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
  {
    let dismissTimer
    function receipt(title,detail='',duration=6500){
      clearTimeout(dismissTimer)
      $('progress').textContent=title
      $('detail').textContent=detail
      $('receipt').hidden=false
      if(duration)dismissTimer=setTimeout(()=>$('receipt').hidden=true,duration)
    }
    $('dismiss').onclick=()=>$('receipt').hidden=true
    let prepared
    function share(blob,name){
      $('receipt').hidden=true
      return shareArchive({blob,name,receipt,hostDownload:canDownload?downloadFile:undefined})
    }
    async function exportModel(downloadOnly=false){
      $('cad').disabled=true
      try{
        if(!model.original){
          const {default:init}=await import('/ideastage/cad/rhino3dm.module.js')
          const r=await init({locateFile:file=>'/ideastage/cad/'+file})
          const bytes=archive(r,model.parts,overrides)
          const name='IDEASTAGE-'+Date.now()+'.3dm'
          if(downloadOnly)return download(new File([bytes],name,{type:'application/octet-stream'}))
          return await share(new Blob([bytes]),name)
        }
        // Call share within the original tap when the verified Rhino 8 file is unchanged.
        if(group.userData.archiveVersion===80&&!Object.keys(overrides).length){
          prepared=null
          return await share(model.original,model.name)
        }
        const signature=JSON.stringify(overrides)
        if(prepared?.signature!==signature){
          $('cad').setAttribute('aria-busy','true')
          receipt('Rhino 8 파일 생성 및 검증 중…','',0)
          const blob=await reviewArchive(model,{...overrides})
          if(signature!==JSON.stringify(overrides)){
            receipt('재질이 변경됐습니다. 다시 눌러 주세요.')
            return
          }
          prepared={signature,blob}
        }
        await share(prepared.blob,model.name.replace(/\.[^.]+$/,'')+'-IDEASTAGE.3dm')
      }catch{receipt('3DM 공유 실패','형상 또는 네트워크 연결을 확인한 뒤 다시 시도하세요.',0)}
      finally{$('cad').disabled=false;$('cad').removeAttribute('aria-busy')}
    }
    $('cad').onclick=()=>exportModel()
    if(model.warning){$('notice').textContent=model.warning;$('notice').hidden=false}
    if(!model.original&&!embedded&&new URLSearchParams(location.search).get('download')==='3dm')void exportModel(true)
  }
  const imageBlob=data=>new Blob([Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'})
  if(embedded)initPilot()
  let caseId
  let attachedBy,attachedPng,handledRevision=0,queued
  function updateAttachLabel(){
    const label=attachedBy?'다시 첨부':'첨부'
    $('send').setAttribute('aria-label',label)
    $('send').title=label
  }
  const canCopy=!!(navigator.clipboard?.write&&window.ClipboardItem)
  function copySketch(data){
    return navigator.clipboard.write([new ClipboardItem({'image/png':imageBlob(data)})])
  }
  $('copySketch').onclick=async()=>{
    try{await copySketch(attachedPng);hint('채팅 입력창에 붙여넣으세요.')}
    catch{hint('이 환경에서는 이미지 복사를 지원하지 않습니다.')}
  }
  const prior=window.openai?.widgetState?.privateContent
  if(embedded&&prior?.sketchId&&prior.model===activeUrl){
    attachedBy='widget'
    $('attachment').hidden=false
    updateAttachLabel()
    $('thumb').alt='첨부된 스케치'
    if(prior.preview?.startsWith('data:image/png;base64,'))$('thumb').src=prior.preview
  }
  async function stage(data){
    const note='현재 3DM에 표시한 수정 스케치입니다. 다음 사용자 메시지와 함께 참고하세요.'
    const api=window.openai
    if(api?.uploadFile&&api?.setWidgetState&&(!attachedBy||attachedBy==='widget')){
      try{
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
        return
      }catch(e){
        if(attachedBy)throw e
      }
    }
    await stageContext([{type:'text',text:note},{type:'image',mimeType:'image/png',data:data.split(',')[1]}])
    attachedBy='context'
  }
  $('send').hidden=!embedded
  function finishSketch(){
    // Capture the annotated view before returning control to the camera.
    // A restored draft, a mere pause, or reopening an unchanged sketch does nothing.
    try{
      const marked=strokes.some(s=>!s.erase)&&(!strokes.some(s=>s.erase)||
        new Uint32Array(ctx.getImageData(0,0,ink.width,ink.height).data.buffer).some(pixel=>pixel!==0))
      queued={revision:inkRevision,data:marked?snapshot():null}
      flushSketch()
    }catch{hint('스케치를 준비할 수 없습니다. 스케치에서 클립을 눌러 다시 시도하세요.')}
  }
  function flushSketch(){
    if(!queued||busy)return
    const {data,revision}=queued
    queued=null
    if(revision===handledRevision)return
    if(data)void attachSketch(data,revision,true)
    else if(attachedBy)void removeSketch(revision)
    else handledRevision=revision
  }
  function finishAttachment(){
    busy=false
    $('remove').disabled=false
    paint()
    flushSketch()
  }
  $('send').onclick=()=>{
    if(busy||pointer!==undefined)return
    try{void attachSketch(snapshot(),inkRevision,false)}
    catch{hint('스케치를 준비할 수 없습니다.')}
  }
  async function attachSketch(data,revision,automatic){
    busy=true;paint()
    $('remove').disabled=true
    hint('다음 메시지에 스케치 연결 중…')
    try{
      // Study consent covers the explicit clip action only.
      const sample=automatic?undefined:pilotSample(ink)
      await stage(data)
      handledRevision=revision
      attachedPng=data
      $('copySketch').hidden=!canCopy
      $('thumb').src=data
      $('attachment').hidden=false
      updateAttachLabel()
      if(!automatic&&drawing&&revision===inkRevision)mode(false)
      hint('다음 메시지의 참고 이미지로 연결했습니다.')
      try{
        const old=caseId
        caseId=sample?await submitSample(sample):undefined
        if(old)await removeSample(old)
        if(caseId)hint('Sketch lines shared for the study.')
      }catch{hint('연구 자료 처리 상태를 확인하지 못했습니다.')}
    }catch{
      if(automatic){
        hint(attachedBy?'교체 실패 · 이전 스케치가 연결되어 있습니다.':'자동 연결 실패 · 스케치에서 클립을 눌러 다시 시도하세요.')
        return
      }
      try{
        if(attachedBy)throw Error('previous sketch active')
        await copySketch(data)
        hint('자동 첨부 미지원 · 복사한 스케치를 채팅에 붙여넣으세요.')
      }catch{hint(attachedBy?'교체 실패 · 이전 스케치가 첨부되어 있습니다.':'스케치를 첨부할 수 없습니다. 스케치는 뷰어에 남아 있습니다.')}
    }finally{finishAttachment()}
  }
  $('remove').onclick=()=>removeSketch(inkRevision)
  async function removeSketch(revision){
    if(busy)return
    busy=true
    $('remove').disabled=true
    try{
      if(attachedBy==='widget')await window.openai.setWidgetState({modelContent:'',privateContent:{},imageIds:[]})
      else await stageContext([])
      attachedBy=null
      handledRevision=revision
      attachedPng=null
      $('copySketch').hidden=true
      hint('스케치 연결을 해제했습니다.')
      if(caseId){
        try{await removeSample(caseId);caseId=null}
        catch{hint('Use Study settings to retry deletion.')}
      }
      $('attachment').hidden=true
      $('thumb').removeAttribute('src')
      updateAttachLabel()
    }catch{hint('첨부 해제 실패 · 다시 시도하세요.')}
    finally{finishAttachment()}
  }
  $('status').hidden=true
  $('recovery').hidden=true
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
let lastSource,toolInput,lastResult,lastMeta,pending,cancelTransfer,awaitingTicket
let canDownload=false,canMessage=false,requestedRetry=false,waitingForRefresh=false
const requestText='이 카드의 3DM 원본을 새 파일 참조로 IDEASTAGE에서 다시 열어줘. 원본을 찾을 수 없으면 새로 만들지 말고 알려줘.'
function progress(label,done=0,total=0){
  const bar=$('loadBar')
  bar.hidden=false
  let detail=''
  if(total>0&&done>=0&&done<=total){
    bar.value=Math.floor(100*done/total)
    detail=' '+bar.value+'%'
  }else{
    bar.removeAttribute('value')
    if(done)detail=done<104858?' '+Math.ceil(done/1024)+' KiB':' '+(done/1048576).toFixed(1)+' MiB'
  }
  $('status').textContent=label
  if(detail){
    const value=document.createElement('span')
    value.textContent=detail
    $('status').append(value)
  }
}
function picker(message){
  $('loadingPanel').classList.remove('problem')
  $('loadBar').hidden=true
  $('recovery').hidden=$('retry').hidden=true
  $('askOriginal').hidden=true
  $('remedy').textContent=''
  $('setup').hidden=embedded
  $('status').hidden=!embedded
  if(embedded)$('status').textContent=message||'모델을 불러오는 중…'
  else if(message)$('instruction').textContent=message
}
function report(code){
  const error=new ReviewError(code)
  code=error.code
  picker(error.message)
  if(!embedded)return
  $('loadingPanel').classList.add('problem')
  const category=document.createElement('b')
  const [heading,detail]=error.message.split(' · ')
  category.textContent=heading
  $('status').replaceChildren(category,document.createTextNode(detail))
  const reconnect=!!lastSource&&code!=='S03'&&!code.startsWith('M')
  $('retry').hidden=$('recovery').hidden=!reconnect
  const remedy={
    S01:'다른 앱을 닫고 다시 연결해 주세요.',
    S02:'이전 카드에 중계 정보가 없습니다. 같은 대화에서 원본을 다시 열어 달라고 요청해 주세요.',
    T02:'이 대화에서 “방금 만든 3DM을 IDEASTAGE로 다시 열어줘”라고 요청해 주세요.',
    S03:'이 대화에서 원본 3DM으로 다시 열어 달라고 요청해 주세요.',
    M:'이 코드를 알려 주고 같은 대화에서 모델 수정을 요청해 주세요.',
    T:'계속되면 이 대화에서 같은 3DM을 다시 연결해 달라고 요청해 주세요.',
    V:'계속되면 화면에 표시된 오류 코드를 알려 주세요.'
  }
  $('remedy').textContent=remedy[code]||remedy[code[0]]
  const expired=code==='T04'||code==='T11'
  if(expired||requestedRetry&&['T01','T02','T08','T10','T13','T14','S02'].includes(code)){
    $('remedy').textContent='“'+requestText+'”'
    if(canMessage||typeof window.openai?.sendFollowUpMessage==='function'){
      $('retry').hidden=!expired||!reconnect
      $('recovery').hidden=$('askOriginal').hidden=false
    }
  }
}
async function resolveFile(source){
  if(source instanceof File)return source
  let inlineError
  if(source.fileBytes){
    try{return await inlineOriginal(source,(n,total)=>progress('원본 복원 중',n,total))}
    catch(e){
      if(!source.fileId||e.code==='S01')throw e
      inlineError=e
    }
  }
  if(!source.fileId&&!source.url&&!source.relayTicket)fail('T08')
  const controller=new AbortController()
  cancelTransfer=()=>controller.abort()
  let timer
  function received(done,total){
    if(controller.signal.aborted)return
    clearTimeout(timer)
    timer=setTimeout(cancelTransfer,30000)
    progress(done?'원본 다운로드 중':source.relayTicket?'원본 연결 중':'파일 주소 확인 중',done,total)
  }
  received(0,0)
  try{
    const blob=await Promise.race([
      downloadOriginal(source,controller.signal,received),
      new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(new ReviewError('T06')),{once:true}))
    ])
    if(!blob)fail('T06')
    return blob
  }catch(e){
    if(inlineError&&['T01','T02','T10'].includes(e.code))throw inlineError
    throw e
  }finally{
    clearTimeout(timer)
    cancelTransfer=null
  }
}
async function openFile(source){
  if(activeUrl||loading||!source)return
  waitingForRefresh=false
  lastSource=source
  loading=true
  $('choose').disabled=true
  let stage='T07'
  picker('원본 3DM을 불러오는 중…')
  $('setup').hidden=true
  $('status').hidden=false
  progress('원본 연결 중')
  try{
    const ticket=embedded&&source.relayTicket
    const saved=ticket&&!source.fileBytes&&await restore(ticket)
    if(pending)return
    const file=saved?.blob||await resolveFile(source)
    if(pending)return
    stage='V02'
    progress('파일 읽는 중',0,file.size)
    const model=await readOriginal(file,source.fileName||source.name||'',progress,source.sha256||saved?.hash)
    stage='V03'
    progress('3D 화면 준비 중')
    await new Promise(resolve=>setTimeout(resolve,24))
    $('loadBar').hidden=true
    activeUrl='sha256:'+model.key
    mount(model)
    if(ticket&&!saved)void remember(ticket,file,model.key)
    if(embedded&&!ticket&&source.fileId)awaitingTicket={fileId:source.fileId,file,hash:model.key}
    if(pending)retainLateTicket(pending.fileId,pending)
    lastSource=lastResult=lastMeta=toolInput=null
  }catch(e){
    activeUrl=null
    const memory=/out of memory|cannot enlarge memory|array buffer allocation failed/i.test(e?.message)
    if(!pending){
      const code=e instanceof ReviewError?e.code:memory?'S01':stage
      waitingForRefresh=!!source.fileId&&['T04','T11','T01'].includes(code)&&typeof window.openai?.getFileDownloadUrl!=='function'
      report(code)
    }
  }finally{
    loading=false
    $('choose').disabled=false
    if(pending){const next=pending;pending=null;if(!activeUrl)openFile(next)}
  }
}
$('retry').onclick=()=>{
  requestedRetry=true
  const host=window.openai
  const {data,meta}=widgetResult(host,lastSource?.fileId)
  const input=host?.toolInput?.file
  if((meta?.fileBytes||meta?.relayTicket)&&(!data?.fileId||data.fileId===lastSource?.fileId))return receive(data,meta)
  if(input?.file_id===lastSource?.fileId&&input?.download_url)lastSource.url=input.download_url
  openFile(lastSource)
}
$('askOriginal').onclick=async()=>{
  const button=$('askOriginal')
  if(button.disabled||activeUrl||loading)return
  button.disabled=true
  try{
    if(canMessage){
      const id=++seq
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>finish(false),8000)
        function finish(ok){
          clearTimeout(timer)
          window.removeEventListener('message',reply)
          if(ok)resolve()
          else reject(Error('message'))
        }
        function reply(e){
          if(e.source===parent&&e.data?.jsonrpc==='2.0'&&e.data.id===id)
            finish(!!e.data.result&&!e.data.error&&!e.data.result.isError)
        }
        window.addEventListener('message',reply)
        post('ui/message',{role:'user',content:[{type:'text',text:requestText}]},id)
      })
    }else await window.openai.sendFollowUpMessage({prompt:requestText})
    if(!activeUrl&&!loading)$('remedy').textContent='대화에서 새 뷰어를 확인해 주세요.'
  }catch{
    if(!activeUrl&&!loading)$('remedy').textContent='대화에서 직접 요청해 주세요. “'+requestText+'”'
  }finally{button.hidden=true;button.disabled=false}
}
$('choose').onclick=()=>$('file').click()
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''}
// Input can open the model before the private result arrives. Keep the
// validated original only when the late ticket belongs to that same file.
function retainLateTicket(fileId,meta){
  if(awaitingTicket&&fileId===awaitingTicket.fileId&&typeof meta?.relayTicket==='string'&&meta.relayTicket&&
     (!meta.sha256||meta.sha256===awaitingTicket.hash)){
    void remember(meta.relayTicket,awaitingTicket.file,awaitingTicket.hash)
    awaitingTicket=null
  }
}
function receive(data,meta){
  if(activeUrl)return retainLateTicket(data?.fileId,meta)
  if(data?.errorCode){if(!loading)report(known(data.errorCode)?data.errorCode:'T07');return}
  if(data?.fileId&&lastResult?.fileId&&data.fileId!==lastResult.fileId)lastMeta=null
  if(data)lastResult=data
  if(meta?.fileBytes||meta?.relayTicket)lastMeta=meta
  data=lastResult||{}
  meta=lastMeta||{}
  const args=toolInput||window.openai?.toolInput||{}
  const fileId=data.fileId||args.file?.file_id
  const fileName=data.fileName||args.file?.file_name
  const url=args.file?.file_id===fileId?args.file?.download_url:undefined
  const direct=typeof args.base64==='string'&&/^[a-f0-9]{64}$/i.test(args.sha256)&&!fileId
  if(direct&&args.base64.length>1800000&&!meta.fileBytes)return report('S03')
  const fileBytes=meta.fileBytes||(direct?args.base64:undefined)
  const relayCode=data.relayCode||(data.inline&&!fileBytes?'T10':undefined)
  const relayTicket=typeof meta.relayTicket==='string'?meta.relayTicket:undefined
  const source={fileId,fileName,fileBytes,url,relayTicket,byteLength:meta.byteLength,encoding:meta.encoding,sha256:meta.sha256||(direct?args.sha256:undefined),relayCode}
  if(loading){
    const freshRelay=relayTicket&&relayTicket!==lastSource?.relayTicket
    if(!lastSource?.fileBytes&&(fileBytes||!pending?.fileBytes&&(freshRelay||url&&url!==lastSource?.url))){
      pending=source
      cancelTransfer?.()
    }else if(relayCode&&lastSource?.fileId===fileId)lastSource.relayCode=relayCode
    return
  }
  if(fileBytes||fileId||relayTicket)return openFile(source)
  if(data.preview||data.obj||args.obj||data.url||data.picker)return report('T09')
  if(relayCode)report(relayCode)
}
function post(method,params,id){
  parent.postMessage({jsonrpc:'2.0',method,params,...(id?{id}:{})},'*')
}
let seq=10
function stageContext(content){
  return hostRequest('ui/update-model-context',{content})
}
function downloadFile(resource){
  return hostRequest('ui/download-file',{contents:[{type:'resource',resource}]},60000)
}
function hostRequest(method,params,wait=6000){
  return new Promise((resolve,reject)=>{
    const id=++seq
    const timeout=setTimeout(()=>done(false),wait)
    function done(ok){
      clearTimeout(timeout)
      window.removeEventListener('message',receiveReply)
      if(ok)resolve()
      else reject(Error(method))
    }
    function receiveReply(e){
      if(e.source===parent&&e.data?.jsonrpc==='2.0'&&e.data.id===id)
        done(!!e.data.result&&!e.data.error&&!e.data.result.isError)
    }
    window.addEventListener('message',receiveReply)
    post(method,params,id)
  })
}
function context(c){
  const insets=c?.safeAreaInsets||c?.safeArea?.insets
  for(const side of ['top','left','right','bottom']){
    if(Number.isFinite(insets?.[side]))root.style.setProperty('--host'+side[0].toUpperCase()+side.slice(1),insets[side]+'px')
  }
  if(c?.displayMode){
    const display=c.displayMode
    document.body.classList.toggle('inline',display==='inline')
    document.body.classList.toggle('full',display==='fullscreen')
    // ChatGPT owns the fullscreen close control, including the return to inline.
    $('expand').hidden=display==='fullscreen'
  }
}
if(embedded){
  document.body.classList.add('inline')
  $('expand').hidden=false
  $('expand').onclick=()=>post('ui/request-display-mode',{mode:'fullscreen'},2)
  window.addEventListener('message',e=>{
    if(e.source!==parent||e.data?.jsonrpc!=='2.0')return
    const {method,params,id,result,error}=e.data
    if(id===1&&result){
      canDownload=!!result.hostCapabilities?.downloadFile
      canMessage=!!result.hostCapabilities?.message
      post('ui/notifications/initialized',{})
      context(result.hostContext)
      post('ui/notifications/size-changed',{height:410})
    }
    if(id===2){
      if(error&&window.openai?.requestDisplayMode){
        Promise.resolve().then(()=>window.openai.requestDisplayMode({mode:'fullscreen'}))
          .then(reply=>context({displayMode:reply?.mode||reply?.displayMode}))
          .catch(()=>hint('이 환경에서는 확대를 지원하지 않습니다.'))
      }else if(error)hint('이 환경에서는 확대를 지원하지 않습니다.')
      else context({displayMode:result?.mode||result?.displayMode})
    }
    if(method==='ui/notifications/host-context-changed')context(params)
    if(method==='ui/notifications/tool-input'){toolInput=params?.arguments;receive()}
    if(method==='ui/notifications/tool-result'){
      if(params?.isError&&!activeUrl&&!loading)report(params.structuredContent?.errorCode||'T07')
      else receive(params?.structuredContent,params?._meta)
    }
  })
  post('ui/initialize',{protocolVersion:'2026-01-26',appInfo:{name:'IDEASTAGE',version:'1.12.0'},appCapabilities:{availableDisplayModes:['inline','fullscreen']}},1)
  picker()
  const legacy=e=>{
    const host=e?.detail?.globals||window.openai
    context(host)
    if(host?.toolInput)toolInput=host.toolInput
    const {data,meta}=widgetResult(host,awaitingTicket?.fileId||lastSource?.fileId)
    if(host?.toolInput||data||meta)receive(data,meta)
    if(waitingForRefresh&&typeof window.openai?.getFileDownloadUrl==='function')openFile(lastSource)
  }
  window.addEventListener('openai:set_globals',legacy);legacy()
  for(const delay of [250,1200,3500,6500,12000,24000])setTimeout(()=>{
    const host=window.openai
    const {data,meta:freshMeta}=widgetResult(host,awaitingTicket?.fileId||lastSource?.fileId)
    if(activeUrl){
      if(awaitingTicket&&freshMeta?.relayTicket)receive(data,freshMeta)
      return
    }
    const newerBytes=freshMeta?.fileBytes||freshMeta?.relayTicket&&freshMeta.relayTicket!==lastSource?.relayTicket
    const input=host?.toolInput?.file
    const newerLink=input?.file_id===lastSource?.fileId&&input?.download_url&&input.download_url!==lastSource?.url
    if(!lastSource||!lastSource.fileBytes&&(newerBytes||newerLink))legacy()
    else if(waitingForRefresh&&typeof host?.getFileDownloadUrl==='function')openFile(lastSource)
  },delay)
  setTimeout(()=>{if(!activeUrl&&!loading&&!lastSource&&!$('status').textContent.startsWith('['))report('T08')},30000)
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
  if(location.hash.startsWith('#share='))history.replaceState(null,'',location.pathname)
  if(location.hash.startsWith('#v1.'))show(base+location.hash.slice(4))
  else picker()
  window.addEventListener('hashchange',()=>location.reload())
}
