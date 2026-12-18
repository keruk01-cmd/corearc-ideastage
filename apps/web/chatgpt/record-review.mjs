// Capture the actual widget in an isolated test host. Only synthetic Rhino data is used.
import {chromium} from 'playwright'
import initRhino from 'rhino3dm'
import {example} from './example.mjs'
import {archive} from './archive.mjs'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const out=fileURLToPath(new URL('../../../output/ideastage-review/',import.meta.url))
await mkdir(out+'frames',{recursive:true})
const rhino=await initRhino()
const bytes=Buffer.from(archive(rhino,example.parts))
const call=async(method,params={})=>{
  const response=await fetch('https://corearc.kr/api/ideastage-mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({method,params,id:1,jsonrpc:'2.0'})})
  assert(response.ok)
  return (await response.json()).result
}
const tool=(await call('tools/list')).tools.find(t=>t.name==='review_3dm_bytes')
const html=(await call('resources/read',{uri:tool._meta.ui.resourceUri})).contents[0].text
const inline=await call('tools/call',{name:tool.name,arguments:{base64:bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex')}})
assert(bytes.equals(Buffer.from(inline._meta.fileBytes,'base64')))
await writeFile(out+'pavilion.3dm',bytes)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  await page.route('https://widget.test/',route=>route.fulfill({contentType:'text/html',body:`
    <style>
    body{margin:0;background:#15262a;font:21px/1.48 "Segoe UI",sans-serif;color:#fff}
    iframe{position:absolute;top:0;left:390px;border:0;width:890px;height:720px;background:white}
    main{margin:40px 35px;width:315px}strong{font:700 24px Arial;letter-spacing:3px}
    h1{font:600 40px/1.12 "Segoe UI";letter-spacing:-1px;margin:18px 0}
    h2{color:#9be0be;font:600 17px "Segoe UI";letter-spacing:2px;margin:110px 0 0}
    p{color:#d9e6e6}footer{position:absolute;bottom:40px;font-size:16px;color:#b7c7cb}
    </style><main><strong>IDEASTAGE</strong><h2></h2><h1></h1><p></p>
    <footer>Sample pavilion · Rhino 8<br>Live MCP viewer · Simulated host</footer></main><iframe></iframe>`}))
  await page.goto('https://widget.test/')
  await page.evaluate(({inline,html})=>{
    const f=document.querySelector('iframe')
    window.onmessage=({data})=>{
      const send=msg=>f.contentWindow.postMessage({jsonrpc:'2.0',...msg},'*')
      if(data.method==='ui/initialize')send({id:1,result:{hostContext:{displayMode:'inline'}}})
      if(data.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',params:inline})
      if(data.method==='ui/request-display-mode')send({id:data.id,result:{mode:data.params.mode}})
      if(data.method==='ui/message')window.sent=true
    }
    f.srcdoc=html
  },{inline,html})
  const frame=page.frameLocator('iframe'),el=id=>frame.locator('#'+id)
  let i=0
  const list=[]
  const capture=async(seconds=0.1)=>{
    const name='frames/'+String(++i).padStart(3,'0')+'.png'
    await page.screenshot({path:out+name})
    list.push('file '+name,'duration '+seconds)
  }
  const caption=async(n,title,note)=>{
    console.log(n,title)
    await page.evaluate(([n,title,note])=>{
      document.querySelector('h2').textContent='0'+n+'   /   05'
      document.querySelector('h1').textContent=title
      document.querySelector('p').textContent=note
    },[n,title,note])
  }
  await el('policy[open]').waitFor()
  await caption(1,'Open the 3DM','The viewer receives a verified 3DM through the byte tool. The sketch study is optional. Close it to continue.')
  await capture(4)
  await el('closePolicy').click()
  await capture(2)
  await el('expand').click()
  await frame.locator('body.full').waitFor()
  await caption(1,'Inspect the pavilion','Drag to orbit the six columns and check the overhang from the opposite side.')
  await capture(1.6)
  await page.mouse.move(790,385)
  await page.mouse.down({button:'right'})
  for(let j=1;j<=23;j++){await page.mouse.move(790+7*j,385-j*1.8);await capture()}
  await page.mouse.up({button:'right'})
  await capture(1.6)
  for(const [mode,title,note] of [['iso','Isometric view','The three axes share a common scale. Compare the setbacks on each floor.'],['two-point','Two-point view','Vertical edges remain parallel. Compare the corner columns with the upper glazing.']]){
    await caption(2,title,note)
    await el('orbit').click()
    await frame.locator('[data-view="'+mode+'"]').click()
    await page.waitForTimeout(450)
    await capture(3.4)
  }
  await caption(3,'Try a roof finish','Select the roof in the material list and change its colour. The original file is preserved.')
  await el('materials').click()
  await el('part').selectOption('4')
  await capture(2.2)
  await el('tint').fill('#bc6145')
  await capture(1.4)
  await el('orbit').click()
  await page.waitForTimeout(400)
  await capture(2.4)
  await el('materials').click()
  await el('part').selectOption('4')
  await el('resetFinish').click()
  await el('orbit').click()
  await caption(4,'Mark a revision','With the original finish restored, circle the upper floor. The stroke stays in the viewer until you choose what to do with it.')
  await el('draw').click()
  await capture(1.6)
  for(let j=0;j<=34;j++){
    const a=2*Math.PI*j/33
    await page.mouse.move(845+160*Math.cos(a),299+77*Math.sin(a))
    if(j===0)await page.mouse.down()
    if(j%2===0)await capture()
  }
  await page.mouse.up()
  assert(await el('undo').isEnabled())
  await capture(2.2)
  await el('undo').click()
  assert(await el('undo').isDisabled())
  assert(!await page.evaluate(()=>window.sent))
  await caption(4,'Undo the stroke','The sketch clears without changing any surface or sending a message.')
  await capture(2.7)
  await el('orbit').click()
  await caption(5,'Save the original','Open the 3DM menu and save the unchanged file. No share link is needed.')
  await el('cad').click()
  await el('saveFile').waitFor()
  await capture(3.5)
  const download=page.waitForEvent('download')
  await el('saveFile').click()
  const saved=await readFile(await (await download).path())
  assert(bytes.equals(saved))
  const doc=rhino.File3dm.fromByteArray(saved)
  assert.equal(doc.archiveVersion,80)
  await caption(5,'File verified','The downloaded Rhino 8 file matches the input byte for byte. All '+doc.objects().count+' objects are present.')
  await page.waitForTimeout(450)
  await capture(4)
  list.push(list.at(-2))
  await writeFile(out+'frames.txt',list.join('\n')+'\n')
  execFileSync(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-f','concat','-i','frames.txt','-vf','fps=25','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','ideastage-review.mp4'],{cwd:out})
}finally{await browser.close()}
