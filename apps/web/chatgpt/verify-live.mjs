import {chromium} from 'playwright'
import initRhino from 'rhino3dm'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {example} from './example.mjs'
import {archive} from './archive.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const root='https://corearc.kr'
const files=['view-release.json','view','view.webmanifest','ideastage.zip','ideastage-links.zip']
for(const file of files){
  const response=await fetch(root+'/ideastage/'+file+'?release='+JSON.parse(await readFile('dist/ideastage/view-release.json','utf8')).version,{redirect:'error'})
  console.log(file,response.status,response.headers.get('content-type'))
  assert(response.ok)
  const expected=await readFile('dist/ideastage/'+(file==='view'?'view.html':file))
  const actual=Buffer.from(await response.arrayBuffer())
  if(file==='view-release.json')console.log(actual.toString().slice(0,45),response.headers.get('x-vercel-cache'))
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
console.log('Live MCP server',serverInfo.name,serverInfo.version,tools.map(t=>t.name))
assert.equal(serverInfo.name,'IDEASTAGE')
assert.equal(serverInfo.version,manifest.version)
assert.deepEqual(tools.map(t=>t.name).sort(),['review_file','review_preview'])
const tool=tools.find(t=>t.name==='review_file')
const uri=tool._meta.ui.resourceUri
const html=(await call('resources/read',{uri})).contents[0].text
assert.equal(html,await readFile('dist/ideastage/view.html','utf8'))
const oldUri='ui://ideastage/model-4f61f1e0a201.html'
assert.equal((await call('resources/read',{uri:oldUri})).contents[0].text,html)
assert(tools.every(t=>t._meta.ui.resourceUri===uri&&t._meta['openai/outputTemplate']===uri))
console.log('PASS current and previous widget URI return the same patched viewer')
assert.equal(tool.name,'review_file')
assert.deepEqual(Object.keys(tool.inputSchema.properties).sort(),['file','mtl'])
assert((await call('tools/call',{name:tool.name,arguments:{}})).isError)
const inline=await call('tools/call',{name:'review_preview',arguments:{mtl:'newmtl cobalt\nKd 0 0 1',obj:'usemtl cobalt\nv 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 3 4\nf 2 4 3\nf 1 2 4'}})
assert(inline.structuredContent.preview&&inline._meta.obj&&inline._meta.mtl)
const wasm=await fetch(root+'/ideastage/cad/rhino3dm.wasm')
assert.equal(wasm.headers.get('access-control-allow-origin'),'*')
const rhino=await initRhino()
const buffer=Buffer.from(archive(rhino,example.parts))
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
      if(data.method==='ui/initialize')send({id:1,result:{hostContext:{displayMode:'inline'}}})
      if(data.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',params:inline})
      if(data.method==='ui/message')window.sent=true
      if(data.method==='ui/update-model-context'){
        window.attached=data.params.content[1]?.data.length||0
        send({id:data.id,result:{}})
      }
      if(data.method==='ui/request-display-mode')send({id:2,result:{mode:'fullscreen'}})
    }
    frame.srcdoc=html
  },{inline,html})
  const frame=page.frameLocator('iframe')
  await frame.locator('#expand').tap()
  await frame.locator('body.full').waitFor()
  assert(await frame.locator('#choose').isHidden())
  assert.match(await frame.locator('#kind').textContent(),/표시 메시/)
  await frame.locator('#materials').tap()
  await frame.locator('#surfaceControls summary').tap()
  for(const id of ['gloss','transparency','grain'])assert(await frame.locator('#'+id).isVisible())
  await frame.locator('#surfaceControls summary').tap()
  assert.equal(await frame.locator('#tint').inputValue(),'#0000ff')
  await frame.locator('#orbit').tap()
  const shot=()=>page.screenshot({clip:{x:128,y:230,width:248,height:170}})
  const before=await shot()
  const touch=await page.context().newCDPSession(page)
  const gesture=(type,x,y)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
  await gesture('touchStart',215,330)
  await gesture('touchMove',300,370)
  await gesture('touchEnd')
  assert(!before.equals(await shot()))
  await frame.locator('#draw').tap()
  await gesture('touchStart',220,320)
  await gesture('touchMove',320,240)
  await gesture('touchEnd')
  assert(await frame.locator('#undo').isEnabled())
  await frame.locator('#send').tap()
  await frame.locator('#thumb').waitFor()
  assert(await page.evaluate(()=>window.attached>1000&&!window.sent))
  await frame.locator('#remove').tap()
  await page.waitForFunction(()=>window.attached===0)
  console.log('PASS production MTL and sketch staging without message submission')
  const meshDownload=page.waitForEvent('download')
  await frame.locator('#cad').tap()
  const meshFile=rhino.File3dm.fromByteArray(await readFile(await (await meshDownload).path()))
  assert.equal(meshFile.archiveVersion,80)
  assert(meshFile.objects().get(0).geometry() instanceof rhino.Mesh)
  meshFile.delete()
  assert.match(await frame.locator('#progress').innerText(),/다운로드 요청/)
  await frame.locator('#dismiss').tap()
  console.log('PASS live inline preview to Rhino 8 mesh')
  console.log('PASS production resource in simulated host: inline model, expand, touch orbit, sketch')
  for(const [method,params] of [['tool-input',{arguments:inline._meta}],['tool-result',{_meta:inline._meta}]]){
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
    await frame.locator('#materials').tap()
    assert.equal(await frame.locator('#tint').inputValue(),'#0000ff')
    console.log('PASS live preview from '+method+' alone')
  }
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
  await page.tap('#materials')
  await page.touchscreen.tap(256,384)
  const file=page.waitForEvent('download')
  await page.tap('#original')
  const download=await file
  assert(buffer.equals(await readFile(await download.path())))
  const doc=rhino.File3dm.fromByteArray(await readFile(await download.path()))
  assert.equal(doc.archiveVersion,80)
  assert(!Array.from({length:doc.materials().count},(_,i)=>doc.materials().get(i).name).includes('목재'))
  for(let i=0;i<doc.objects().count;i++){
    const g=doc.objects().get(i).geometry()
    assert(g instanceof rhino.NurbsSurface&&g.isValid)
  }
  console.log('PASS Rhino 8 NURBS material download',doc.objects().count)
  doc.delete()
  await page.goto(root+'/ideastage')
  assert(await page.locator('#root').count())
  console.log('PASS live installer, MCP model, touch ink, reload, old entry')
}finally{await browser.close()}
