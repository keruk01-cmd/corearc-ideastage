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
  const direct=available&&navigator.userActivation?.isActive!==false
  if(direct&&await send(item,true))return
  if(!apple()&&!hostDownload&&(!available||direct))return save()
  native.hidden=!available
  zip.hidden=(available&&!direct)||!supported(new File([''],'IDEASTAGE.zip',{type:'application/zip'}))
  $('exportFile').textContent=info
  saveFile.disabled=false
  saveFile.classList.toggle('primary',!available)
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
      message('직접 공유가 제한됐습니다. 3DM 파일을 저장한 뒤 공유하세요.')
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
    sheet.onclose=null
  }
  sheet.showModal()
  message(available&&!direct?'파일을 보낼 앱을 선택하세요.':apple()?
    '직접 공유가 제한됐습니다. 저장 후 파일 앱에서 3DM을 길게 눌러 공유하세요.':
    '직접 공유가 제한됐습니다. 3DM 파일을 저장한 뒤 공유하세요.')
}
