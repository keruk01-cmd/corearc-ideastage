// Write/delete only. The viewer creates its own random revocation key after consent.
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||''
  if(!/^https:\/\/(corearc\.kr|chatgpt\.com|[a-z0-9.-]+\.(oaiusercontent\.com|openai\.com|chatgpt\.com))$/.test(origin))return new Response(null,{status:403})
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS',
    'Access-Control-Allow-Headers':'content-type','Cache-Control':'no-store',Vary:'Origin'}
  const end=(status:number)=>new Response(null,{status,headers})
  if(req.method==='OPTIONS')return end(204)
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return end(400)
  const length=Number(req.headers.get('content-length'))
  if(!length||length>190000)return end(413)
  try{
    const body=await req.json()
    const {action,key,id=null,memo='',ink=''}=body
    if(body.policy!=='pilot-1'||typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key)||
       !['enable','withdraw','submit','remove'].includes(action))return end(400)
    if(['submit','remove'].includes(action)&&!/^\w{8}-\w{4}-4\w{3}-\w{4}-\w{12}$/.test(id))return end(400)
    if(action==='submit'){
      if(typeof memo!=='string'||memo.length>500||typeof ink!=='string'||ink.length>180000||
         !/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(ink))return end(400)
      const bytes=Uint8Array.from(atob(ink.slice(0,32)),c=>c.charCodeAt(0))
      const view=new DataView(bytes.buffer)
      if(view.getUint32(16)>800||view.getUint32(20)>800)return end(400)
    }else if(ink||memo)return end(400)
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
    const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
    const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const result=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/ideastage_pilot_submit',{
      method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
      body:JSON.stringify({p_action:action,p_hash:hash,p_id:id,p_memo:memo,p_ink:ink})
    })
    if(!result.ok)return end(503)
    return end((await result.json())===true?204:409)
  }catch{return end(400)}
})
