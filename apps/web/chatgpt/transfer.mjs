// File references are transient. Never persist the signed URL or put it in an error.
export function allowedFile(value){
  try{
    const u=new URL(value)
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
      (u.hostname==='files.openai.com'||u.hostname.endsWith('.oaiusercontent.com')||
       (u.hostname==='chatgpt.com'&&/^\/backend-api\/(files\/|estuary\/content(?:\/|$))/.test(u.pathname)))
  }catch{return false}
}
import {ReviewError,known,fail} from './diagnostics.mjs'
import {capability} from '../../../supabase/functions/ideastage-archive/store.mjs'
const relay='https://corearc.kr/api/ideastage-mcp'
export async function upgradeArchive(source){
  const url=source.validatedUrl||source.url
  if(!source.fileId||!allowedFile(url)||source.relayTicket?.startsWith('a1.'))return
  const request=await fetch(relay,{method:'POST',headers:{'Content-Type':'text/plain'},
    body:'keep:'+JSON.stringify([source.fileId,url]),credentials:'omit',referrerPolicy:'no-referrer',
    redirect:'error',cache:'no-store',signal:AbortSignal.timeout(45000)})
  if(request.status===204)return 'a1.'+await capability(source.fileId,url)
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))

async function collect(stream,progress,total,verifyLength=false){
  const chunks=[]
  let size=0
  const reader=stream.getReader()
  try{
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      size+=value.byteLength
      if(verifyLength&&size>total){reader.cancel().catch(()=>{});fail('T07')}
      chunks.push(value)
      progress(size,total)
    }
    if(verifyLength&&size!==total)fail('T07')
    return new Blob(chunks)
  }finally{reader.releaseLock()}
}
export async function inlineOriginal(source,progress=()=>{}){
  const {fileBytes,encoding,sha256}=source
  if(typeof fileBytes!=='string'||!fileBytes)fail('T07')
  try{
    let blob=new Blob([Uint8Array.from(atob(fileBytes),c=>c.charCodeAt(0))])
    if(encoding==='gzip'){
      if(!sha256||!Number.isSafeInteger(source.byteLength)||source.byteLength<23)fail('T07')
      if(typeof DecompressionStream!=='function')fail('V05')
      blob=await collect(blob.stream().pipeThrough(new DecompressionStream('gzip')),progress,source.byteLength,true)
    }else if(encoding)fail('T07')
    return blob
  }catch(e){
    if(e instanceof ReviewError)throw e
    fail('T07')
  }
}
async function getBlob(url,signal,progress){
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal})
  if(!response.ok)fail([401,403,404,410].includes(response.status)?'T04':'T05')
  const total=response.headers.get('content-encoding')?0:Number(response.headers.get('content-length'))
  const file=await collect(response.body,progress,total)
  if(!(await file.slice(0,24).text()).startsWith('3D Geometry File Format'))fail('T07')
  return file
}
async function fromRelay(ticket,signal,progress){
  const response=await fetch(relay,{
    method:'POST',headers:{'Content-Type':'text/plain'},body:ticket,signal,
    credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'
  })
  if(response.status===410)fail('T11')
  if(response.status===403)fail('T04')
  if(response.status===422)fail('T07')
  if(!response.ok||!response.body)fail('T12')
  const total=Number(response.headers.get('x-archive-bytes'))
  const file=await collect(response.body,progress,total,total>0)
  if(!(await file.slice(0,24).text()).startsWith('3D Geometry File Format'))fail('T07')
  return file
}
export async function downloadOriginal(source,signal,progress=()=>{}){
  let reason,requested=false,rejected=false,bridgeCode='T02',relayError
  if(source.relayTicket){
    for(let i=0;i<2;i++){
      try{return await fromRelay(source.relayTicket,signal,progress)}
      catch(e){
        if(signal.aborted)throw e
        relayError=e instanceof ReviewError?e:new ReviewError('T12')
        if(relayError.code!=='T12'||i===1)break
        await pause(450)
      }
    }
  }
  const used=new Set()
  const api=()=>window.openai?.getFileDownloadUrl
  const attempt=async url=>{
    if(!url||signal.aborted)return
    if(!allowedFile(url)){rejected=true;return}
    try{
      const blob=await getBlob(url,signal,progress)
      source.validatedUrl=url
      return blob
    }
    catch(e){
      if(e?.code==='S01'||e instanceof RangeError)fail('S01')
      reason=e instanceof ReviewError?e:new ReviewError('T05')
    }
  }
  for(const delay of [0,300,900,1600,1400]){
    if(delay)await pause(delay)
    if(signal.aborted)return
    const input=window.openai?.toolInput?.file
    const current=input?.file_id===source.fileId?input?.download_url:undefined
    // A stale window.openai snapshot must never mask a fresh MCP notification.
    for(const candidate of [source.url,current]){
      if(!candidate||used.has(candidate))continue
      used.add(candidate)
      const blob=await attempt(candidate)
      if(blob)return blob
    }
    if(source.fileId&&typeof api()==='function'&&!signal.aborted){
      requested=true
      let timer,ref
      try{
        ref=await Promise.race([
          window.openai.getFileDownloadUrl({fileId:source.fileId}),
          new Promise((_,reject)=>{timer=setTimeout(()=>reject(new ReviewError('T13')),6000)})
        ])
        if(!ref)bridgeCode='T14'
      }catch(e){bridgeCode=e?.code==='T13'?'T13':'T02'}finally{clearTimeout(timer)}
      const blob=await attempt(typeof ref==='string'?ref:ref?.downloadUrl||ref?.download_url)
      if(blob)return blob
    }
    const expired=[reason?.code,relayError?.code,source.relayCode].includes('T04')
    if(delay>=900&&(reason||requested)&&!expired||delay>=300&&bridgeCode==='T13')break
  }
  // Old tool inputs may be all that survives a host reload. Reconstruct the exact
  // private locator from the complete original reference, never from a filename.
  if(source.fileId&&allowedFile(source.url)&&!source.relayTicket?.startsWith('a1.')&&!signal.aborted){
    try{
      const ticket='a1.'+await capability(source.fileId,source.url)
      const copy=await fromRelay(ticket,signal,progress)
      source.relayTicket=ticket
      return copy
    }catch{}
  }
  if(reason)throw reason
  if(relayError)throw relayError
  if(rejected)fail('T03')
  if(known(source.relayCode))fail(source.relayCode)
  if(requested)fail(bridgeCode)
  fail('T01')
}
