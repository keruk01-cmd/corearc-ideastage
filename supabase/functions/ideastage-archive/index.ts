import {archive,capability} from './store.mjs'
const bucket='ideastage-archives'
const base=Deno.env.get('SUPABASE_URL')+'/storage/v1'
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const auth={apikey:key,Authorization:'Bearer '+key}
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
const end=(status:number)=>new Response(null,{status,headers})
const storage={
  async get(path:string){
    const res=await fetch(base+'/object/authenticated/'+bucket+'/'+path,{headers:auth})
    if(!res.ok){
      if([400,404].includes(res.status))return
      throw Error('read')
    }
    return new Uint8Array(await res.arrayBuffer())
  },
  async put(path:string,bytes:Uint8Array){
    const res=await fetch(base+'/object/'+bucket+'/'+path,{method:'POST',headers:{
      ...auth,'Content-Type':'application/octet-stream','x-upsert':'false','cache-control':'0'
    },body:bytes})
    if(res.ok)return true
    if([400,409].includes(res.status))return false
    throw Error('write')
  }
}
async function ensurePrivate(){
  const url=base+'/bucket/'+bucket
  let res=await fetch(url,{headers:auth})
  if([400,404].includes(res.status)){
    await fetch(base+'/bucket',{method:'POST',headers:{...auth,'Content-Type':'application/json'},
      body:JSON.stringify({id:bucket,name:bucket,public:false,file_size_limit:5242880,allowed_mime_types:['application/octet-stream']})})
    res=await fetch(url,{headers:auth})
  }
  if(!res.ok||(await res.json()).public!==false)throw Error('bucket')
}
// No arbitrary writes. Fetch only a Rhino file from the same trusted hosts as the MCP.
function allowed(value:string){
  const u=new URL(value)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
    (u.hostname==='files.openai.com'||u.hostname.endsWith('.oaiusercontent.com')||
    (u.hostname==='chatgpt.com'&&/^\/backend-api\/(files\/|estuary\/content(?:\/|$))/.test(u.pathname)))
}
async function original(url:string){
  for(let hop=0;hop<3;hop++){
    if(!allowed(url))return
    const res=await fetch(url,{redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(45000)})
    if(res.status===200)return res.body
    await res.body?.cancel()
    const location=res.headers.get('location')
    if(!location||![301,302,303,307,308].includes(res.status))return
    url=new URL(location,url).href
  }
}
Deno.serve(async req=>{
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return end(405)
  if(!Number(req.headers.get('content-length'))||Number(req.headers.get('content-length'))>20000)return end(413)
  try{
    const {action,secret,fileId,url}=await req.json()
    if(action==='probe'){
      // A single fixed non-model object tests real private writes and subsequent reads across deployments.
      await ensurePrivate()
      const text='3D Geometry File Format | IDEASTAGE storage probe only'
      const test=await archive(storage,await capability('probe','v1'))
      const info=await test.manifest()||await test.save(new Response(text).body)
      return end(await new Response(test.read(info)).text()===text?204:503)
    }
    if(!['open','save'].includes(action)||typeof secret!=='string'||!/^[a-f0-9]{64}$/.test(secret))return end(400)
    const source=await archive(storage,secret)
    let info=await source.manifest()
    if(!info&&action==='save'){
      if(typeof fileId!=='string'||!fileId||fileId.length>512||typeof url!=='string'||url.length>12000||
         !allowed(url)||secret!==await capability(fileId,url))return end(400)
      const body=await original(url)
      if(!body)return end(404)
      await ensurePrivate()
      info=await source.save(body)
    }
    if(!info)return end(404)
    return new Response(source.read(info),{headers:{...headers,'Content-Type':'application/octet-stream',
      'X-Archive-Bytes':String(info.size)}})
  }catch{return end(503)}
})
