import {zipSync} from 'three/addons/libs/fflate.module.js'
const $=id=>document.getElementById(id)
const apple=()=>/iPad|iPhone|iPod/.test(navigator.userAgent+' '+navigator.platform)||
  (navigator.maxTouchPoints>0&&/Mac/.test(navigator.platform))
function supported(file){
  try{return !!navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))}
  catch{return false}
}
export function download(file){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file);a.download=file.name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function readBase64(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.slice(reader.result.indexOf(',')+1))
    reader.onerror=reader.onabort=()=>reject(Error('read'))
    reader.readAsDataURL(file)
  })
}
const endpoint='https://flxwmafcbzrpwhtpnzzc.supabase.co/functions/v1/ideastage-share'
const links=new WeakMap()
const validToken=value=>typeof value==='string'&&/^\d{6}\.[a-f0-9]{64}$/.test(value)
async function post(body,signal){
  return fetch(endpoint,{method:'POST',body,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal})
}
function linkControls(blob,file,current,message){
  const create=$('makeLink'),field=$('fileUrl'),copy=$('copyLink'),stop=$('revokeLink'),send=$('sendLink')
  let active=links.get(blob)
  if(active?.expires<=Date.now()){active=null;links.delete(blob)}
  const refresh=()=>{
    $('linkResult').hidden=!active
    create.hidden=!!active
    $('linkNote').hidden=!!active
    field.value=active?'https://corearc.kr/ideastage/share#'+active.token:''
    send.hidden=!navigator.share
    $('expiry').textContent=active?'링크를 가진 누구나 '+new Date(active.expires).toLocaleString('ko-KR',{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})+'까지 다운로드할 수 있습니다.':''
  }
  create.disabled=!!active?.pending||file.size>128*1024*1024
  create.textContent=file.size>128*1024*1024?'링크는 128 MB까지 지원':'3DM 링크 만들기'
  copy.disabled=stop.disabled=false
  const remove=owner=>post(JSON.stringify({action:'revoke',token:owner}),AbortSignal.timeout(20000))
  create.onclick=async()=>{
    if(create.disabled||!current())return
    create.disabled=true
    create.textContent='링크 만드는 중…'
    message('공유용 3DM 사본을 준비하고 있습니다.')
    try{
      const res=await post(file,AbortSignal.timeout(110000))
      if(!res.ok)throw Error(String(res.status))
      const link=await res.json()
      if(!validToken(link.token)||!validToken(link.owner)||link.token===link.owner||!Number.isFinite(link.expires))throw Error('response')
      if(!current()){void remove(link.owner).catch(()=>{});return}
      active=link
      links.set(blob,link)
      refresh()
      message('링크를 복사해 원하는 곳에 보내세요.')
    }catch(err){
      if(current())message(err.message==='429'?'이용량이 많습니다. 잠시 후 다시 시도하세요.':'링크 생성 실패 · 파일 저장을 이용하거나 다시 시도하세요.')
    }finally{
      if(current()){create.disabled=false;create.textContent='3DM 링크 만들기'}
    }
  }
  field.onclick=()=>field.select()
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(field.value);message('링크를 복사했습니다.')}
    catch{if(current()){field.focus();field.select();message('주소를 길게 누른 뒤 복사하세요.')}}
  }
  send.onclick=async()=>{
    try{await navigator.share({url:field.value})}
    catch(err){if(err.name!=='AbortError')message('링크 복사를 이용하세요.')}
  }
  stop.onclick=async()=>{
    if(!active||stop.disabled)return
    const link=active
    stop.disabled=true
    try{
      const res=await remove(link.owner)
      if(res.status!==204&&res.status!==410)throw Error('revoke')
      if(links.get(blob)===link)links.delete(blob)
      if(current()){active=null;refresh();message('공유 링크를 해제했습니다.')}
    }catch{message('링크 해제를 확인하지 못했습니다. 다시 시도하세요.')}
    finally{if(current())stop.disabled=false}
  }
  refresh()
  return ()=>{
    for(const el of [create,copy,send,field,stop])el.onclick=null
    field.value=''
  }
}
let shareId=0
export async function shareArchive({blob,name,receipt,hostDownload}){
  const id=++shareId
  name=name.split(/[\\/]/).pop().replace(/[\x00-\x1f]/g,'_')
  if(!/^.+\.3dm$/i.test(name))name='IDEASTAGE.3dm'
  const file=new File([blob],name,{type:'application/octet-stream'})
  const info=name+' · '+(file.size<1048576?Math.ceil(file.size/1024)+' KB':(file.size/1048576).toFixed(1)+' MB')
  const sheet=$('exportSheet'),native=$('nativeShare'),saveFile=$('saveFile'),zip=$('zipShare')
  // The same dialog node can be reopened while a previous operation is pending.
  const current=()=>id===shareId&&sheet.open
  function message(text){
    if(current())$('exportInfo').textContent=text
  }
  function save(){
    sheet.close()
    download(file)
    receipt(apple()?'파일 앱에 저장한 뒤 파일을 길게 눌러 공유하세요.':'다운로드 요청 · 다운로드 목록을 확인하세요',info)
  }
  async function send(item,direct=false){
    try{
      await navigator.share({files:[item]})
      if(current())sheet.close()
      return true
    }catch(e){
      if(id!==shareId||(!direct&&!sheet.open))return true
      if(e.name==='AbortError'){
        if(!direct)sheet.close()
        receipt('공유를 취소했습니다',item.name)
        return true
      }
      return false
    }
  }
  // Some devices accept a .3dm by extension only, without a generic MIME type.
  const item=supported(file)?file:new File([blob],name)
  const available=item===file||supported(item)
  // Preserve user activation by invoking Web Share before the first await.
  const direct=available&&navigator.userActivation?.isActive!==false&&!links.has(blob)
  if(direct&&await send(item,true))return
  const releaseLink=linkControls(blob,file,current,message)
  native.hidden=!available||direct
  zip.hidden=(available&&!direct)||!supported(new File([''],'IDEASTAGE.zip',{type:'application/zip'}))
  $('exportFile').textContent=info
  saveFile.disabled=false
  $('makeLink').classList.toggle('primary',native.hidden)
  saveFile.textContent='3DM 파일 저장'
  saveFile.onclick=hostDownload?async()=>{
    saveFile.disabled=true
    message('3DM 파일 준비 중…')
    try{
      const data=await readBase64(file)
      if(!current())return
      await hostDownload({uri:'file:///'+encodeURIComponent(name),mimeType:file.type,blob:data})
      if(!current())return
      sheet.close()
      receipt('저장한 3DM 파일을 선택해 공유하세요.',info)
    }catch{
      if(!current())return
      message('저장이 취소되었거나 제한됐습니다.')
      saveFile.textContent='3DM 파일 다운로드'
      saveFile.onclick=save
    }finally{if(current())saveFile.disabled=false}
  }:save
  $('closeExport').onclick=()=>sheet.close()
  native.onclick=async()=>{
    if(!await send(item)){
      zip.hidden=!supported(new File([''],'IDEASTAGE.zip',{type:'application/zip'}))
      message('3DM 링크를 만들거나 파일을 저장하세요.')
    }
  }
  zip.disabled=false
  zip.textContent='ZIP으로 공유'
  zip.onclick=async()=>{
    zip.disabled=true
    try{
      const bytes=new Uint8Array(await file.arrayBuffer())
      if(!current())return
      const safe=file.name.replace(/[^a-zA-Z0-9가-힣_. -]/g,'_')
      const archive=new File([zipSync({[safe]:bytes},{level:0})],'IDEASTAGE.zip',{type:'application/zip'})
      zip.textContent='ZIP 공유창 열기'
      zip.onclick=async()=>{if(!await send(archive))message('ZIP 공유가 제한됐습니다.')}
      if(navigator.userActivation?.isActive!==false)await zip.onclick()
      else message('ZIP 준비 완료 · 버튼을 한 번 더 누르세요.')
    }catch{message('ZIP을 준비하지 못했습니다.')}
    finally{if(current())zip.disabled=false}
  }
  sheet.onclose=()=>{
    // A queued close event can arrive after showModal() for the next request.
    if(sheet.open)return
    for(const b of [native,saveFile,zip,$('closeExport')])b.onclick=null
    releaseLink()
    sheet.onclose=null
  }
  sheet.showModal()
  message(links.has(blob)?'만든 링크를 다시 사용할 수 있습니다.':native.hidden?'링크를 만들거나 파일을 저장하세요.':'파일 또는 링크로 보내세요.')
}
