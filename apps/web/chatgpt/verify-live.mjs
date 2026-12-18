import {createHash} from 'node:crypto'
import {capability} from '../../../supabase/functions/ideastage-archive/store.mjs'
import {chromium} from 'playwright'
import initRhino from 'rhino3dm'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {example} from './example.mjs'
import {archive} from './archive.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const root='https://corearc.kr'
const files=['view-release.json','viewer-runtime.js','view','share','view.webmanifest','ideastage.zip','ideastage-links.zip']
for(const file of files){
  const response=await fetch(root+'/ideastage/'+file+'?release='+JSON.parse(await readFile('dist/ideastage/view-release.json','utf8')).version,{redirect:'error'})
  console.log(file,response.status,response.headers.get('content-type'))
  assert(response.ok)
  const expected=await readFile('dist/ideastage/'+(['view','share'].includes(file)?file+'.html':file))
  const actual=Buffer.from(await response.arrayBuffer())
  if(file==='view-release.json')console.log(actual.toString().slice(0,45),response.headers.get('x-vercel-cache'))
  if(['viewer-runtime.js','view-release.json'].includes(file))assert.equal(response.headers.get('access-control-allow-origin'),'*')
  assert(expected.equals(actual),file+' release mismatch')
}
const call=async(method,params={})=>{
  const response=await fetch(root+'/api/ideastage-mcp',{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
  console.log(method,response.status)
  assert(response.ok)
  const result=(await response.json()).result
  assert(result)
  return result
}
const {serverInfo}=await call('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'check',version:'1.0'}})
const manifest=JSON.parse(await readFile('plugin/.codex-plugin/plugin.json','utf8'))
const {tools}=await call('tools/list')
const probe=await fetch(root+'/api/ideastage-mcp',{method:'POST',headers:{'Content-Type':'text/plain'},
  body:'a1.'+await capability('probe','v1')})
assert.equal(probe.status,200)
assert.equal(await probe.text(),'3D Geometry File Format | IDEASTAGE storage probe only')
console.log('PASS deployed server reads the pre-deployment encrypted diagnostic object')

console.log('Live MCP server',serverInfo.name,serverInfo.version,tools.map(t=>t.name))
assert.equal(serverInfo.name,'IDEASTAGE')
assert.equal(serverInfo.version,manifest.version)
const icon=serverInfo.icons.find(icon=>icon.mimeType==='image/png')
assert.equal(new URL(icon.src).origin,root)
const logo=await fetch(icon.src,{redirect:'error'})
assert(logo.ok&&logo.headers.get('content-type')?.startsWith('image/png'))
const png=Buffer.from(await logo.arrayBuffer())
for(const key of ['logo','composerIcon']){
  assert(png.equals(await readFile('plugin/'+manifest.interface[key])),key+' differs from live MCP icon')
}
console.log('PASS live MCP logo matches both plugin icons')
const badTicket=await fetch(root+'/api/ideastage-mcp',{method:'POST',redirect:'error',
  headers:{'Content-Type':'text/plain;charset=UTF-8',Origin:'https://widget.test'},body:'invalid'})
assert.equal(badTicket.status,410)
assert.equal(badTicket.headers.get('access-control-allow-origin'),'*')
assert.match(badTicket.headers.get('cache-control'),/no-store/)
console.log('PASS cross-origin relay rejects invalid tickets and disables caching')
assert.deepEqual(tools.map(t=>t.name).sort(),['review_3dm_bytes','review_file'])
const tool=tools.find(t=>t.name==='review_file')
const uri=tool._meta.ui.resourceUri
const release=JSON.parse(await readFile('dist/ideastage/view-release.json','utf8'))
assert.equal(uri,`ui://ideastage/model-${release.version}.html`)
const resource=(await call('resources/read',{uri})).contents[0]
assert.deepEqual(resource._meta.ui.permissions.clipboardWrite,{})
const html=resource.text
assert.equal(html,await readFile('dist/ideastage/view.html','utf8'))
const oldUri='ui://ideastage/model-2a0e615d28f9.html'
assert.equal((await call('resources/read',{uri:oldUri})).contents[0].text,html)
assert(tools.every(t=>t._meta.ui.resourceUri===uri&&t._meta['openai/outputTemplate']===uri))
console.log('PASS current and previous widget URI return the same patched viewer')
assert.equal(tool.name,'review_file')
assert.equal(resource._meta.ui.domain,root)
assert.equal(tool.annotations.readOnlyHint,false)
assert.equal(tools.find(t=>t.name==='review_3dm_bytes').annotations.readOnlyHint,true)
assert(html.includes('IDEASTAGE Usage Study'))
assert.deepEqual(Object.keys(tool.inputSchema.properties).sort(),['file'])
assert((await call('tools/call',{name:tool.name,arguments:{}})).isError)
assert((await call('tools/call',{name:'review_preview',arguments:{obj:'v 0 0 0'}})).isError)
const wasm=await fetch(root+'/ideastage/cad/rhino3dm.wasm')
assert.equal(wasm.headers.get('access-control-allow-origin'),'*')
const rhino=await initRhino()
const buffer=Buffer.from(archive(rhino,example.parts))
const args={base64:buffer.toString('base64'),sha256:createHash('sha256').update(buffer).digest('hex')}
const inline=await call('tools/call',{name:'review_3dm_bytes',arguments:args})
assert(inline._meta.fileBytes===args.base64)
assert.deepEqual(inline.content,[])
assert.match(tool.description,/encrypted copy.*no automatic expiration/)
assert((await call('tools/call',{name:'review_3dm_bytes',arguments:{...args,sha256:'0'.repeat(64)}})).isError)
const input={name:'test.3dm',mimeType:'application/octet-stream',buffer}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:512,height:768},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(10000)
  await page.route('https://widget.test/',route=>route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><iframe style="width:480px;height:620px"></iframe>'}))
  await page.goto('https://widget.test/')
  await page.evaluate(({inline,html})=>{
    const frame=document.querySelector('iframe')
    window.onmessage=({data})=>{
      const send=payload=>frame.contentWindow.postMessage({jsonrpc:'2.0',...payload},'*')
      if(data.method==='ui/initialize'){
        window.widgetInfo=data.params.appInfo
        send({id:1,result:{hostContext:{displayMode:'inline'}}})
      }
      if(data.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',params:inline})
      if(data.method==='ui/message')window.sent=true
      if(data.method==='ui/open-link')window.externalOpened=true
      if(data.method==='ui/update-model-context'){
        window.attached=data.params.content[1]?.data.length||0
        send({id:data.id,result:{}})
      }
      if(data.method==='ui/request-display-mode')send({id:data.id,result:{mode:data.params.mode}})
    }
    frame.srcdoc=html
  },{inline,html:html.replaceAll(manifest.version,'1.0.1').replaceAll(release.version,'000000000000')})
  const frame=page.frameLocator('iframe')
  await frame.locator('#policy[open]').waitFor({timeout:8000})
  assert.deepEqual(await page.evaluate(()=>window.widgetInfo),{name:serverInfo.name,version:manifest.version})
  assert.equal(await frame.locator('#kind').getAttribute('data-release'),'v'+manifest.version)
  console.log('PASS cached card loads live viewer, server and plugin versions match',manifest.version)
  await frame.locator('#closePolicy').tap()
  console.log('PASS optional research dialog on first visible model')
  await frame.locator('#expand').tap()
  await frame.locator('body.full').waitFor()
  assert(await frame.locator('#expand').isHidden())
  assert.equal(await frame.locator('aside button:visible').count(),2)
  assert(await frame.locator('#cad svg').isVisible())
  assert(await frame.locator('#orbit svg').isVisible())
  assert(await frame.locator('#draw svg').isVisible())
  assert(await frame.locator('#choose').isHidden())
  assert.match(await frame.locator('#kind').textContent(),/NURBS/)
  await frame.locator('#materials').tap()
  await frame.locator('#surfaceControls summary').tap()
  for(const id of ['gloss','transparency','grain'])assert(await frame.locator('#'+id).isVisible())
  await frame.locator('#surfaceControls summary').tap()
  assert.equal(await frame.locator('#tint').inputValue(),'#faf9f5')
  await frame.locator('#orbit').tap()
  for(const mode of ['iso','two-point','perspective']){
    const option=frame.locator('#cameras [data-view="'+mode+'"]')
    await option.tap()
    assert.equal(await option.getAttribute('aria-pressed'),'true')
  }
  await frame.locator('#cameras').waitFor({state:'hidden',timeout:3500})
  const shot=()=>page.screenshot({clip:{x:128,y:230,width:248,height:170}})
  await page.screenshot({path:'dist/studio-live.png'})
  const before=await shot()
  const touch=await page.context().newCDPSession(page)
  const gesture=(type,x,y)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
  await gesture('touchStart',215,330)
  await gesture('touchMove',300,370)
  await gesture('touchEnd')
  assert(!before.equals(await shot()))
  await frame.locator('#draw').tap()
  await frame.locator('#erase').tap()
  assert.equal(await frame.locator('#activeTool').innerText(),'지우개')
  await frame.locator('#pens').waitFor({state:'hidden',timeout:3500})
  assert(await frame.locator('#activeTool').isVisible())
  const tipTwice=async()=>{
    for(let i=0;i<2;i++)for(const type of ['mousePressed','mouseReleased']){
      await touch.send('Input.dispatchMouseEvent',{type,x:260,y:360,pointerType:'pen',button:'left',buttons:type==='mousePressed'?1:0,clickCount:1})
    }
  }
  await tipTwice()
  assert.equal(await frame.locator('#activeTool').innerText(),'지우개')
  assert(await frame.locator('#pens').isHidden())
  await frame.locator('#undo').tap()
  await frame.locator('#undo').tap()
  assert(await frame.locator('#undo').isDisabled())
  await frame.locator('#draw').tap()
  await frame.locator('#penToggle').tap()
  await tipTwice()
  assert.equal(await frame.locator('#activeTool').innerText(),'펜')
  await frame.locator('#undo').tap()
  assert(await frame.locator('#undo').isEnabled())
  await frame.locator('#undo').tap()
  assert(await frame.locator('#undo').isDisabled())
  console.log('PASS live widget keeps pen and eraser selections on repeated pen taps')
  console.log('PASS live camera choices, idle menus and persistent sketch tool')
  await gesture('touchStart',220,320)
  await gesture('touchMove',320,240)
  await gesture('touchEnd')
  assert(await frame.locator('#undo').isEnabled())
  assert.equal(await frame.locator('#attachment,#thumb,#remove,#send').count(),0)
  await frame.locator('#scene').evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{write:async ([item])=>{
      const blob=await item.getType('image/png')
      window.copied=blob.type==='image/png'&&blob.size>1000
    }}})
  })
  await frame.locator('#copySketch').tap()
  await frame.locator('body.inline').waitFor()
  assert(await frame.locator('#scene').evaluate(()=>window.copied))
  assert(await page.evaluate(()=>!window.attached&&!window.sent))
  console.log('PASS production sketch PNG in simulated clipboard and inline return without submission')
  await frame.locator('#expand').tap()
  await frame.locator('body.full').waitFor()
  await frame.locator('#scene').evaluate(()=>{window.copied=false})
  await frame.getByRole('button',{name:'뷰 캡처'}).tap()
  await frame.locator('body.inline').waitFor()
  assert(await frame.locator('#scene').evaluate(()=>window.copied))
  assert(await page.evaluate(()=>!window.attached&&!window.sent))
  console.log('PASS production clean view PNG to simulated clipboard and inline return')
  const nativeDownload=page.waitForEvent('download')
  await frame.locator('#cad').tap()
  await frame.locator('#saveFile').tap()
  const saved=await readFile(await (await nativeDownload).path())
  assert(buffer.equals(saved))
  const nativeFile=rhino.File3dm.fromByteArray(saved)
  assert.equal(nativeFile.archiveVersion,80)
  assert(nativeFile.objects().get(0).geometry() instanceof rhino.NurbsSurface)
  nativeFile.delete()
  assert.match(await frame.locator('#progress').innerText(),/다운로드 요청/)
  await frame.locator('#dismiss').tap()
  console.log('PASS live native NURBS 3DM byte-for-byte download')
  assert.equal(await frame.locator('#browserShare').count(),0)
  await frame.locator('#cad').evaluate(()=>{
    Object.defineProperty(navigator,'platform',{value:'iPad'})
    Object.defineProperty(navigator,'canShare',{value:()=>true})
    Object.defineProperty(navigator,'share',{value:async data=>{
      const file=data.files[0]
      const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
      window.sentFile={keys:Object.keys(data),count:data.files.length,name:file.name,
        file:file instanceof File,hash:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')}
    }})
  })
  await frame.locator('#cad').tap()
  await page.waitForFunction(()=>!!document.querySelector('iframe').contentWindow.sentFile)
  assert.deepEqual(await frame.locator('#cad').evaluate(()=>window.sentFile),{
    keys:['files'],count:1,name:'model.3dm',file:true,hash:createHash('sha256').update(buffer).digest('hex')
  })
  assert(await page.evaluate(()=>!window.externalOpened&&!window.sent))
  console.log('PASS live widget with simulated iPad sharing sends the exact 3DM File only')
  console.log('PASS production resource in simulated host: inline model, expand, touch orbit, sketch')
  for(const [method,params] of [['tool-input',{arguments:args}],['tool-result',{_meta:inline._meta}]]){
    await page.evaluate(({method,params,html})=>{
      const frame=document.createElement('iframe')
      frame.style='width:480px;height:620px'
      document.body.replaceChildren(frame)
      window.onmessage=e=>{
        if(e.source!==frame.contentWindow)return
        const send=payload=>frame.contentWindow.postMessage({jsonrpc:'2.0',...payload},'*')
        if(e.data.method==='ui/initialize')send({id:1,result:{hostContext:{displayMode:'inline'}}})
        if(e.data.method==='ui/notifications/initialized')send({method:'ui/notifications/'+method,params})
      }
      frame.srcdoc=html
    },{method,params,html})
    // A restored sketch hides material controls until the user returns to orbit.
    await frame.locator('#orbit').tap()
    await frame.locator('#materials').tap()
    assert.equal(await frame.locator('#tint').inputValue(),'#faf9f5')
    console.log('PASS live preview from '+method+' alone')
  }
  // Simulate an old card with no usable relay and a delayed original in the
  // ChatGPT result envelope. No user file or real signed URL is involved.
  await page.route(root+'/api/ideastage-mcp',route=>route.fulfill({status:410,headers:{'access-control-allow-origin':'*'}}))
  await page.evaluate(html=>{
    const frame=document.createElement('iframe')
    frame.style='width:480px;height:620px'
    document.body.replaceChildren(frame)
    window.onmessage=e=>{
      if(e.source!==frame.contentWindow)return
      const send=payload=>frame.contentWindow.postMessage({jsonrpc:'2.0',...payload},'*')
      if(e.data.method==='ui/initialize')send({id:1,result:{hostCapabilities:{message:{}}}})
      if(e.data.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',
        params:{structuredContent:{fileId:'fixture'},_meta:{relayTicket:'expired'}}})
      if(e.data.method==='ui/message')window.sent=true
    }
    frame.srcdoc=html
  },html)
  await frame.getByText(/\[T11\]/).waitFor()
  assert(await frame.locator('#askOriginal').isVisible())
  await frame.locator('#status').evaluate((_,meta)=>{
    window.openai={toolResponseMetadata:{mcp_tool_result:{structuredContent:{fileId:'fixture'},_meta:meta}}}
    window.dispatchEvent(new Event('openai:set_globals'))
  },inline._meta)
  await frame.locator('#orbit').waitFor()
  assert(await frame.locator('#recovery').isHidden())
  assert(!await page.evaluate(()=>window.sent))
  await page.unroute(root+'/api/ideastage-mcp')
  console.log('PASS production widget recovers a simulated T11 from a nested result in the same card')
  // Same helper exists throughout, but cannot issue a usable URL until after T04.
  await page.route('https://files.openai.com/*',route=>route.fulfill({
    headers:{'access-control-allow-origin':'*'},
    ...(route.request().url().endsWith('/ready')?{body:buffer}:{status:403})
  }))
  await page.evaluate(html=>{
    const frame=document.createElement('iframe')
    frame.style='width:480px;height:620px'
    document.body.replaceChildren(frame)
    window.onmessage=e=>{
      if(e.source!==frame.contentWindow)return
      const send=payload=>frame.contentWindow.postMessage({jsonrpc:'2.0',...payload},'*')
      if(e.data.method==='ui/initialize')send({id:1,result:{}})
      if(e.data.method==='ui/notifications/initialized'){
        frame.contentWindow.openai={getFileDownloadUrl:async({fileId})=>({
          downloadUrl:'https://files.openai.com/'+(window.refreshed&&fileId==='renew'?'ready':'expired')
        })}
        send({method:'ui/notifications/tool-result',params:{structuredContent:{fileId:'renew',relayCode:'T04'}}})
      }
      if(e.data.method==='ui/message')window.sent=true
    }
    frame.srcdoc=html
  },html)
  await frame.getByText(/\[T04\]/).waitFor()
  assert(await frame.locator('#retry').isHidden())
  await page.evaluate(()=>window.refreshed=true)
  await frame.locator('#orbit').waitFor({timeout:15000})
  assert(await frame.locator('#recovery').isHidden())
  assert(!await page.evaluate(()=>window.sent))
  await page.unroute('https://files.openai.com/*')
  console.log('PASS production widget retries simulated T04 with an already available URL helper')
  await page.goto(root+'/ideastage/view')
  await page.waitForSelector('#choose')
  await page.screenshot({path:'dist/installation.png'})
  await page.setInputFiles('#file',input)
  await page.waitForSelector('#kind')
  assert.match(await page.innerText('#kind'),/NURBS/)
  await page.tap('#draw')
  await page.touchscreen.tap(190,220)
  assert(await page.isEnabled('#undo'))
  await page.reload()
  await page.setInputFiles('#file',input)
  await page.waitForSelector('#ink.on')
  assert(await page.isEnabled('#undo'))
  await page.tap('#undo')
  await page.tap('#orbit')
  await page.tap('#materials')
  await page.touchscreen.tap(256,384)
  const file=page.waitForEvent('download')
  await page.tap('#cad')
  await page.tap('#saveFile')
  const download=await file
  assert(buffer.equals(await readFile(await download.path())))
  const doc=rhino.File3dm.fromByteArray(await readFile(await download.path()))
  assert.equal(doc.archiveVersion,80)
  assert(!Array.from({length:doc.materials().count},(_,i)=>doc.materials().get(i).name).includes('목재'))
  for(let i=0;i<doc.objects().count;i++){
    const g=doc.objects().get(i).geometry()
    assert(g instanceof rhino.NurbsSurface&&g.isValid)
  }
  console.log('PASS unchanged Rhino 8 NURBS original download',doc.objects().count)
  doc.delete()
  await page.goto(root+'/ideastage')
  assert(await page.locator('#root').count())
  console.log('PASS live installer, MCP model, touch ink, reload, old entry')
}finally{await browser.close()}
