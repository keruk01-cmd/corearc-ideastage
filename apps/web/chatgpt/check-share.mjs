// Synthetic Rhino fixture only. Never print or persist link capabilities.
import assert from 'node:assert/strict'
import init from 'rhino3dm'
import {archive} from './archive.mjs'
import {example} from './example.mjs'
const url='https://flxwmafcbzrpwhtpnzzc.supabase.co/functions/v1/ideastage-share'
const data=Buffer.from(archive(await init(),example.parts))
const send=(body,type='text/plain')=>fetch(url,{method:'POST',headers:{Origin:'https://corearc.kr','Content-Type':type},body})
const call=(action,token)=>send(JSON.stringify({action,token}))
const bad=Buffer.from(data);bad[bad.length-1]^=1
const rejected=await send(bad,'application/octet-stream')
assert.equal(rejected.status,422)
const response=await send(data,'application/octet-stream')
assert.equal(response.status,200)
const {owner,token,expires}=await response.json()
try{
  assert.notEqual(owner,token)
  const meta=await call('info',token)
  assert.equal(meta.status,200)
  assert.equal((await meta.json()).size,data.length)
  assert(expires>Date.now()+6*86400000&&expires<Date.now()+8*86400000)
  assert.equal((await call('revoke',token)).status,410)
  const result=await call('download',token)
  assert(result.ok&&data.equals(Buffer.from(await result.arrayBuffer())))
  console.log('PASS live private export, invalid trailer rejected, expiry, recipient cannot revoke, byte-identical download')
}finally{
  assert.equal((await call('revoke',owner)).status,204)
  assert.equal((await call('download',token)).status,410)
  console.log('PASS revoked link inaccessible')
}
