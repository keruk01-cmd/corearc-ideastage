import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {unzipSync} from 'three/addons/libs/fflate.module.js'
import {PerspectiveCamera,Vector3,Raycaster} from 'three'
import {projections} from './camera.mjs'
import {widgetResult} from './widget-result.mjs'
import {archive as durable,capability} from '../../../supabase/functions/ideastage-archive/store.mjs'
import {cardKey} from './retained.mjs'
const privateCard=()=>({setWidgetState(state){this.widgetState=state}})
const firstCard=privateCard()
const firstKey=await cardKey(firstCard,'first',true)
assert(firstKey&&await cardKey(firstCard,'first')===firstKey)
assert.equal(await cardKey(firstCard,'second'),undefined)
assert.notEqual(await cardKey(privateCard(),'first',true),firstKey)

import initRhino from 'rhino3dm'
import {sampled,planarTrim} from './display-geometry.mjs'
import {createHash,randomBytes} from 'node:crypto'
import {Writable} from 'node:stream'
import {archive} from './archive.mjs'
import {allowedFile} from './transfer.mjs'
assert(!allowedFile('https://example.org/file'))
assert(!allowedFile('https://chatgpt.com/other'))
assert(allowedFile('https://chatgpt.com/backend-api/estuary/content?id=test'))
import {readFile,writeFile} from 'node:fs/promises'
import handler,{rpc} from './dist/api/ideastage-mcp.mjs'
import {decode,link} from './model.mjs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
import {example as model} from './example.mjs'
const call=(method,params)=>rpc({id:1,jsonrpc:'2.0',method,params}).result
const tool=call('tools/list').tools[0]
const run=args=>call('tools/call',{name:tool.name,arguments:args})
assert.equal(tool.name,'review_file')
assert.deepEqual(Object.keys(tool.inputSchema.properties).sort(),['file'])
assert.equal(run(model),undefined)
assert.equal(call('tools/call',{name:'show_model',arguments:model}),undefined)
assert(run({}).isError)
assert(run({file:{file_id:'file',download_url:'https://example.org/model'}}).isError)
assert.deepEqual(tool.inputSchema.required,['file'])
const preview=obj=>call('tools/call',{name:'review_preview',arguments:{obj}})
assert(preview('/mnt/data/model.obj').isError)
assert(preview('v 0 0 0\nf 1 2 3').isError)
assert(preview('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3').isError)
assert.deepEqual(call('tools/list').tools.map(t=>t.name),['review_file','review_3dm_bytes'])
assert(run({file:{file_id:'file',download_url:'https://files.openai.com/test',file_name:'test.obj'}}).isError)
const direct=(data,sha256=createHash('sha256').update(data).digest('hex'))=>call('tools/call',{name:'review_3dm_bytes',arguments:{base64:data.toString('base64'),sha256}})
assert(direct(Buffer.from('not a 3dm')).isError)
const result=run({file:{file_id:'file_test',download_url:'https://files.openai.com/signed-test',file_name:'test.3dm'}})
assert(!JSON.stringify(result).includes('signed-test'))
assert.deepEqual(result.content,[])
assert.deepEqual(call('tools/list').tools.map(t=>t.annotations.readOnlyHint),[false,true])
assert.match(tool.description,/encrypted copy.*no automatic expiration/)
assert.equal(call('resources/read',{uri:tool._meta.ui.resourceUri}).contents[0]._meta.ui.domain,'https://corearc.kr')
const published=JSON.parse(await readFile('plugin/.codex-plugin/plugin.json','utf8'))
const skill=await readFile('plugin/skills/ideastage/SKILL.md','utf8')
assert(skill.endsWith(await readFile('project-instructions.md','utf8')))
assert.match(skill,/사진[\s\S]*같은 턴[\s\S]*review_file/)
assert.match(tool.description,/photo[\s\S]*review_file in the SAME turn BEFORE/)
assert.equal(call('initialize').serverInfo.version,published.version)
const rhino=await initRhino()
{
 const eye=new PerspectiveCamera(34,1.5,.001,200),target=new Vector3(1,-2,3)
 eye.up.set(0,0,1)
 eye.position.set(5,-6,7)
 eye.lookAt(target)
 const display=projections(eye,target)
 for(const mode of ['perspective','two-point','iso']){
   const camera=display(mode),center=target.clone().project(camera)
   assert(Math.hypot(center.x,center.y)<1e-8)
   const p=target.clone().add(new Vector3(1,0,0))
   const q=p.clone().add(new Vector3(0,0,1))
   const ray=new Raycaster()
   ray.setFromCamera(p.clone().project(camera),camera)
   assert(ray.ray.distanceToPoint(p)<1e-8)
   const dx=Math.abs(p.project(camera).x-q.project(camera).x)
   if(mode==='perspective')assert(dx>.001)
   else assert(dx<1e-8)
   if(mode==='iso')assert(camera.isOrthographicCamera)
   assert.deepEqual(eye.position.toArray(),[5,-6,7])
 }
 console.log('PASS camera target, verticals and surface picking for three projections')
}
{
 const d=rhino.File3dm.fromByteArray(archive(rhino,[{shape:'sphere',size:[2,2,2],center:[0,0,0]}]))
 const surface=d.objects().get(0).geometry(),g=sampled(surface)
 const pos=g.attributes.position
 let max=0
 for(let i=0;i<g.index.count;i+=3){
   const a=g.index.getX(i),b=g.index.getX(i+2)
   max=Math.max(max,1000-Math.hypot(...['getX','getY','getZ'].map(k=>(pos[k](a)+pos[k](b))/2)))
 }
 assert(max<.35&&pos.count>10000)
 console.log('PASS 1000 mm sphere, maximum sampled diagonal midpoint error (mm)',max)
 d.delete()
 const box=rhino.File3dm.fromByteArray(await readFile('../public/samples/F01-box/model.3dm'))
 const face=box.objects().get(0).geometry().faces().get(0)
 assert.equal(planarTrim(face,face.duplicateFace(false)).index.count,6)
 box.delete()
 console.log('PASS planar Brep boundary')
}
const allShapes=['box','sphere','cylinder','cone','torus','roof'].map((shape,i)=>({
  shape,size:[6,4,1],center:[i*10,0,2],material:'glass',rotation:[0,0,30],
  ...(shape==='roof'?{heights:[-1,0,1,0,1,0,1,0,-1]}:{})
}))
assert.throws(()=>link({parts:[{...allShapes[5],heights:[1]}]}))
const recheck=rhino.File3dm.fromByteArray(archive(rhino,allShapes))
assert.equal(recheck.objects().count,6)
assert.equal(recheck.materials().get(0).name,'유리')
const point=recheck.objects().get(1).geometry().pointAt(.5,1)
assert(Math.abs(point[2]-2000)<.01)
recheck.delete()
function request(method,body,origin){
  const res={setHeader(){},status(code){this.code=code;return this},json(value){this.value=value},end(){}}
  handler({method,body,headers:{origin,'content-type':'application/json'}},res)
  return res
}
const init={id:1,jsonrpc:'2.0',method:'initialize',params:{protocolVersion:'2025-06-18'}}
assert.equal(request('POST',init).value.result.protocolVersion,'2025-06-18')
assert.equal(request('GET').code,405)
assert.equal(request('POST',init,'https://example.org').code,403)
assert.equal(request('POST',{jsonrpc:'2.0',method:'notifications/initialized'}).code,202)
assert.equal(request('POST',{}).code,400)
const url=link(model)
assert.deepEqual(decode(new URL(url).hash),model)
for(const edit of [{shape:'other'},{count:500},{size:[1,0,2]},{step:null},{script:'bad'}])
  assert.throws(()=>link({parts:[{...model.parts[0],...edit}]}))
const html=call('resources/read',{uri:tool._meta.ui.resourceUri}).contents[0].text
assert.equal(html,await readFile('dist/ideastage/view.html','utf8'))
const demo=html.replace('<script>','<script>if(!location.hash)history.replaceState(null,"","'+new URL(url).hash+'");</script><script>')
await writeFile('dist/study-demo.html',demo)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:580,height:720},hasTouch:true})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(new URL('./dist/study-demo.html',import.meta.url).href)
 await page.evaluate(()=>{
   window.captures=[]
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async ([item])=>{
     const blob=await item.getType('image/png')
     const bitmap=await createImageBitmap(blob)
     const c=document.getElementById('scene')
     if(bitmap.width!==c.width||bitmap.height!==c.height||blob.size<1000)throw Error('size')
     window.captures.push(await new Response(blob).arrayBuffer().then(async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).join('.')))
   }}})
 })
 await page.locator('#captureView').tap()
 await page.waitForFunction(()=>window.captures.length===1)
 await page.locator('#orbit').tap()
 const popover=page.locator('#cameras')
 const beside=async(button,panel)=>{
   await panel.evaluate(async el=>await Promise.allSettled(el.getAnimations().map(a=>a.finished)))
   const a=await button.boundingBox(),b=await panel.boundingBox()
   assert(b.x>=a.x+a.width&&Math.abs(b.y+b.height/2-a.y-a.height/2)<2)
 }
 await beside(page.locator('#orbit'),popover)
 for(const mode of ['two-point','perspective','iso']){
   const option=popover.locator('[data-view="'+mode+'"]')
   await option.tap()
   assert.equal(await option.getAttribute('aria-pressed'),'true')
 }
 await page.screenshot({path:'dist/camera-options.png'})
 await page.waitForTimeout(1150)
 assert(await popover.isVisible())
 await popover.waitFor({state:'hidden',timeout:1500})
 await page.tap('#captureView')
 await page.waitForFunction(()=>window.captures.length===2)
 assert(await page.evaluate(()=>window.captures[0]!==window.captures[1]))
 await page.locator('#draw').click()
 const pen=await page.context().newCDPSession(page)
 const penTap=async()=>{
   for(const type of ['mousePressed','mouseReleased'])
     await pen.send('Input.dispatchMouseEvent',{type,x:251,y:414,pointerType:'pen',button:'left',buttons:type==='mousePressed'?1:0,clickCount:1})
 }
 await penTap();await penTap()
 assert.equal(await page.locator('#activeTool').innerText(),'펜')
 // Sample a copy so repeated pixel reads do not change the drawing canvas's
 // rendering backend before the byte-for-byte reload test below.
 const hasDot=()=>page.locator('#ink').evaluate(c=>{
   const sample=document.createElement('canvas').getContext('2d')
   sample.drawImage(c,251,414,1,1,0,0,1,1)
   return sample.getImageData(0,0,1,1).data[3]>0
 })
 assert(await hasDot())
 await page.tap('#captureView')
 await page.waitForFunction(()=>window.captures.length===3)
 assert(await page.evaluate(()=>window.captures[1]===window.captures[2]))
 assert(await hasDot())
 assert(await page.locator('#ink.on').isVisible())
 console.log('PASS capture uses current projection and excludes UI and ink without clearing strokes')
 await page.click('#erase')
 await page.fill('#eraserSize','44')
 assert.equal(await page.locator('#eraserWeight').innerText(),'44')
 assert.equal(await page.locator('#width').inputValue(),'3')
 await page.locator('#eraserSettings').evaluate(async el=>await Promise.allSettled(el.getAnimations().map(a=>a.finished)))
 await page.screenshot({path:'dist/eraser-options.png'})
 await page.locator('#pens').waitFor({state:'hidden',timeout:2900})
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.tap('#draw')
 assert.equal(await page.locator('#pens').evaluate(el=>el.getAnimations().length),0)
 await page.tap('#erase')
 assert.equal(await page.locator('#eraserSize').inputValue(),'44')
 await page.locator('#pens').waitFor({state:'hidden',timeout:2900})
 await page.emulateMedia({reducedMotion:'no-preference'})
 assert(await page.locator('#activeTool').isVisible())
 await penTap();await penTap()
 assert.equal(await page.locator('#activeTool').innerText(),'지우개')
 assert(await page.locator('#pens').isHidden())
 assert(!await hasDot())
 for(const visible of [false,true,true,false]){
   await page.click('#undo')
   assert.equal(await hasDot(),visible)
 }
 assert(await page.locator('#undo').isDisabled())
 await page.click('#draw')
 await page.click('#penToggle')
 assert.equal(await page.locator('#activeTool').innerText(),'펜')
 console.log('PASS repeated pen and eraser taps keep the active tool and each stroke can be undone')
 await page.mouse.move(180,330);await page.mouse.down();await page.mouse.move(340,260,{steps:12});await page.mouse.up()
 const ink=()=>page.locator('#ink').evaluate(c=>c.toDataURL())
 const marked=await ink()
 await page.screenshot({path:'dist/review.png'})
 await page.click('#erase')
 assert.equal(await page.locator('#eraserSize').inputValue(),'44')
 await page.mouse.click(260,295)
 assert.notEqual(await ink(),marked)
 await page.click('#undo')
 assert.equal(await ink(),marked)
 await page.click('#penToggle')
 await page.fill('#color','#0011ff')
 await page.fill('#width','10')
 await page.mouse.click(220,340)
 await page.locator('#penSettings').waitFor({state:'hidden'})
 assert.deepEqual(await page.locator('#ink').evaluate(c=>[...c.getContext('2d').getImageData(220,340,1,1).data]),[0,17,255,255])
 await page.click('#undo')
 await page.click('#orbit')
 assert.notEqual(await ink(),marked)
 await page.mouse.move(180,330);await page.mouse.down({button:'right'});await page.mouse.move(280,360,{steps:5});await page.mouse.up({button:'right'})
 await page.click('#draw')
 assert.equal(await ink(),marked)
 await page.reload()
 await page.waitForSelector('#ink.on')
 assert.equal(await page.locator('[data-view="iso"]').getAttribute('aria-pressed'),'true')
 assert.equal(await ink(),marked)
 assert.equal(await page.locator('#save').count(),0)
 await page.click('#undo')
 assert(await page.isDisabled('#undo'))
 const bytes=Buffer.from(archive(rhino,allShapes))
 const shown=direct(bytes)
 assert.deepEqual(shown.content,[])
 assert(direct(bytes,'0'.repeat(64)).isError)
 assert(bytes.equals(Buffer.from(shown._meta.fileBytes,'base64')))
 const headers={'access-control-allow-origin':'*'}
 await page.route('https://files.openai.com/model',route=>route.fulfill({headers,body:bytes}))
 await page.route('https://corearc.kr/ideastage/cad/rhino3dm.wasm',route=>route.fulfill({headers,path:'../public/cad/rhino3dm.wasm',contentType:'application/wasm'}))
 await page.route('https://chatgpt.com/host',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
 await page.route('https://corearc.kr/api/ideastage-mcp',route=>route.fulfill({headers,status:410}))
 const releaseUrl='https://corearc.kr/ideastage/view-release.json'
 const current=JSON.parse(await readFile('dist/ideastage/view-release.json','utf8'))
 await page.route(releaseUrl,r=>r.fulfill({headers,json:current}))
 await page.goto('https://chatgpt.com/host')
 await page.setContent('<iframe width="460" height="440"></iframe>')
 const pilotCalls=[]
 let offline=true
 await page.route('https://*.supabase.co/functions/v1/ideastage-pilot',route=>{
   pilotCalls.push(route.request().postDataJSON())
   if(offline)return route.fulfill({status:503,headers})
   return route.fulfill({status:204,headers})
 })
 const mountWidget=async(result,helper=false)=>page.evaluate(({html,result,helper})=>{
   const frame=document.querySelector('iframe')
   window.onmessage=e=>{
     const reply=data=>frame.contentWindow.postMessage({jsonrpc:'2.0',...data},'*')
     if(e.data.method==='ui/initialize')reply({id:1,result:{hostCapabilities:{message:{},...(window.offerDownload?{downloadFile:{}}:{})},hostContext:{displayMode:'inline'}}})
     if(e.data.method==='ui/notifications/initialized')reply({method:'ui/notifications/tool-result',params:result})
     if(e.data.method==='ui/message'){
       window.sent=true
       window.requests=(window.requests||0)+1
       reply({id:e.data.id,result:{}})
     }
     if(e.data.method==='ui/update-model-context'){
       window.contextLength=e.data.params.content[1]?.data.length??0
       reply({id:e.data.id,result:{}})
     }
     if(e.data.method==='ui/request-display-mode')reply({id:e.data.id,result:{mode:e.data.params.mode}})
     if(e.data.method==='ui/open-link')window.openedLink=true
     if(e.data.method==='ui/download-file'){
       const [{type,resource}]=e.data.params.contents
       window.hostDownload={type,uri:resource.uri,blob:resource.blob}
       reply({id:e.data.id,result:{isError:!!window.denySave}})
     }
   }
   frame.srcdoc=helper?html.replace('<script>','<script>window.openai={uploadFile:async file=>({fileId:file.size>1000?"sketch-id":null}),setWidgetState:s=>parent.staged=s,getFileDownloadUrl:async({fileId})=>({downloadUrl:fileId==="file_test"?"https://files.openai.com/model":""})};</script><script>'):html
 },{html,result,helper})
 // Simulate an older cached card with the loader, including an early host notification.
 {
   const script=await readFile('dist/ideastage/viewer-runtime.js')
   const runtimeUrl='https://corearc.kr/ideastage/viewer-runtime.js?v='+current.version
   let valid=true,loads=0
   await page.route(runtimeUrl,r=>{
     loads++
     return r.fulfill({headers,contentType:'application/javascript',body:valid?script:'throw Error("bad runtime")'})
   })
   const stale=html.replaceAll(published.version,'1.0.1').replaceAll(current.version,'000000000000')
   for(const mode of ['update','integrity','offline']){
     valid=mode==='update'
     if(mode==='offline')await page.route(releaseUrl,r=>r.abort(),{times:1})
     await page.evaluate(({stale,shown})=>{
       window.started=[]
       window.onmessage=e=>{if(e.data.method==='ui/initialize')window.started.push(e.data.params.appInfo.version)}
       const f=document.querySelector('iframe')
       f.onload=()=>f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:shown},'*')
       f.srcdoc=stale
     },{stale,shown})
     const target=page.frameLocator('iframe')
     await page.waitForFunction(()=>window.started.length)
     await target.locator('body.model #captureView').waitFor({state:'visible',timeout:8000})
     const wanted=valid?published.version:'1.0.1'
     assert.deepEqual(await page.evaluate(()=>window.started),[wanted])
     assert.equal(await target.locator('#kind').getAttribute('data-release'),'v'+wanted)
     await page.setContent('<iframe width="460" height="440"></iframe>')
   }
   assert.equal(loads,2)
   await page.unroute(runtimeUrl)
   await page.evaluate(()=>{window.onmessage=null;localStorage.removeItem('ideastage:pilot-1-intro')})
   console.log('PASS cached widget migration, early 3DM result, integrity failure and offline fallback')
 }
 // Simulate a host with no getFileDownloadUrl bridge and a signed file input.
 await mountWidget(result,false)
 const signedInput=()=>page.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({
   jsonrpc:'2.0',method:'ui/notifications/tool-input',params:{arguments:{file:{
     file_id:'file_test',file_name:'test.3dm',download_url:'https://files.openai.com/model'
   }}}
 },'*'))
 await page.frameLocator('iframe').locator('#status').waitFor()
 await signedInput()
 await page.frameLocator('iframe').locator('#orbit').waitFor()
 assert.match(await page.frameLocator('iframe').locator('#kind').textContent(),/NURBS/)
 const intro=page.frameLocator('iframe')
 await intro.locator('#policy[open]').waitFor()
 assert.equal(await intro.locator('#consent').innerText(),'ACCEPT')
 assert.equal(await intro.locator('#closePolicy').innerText(),'×')
 await intro.locator('main').screenshot({path:'dist/study.png'})
 assert.equal(pilotCalls.length,0)
 await intro.locator('#closePolicy').click()
 assert.equal(pilotCalls.length,0)
 console.log('PASS signed input without file bridge and optional first-run dialog')
 // iPad symptom: a tool result with just an ID, no URL, bytes or host API.
 const idOnly=async()=>{
   await page.setContent('<iframe width="360" height="420"></iframe>')
   await mountWidget(result)
   await intro.locator('#status').waitFor()
 }
 await idOnly()
 await intro.locator('#retry').waitFor({timeout:9000})
 assert.match(await intro.locator('#status').innerText(),/\[T01\]/)
 await page.frameLocator('iframe').locator('main').screenshot({path:'dist/connect-error.png'})
 assert.equal(await intro.locator('#openLocal').count(),0)
 assert(await intro.locator('#choose').isHidden())
 await intro.locator('#retry').tap()
 await intro.locator('#status').evaluate(()=>{
   window.openai={toolInput:{file:{file_id:'file_test',download_url:'https://files.openai.com/model'}}}
 })
 await intro.locator('#orbit').waitFor()
 assert(await intro.locator('#recovery').isHidden())
 await idOnly()
 await intro.locator('#status').evaluate((el,meta)=>{
   window.openai={toolResponseMetadata:meta}
 },shown._meta)
 await intro.locator('#orbit').waitFor()
 assert(await intro.locator('#recovery').isHidden())
 assert.equal(pilotCalls.length,0)
 console.log('PASS T01, retry with delayed URL, automatic delayed metadata recovery without file selection')
 await idOnly()
 await intro.locator('#status').evaluate(()=>{
   window.openai={getFileDownloadUrl:async()=>{throw Error('unavailable')}}
 })
 await intro.getByText(/\[T02\]/).waitFor()
 await intro.locator('#retry').tap()
 await intro.locator('#askOriginal').waitFor()
 assert(!await page.evaluate(()=>window.sent))
 await intro.locator('#askOriginal').tap()
 await intro.getByText(/새 뷰어를 확인/).waitFor()
 assert.equal(await page.evaluate(()=>window.requests),1)
 await page.evaluate(()=>{window.sent=false})
 console.log('PASS T02 with rejected file URL helper and explicit user-requested new reference')
 for(const knownSize of [true,false]){
   await idOnly()
   await intro.locator('#status').evaluate((el,{data,knownSize})=>{
     const originalFetch=window.fetch
     const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
     const half=Math.floor(bytes.length/2)
     window.fetch=(url,options)=>{
       if(url!=='https://files.openai.com/stream')return originalFetch(url,options)
       const stream=new ReadableStream({start(controller){
         controller.enqueue(bytes.slice(0,half))
         window.completeDownload=()=>{controller.enqueue(bytes.slice(half));controller.close()}
       }})
       return Promise.resolve(new Response(stream,{headers:knownSize?{'content-length':bytes.length}:{}}))
     }
     window.openai={getFileDownloadUrl:async()=>({downloadUrl:'https://files.openai.com/stream'})}
   },{data:shown._meta.fileBytes,knownSize})
   await intro.getByText(knownSize?/다운로드 중 (49|50)%/:/다운로드 중 .* [KM]iB/).waitFor()
   assert.equal(await intro.locator('#loadBar').evaluate(b=>b.hasAttribute('value')),knownSize)
   if(knownSize)await intro.locator('main').screenshot({path:'dist/transfer-progress.png'})
   await intro.locator('#status').evaluate(()=>window.completeDownload())
   await intro.locator('#orbit').waitFor()
   assert(await intro.locator('#loadBar').isHidden())
 }
 console.log('PASS real streaming progress with and without declared length')
 await idOnly()
 await intro.locator('#scene').evaluate(canvas=>{canvas.getContext=()=>null})
 await signedInput()
 await intro.getByText(/\[V03\]/).waitFor()
 assert(await intro.locator('#cad').isHidden())
 console.log('PASS WebGL unavailable reported as V03')
 const expectCode=async(payload,code)=>{
   await page.setContent('<iframe width="360" height="420"></iframe>')
   await mountWidget(payload)
   await intro.getByText('['+code+']',{exact:false}).waitFor({timeout:9000})
   assert(await intro.locator('#choose').isHidden())
   assert(await intro.locator('#cad').isHidden())
 }
 await expectCode({...shown,_meta:{...shown._meta,sha256:'0'.repeat(64)}},'T07')
 await expectCode(direct(Buffer.from('invalid')),'T07')
 const fallback={setHeader(){},status(){return this},json(value){this.result=value.result}}
 const realFetch=globalThis.fetch
 try{
   globalThis.fetch=async()=>new Response('',{status:403})
   await handler({method:'POST',headers:{'content-type':'application/json'},body:{
     jsonrpc:'2.0',id:16,method:'tools/call',params:{name:'review_file',arguments:{
       file:{file_id:'file_test',file_name:'test.3dm',download_url:'https://files.openai.com/signed-test'}
     }}
   }},fallback)
   assert.equal(fallback.result.structuredContent.relayCode,'T04')
   assert.match(fallback.result.content[0].text,/Retry only once/)
   assert(!JSON.stringify(fallback.result).includes('signed-test'))
   const fixture=rhino.File3dm.fromByteArray(bytes)
   for(let i=0;i<20;i++)fixture.strings().set('sample'+i,randomBytes(120000).toString('hex'))
   const noisy=Buffer.from(fixture.toByteArray())
   fixture.delete()
   globalThis.fetch=async()=>new Response(noisy)
   await handler({method:'POST',headers:{'content-type':'application/json'},body:{
     jsonrpc:'2.0',id:17,method:'tools/call',params:{name:'review_file',arguments:{
       file:{file_id:'file_test',file_name:'test.3dm',download_url:'https://files.openai.com/signed-test'}
     }}
   }},fallback)
   assert(fallback.result._meta.relayTicket)
   const stream=async body=>{
     const chunks=[],headers={}
     const res=Object.assign(new Writable({write(data,encoding,cb){chunks.push(data);cb()}}),{
       setHeader(k,v){headers[k]=v},status(n){this.code=n;return this}
     })
     await handler({method:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},body},res)
     return {status:res.code||200,headers,body:Buffer.concat(chunks)}
   }
   // The archive survives a cold worker, an expired origin and eviction of all relay keys.
   const priorVercel=process.env.VERCEL
   try{
     const file={file_id:'fixture',file_name:'test.3dm',download_url:'https://files.openai.com/fixture'}
     const encrypted=new Map()
     const store={get:async name=>encrypted.get(name),put:async(name,data)=>{
       if(encrypted.has(name))return false
       encrypted.set(name,data)
       return true
     }}
     let originalReads=0
     globalThis.fetch=async(url,options)=>{
       assert(url.endsWith('/ideastage-archive'))
       const {secret,action,fileId,url:link}=JSON.parse(options.body)
       const vault=await durable(store,secret)
       let info=await vault.manifest()
       if(!info&&action==='save'){
         assert.equal(secret,await capability(fileId,link))
         originalReads++
         info=await vault.save(new Response(noisy).body)
       }
       return info?new Response(vault.read(info),{headers:{'x-archive-bytes':String(info.size)}}):new Response(null,{status:404})
     }
     process.env.VERCEL='1'
     const saved={setHeader(){},status(){return this},json(reply){this.result=reply.result}}
     await handler({method:'POST',headers:{'content-type':'application/json'},body:{
       jsonrpc:'2.0',id:19,method:'tools/call',params:{name:'review_file',arguments:{file}}
     }},saved)
     const stable=saved.result._meta.relayTicket
     assert.match(stable,/^a1\.[a-f0-9]{64}$/)
     assert(!JSON.stringify(saved.result.structuredContent).includes(stable))
     assert(encrypted.size>=4)
     for(const data of encrypted.values())assert(!Buffer.from(data).includes('3D Geometry File Format'))
     delete process.env.VERCEL
     const future=Date.now
     try{
       const later=future()+365*86400000
       Date.now=()=>later
       const copy=await stream(stable)
       assert(noisy.equals(copy.body))
       assert.equal(originalReads,1)
       assert.equal((await stream('a1.'+'0'.repeat(64))).status,410)
     }finally{Date.now=future}
     const vault=await durable(store,stable.slice(3))
     const info=await vault.manifest()
     encrypted.values().next().value[20]^=1
     await assert.rejects(()=>new Response(vault.read(info)).arrayBuffer())
     console.log('PASS immutable encrypted archive, one-year clock jump, new worker, wrong key and corruption')
   }finally{
     if(priorVercel===undefined)delete process.env.VERCEL
     else process.env.VERCEL=priorVercel
     globalThis.fetch=async()=>new Response(noisy)
   }
   const ticket=fallback.result._meta.relayTicket
   const now=Date.now
   try{
     const issued=now()
     Date.now=()=>issued+8*86400000
     assert.equal((await stream(ticket)).status,200)
     Date.now=()=>issued+15*86400000
     assert.equal((await stream(ticket)).status,410)
   }finally{Date.now=now}
   assert.equal((await stream(ticket.slice(0,30)+'Xx'+ticket.slice(32)+'AA')).status,410)
   assert.equal((await stream('https://files.openai.com/test')).status,410)
   assert.equal((await stream('share:'+ticket)).status,410)
   const url='https://corearc.kr/api/ideastage-mcp'
   let downloads=0
   await page.route(url,async route=>{
     assert.equal(route.request().method(),'POST')
     const response=await stream(route.request().postData())
     assert.equal(route.request().postData()===ticket,true)
     assert(noisy.equals(response.body))
     downloads++
     await route.fulfill(response)
   })
   await page.setContent('<iframe width="460" height="440"></iframe>')
   await mountWidget(fallback.result)
   await intro.locator('#orbit').waitFor({timeout:18000})
   assert.equal(downloads,1)
   const download=page.waitForEvent('download')
   await intro.locator('#cad').click()
   await intro.locator('#saveFile').click()
   assert(noisy.equals(await readFile(await (await download).path())))
   await page.waitForFunction(async()=>{
     const db=await new Promise(resolve=>{const op=indexedDB.open('ideastage-archives');op.onsuccess=()=>resolve(op.result)})
     if(!db.objectStoreNames.contains('encrypted')){db.close();return false}
     const item=db.transaction('encrypted').objectStore('encrypted').getAll()
     db.close()
     return new Promise(resolve=>{item.onsuccess=()=>resolve(item.result.length===1)})
   })
   await page.evaluate(()=>window.offerDownload=true)
   await page.setContent('<iframe width="460" height="440"></iframe>')
   await mountWidget(fallback.result)
   await intro.locator('#orbit').waitFor({timeout:18000})
   await page.evaluate(()=>window.offerDownload=false)
   assert.equal(downloads,1,'cached card must not need another URL or download')
   await intro.locator('#cad').evaluate(()=>{
     Object.defineProperty(navigator,'platform',{value:'iPad'})
     Object.defineProperty(navigator,'canShare',{value:({files})=>files[0].type==='application/zip'})
   })
   await intro.locator('#cad').tap()
   await intro.locator('#exportSheet').screenshot({path:'dist/ipad-share.png'})
   assert.equal(await intro.locator('#browserShare,a').count(),0)
   assert(await intro.locator('#nativeShare').isHidden())
   await intro.locator('#saveFile').tap()
   await intro.locator('#exportSheet').waitFor({state:'hidden'})
   const saved=await page.evaluate(()=>window.hostDownload)
   assert.equal(saved.type,'resource')
   assert.equal(saved.uri,'file:///test.3dm')
   assert(noisy.equals(Buffer.from(saved.blob,'base64')))
   assert(await page.evaluate(()=>!window.openedLink&&!window.sent))
   assert.equal(downloads,1)
   await page.evaluate(()=>window.denySave=true)
   await intro.locator('#cad').tap()
   await intro.locator('#saveFile').tap()
   await intro.locator('#saveFile:enabled').waitFor()
   assert(await intro.locator('#exportSheet').isVisible())
   const localDownload=page.waitForEvent('download')
   await intro.locator('#saveFile').tap()
   assert(noisy.equals(await readFile(await (await localDownload).path())))
   console.log('PASS encrypted reopen and exact 3DM file save via host or device without external links')
   await intro.locator('#cad').evaluate(()=>{
     Object.defineProperty(navigator,'share',{value:async({files})=>{
       const a=document.createElement('a')
       a.href=URL.createObjectURL(files[0]);a.download=files[0].name;a.click()
     }})
   })
   await intro.locator('#cad').tap()
   const zipButton=intro.locator('#zipShare')
   assert(await zipButton.isVisible())
   assert(await zipButton.evaluate(async button=>{
     const read=File.prototype.arrayBuffer
     let resume
     File.prototype.arrayBuffer=()=>new Promise(resolve=>{resume=()=>resolve(new ArrayBuffer(1))})
     try{
       const pending=button.onclick()
       document.getElementById('closeExport').click()
       await document.getElementById('cad').onclick()
       const fresh=button.onclick
       resume()
       await pending
       return button.onclick===fresh&&!button.disabled&&document.getElementById('exportSheet').open
     }finally{File.prototype.arrayBuffer=read}
   }))
   const zipDownload=page.waitForEvent('download')
   await zipButton.tap()
   const zipped=await zipDownload
   assert.equal(zipped.suggestedFilename(),'IDEASTAGE.zip')
   const contents=unzipSync(await readFile(await zipped.path()))
   assert.deepEqual(Object.keys(contents),['test.3dm'])
   assert(noisy.equals(contents['test.3dm']))
   console.log('PASS stale ZIP ignored, fresh ZIP contains only the exact original 3DM')
   await page.unroute(url)
   console.log('PASS S02 encrypted fallback, no host URL helper, exact Rhino original, invalid ticket rejected',noisy.length)
 }finally{globalThis.fetch=realFetch}
 assert.equal(fallback.result.structuredContent.relayCode,'S02')
 assert(!JSON.stringify(fallback.result).includes('signed-test'))
 await expectCode({...fallback.result,_meta:{}},'S02')
 assert(await intro.locator('#retry').isVisible())
 await expectCode(direct(Buffer.from('3D Geometry File Format invalid')),'M01')
 console.log('PASS signed-byte mismatch, invalid input, relay capacity and unreadable archive diagnostics')
 // Old cards can have an expired relay even though the host still has a
 // usable private result or can refresh the original file reference.
 {
   const endpoint='https://corearc.kr/api/ideastage-mcp'
   const data={fileId:'file_test',fileName:'test.3dm'}
   const envelope={structuredContent:data,_meta:shown._meta}
   for(const key of ['mcp_tool_result','call_tool_result']){
     const host={toolResponseMetadata:{[key]:envelope}}
     assert.equal(widgetResult(host,'file_test').meta,shown._meta)
     assert(!widgetResult(host,'unrelated').meta)
   }
   let relayCalls=0
   await page.route(endpoint,async route=>{
     const request=route.request().postData()
     if(request==='keep:'+JSON.stringify(['file_test','https://files.openai.com/migrate']))return route.fulfill({headers,status:204})
     if(request==='a1.'+await capability('file_test','https://files.openai.com/migrate'))return route.fulfill({headers,status:200,body:bytes})
     if(request.startsWith('keep:'))return route.fulfill({headers,status:410})
     relayCalls++
     return route.fulfill({headers,status:route.request().postData()==='expired-origin'?403:410})
   })
   await page.route('https://files.openai.com/expired',route=>route.fulfill({headers,status:403}))
   await idOnly()
   await intro.locator('#status').evaluate(()=>{
     window.openai={toolInput:{file:{file_id:'file_test',download_url:'https://files.openai.com/expired'}},
       setWidgetState:s=>{parent.cardState=s;window.openai.widgetState=s}}
   })
   await signedInput()
   await intro.locator('#orbit').waitFor()
   await page.waitForFunction(()=>window.cardState?.privateContent?.archive?.secret)
   assert(!JSON.stringify(await page.evaluate(()=>window.cardState)).match(/file_test|https:|3dm|imageIds/))
   await page.waitForFunction(async()=>{
     const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lookup:card:'+window.cardState.privateContent.archive.secret))
     const key=Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('')
     const db=await new Promise(resolve=>{const op=indexedDB.open('ideastage-archives');op.onsuccess=()=>resolve(op.result)})
     const req=db.transaction('encrypted').objectStore('encrypted').get(key)
     db.close()
     return new Promise(resolve=>{req.onsuccess=()=>resolve(!!req.result)})
   })
   await idOnly()
   await intro.locator('#status').evaluate(()=>{
     window.openai={widgetState:parent.cardState,setWidgetState(){},toolInput:{file:{file_id:'file_test',download_url:'https://files.openai.com/expired'}}}
     window.dispatchEvent(new Event('openai:set_globals'))
   })
   await intro.locator('#orbit').waitFor({timeout:9500})
   const recovered=page.waitForEvent('download')
   await intro.locator('#cad').tap()
   await intro.locator('#saveFile').tap()
   assert(bytes.equals(await readFile(await (await recovered).path())))
   console.log('PASS fresh MCP input beats stale host URL and ticketless card recovers encrypted original')
   const migrationInput=()=>page.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({
     jsonrpc:'2.0',method:'ui/notifications/tool-input',params:{arguments:{file:{
       file_id:'file_test',file_name:'test.3dm',download_url:'https://files.openai.com/migrate'
     }}}
   },'*'))
   await page.route('https://files.openai.com/migrate',route=>route.fulfill({headers,body:bytes}))
   await idOnly()
   await intro.locator('#status').evaluate(()=>{
     window.openai={setWidgetState(s){this.widgetState=s;parent.migrated=s}}
   })
   await migrationInput()
   await intro.locator('#orbit').waitFor()
   await page.waitForFunction(()=>window.migrated?.privateContent?.durable?.ticket)
   await page.route('https://files.openai.com/migrate',route=>route.fulfill({headers,status:403}))
   await idOnly()
   await migrationInput()
   await intro.locator('#orbit').waitFor({timeout:12000})
   assert(!await page.evaluate(()=>window.sent))
   console.log('PASS old input restored from remote after expiry without private metadata or device key')
   const oldCard=relayTicket=>({structuredContent:data,_meta:{relayTicket}})
   await expectCode(oldCard('expired-origin'),'T04')
   assert(await intro.locator('#retry').isHidden()&&await intro.locator('#askOriginal').isVisible())
   await intro.locator('#status').evaluate(()=>{
     window.openai={getFileDownloadUrl:async({fileId})=>({downloadUrl:fileId==='file_test'?'https://files.openai.com/model':''})}
     window.dispatchEvent(new Event('openai:set_globals'))
   })
   await intro.locator('#orbit').waitFor()
   await expectCode(oldCard('expired-ticket'),'T11')
   assert(await intro.locator('#retry').isHidden()&&await intro.locator('#askOriginal').isVisible())
   await intro.locator('main').screenshot({path:'dist/recover-expired.png'})
   await intro.locator('#status').evaluate((_,envelope)=>{
     window.openai={toolResponseMetadata:{status:'complete',mcp_tool_result:envelope}}
     window.dispatchEvent(new Event('openai:set_globals'))
   },envelope)
   await intro.locator('#orbit').waitFor()
   const restored=page.waitForEvent('download')
   await intro.locator('#cad').click()
   await intro.locator('#saveFile').click()
   assert(bytes.equals(await readFile(await (await restored).path())))
   assert(await page.evaluate(()=>!window.sent))
   console.log('PASS T04 late URL refresh and T11 nested original without sending a message')
   await idOnly()
   await signedInput()
   await intro.locator('#orbit').waitFor()
   const late=oldCard('late-retention')
   const count=relayCalls
   await intro.locator('#orbit').evaluate((_,result)=>{
     window.openai={toolResponseMetadata:{call_tool_result:result}}
     window.dispatchEvent(new Event('openai:set_globals'))
   },late)
   await page.waitForFunction(async()=>{
     const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lookup:late-retention'))
     const key=Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('')
     const db=await new Promise(resolve=>{const op=indexedDB.open('ideastage-archives');op.onsuccess=()=>resolve(op.result)})
     const req=db.transaction('encrypted').objectStore('encrypted').get(key)
     db.close()
     return new Promise(resolve=>{req.onsuccess=()=>resolve(!!req.result)})
   })
   await page.setContent('<iframe width="460" height="440"></iframe>')
   await mountWidget(late)
   await intro.locator('#orbit').waitFor()
   assert.equal(relayCalls,count)
   const cached=page.waitForEvent('download')
   await intro.locator('#cad').click()
   await intro.locator('#saveFile').click()
   assert(bytes.equals(await readFile(await (await cached).path())))
   await page.unroute(endpoint)
   console.log('PASS late matching private ticket preserves the validated original across card reloads')
 }
 await page.setContent('<iframe width="460" height="440"></iframe>')
 await mountWidget(result,true)
 const frame=page.frameLocator('iframe')
 await frame.locator('#expand').waitFor({timeout:3500}).catch(async()=>{throw Error((await frame.locator('#instruction').innerText())+errors.join())})
 const expand=frame.getByRole('button',{name:'확대',exact:true})
 const share=frame.getByRole('button',{name:'3DM 공유'})
 for(const id of ['orbit','draw','materials','home','expand','cad']){
   const control=frame.locator('#'+id)
   assert((await control.getAttribute('aria-label'))&&await control.locator('svg').isVisible())
   assert.equal(await control.innerText(),'')
   const box=await control.boundingBox()
   assert.equal(box.width,44)
   assert.equal(box.height,44)
 }
 const topButton=await expand.boundingBox(),shareButton=await share.boundingBox()
 assert(topButton.x===shareButton.x&&shareButton.y>=topButton.y+topButton.height+12)
 await frame.locator('main').screenshot({path:'dist/icons-inline.png'})
 await expand.tap()
 assert(await frame.locator('#policy').isHidden())
 await frame.locator('body.full').waitFor()
 assert(await frame.locator('#expand').isHidden())
 assert.equal(await frame.locator('aside button:visible').count(),2)
 assert(await share.isVisible())
 await page.setViewportSize({width:1194,height:834})
 await page.locator('iframe').evaluate(f=>{f.width=1194;f.height=834;f.style='border:0;position:fixed;inset:0'})
 await frame.locator('main').screenshot({path:'dist/icons-full.png'})
 assert((await share.boundingBox()).y>=86)
 await page.locator('iframe').evaluate(f=>{f.width=460;f.height=440;f.style=''})
 await page.setViewportSize({width:580,height:720})
 await page.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({
   jsonrpc:'2.0',method:'ui/notifications/host-context-changed',params:{displayMode:'inline'}
 },'*'))
 await expand.waitFor()
 await expand.tap()
 await frame.locator('body.full').waitFor()
 console.log('PASS icon targets, separate share, fullscreen return via host and re-expansion')
 await frame.locator('#captureView').evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async ([item])=>{
     const blob=await item.getType('image/png')
     window.cleanView=blob.size>1000&&blob.type==='image/png'
   }}})
 })
 await frame.getByRole('button',{name:'뷰 캡처'}).tap()
 await frame.locator('body.inline').waitFor()
 assert(await frame.locator('#scene').evaluate(()=>window.cleanView))
 assert(!await page.evaluate(()=>window.sent||window.contextLength))
 await expand.tap()
 await frame.locator('body.full').waitFor()
 console.log('PASS clipboard view in fullscreen before sketch, inline return, no chat submission')
 await frame.locator('#draw').click()
 for(const selector of ['nav','#pens','aside']){
   const box=await frame.locator(selector).boundingBox()
   if(selector==='#pens')await beside(frame.locator('#draw'),frame.locator('#pens'))
   else assert(box.y>=48&&box.y+box.height<320,JSON.stringify(box))
 }
 assert(await frame.locator('#ink').evaluate(c=>!c.dispatchEvent(new Event('touchmove',{cancelable:true,bubbles:true}))))
 assert.equal(await frame.locator('#memo,#feedback,#original,#pilot').count(),0)
 await frame.locator('#penSettings').waitFor({state:'hidden'})
 await frame.locator('#penToggle').tap()
 await frame.locator('#width').waitFor()
 await frame.locator('#ink').tap({position:{x:260,y:260}})
 await frame.locator('#penSettings').waitFor({state:'hidden'})
 await frame.locator('main').screenshot({path:'dist/sketch-controls.png'})
 assert.equal(await frame.locator('#send,#thumb,#attachment,#remove').count(),0)
 assert.equal(await frame.locator('#copySketch').innerText(),'복사')
 await frame.locator('#scene').evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async ([item])=>{
     const blob=await item.getType('image/png')
     const bitmap=await createImageBitmap(blob)
     const canvas=document.createElement('canvas')
     canvas.width=bitmap.width;canvas.height=bitmap.height
     const ctx=canvas.getContext('2d')
     ctx.drawImage(bitmap,0,0)
     const d=canvas.width/document.querySelector('#ink').clientWidth
     const [r,g,b,a]=ctx.getImageData(260*d,260*d,1,1).data
     window.pngCopied=blob.type==='image/png'&&blob.size>1000&&a>0&&r>g&&r>b&&ctx.getImageData(0,0,1,1).data[3]>0
   }}})
 })
 await frame.locator('#copySketch').tap()
 await frame.locator('body.inline').waitFor()
 assert(await frame.locator('#scene').evaluate(()=>window.pngCopied))
 assert(await frame.locator('#draw.hasInk svg').isVisible())
 assert.match(await frame.locator('#hint').innerText(),/복사 완료/)
 assert(!await page.evaluate(()=>window.sent||window.staged?.imageIds?.length||window.contextLength))
 assert.equal(pilotCalls.length,0)
 console.log('PASS one tap copies composited PNG with ink and returns inline, no automatic chat attachment')
 await frame.locator('#scene').evaluate(()=>{
   Object.defineProperty(navigator,'canShare',{value:()=>true})
   Object.defineProperty(navigator,'platform',{value:'iPad'})
   window.openai.openExternal=()=>{window.externalOpened=true}
   Object.defineProperty(navigator,'share',{value:async payload=>{
     if(window.denied)throw new DOMException('blocked','NotAllowedError')
     const {files}=payload
     window.shareShape=[Object.keys(payload),files.length,files[0] instanceof File,files[0].name]
     window.sharedOriginal=await files[0].arrayBuffer()
   }})
 })
 await frame.locator('#cad').tap()
 await page.waitForFunction(()=>document.querySelector('iframe').contentWindow.sharedOriginal)
 assert.deepEqual(await frame.locator('#scene').evaluate(()=>window.shareShape),[['files'],1,true,'test.3dm'])
 assert(await frame.locator('#scene').evaluate(()=>!window.externalOpened&&!parent.openedLink))
 assert(bytes.equals(Buffer.from(await frame.locator('#scene').evaluate(()=>Array.from(new Uint8Array(window.sharedOriginal))))))
 console.log('PASS iPad share sends one 3DM File without URL, text, external browser or host message')
 await frame.locator('#cad').evaluate(()=>window.denied=true)
 await frame.locator('#cad').tap()
 await frame.locator('#exportSheet[open]').waitFor()
 assert(await frame.locator('#saveFile').isVisible())
 assert(await frame.locator('#scene').evaluate(()=>!window.externalOpened&&!parent.openedLink))
 const shareEndpoint='https://*.supabase.co/functions/v1/ideastage-share'
 let linkRequests=0
 const mockToken='490000.'+'a'.repeat(64),owner='490000.'+'b'.repeat(64)
 await page.route(shareEndpoint,route=>{
   linkRequests++
   if(route.request().postDataBuffer().equals(bytes))
     return route.fulfill({headers,json:{token:mockToken,owner,expires:Date.now()+7*86400000}})
   assert.deepEqual(route.request().postDataJSON(),{action:'revoke',token:owner})
   return route.fulfill({headers,status:204})
 })
 assert(await frame.locator('#makeLink').isVisible())
 await frame.locator('#makeLink').tap()
 await frame.locator('#fileUrl').waitFor()
 const link='https://corearc.kr/ideastage/share#'+mockToken
 assert.equal(await frame.locator('#fileUrl').inputValue(),link)
 await frame.locator('#scene').evaluate(()=>navigator.clipboard.writeText=async value=>{window.linkCopied=value})
 await frame.locator('#copyLink').tap()
 assert.equal(await frame.locator('#scene').evaluate(()=>window.linkCopied),link)
 await frame.locator('#scene').evaluate(()=>navigator.clipboard.writeText=async()=>{throw Error('denied')})
 await frame.locator('#copyLink').tap()
 await frame.getByText(/주소를 길게/).waitFor()
 await frame.locator('#closeExport').tap()
 await frame.locator('#cad').tap()
 await frame.locator('#revokeLink').tap()
 await frame.getByText(/공유 링크를 해제/).waitFor()
 assert.equal(linkRequests,2)
 await frame.locator('#closeExport').tap()
 await page.unroute(shareEndpoint)
 console.log('PASS confirmed file upload, link copy, manual fallback, reopening and owner-only revocation')
 console.log('PASS rejected iPad sharing offers file save without browser navigation')
 await frame.locator('#draw').click()
 await frame.locator('#ink').tap({position:{x:200,y:220}})
 await frame.locator('#scene').evaluate(()=>navigator.clipboard.write=async()=>{throw new DOMException('blocked','NotAllowedError')})
 await frame.locator('#copySketch').tap()
 await frame.locator('#copySheet[open]').waitFor()
 assert(await frame.locator('#copyImage').evaluate(async img=>{await img.decode();return img.naturalWidth>0}))
 await frame.locator('#closeCopy').tap()
 assert(await frame.locator('#ink.on').isVisible())
 await frame.locator('#orbit').tap()
 await frame.locator('#captureView').tap()
 await frame.locator('#copySheet[open]').waitFor()
 assert.equal(await frame.locator('#copyImage').getAttribute('alt'),'현재 3D 뷰')
 await frame.locator('#closeCopy').tap()
 assert(!await page.evaluate(()=>window.sent||window.staged?.imageIds?.length||window.contextLength))
 console.log('PASS denied clipboard permission keeps sketch and shows manual image copy')
 assert.equal(pilotCalls.length,0)
 // Closing is permanent for this storage. Simulate a separate first-time participant.
 await frame.locator('#scene').evaluate(()=>localStorage.removeItem('ideastage:pilot-1-intro'))
 await page.setContent('<iframe width="460" height="440"></iframe>')
 await mountWidget(result,true)
 await frame.locator('#policy[open]').waitFor()
 await frame.locator('#consent').tap()
 await frame.locator('#policy').waitFor({state:'hidden'})
 await frame.locator('#orbit').tap()
 await frame.getByText('Study · Pending').waitFor()
 assert.deepEqual(pilotCalls.map(x=>x.action),['enable'])
 offline=false
 await page.setContent('<iframe width="460" height="440"></iframe>')
 await mountWidget(result,true)
 await frame.locator('#orbit').tap()
 await frame.getByText('Study settings',{exact:true}).waitFor()
 assert(await frame.locator('#policy').isHidden())
 assert.equal(pilotCalls[0].key,pilotCalls[1].key)
 pilotCalls.shift()
 const originalConsent=await page.evaluate(()=>localStorage.getItem('ideastage:pilot-1'))
 await page.evaluate(()=>localStorage.removeItem('ideastage:pilot-1-intro'))
 await page.setContent('<iframe width="460" height="440"></iframe>')
 await mountWidget(result,true)
 await frame.locator('#orbit').tap()
 await frame.locator('#studySettings').waitFor()
 assert(await frame.locator('#policy').isHidden())
 assert.equal(await page.evaluate(()=>localStorage.getItem('ideastage:pilot-1')),originalConsent)
 console.log('PASS immediate ACCEPT while offline, retry with same key, existing consent and deadline preserved')
 await frame.locator('#draw').click()
 await frame.locator('#ink').tap({position:{x:250,y:245}})
 assert(await frame.locator('#studySettings').isHidden())
 assert.deepEqual(pilotCalls.map(x=>x.action),['enable'])
 await frame.locator('#orbit').tap()
 assert.deepEqual(pilotCalls.map(x=>x.action),['enable'])
 await frame.locator('#studySettings').tap()
 await frame.locator('#shareLines').tap()
 await frame.getByText(/Sketch lines shared/).waitFor()
 assert.deepEqual(pilotCalls.map(x=>x.action),['enable','submit'])
 assert(!('memo' in pilotCalls[1]))
 assert(pilotCalls[1].ink.startsWith('iVBOR'))
 assert(await frame.locator('#ink').evaluate(async (c,ink)=>{
   const img=new Image();img.src='data:image/png;base64,'+ink;await img.decode()
   const out=document.createElement('canvas'),ctx=out.getContext('2d')
   ctx.drawImage(img,0,0)
   return ctx.getImageData(0,0,1,1).data[3]===0
 },pilotCalls[1].ink))
 await frame.locator('#shareLines').click()
 await frame.getByText('Sample removed.').waitFor()
 await frame.locator('#consent').click()
 await frame.locator('#policy').waitFor({state:'hidden'})
 assert(await frame.locator('#studySettings').isHidden())
 assert.deepEqual(pilotCalls.map(x=>x.action),['enable','submit','remove','withdraw'])
 console.log('PASS opt-in only, no model pixels or note, removal and withdrawal')
 await frame.locator('#materials').click()
 await frame.locator('#scene').tap({position:{x:230,y:220}})
 const original=page.waitForEvent('download')
 await frame.locator('#cad').click()
 await frame.locator('#saveFile').click()
 assert(bytes.equals(await readFile(await (await original).path())))
 async function exported(){
   const event=page.waitForEvent('download')
   await frame.locator('#cad').click()
   await frame.locator('#saveFile').click()
   const file=await event
   assert.match(file.suggestedFilename(),/\.3dm$/)
   const doc=rhino.File3dm.fromByteArray(await readFile(await file.path()))
   assert.equal(doc.archiveVersion,80)
   return doc
 }
 await frame.locator('#part').selectOption('0')
 await frame.locator('#finish').selectOption('rubber')
 assert.match(await frame.locator('#kind').textContent(),/NURBS/)
 const native=await exported()
 assert(native.objects().get(0).geometry() instanceof rhino.NurbsSurface)
 assert.equal(native.objects().count,6)
 const matAt=(d,i)=>d.materials().get(d.objects().get(i).attributes().materialIndex)
 assert.equal(matAt(native,0).name,'고무')
 assert.equal(matAt(native,1).name,'유리')
 native.delete()
 await frame.locator('#scene').evaluate(()=>{
   Object.defineProperty(navigator,'canShare',{value:()=>true})
   Object.defineProperty(navigator,'share',{value:async({files})=>{
     if(window.sharedName)throw new DOMException('cancel','AbortError')
     window.sharedName=files[0].name
     window.sharedSize=files[0].size
   }})
 })
 await frame.locator('#cad').click()
 assert(await frame.locator('#cad').evaluate(()=>window.sharedName.endsWith('.3dm')&&window.sharedSize>0))
 await frame.locator('#cad').click()
 await frame.getByText('공유를 취소했습니다').waitFor()
 console.log('PASS cancelled share is not reported as saved')
 const originalFetch=globalThis.fetch
 const proxy={setHeader(){},status(){return this},json(obj){this.result=obj.result}}
 try{
   let attempts=0
   globalThis.fetch=async()=>{
     attempts++
     if(attempts===1)return new Response(null,{status:404})
     if(attempts===2)return new Response(null,{status:302,headers:{location:'https://cdn.oaiusercontent.com/fixture'}})
     return new Response(bytes)
   }
   await handler({method:'POST',headers:{'content-type':'application/json'},body:{jsonrpc:'2.0',id:8,method:'tools/call',params:{name:'review_file',arguments:{file:{file_id:'f',file_name:'x.3dm',download_url:'https://files.openai.com/test'}}}}},proxy)
 }finally{globalThis.fetch=originalFetch}
 assert(bytes.equals(Buffer.from(proxy.result._meta.fileBytes,'base64')))
 if(process.env.IDEASTAGE_LARGE==='1'){
   // Real Rhino archive exceeding the former limit; synthetic document strings, unchanged surfaces.
   const doc=rhino.File3dm.fromByteArray(bytes)
   for(let i=0;i<65;i++)doc.strings().set('sample'+i,'a'.repeat(512*1024))
   const large=Buffer.from(doc.toByteArray())
   doc.delete()
   assert(large.length>64*1024*1024)
   let packed
   try{
     globalThis.fetch=async()=>new Response(large,{headers:{'content-length':String(large.length)}})
     await handler({method:'POST',headers:{'content-type':'application/json'},body:{jsonrpc:'2.0',id:9,method:'tools/call',params:{name:'review_file',arguments:{file:{file_id:'large',file_name:'test.3dm',download_url:'https://files.openai.com/test'}}}}},{...proxy,json(obj){packed=obj.result}})
   }finally{globalThis.fetch=originalFetch}
   assert.equal(packed._meta.encoding,'gzip')
   assert.equal(packed._meta.byteLength,large.length)
   assert.equal(packed._meta.sha256,createHash('sha256').update(large).digest('hex'))
   await page.setContent('<iframe width="460" height="440"></iframe>')
   await mountWidget(packed)
   await frame.locator('#orbit').waitFor({timeout:60000})
   assert(await frame.locator('#loadBar').isHidden())
   const event=page.waitForEvent('download',{timeout:30000})
   await frame.locator('#cad').click()
   await frame.locator('#saveFile').click()
   assert(large.equals(await readFile(await (await event).path())))
   console.log('PASS compressed original over 64 MiB, native render and identical round trip',large.length)
 }
 for(const res of [proxy.result,shown]){
   await page.setContent('<iframe width="460" height="440"></iframe>')
   await mountWidget(res)
   await frame.locator('#expand').waitFor()
   assert(!await frame.locator('#setup').isVisible())
   assert(await frame.locator('#cad').isVisible())
   assert.equal(await frame.locator('#original').count(),0)
   await frame.locator('#expand').click()
   await frame.locator('body.full').waitFor()
   await frame.locator('#draw').click()
   await frame.locator('#ink').tap({position:{x:210,y:220}})
   assert(await frame.locator('#undo').isEnabled())
 }
 console.log('PASS automatic inline 3DM file and verified bytes, no picker or host file API, fullscreen ink')
 await frame.locator('#orbit').tap()
 assert(!await page.evaluate(()=>window.sent||window.contextLength||window.staged?.imageIds?.length))
 console.log('PASS camera leaves sketch local without sending')
 const pair=Buffer.from(archive(rhino,[{shape:'box',center:[-1,0,0],size:[1.6,2,2],material:'wood'},{shape:'sphere',center:[1,0,0],size:[1.6,2,2],material:'glass'}]))
 const shoe=direct(pair)
 await page.setContent('<iframe width="460" height="440"></iframe>')
 await mountWidget({structuredContent:shoe.structuredContent})
 await frame.locator('#status').waitFor()
 await page.evaluate(res=>document.querySelector('iframe').contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:res},'*'),shoe)
 await frame.locator('#materials').click()
 assert.equal(await frame.locator('#part option').count(),2)
 assert.equal(await frame.locator('#tint').inputValue(),'#c18a56')
 const highlighted=()=>page.screenshot({clip:{x:106,y:166,width:134,height:103}})
 const firstHighlight=await highlighted()
 await frame.locator('#part').selectOption('1')
 assert.equal(await frame.locator('#tint').inputValue(),'#89cce1')
 assert(!firstHighlight.equals(await highlighted()),'selection highlight must follow the selected part')
 await frame.locator('#finish').selectOption('leather')
 await frame.locator('#tint').fill('#22cc55')
 await frame.locator('#surfaceControls summary').click()
 for(const [id,value] of [['transparency',32],['gloss',78],['grain',60]]){
   await frame.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value)
   assert.equal(await frame.locator('#'+id+' + span').innerText(),value+'%')
 }
 await page.screenshot({path:'dist/surface-ui.png'})
 const edited=await exported()
 assert.match(await frame.locator('#progress').innerText(),/다운로드 요청/)
 assert.match(await frame.locator('#detail').innerText(),/\.3dm/)
 await frame.locator('#dismiss').click()
 const pbr=matAt(edited,1).physicallyBased()
 assert(pbr.supported&&Math.abs(pbr.opacity-.68)<.01&&Math.abs(pbr.roughness-.22)<.01)
 pbr.delete()
 assert.equal(edited.objects().count,2)
 assert.equal(matAt(edited,0).name,'목재')
 assert.equal(matAt(edited,1).diffuseColor.g,204)
 assert.equal(matAt(edited,1).name,'가죽')
 const beforeDoc=rhino.File3dm.fromByteArray(pair)
 for(let i=0;i<2;i++){
   const before=beforeDoc.objects().get(i).geometry(),after=edited.objects().get(i).geometry()
   assert(after instanceof rhino.NurbsSurface)
   for(const u of [.1,.5,.9])assert.deepEqual(before.pointAt(u,.3),after.pointAt(u,.3))
 }
 beforeDoc.delete();edited.delete()
 console.log('PASS native NURBS and material-only changes after round trip')
 await frame.locator('#orbit').click()
 const scene=frame.locator('#scene')
 const clip=await scene.boundingBox()
 const capture=()=>page.screenshot({clip:{x:clip.x+100,y:clip.y+115,width:260,height:174}})
 const cdp=await page.context().newCDPSession(page)
 for(const kind of ['touch','pen','mouse','touch']){
   const before=await capture()
   if(kind==='touch'){
     for(const [type,x] of [['touchStart',190],['touchMove',240],['touchMove',310],['touchEnd',0]])
       await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:214}]:[]})
   }else{
     const button=kind==='pen'?'left':'right'
     for(const [type,x] of [['mousePressed',190],['mouseMoved',260],['mouseMoved',310],['mouseReleased',310]])
       await cdp.send('Input.dispatchMouseEvent',{type,x,y:214,pointerType:kind,button,buttons:type==='mouseReleased'?0:kind==='pen'?1:2,clickCount:1})
   }
   await page.waitForTimeout(100)
   assert(!before.equals(await capture()),kind+' rotation did not change visible geometry')
 }
 console.log('PASS repeated touch, pen and right mouse orbit')
 for(const mixed of [false,true]){
   const doc=mixed?rhino.File3dm.fromByteArray(pair):new rhino.File3dm()
   const mesh=new rhino.Mesh(),attr=new rhino.ObjectAttributes()
   mesh.vertices().add(0,0,0);mesh.vertices().add(1,0,0);mesh.vertices().add(1,1,0)
   mesh.faces().addTriFace(0,1,2)
   attr.visible=!mixed
   doc.objects().add(mesh,attr)
   const rejected=direct(Buffer.from(doc.toByteArray()))
   await page.setContent('<iframe width="460" height="440"></iframe>')
   await mountWidget(rejected)
   await frame.getByText(/메시 객체가 포함/).waitFor()
   assert.match(await frame.locator('#status').innerText(),/\[M02\]/)
   assert(await frame.locator('#cad').isHidden())
   assert.equal(await frame.locator('#original').count(),0)
   mesh.delete();attr.delete();doc.delete()
 }
 await page.setContent('<iframe width="460" height="440"></iframe>')
 await mountWidget({structuredContent:{preview:true},_meta:{obj:'v 0 0 0\\nf 1 2 3'}})
 await frame.getByText(/이전 미리보기에는/).waitFor()
 assert(await frame.locator('#cad').isHidden())
 console.log('PASS reject mesh-only, hidden mixed mesh and legacy OBJ preview')
 const exportUrl=url.replace('/view#','/view?download=3dm#')+'!'+encodeURIComponent('{"0":"wood"}')
 const release=JSON.parse(await readFile('dist/ideastage/view-release.json','utf8'))
 let version=release.version
 await page.clock.install()
 await page.route('https://corearc.kr/**',route=>{
   const path=new URL(route.request().url()).pathname
   if(path.startsWith('/ideastage/cad/'))return route.fulfill({path:'../public/cad/'+path.split('/').pop(),contentType:path.endsWith('wasm')?'application/wasm':'text/javascript'})
   if(path.endsWith('release.json'))return route.fulfill({json:{version}})
   if(path.endsWith('/view'))return route.fulfill({contentType:'text/html',body:html.replaceAll(release.version,version)})
   return route.fulfill({status:404})
 })
 await page.goto(url)
 await page.waitForSelector('#draw')
 const hash=new URL(page.url()).hash
 await page.locator('#draw').click()
 await page.touchscreen.tap(210,250)
 await page.locator('#orbit').click()
 version='0123456789ab'
 await page.clock.fastForward(100000)
 assert(!page.url().includes('release='))
 await page.click('#draw')
 await page.locator('#undo').click()
 await page.locator('#orbit').click()
 await page.clock.fastForward(100000)
 await page.waitForURL(/release=0123456789ab/)
 assert.equal(new URL(page.url()).hash,hash)
 await page.waitForSelector('#draw')
 assert.equal(await page.locator('meta[name=build]').getAttribute('content'),version)
 const file=page.waitForEvent('download')
 await page.goto(exportUrl)
 const saved=await file
 assert(saved.suggestedFilename().endsWith('.3dm'))
 const doc=rhino.File3dm.fromByteArray(await readFile(await saved.path()))
 assert.equal(doc.archiveVersion,80)
 assert(Array.from({length:doc.materials().count},(_,i)=>doc.materials().get(i).name).includes('목재'))
 assert(doc.objects().get(0).geometry() instanceof rhino.NurbsSurface)
 doc.delete()
 const fixtures=[
   ['3dm',await readFile('../public/samples/F01-box/model.3dm')],
   ['obj',Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n')],
   ['stl',Buffer.from('solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid test')]
 ]
 for(const [ext,buffer] of fixtures){
   await page.goto('https://corearc.kr/ideastage/view?release='+version+'&fixture='+ext)
   await page.setInputFiles('#file',{name:'original.'+ext,mimeType:'application/octet-stream',buffer})
   if(ext!=='3dm'){
     await page.getByText(/\[M01\]/).waitFor()
     assert(await page.locator('#cad').isHidden())
     continue
   }
   await page.waitForSelector('#draw',{timeout:3500}).catch(async()=>{throw Error(ext+await page.innerText('#instruction'))})
   const out=page.waitForEvent('download')
   await page.click('#cad')
   await page.click('#saveFile')
   assert(buffer.equals(await readFile(await (await out).path())))
 }
 console.log('PASS review-only file tool, byte-preserving original downloads for NURBS and Brep; reject OBJ and STL')
 console.log('PASS NURBS 6 types, material, 3DM, expanded controls, touch capture, color, width and eraser')
 console.log('PASS setup, touch, automatic update and draft protection')
 assert.deepEqual(errors,[])
 console.log('PASS model round trip, invalid inputs, viewer, ink restore, export, undo and simulated MCP host')
}finally{await browser.close()}
