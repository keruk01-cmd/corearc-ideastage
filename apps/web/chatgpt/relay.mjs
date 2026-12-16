// a1 tickets open immutable archives. Earlier URL-only tickets remain readable
// while their original keys are still available.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto'
import {pipeline} from 'node:stream/promises'
import {getCache} from '@vercel/functions'
import {allowedFile} from './transfer.mjs'
import {capability} from '../../../supabase/functions/ideastage-archive/store.mjs'

const vault='https://flxwmafcbzrpwhtpnzzc.supabase.co/functions/v1/ideastage-archive'
const request=(data,signal)=>fetch(vault,{method:'POST',body:JSON.stringify(data),
  headers:{'Content-Type':'application/json'},signal,redirect:'error',credentials:'omit',cache:'no-store'})
export async function preserve(file){
  const url=file.download_url,fileId=file.file_id
  if(!allowedFile(url)||url.length>12000||!fileId||fileId.length>512)return
  const secret=await capability(fileId,url)
  const response=await request({action:'save',secret,url,fileId},AbortSignal.timeout(40000))
  if(response.ok&&response.body)return {ticket:'a1.'+secret,response}
}


const ttl=14*86400
const local=new Map()
const cache=()=>getCache({namespace:'ideastage-relay-v1'})
export async function seal(url){
  if(!allowedFile(url)||url.length>12000)return
  const id=randomBytes(18).toString('base64url'),key=randomBytes(32),iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key,iv)
  const payload=JSON.stringify({url,expires:Date.now()+ttl*1000})
  const bytes=Buffer.concat([iv,cipher.update(payload),cipher.final(),cipher.getAuthTag()])
  local.set(id,key)
  if(local.size>256)local.delete(local.keys().next().value)
  setTimeout(()=>local.delete(id),ttl*1000).unref()
  if(process.env.VERCEL){
    try{await cache().set(id,key.toString('base64url'),{ttl})}catch{}
  }
  return id+'.'+bytes.toString('base64url')
}
async function unseal(ticket){
  if(typeof ticket!=='string'||ticket.length>20000||!/^[-\w]{24}\.[-\w]{48,}$/.test(ticket))return
  const [id,data]=ticket.split('.')
  let key=local.get(id)
  if(!key&&process.env.VERCEL){
    const saved=await cache().get(id)
    if(saved)key=Buffer.from(saved,'base64url')
  }
  if(!key)return
  const bytes=Buffer.from(data,'base64url')
  const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
  cipher.setAuthTag(bytes.subarray(-16))
  const {url,expires}=JSON.parse(Buffer.concat([cipher.update(bytes.subarray(12,-16)),cipher.final()]).toString())
  if(Date.now()<expires&&allowedFile(url))return url
}
export async function upstream(url,signal){
  for(let hop=0;hop<3;hop++){
    if(!allowedFile(url))return
    const options={redirect:'manual',credentials:'omit',signal}
    let response=await fetch(url,options)
    if(hop===0&&[404,502,503,504].includes(response.status)&&!response.headers.has('retry-after')){
      await response.body?.cancel()
      await new Promise(resolve=>setTimeout(resolve,400))
      response=await fetch(url,options)
    }
    if(![301,302,303,307,308].includes(response.status))return response
    const location=response.headers.get('location')
    await response.body?.cancel()
    if(!location)return
    url=new URL(location,url).href
  }
}
export async function streamArchive(req,res){
  res.setHeader('Access-Control-Allow-Origin','*')
  res.setHeader('Access-Control-Expose-Headers','X-Archive-Bytes')
  res.setHeader('X-Content-Type-Options','nosniff')
  // An older card can upgrade a still-valid OpenAI link. Never accept client file bytes.
  if(typeof req.body==='string'&&req.body.startsWith('keep:')&&req.body.length<20000){
    try{
      const [file_id,download_url]=JSON.parse(req.body.slice(5))
      if(typeof file_id!=='string'||typeof download_url!=='string')return res.status(400).end()
      const saved=await preserve({file_id,download_url})
      if(!saved)return res.status(410).end()
      await saved.response.body.cancel().catch(()=>{})
      return res.status(204).end()
    }catch{return res.status(503).end()}
  }
  const durable=typeof req.body==='string'&&/^a1\.[a-f0-9]{64}$/.test(req.body)
  let url
  if(!durable){
    try{url=await unseal(req.body)}catch{}
    if(!url)return res.status(410).end()
  }
  const controller=new AbortController()
  let timer
  const stop=()=>controller.abort()
  const tick=()=>{clearTimeout(timer);timer=setTimeout(stop,25000)}
  res.once('close',stop)
  tick()
  try{
    const response=durable?await request({action:'open',secret:req.body.slice(3)},controller.signal):await upstream(url,controller.signal)
    if(durable&&response.status===404)return res.status(410).end()
    if(!response?.ok||!response.body)return res.status([401,403,404,410].includes(response?.status)?403:502).end()
    const iterator=response.body[Symbol.asyncIterator]()
    const prefix=[]
    let received=0
    while(received<23){
      const {value,done}=await iterator.next()
      if(done)return res.status(422).end()
      received+=value.length
      prefix.push(value)
    }
    if(Buffer.concat(prefix).subarray(0,23).toString()!=='3D Geometry File Format')return res.status(422).end()
    res.setHeader('Content-Type','application/octet-stream')
    const size=Number(response.headers.get(durable?'x-archive-bytes':'content-length'))
    if(!response.headers.get('content-encoding')&&Number.isSafeInteger(size)&&size>=23)
      res.setHeader('X-Archive-Bytes',String(size))
    await pipeline(async function*(){
      yield* prefix
      for await(const chunk of iterator){tick();yield chunk}
    },res,{signal:controller.signal})
  }catch{
    if(!res.headersSent&&!res.destroyed)res.status(502).end()
    else if(!res.destroyed)res.destroy()
  }finally{clearTimeout(timer);stop()}
}
