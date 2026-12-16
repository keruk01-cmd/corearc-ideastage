// Only encrypted objects and opaque identifiers go into the private bucket.
// An authenticated manifest is the commit record. Unfinished uploads never open.
const encode=s=>new TextEncoder().encode(s)
const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',encode(s)))
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
const chunkSize=4*1024*1024
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const join=(list,n)=>{
  const bytes=new Uint8Array(n)
  let i=0
  for(const value of list){bytes.set(value,i);i+=value.length}
  return bytes
}
export async function capability(fileId,url){
  return hex(await digest('ideastage:archive:1:'+JSON.stringify([fileId,url])))
}
export async function archive(storage,secret){
  if(!/^[a-f0-9]{64}$/.test(secret))throw Error('invalid')
  const id=hex(await digest('index:'+secret))
  const key=await crypto.subtle.importKey('raw',await digest('key:'+secret),'AES-GCM',false,['encrypt','decrypt'])
  const parameters=(iv,name)=>({name:'AES-GCM',iv,additionalData:encode(id+':'+name)})
  async function put(name,plain){
    const iv=random(12)
    const cipher=new Uint8Array(await crypto.subtle.encrypt(parameters(iv,name),key,plain))
    return storage.put(id+'/'+name,join([iv,cipher],12+cipher.length))
  }
  async function get(name){
    const data=await storage.get(id+'/'+name)
    if(!data)return
    return new Uint8Array(await crypto.subtle.decrypt(parameters(data.slice(0,12),name),key,data.slice(12)))
  }
  async function manifest(){
    const info=await get('manifest')
    if(info)return JSON.parse(new TextDecoder().decode(info))
  }
  async function save(body,metadata){
    const prefix=hex(random(16))+'-'
    const reader=body.getReader()
    let count=0,size=0,used=0
    const block=new Uint8Array(chunkSize)
    async function flush(){
      if(!used)return
      if(!count&&new TextDecoder().decode(block.subarray(0,23))!=='3D Geometry File Format')throw Error('format')
      if(!await put(prefix+count,block.subarray(0,used)))throw Error('write')
      count++
      used=0
    }
    try{
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        size+=value.length
        for(let i=0;i<value.length;){
          const n=Math.min(value.length-i,chunkSize-used)
          block.set(value.subarray(i,i+n),used)
          i+=n;used+=n
          if(used===chunkSize)await flush()
        }
      }
      await flush()
      if(!count)throw Error('empty')
      const info={prefix,count,size,...(metadata?{metadata}:{} )}
      if(await put('manifest',encode(JSON.stringify(info))))return info
      const winner=await manifest()
      if(!winner)throw Error('manifest')
      return winner
    }finally{await reader.cancel().catch(()=>{})}
  }
  function read({prefix,count,size}){
    let index=0
    return new ReadableStream({async pull(controller){
      const bytes=await get(prefix+index)
      if(!bytes||bytes.length!==Math.min(chunkSize,size-index*chunkSize))throw Error('incomplete')
      controller.enqueue(bytes)
      if(++index===count)controller.close()
    }})
  }
  return {manifest,save,read}
}
