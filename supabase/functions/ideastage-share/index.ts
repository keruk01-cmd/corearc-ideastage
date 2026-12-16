// Separate, short-lived export copies. Never accept an original's archive key.
import {archive} from '../ideastage-archive/store.mjs'
const bucket='ideastage-shares'
const base=Deno.env.get('SUPABASE_URL')+'/storage/v1'
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const auth={apikey:service,Authorization:'Bearer '+service}
const hour=3600000,ttl=7*24*hour,max=128*1024*1024
const hex=(b:Uint8Array)=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('')
const sha=async(text:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))))
const access=(owner:string)=>sha('download:'+owner)
const storePath=base+'/object/'
const storage=(slot:string)=>({
  async get(path:string){
    const res=await fetch(storePath+'authenticated/'+bucket+'/'+slot+'-'+path.replace('/','-'),{headers:auth})
    if([400,404].includes(res.status))return
    if(!res.ok)throw Error('read')
    return new Uint8Array(await res.arrayBuffer())
  },
  async put(path:string,bytes:Uint8Array){
    const res=await fetch(storePath+bucket+'/'+slot+'-'+path.replace('/','-'),{method:'POST',
      headers:{...auth,'Content-Type':'application/octet-stream','x-upsert':'false','cache-control':'0'},body:bytes})
    if(!res.ok)throw Error('write')
    return true
  }
})
async function api(url:string,body:unknown,method='POST'){
  const response=await fetch(base+url,{method,headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!response.ok)throw Error('storage')
  return response.json()
}
const remove=(prefixes:string[])=>api('/object/'+bucket,{prefixes},'DELETE')
async function prepare(){
  const url=base+'/bucket/'+bucket
  let res=await fetch(url,{headers:auth})
  if([400,404].includes(res.status)){
    await api('/bucket',{id:bucket,name:bucket,public:false,file_size_limit:5242880,allowed_mime_types:['application/octet-stream']})
    res=await fetch(url,{headers:auth})
  }
  if(!res.ok||(await res.json()).public!==false)throw Error('bucket')
  const objects=await api('/object/list/'+bucket,{prefix:'',limit:200,sortBy:{column:'name',order:'asc'}})
  const expired=objects.map((o:{name:string})=>o.name).filter((n:string)=>
    /^\d{6}-[a-f0-9]{64}-/.test(n)&&(Number(n.slice(0,6))+1)*hour+ttl<Date.now())
  if(expired.length)await remove(expired)
}
// Verify the fixed Rhino 8 signature, complete end marker and 64-bit byte count
// before committing the encrypted chunk list. No raw public object URLs.
function checked(size:number){
  const tail=new Uint8Array(20),head=new Uint8Array(36)
  let seen=0
  return new TransformStream<Uint8Array,Uint8Array>({
    transform(data,controller){
      if(seen<36)head.set(data.subarray(0,36-seen),seen)
      const n=Math.min(data.length,20)
      tail.copyWithin(0,n)
      tail.set(data.subarray(data.length-n),20-n)
      seen+=data.length
      if(seen>size)throw Error('format')
      if(seen>=36&&seen-data.length<36&&
        (new TextDecoder().decode(head.subarray(0,32))!=='3D Geometry File Format       80'||new DataView(head.buffer).getUint32(32,true)!==1))throw Error('format')
      controller.enqueue(data)
    },
    flush(){
      const v=new DataView(tail.buffer)
      if(seen!==size||v.getUint32(0,true)!==0x7fff||v.getBigUint64(4,true)!==8n||v.getBigUint64(12,true)!==BigInt(size))throw Error('format')
    }
  })
}
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||''
  if(!/^https:\/\/(corearc\.kr|chatgpt\.com|[a-z0-9.-]+\.(oaiusercontent\.com|openai\.com|chatgpt\.com))$/.test(origin))return new Response(null,{status:403})
  const headers={'Cache-Control':'private, no-store','Access-Control-Allow-Origin':origin,Vary:'Origin',
    'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'content-type',
    'X-Content-Type-Options':'nosniff'}
  const end=(status:number)=>new Response(null,{headers,status})
  const json=(body:unknown)=>Response.json(body,{headers})
  if(req.method==='OPTIONS')return end(204)
  if(req.method!=='POST'||!req.body)return end(405)
  const size=Number(req.headers.get('content-length'))
  const type=req.headers.get('content-type')?.split(';')[0]
  try{
    if(type==='application/octet-stream'){
      if(!Number.isSafeInteger(size)||size<256||size>max)return end(413)
      await prepare()
      const slot=String(Math.floor(Date.now()/hour))
      // Bound anonymous storage per hour even when a client ignores UI limits.
      const recent=await api('/object/list/'+bucket,{prefix:'',search:slot+'-',limit:256})
      if(recent.length>=256)return end(429)
      const owner=hex(crypto.getRandomValues(new Uint8Array(32)))
      const secret=await access(owner)
      const expires=Date.now()+ttl
      const vault=await archive(storage(slot),secret)
      await vault.save(req.body.pipeThrough(checked(size)),{expires})
      return json({token:slot+'.'+secret,owner:slot+'.'+owner,expires})
    }
    if(type!=='text/plain'||!size||size>512)return end(400)
    const {action,token}=await req.json()
    if(!['info','download','revoke'].includes(action)||typeof token!=='string'||!/^\d{6}\.[a-f0-9]{64}$/.test(token))return end(400)
    const [slot,raw]=token.split('.')
    if((Number(slot)+1)*hour+ttl<=Date.now())return end(410)
    const secret=action==='revoke'?await access(raw):raw
    const vault=await archive(storage(slot),secret)
    const info=await vault.manifest()
    if(!info||!(info.metadata?.expires>Date.now()))return end(410)
    if(action==='revoke'){
      const prefix=slot+'-'+await sha('index:'+secret)+'-'
      await remove([prefix+'manifest',...Array.from({length:info.count},(_,i)=>prefix+info.prefix+i)])
      if(await vault.manifest())return end(503)
      return end(204)
    }
    if(action==='info')return json({expires:info.metadata.expires,size:info.size})
    return new Response(vault.read(info),{headers:{...headers,'Content-Type':'application/octet-stream',
      'Content-Disposition':'attachment; filename="IDEASTAGE.3dm"'}})
  }catch(e){return end(e instanceof Error&&e.message==='format'?422:503)}
})
