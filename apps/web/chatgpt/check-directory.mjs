// Check the public ZIP and its actual sample. The file reference and chat host
// are test doubles. This does not test tool selection in a ChatGPT conversation.
import {chromium} from 'playwright'
import {unzipSync,strFromU8} from 'three/addons/libs/fflate.module.js'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import initRhino from 'rhino3dm'
import handler from './dist/api/ideastage-mcp.mjs'

const files=unzipSync(await readFile(new URL('../../../output/ideastage-review/ideastage-directory-draft.zip',import.meta.url)))
const meta=JSON.parse(strFromU8(files['.codex-plugin/plugin.json']))
const review=meta.extensions['com.openai'].review
const {positive,negative}=review.test_cases
assert.equal(positive.length,5)
assert.equal(negative.length,3)
assert(positive.every(c=>c.tools_triggered==='review_file'&&c.expected_behavior))
assert(Object.keys(files).length===4)
assert.match(strFromU8(files['skills/ideastage/SKILL.md']),/^---\r?\nname: ideastage/)
const remote=async url=>{
  assert.equal(new URL(url).origin,'https://corearc.kr')
  const response=await fetch(url,{redirect:'error'})
  assert.equal(response.status,200,url)
  return Buffer.from(await response.arrayBuffer())
}
const {websiteURL,supportURL,termsOfServiceURL,privacyPolicyURL}=meta.interface
const [bytes,video,site,support,terms,privacy]=await Promise.all([
  positive[0].file_attachment_urls[0],review.demo_recording_url,websiteURL,supportURL,termsOfServiceURL,privacyPolicyURL
].map(remote))
assert(video.subarray(4,8).equals(Buffer.from('ftyp')))
assert(site.includes('IDEASTAGE')&&support.includes('id="contact"')&&terms.includes('이용약관')&&privacy.includes('no automatic expiry'))
const rhino=await initRhino()
const validate=data=>{
  const doc=rhino.File3dm.fromByteArray(data)
  assert.equal(doc.archiveVersion,80)
  assert.equal(doc.objects().count,35)
  for(let i=0;i<35;i++){
    const geometry=doc.objects().get(i).geometry()
    assert(geometry instanceof rhino.NurbsSurface&&geometry.isValid)
  }
  doc.delete()
}
validate(bytes)
console.log('PASS directory URLs, review cases and original Rhino archive')
const endpoint=JSON.parse(strFromU8(files['.mcp.json'])).mcpServers.ideastage.url
assert.equal(endpoint,'https://corearc.kr/api/ideastage-mcp')
const rpc=async(method,params={})=>{
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
  return (await response.json()).result
}
const tool=(await rpc('tools/list')).tools.find(t=>t.name==='review_file')
assert.equal(tool.annotations.readOnlyHint,false)
const html=(await rpc('resources/read',{uri:tool._meta.ui.resourceUri})).contents[0].text
assert.equal(html,site.toString())
assert(!process.env.VERCEL,'Run only on a development machine')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:940,height:720}})
  await page.route('https://widget.test/',route=>route.fulfill({contentType:'text/html',body:'<iframe width="900" height="680"></iframe>'}))
  await page.route('**/ideastage-mcp',route=>route.abort())
  for(const [index,test] of positive.entries()){
    const file={file_id:'fixture-pavilion',file_name:'pavilion.3dm',download_url:'https://files.openai.com/test-pavilion'}
    const original=globalThis.fetch
    let result
    try{
      globalThis.fetch=async url=>{assert.equal(url,file.download_url);return new Response(bytes)}
      await handler({method:'POST',headers:{'content-type':'application/json'},body:{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:test.tools_triggered,arguments:{file}}}},
        {setHeader(){},status(code){assert.equal(code,200);return this},json(obj){result=obj.result}})
    }finally{globalThis.fetch=original}
    assert(bytes.equals(Buffer.from(result._meta.fileBytes,'base64')))
    await page.goto('https://widget.test/')
    await page.evaluate(({html,result})=>{
      const frame=document.querySelector('iframe')
      window.onmessage=({data})=>{
        const send=m=>frame.contentWindow.postMessage({jsonrpc:'2.0',...m},'*')
        if(data.method==='ui/initialize')send({id:data.id,result:{hostContext:{displayMode:'inline'}}})
        if(data.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',params:result})
        if(data.method==='ui/request-display-mode')send({id:data.id,result:{mode:data.params.mode}})
        if(data.method==='ui/message')window.sent=true
      }
      frame.srcdoc=html
    },{html,result})
    const frame=page.frameLocator('iframe'),el=id=>frame.locator('#'+id)
    if(index===0){await el('policy[open]').waitFor();await el('closePolicy').click()}
    await el('expand').click()
    await frame.locator('body.full').waitFor()
    assert.match(await el('kind').innerText(),/NURBS/)
    if(index===0){
      const shot=()=>page.screenshot({clip:{x:240,y:150,width:420,height:360}})
      const before=await shot()
      await page.mouse.move(395,335)
      await page.mouse.down({button:'right'})
      await page.mouse.move(535,360,{steps:6})
      await page.mouse.up({button:'right'})
      assert(!before.equals(await shot()))
    }else if(index===1){
      for(const mode of ['iso','two-point']){
        const option=frame.locator('[data-view="'+mode+'"]')
        if(!await option.isVisible())await el('orbit').click()
        await option.click()
        assert.equal(await option.getAttribute('aria-pressed'),'true')
      }
    }else if(index===2){
      await el('materials').click()
      await el('part').selectOption('4')
      const original=await el('tint').inputValue()
      await el('tint').fill('#bc6145')
      assert.equal(await el('tint').inputValue(),'#bc6145')
      await el('resetFinish').click()
      assert.equal(await el('tint').inputValue(),original)
    }else if(index===3){
      await el('draw').click()
      await page.mouse.move(535,310)
      await page.mouse.down()
      for(let i=1;i<=16;i++)await page.mouse.move(435+100*Math.cos(i*Math.PI/8),310+60*Math.sin(i*Math.PI/8))
      await page.mouse.up()
      assert(await el('undo').isEnabled())
      await el('undo').click()
      assert(await el('undo').isDisabled())
    }else{
      const download=page.waitForEvent('download')
      await el('cad').click()
      await el('saveFile').click()
      const saved=await readFile(await (await download).path())
      assert(bytes.equals(saved))
      validate(saved)
    }
    assert(!await page.evaluate(()=>window.sent))
    console.log('PASS simulated host',index+1,test.description)
  }
}finally{await browser.close()}
