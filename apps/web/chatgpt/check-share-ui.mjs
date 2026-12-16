// End-to-end with a synthetic model and an isolated recipient browser context.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import init from 'rhino3dm'
import {archive} from './archive.mjs'
import {example} from './example.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const bytes=Buffer.from(archive(await init(),example.parts))
const live=process.argv.includes('--live')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const site='https://corearc.kr/ideastage/'
try{
  const a=await browser.newPage({viewport:{width:480,height:520},hasTouch:true})
  const b=await browser.newPage({viewport:{width:390,height:740},hasTouch:true})
  for(const page of [a,b]){
    page.setDefaultTimeout(35000)
    if(!live){
      for(const name of ['view','share'])await page.route(site+name,route=>route.fulfill({path:'dist/ideastage/'+name+'.html',contentType:'text/html'}))
      await page.route(site+'cad/rhino3dm.wasm',route=>route.fulfill({path:'../public/cad/rhino3dm.wasm',contentType:'application/wasm'}))
    }
  }
  await a.goto(site+'view')
  await a.setInputFiles('#file',{name:'Sample.3dm',mimeType:'application/octet-stream',buffer:bytes})
  await a.locator('#cad').waitFor()
  await a.evaluate(()=>{
    Object.defineProperty(navigator,'platform',{value:'iPad'})
    Object.defineProperty(navigator,'canShare',{value:()=>true})
    Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('denied','NotAllowedError')}})
  })
  await a.tap('#cad')
  await a.locator('#makeLink').waitFor()
  await a.screenshot({path:'dist/export-options.png'})
  await a.tap('#makeLink')
  await a.locator('#fileUrl').waitFor()
  try{
    const url=await a.inputValue('#fileUrl')
    assert(url.startsWith(site+'share#'))
    await b.goto(url)
    await b.getByText('IDEASTAGE.3dm',{exact:true}).waitFor()
    await b.screenshot({path:'dist/share-receiver.png'})
    const download=b.waitForEvent('download')
    await b.tap('#download')
    const file=await download
    assert.equal(file.suggestedFilename(),'IDEASTAGE.3dm')
    assert(bytes.equals(await readFile(await file.path())))
    console.log('PASS denied iPad file share to live link, clean recipient context and exact original')
  }finally{
    await a.tap('#revokeLink')
    await a.getByText(/공유 링크를 해제/).waitFor()
  }
  await b.reload()
  await b.getByText('사용할 수 없는 링크입니다').waitFor()
  console.log('PASS revocation in recipient context')
}finally{await browser.close()}
