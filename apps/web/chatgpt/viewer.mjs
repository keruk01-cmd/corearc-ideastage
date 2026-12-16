import * as T from 'three'
import {initPilot} from './pilot.mjs'
import {download,shareArchive} from './file-share.mjs'
import {remember,restore,cardKey,archiveTicket} from './retained.mjs'
import {widgetResult} from './widget-result.mjs'
import {downloadOriginal,inlineOriginal,upgradeArchive} from './transfer.mjs'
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
  if(embedded)$('kind').dataset.release='v1.17.0'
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
    $('copySketch').disabled=!strokes.some(s=>!s.erase)||busy
    if(drawing)paintLines(ctx)
  }
  function paintLines(ctx){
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
  const motion=new WeakMap()
  function panel(el,show){
    const prior=motion.get(el)
    if(prior?.show===show||!prior&&el.hidden===!show)return
    const nested=el.id.endsWith('Settings')||el.id==='finishes'
    const closed={opacity:0,transform:nested?'translateY(-5px) scale(.985)':'translateX(-6px) scale(.985)'}
    const opened={opacity:1,transform:'none'}
    const live=getComputedStyle(el)
    const start=prior?{opacity:live.opacity,transform:live.transform}:show?closed:opened
    prior?.animation.cancel()
    motion.delete(el)
    el.inert=!show
    el.hidden=!show
    if(!el.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    el.hidden=false
    const animation=el.animate([start,show?opened:closed],{
      duration:show?220:160,easing:show?'cubic-bezier(.2,.78,.22,1)':'cubic-bezier(.4,0,.8,.5)',fill:'both'
    })
    motion.set(el,{show,animation})
    animation.onfinish=()=>{
      if(motion.get(el)?.animation!==animation)return
      el.hidden=!show
      motion.delete(el)
      animation.cancel()
    }
  }
  function penSettings(open){
    panel($('penSettings'),open&&!erasing)
    panel($('eraserSettings'),open&&erasing)
    $('penToggle').setAttribute('aria-expanded',String(open&&!erasing))
    $('erase').setAttribute('aria-expanded',String(open&&erasing))
  }
  let hideTimer
  function hideTools(){
    clearTimeout(hideTimer)
    for(const id of ['cameras','pens'])panel($(id),false)
    for(const id of ['orbit','draw'])$(id).setAttribute('aria-expanded','false')
    penSettings(false)
  }
  function idle(){
    clearTimeout(hideTimer)
    if(['orbit','draw'].some(id=>$(id).getAttribute('aria-expanded')==='true'))hideTimer=setTimeout(hideTools,2000)
  }
  function tools(id){
    hideTools()
    panel($(id),true)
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
    panel($('finishes'),material)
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
  $('orbit').onclick=()=>{mode(false);tools('cameras')}
  $('draw').onclick=()=>{mode(true);tools('pens')}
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
  function selectTool(isEraser){
    const button=$(isEraser?'erase':'penToggle')
    const open=button.getAttribute('aria-expanded')!=='true'
    erase(isEraser)
    penSettings(open)
  }
  $('penToggle').onclick=()=>selectTool(false)
  $('erase').onclick=()=>selectTool(true)
  $('eraserSize').oninput=()=>$('eraserWeight').textContent=$('eraserSize').value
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
    const size=Number($(erasing?'eraserSize':'width').value)
    strokes.push({color:$('color').value,width:size,erase:erasing,points:[[x,y],[x+.001,y]]})
    paint()
  }
  ink.onpointermove=e=>{
    if(pointer!==e.pointerId)return
    strokes.at(-1).points.push(point(e));paint()
  }
  ink.onlostpointercapture=e=>{if(pointer===e.pointerId){pointer=undefined;inkRevision++;persist()}}
  function snapshot(withInk){
    // Render and read synchronously, before WebGL can discard the drawing buffer.
    const canvas=renderer.domElement
    if(!canvas.width||!canvas.height||renderer.getContext().isContextLost())throw Error('capture')
    const out=document.createElement('canvas')
    out.width=canvas.width;out.height=canvas.height
    const c=out.getContext('2d')
    if(applying)highlight.visible(false)
    try{
      render()
      c.drawImage(canvas,0,0)
      if(withInk)c.drawImage(ink,0,0)
      return out
    }finally{
      if(applying){highlight.visible(true);render()}
    }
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
  function hasInk(canvas){
    return new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer).some(p=>p!==0)
  }
  if(embedded)initPilot(()=>{
    if(!strokes.some(s=>!s.erase))return
    const lines=document.createElement('canvas')
    lines.width=ink.width;lines.height=ink.height
    const pen=lines.getContext('2d')
    pen.setTransform(ctx.getTransform())
    paintLines(pen)
    if(hasInk(lines))return lines
  })
  $('closeCopy').onclick=()=>$('copySheet').close()
  $('copySheet').onclose=()=>$('copyImage').removeAttribute('src')
  $('copySketch').onclick=()=>copyImage(true)
  $('captureView').onclick=()=>copyImage(false)
  async function copyImage(withInk){
    if((withInk&&!drawing)||busy||pointer!==undefined)return
    if(withInk&&!hasInk(ink))return hint('복사할 선을 그려 주세요.')
    const revision=inkRevision
    busy=true
    $('captureView').disabled=$('copySketch').disabled=true
    let image
    try{
      image=snapshot(withInk)
      // Start writing during the tap. WebKit can lose user activation while PNG encoding runs.
      if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error('clipboard')
      const png=new Promise((resolve,reject)=>image.toBlob(blob=>blob?resolve(blob):reject(Error('png')),'image/png'))
      await navigator.clipboard.write([new ClipboardItem({'image/png':png})])
    }catch{
      if(image){
        $('copyImage').alt=withInk?'모델과 스케치':'현재 3D 뷰'
        $('copyImage').src=image.toDataURL('image/png')
        $('copySheet').showModal()
      }else hint('이미지를 복사할 수 없습니다.')
      return
    }finally{busy=false;$('captureView').disabled=false;paint()}
    if(revision!==inkRevision||pointer!==undefined)return hint('복사한 뒤 스케치가 바뀌었습니다. 최신 그림을 다시 복사하세요.')
    if(withInk&&drawing)mode(false)
    hint(embedded?'복사 완료 · 채팅 입력창에 붙여넣으세요.':withInk?'스케치를 복사했습니다.':'현재 뷰를 복사했습니다.')
    if(embedded&&document.body.classList.contains('full')){
      try{
        const reply=window.openai?.requestDisplayMode
          ?await window.openai.requestDisplayMode({mode:'inline'})
          :await hostRequest('ui/request-display-mode',{mode:'inline'},2500)
        if((reply?.mode||reply?.displayMode)==='inline')context({displayMode:'inline'})
      }catch{hint('복사 완료 · 전체 화면을 닫고 채팅에 붙여넣으세요.')}
    }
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
  if(expired)$('retry').hidden=$('recovery').hidden=true
  if(expired||requestedRetry&&['T01','T02','T08','T10','T13','T14','S02'].includes(code)){
    $('remedy').textContent='“'+requestText+'”'
    if(canMessage||typeof window.openai?.sendFollowUpMessage==='function'){
      $('retry').hidden=true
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
    const oldTicket=embedded&&source.relayTicket
    if(embedded&&source.fileId&&!oldTicket?.startsWith('a1.')){
      const permanent=await archiveTicket(window.openai,source.fileId)
      if(permanent)source.relayTicket=permanent
    }
    const ticket=embedded&&source.relayTicket
    let saved
    if(embedded&&!source.fileBytes){
      if(ticket)saved=await restore(ticket)
      if(!saved&&oldTicket&&oldTicket!==ticket)saved=await restore(oldTicket)
      if(!saved){
        const key=await cardKey(window.openai,source.fileId)
        if(key)saved=await restore(key)
      }
    }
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
    if(embedded){
      const host=window.openai,state=host?.widgetState
      // Retire this viewer's former automatic sketch context on a matching card.
      if(state?.privateContent?.sketchId&&state.privateContent.model===activeUrl){
        try{
          const {sketchId,preview,model:priorModel,...rest}=state.privateContent
          host.setWidgetState({...state,modelContent:'',imageIds:[],privateContent:rest})
        }catch{}
      }
      if(source.relayTicket?.startsWith('a1.')){
        void archiveTicket(host,source.fileId,source.relayTicket)
      }else if(source.fileId&&(source.validatedUrl||source.url)){
        void upgradeArchive(source).then(key=>key&&archiveTicket(host,source.fileId,key)).catch(()=>{})
      }
      if(!ticket&&source.fileId){
        awaitingTicket={fileId:source.fileId,file,hash:model.key}
        if(!saved)void cardKey(host,source.fileId,true).then(key=>key&&remember(key,file,model.key))
      }
    }
    if(pending)retainLateTicket(pending.fileId,pending)
    lastSource=lastResult=lastMeta=toolInput=null
  }catch(e){
    activeUrl=null
    const memory=/out of memory|cannot enlarge memory|array buffer allocation failed/i.test(e?.message)
    if(!pending){
      const code=e instanceof ReviewError?e.code:memory?'S01':stage
      waitingForRefresh=!!source.fileId&&['T04','T11','T01'].includes(code)&&typeof window.openai?.getFileDownloadUrl!=='function'
      report(code)
      if(code==='T04'&&source.fileId&&!source.retried){
        // Hosts sometimes expose the refresh helper before it can issue a usable URL.
        const retry=()=>{
          if(activeUrl||loading||lastSource!==source||source.retried)return
          if(!window.openai?.getFileDownloadUrl&&!window.openai?.widgetState?.privateContent?.archive)return
          source.retried=true
          openFile(source)
        }
        setTimeout(retry,4500)
      }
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
  if((meta?.fileBytes||meta?.relayTicket)&&(!data?.fileId||data.fileId===lastSource?.fileId))return receive(data,meta)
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
    if(meta.relayTicket.startsWith('a1.'))void archiveTicket(window.openai,fileId,meta.relayTicket)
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
function downloadFile(resource){
  return hostRequest('ui/download-file',{contents:[{type:'resource',resource}]},60000)
}
function hostRequest(method,params,wait=6000){
  return new Promise((resolve,reject)=>{
    const id=++seq
    const timeout=setTimeout(()=>done(false),wait)
    function done(ok,result){
      clearTimeout(timeout)
      window.removeEventListener('message',receiveReply)
      if(ok)resolve(result)
      else reject(Error(method))
    }
    function receiveReply(e){
      if(e.source===parent&&e.data?.jsonrpc==='2.0'&&e.data.id===id)
        done(!!e.data.result&&!e.data.error&&!e.data.result.isError,e.data.result)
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
  post('ui/initialize',{protocolVersion:'2026-01-26',appInfo:{name:'IDEASTAGE',version:'1.17.0'},appCapabilities:{availableDisplayModes:['inline','fullscreen']}},1)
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
