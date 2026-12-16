import {zipSync} from 'three/addons/libs/fflate.module.js'
const $=id=>document.getElementById(id)
const apple=()=>/iPad|iPhone|iPod/.test(navigator.userAgent+' '+navigator.platform)||
  (navigator.maxTouchPoints>0&&/Mac/.test(navigator.platform))
function supported(file){
  try{return !!navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))}
  catch{return false}
}
function download(file){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file);a.download=file.name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
// Use a new, non-renewable capability. Never put the ChatGPT URL, full
// chat ticket, file bytes, filename, or study key in a browser link.
async function browserLink(ticket,hash,settings){
  const response=await fetch('https://corearc.kr/api/ideastage-mcp',{
    method:'POST',headers:{'Content-Type':'text/plain'},body:'share:'+ticket,
    cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
    signal:AbortSignal.timeout(12000)
  })
  if(!response.ok)throw Error('handoff')
  const token=await response.text()
  if(!/^[-\w]{24}\.[-\w]{48,}$/.test(token))throw Error('handoff')
  return 'https://corearc.kr/ideastage/view#share='+token+'!'+hash+'!'+encodeURIComponent(settings)
}
export function takeHandoff(){
  if(parent!==window||!location.hash.startsWith('#share='))return
  const [relayTicket,sha256,encoded]=location.hash.slice(7).split('!')
  history.replaceState(null,'',location.pathname)
  if(!/^[-\w]{24}\.[-\w]{48,}$/.test(relayTicket)||!/^[a-f0-9]{64}$/.test(sha256))return
  try{
    const settings=decodeURIComponent(encoded)
    if(!/^\{.*\}$/.test(settings))return
    JSON.parse(settings)
    return {relayTicket,sha256,settings,fileName:'IDEASTAGE.3dm'}
  }catch{}
}
export async function shareArchive({blob,name,ticket,hash,settings,receipt,openBrowser,fromBrowser}){
  const file=new File([blob],name,{type:'application/octet-stream'})
  const info=name+' · '+(file.size<1048576?Math.ceil(file.size/1024)+' KB':(file.size/1048576).toFixed(1)+' MB')
  const sheet=$('exportSheet'),native=$('nativeShare'),browser=$('browserShare'),zip=$('zipShare')
  const message=text=>$('exportInfo').textContent=text
  function save(){
    sheet.close()
    download(file)
    receipt('다운로드 요청 · 다운로드 목록을 확인하세요',info)
  }
  async function send(item){
    try{
      await navigator.share({files:[item]})
      sheet.close()
      return true
    }catch(e){
      if(e.name==='AbortError'){
        sheet.close()
        receipt('공유를 취소했습니다',item.name)
        return true
      }
      return false
    }
  }
  const available=supported(file)
  // Preserve user activation by invoking Web Share before the first await.
  const direct=available&&!fromBrowser&&navigator.userActivation?.isActive!==false
  if(direct&&await send(file))return
  if(!apple()&&!fromBrowser&&(!available||direct))return save()
  native.hidden=!available
  browser.hidden=!ticket||fromBrowser
  zip.hidden=!supported(new File([''],'IDEASTAGE.zip',{type:'application/zip'}))
  message(available&&!direct?info:'앱에서 3DM 공유창을 열 수 없습니다. 가능한 방법을 선택하세요.')
  $('saveFile').onclick=save
  $('closeExport').onclick=()=>sheet.close()
  native.onclick=async()=>{
    if(!await send(file))message('3DM 공유가 제한됐습니다. 다른 방법을 선택하세요.')
  }
  zip.textContent='ZIP으로 공유'
  zip.onclick=async()=>{
    zip.disabled=true
    try{
      const bytes=new Uint8Array(await file.arrayBuffer())
      const safe=file.name.replace(/[^a-zA-Z0-9가-힣_. -]/g,'_')
      const archive=new File([zipSync({[safe]:bytes},{level:0})],'IDEASTAGE.zip',{type:'application/zip'})
      if(!sheet.open)return
      zip.textContent='ZIP 공유창 열기'
      zip.onclick=async()=>{if(!await send(archive))message('ZIP 공유가 제한됐습니다.')}
      if(navigator.userActivation?.isActive!==false)await zip.onclick()
      else message('ZIP 준비 완료 · 버튼을 한 번 더 누르세요.')
    }catch{message('ZIP을 준비하지 못했습니다.')}
    finally{zip.disabled=false}
  }
  browser.disabled=false
  browser.onclick=async()=>{
    browser.disabled=true
    message('브라우저 공유 준비 중…')
    try{
      const href=await browserLink(ticket,hash,settings)
      if(!sheet.open)return
      await openBrowser(href)
      message('브라우저에서 다른 앱으로 공유를 누르세요. 연결은 5분 동안 유효합니다.')
    }catch{message('브라우저 연결 실패 · 원본 연결이 만료되었거나 앱이 외부 열기를 제한했습니다.')}
    finally{browser.disabled=false}
  }
  sheet.onclose=()=>{
    for(const b of [native,browser,zip,$('saveFile')])b.onclick=null
  }
  sheet.showModal()
}
