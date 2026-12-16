// A card must still hold its private capability. Never store the ticket,
// a file ID, a URL, a filename or a plaintext model in the device database.
import {digest} from './diagnostics.mjs'
const encode=s=>new TextEncoder().encode(s)
const chunkSize=1024*1024
async function keys(ticket){
  const id=await digest(encode('lookup:'+ticket))
  const raw=await crypto.subtle.digest('SHA-256',encode('archive:'+ticket))
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
  return {id,key}
}
function access(id,value){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('ideastage-archives',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('encrypted')
    open.onerror=open.onblocked=()=>reject(Error('storage'))
    open.onsuccess=()=>{
      const db=open.result
      try{
        const tx=db.transaction('encrypted',value?'readwrite':'readonly')
        const store=tx.objectStore('encrypted')
        const item=value?store.put(value,id):store.get(id)
        tx.oncomplete=()=>resolve(item.result)
        tx.onabort=()=>reject(Error('storage'))
      }catch(e){reject(e)}
      finally{db.close()}
    }
  })
}
function params(iv,i,count,hash){
  const nonce=new Uint8Array(12)
  nonce.set(iv)
  new DataView(nonce.buffer).setUint32(8,i)
  return {name:'AES-GCM',iv:nonce,additionalData:encode(count+':'+hash)}
}
export async function remember(ticket,blob,hash){
  try{
    const {id,key}=await keys(ticket)
    const iv=crypto.getRandomValues(new Uint8Array(8)),parts=[]
    const count=Math.ceil(blob.size/chunkSize)
    for(let i=0;i<count;i++){
      const bytes=await blob.slice(i*chunkSize,(i+1)*chunkSize).arrayBuffer()
      parts.push(await crypto.subtle.encrypt(params(iv,i,count,hash),key,bytes))
    }
    await access(id,{iv,hash,data:new Blob(parts)})
  }catch{} // A quota or private-browsing failure must never block the model.
}
export async function restore(ticket){
  try{
    const {id,key}=await keys(ticket)
    const entry=await Promise.race([access(id),new Promise(resolve=>setTimeout(resolve,1500))])
    if(!entry)return
    const {iv,hash,data}=entry,stride=chunkSize+16
    const count=Math.ceil(data.size/stride),parts=[]
    if(!count)return
    for(let i=0;i<count;i++){
      const bytes=await data.slice(i*stride,(i+1)*stride).arrayBuffer()
      parts.push(await crypto.subtle.decrypt(params(iv,i,count,hash),key,bytes))
    }
    return {blob:new Blob(parts),hash}
  }catch{} // A damaged entry falls through to the normal download paths.
}

// Some cards deliver only a refreshed file URL. Bind a random key to this
// widget's private state and file ID. Never recover by filename or URL alone.
export async function cardKey(host,fileId,create=false){
  try{
    if(!fileId||!host?.setWidgetState)return
    const binding=await digest(encode('ideastage:file:'+fileId))
    const state=host.widgetState||{}
    const saved=state.privateContent?.archive
    if(saved?.binding===binding&&/^[a-f0-9]{64}$/.test(saved.secret))return 'card:'+saved.secret
    if(!create)return
    const secret=await digest(crypto.getRandomValues(new Uint8Array(32)))
    host.setWidgetState({...state,privateContent:{...state.privateContent,archive:{binding,secret}}})
    return 'card:'+secret
  }catch{} // Storage and widget persistence are both optional.
}

// Store only the durable locator in the card's private state, never a signed URL.
export async function archiveTicket(host,fileId,ticket){
  try{
    if(!host||!fileId)return
    const binding=await digest(encode('ideastage:file:'+fileId))
    const state=host.widgetState||{},prior=state.privateContent?.durable
    const valid=value=>typeof value==='string'&&/^a1\.[a-f0-9]{64}$/.test(value)
    if(prior?.binding===binding&&valid(prior.ticket))return prior.ticket
    if(valid(ticket)&&host.setWidgetState){
      host.setWidgetState({...state,privateContent:{...state.privateContent,durable:{binding,ticket}}})
      return ticket
    }
  }catch{}
}
