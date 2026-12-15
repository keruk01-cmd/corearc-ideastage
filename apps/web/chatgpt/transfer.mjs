// File references are transient. Never persist the signed URL or put it in an error.
export function allowedFile(value){
  try{
    const u=new URL(value)
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
      (u.hostname==='files.openai.com'||u.hostname.endsWith('.oaiusercontent.com')||
       (u.hostname==='chatgpt.com'&&/^\/backend-api\/(files\/|estuary\/content(?:\/|$))/.test(u.pathname)))
  }catch{return false}
}
export class TransferError extends Error {}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function getBlob(url){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000)
  try{
    const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal})
    if(!response.ok)throw new TransferError([401,403,404,410].includes(response.status)?
      '3DM 링크가 만료됐거나 접근 권한이 없습니다.':'3DM 서버 응답 오류 · '+response.status)
    const limit=64*1024*1024
    if(Number(response.headers.get('content-length'))>limit)throw new TransferError('64MB 이하의 원본 3DM이 필요합니다.')
    const file=await response.blob()
    if(file.size>limit)throw new TransferError('64MB 이하의 원본 3DM이 필요합니다.')
    if(!(await file.slice(0,24).text()).startsWith('3D Geometry File Format'))
      throw new TransferError('다운로드한 데이터가 3DM 파일이 아닙니다.')
    return file
  }finally{clearTimeout(timer)}
}
export async function downloadOriginal(source,waiting){
  let reason
  const api=()=>window.openai?.getFileDownloadUrl
  let used=false
  for(const delay of [0,250,750,1400]){
    if(delay)await pause(delay)
    if(waiting())return
    const urls=[]
    if(!used&&allowedFile(source.url)){urls.push(source.url);used=true}
    for(const fresh of [false,true]){
      if(waiting())return
      if(fresh){
        if(!source.fileId||!api())continue
        let timeout
        try{
          const ref=await Promise.race([
            window.openai.getFileDownloadUrl({fileId:source.fileId}),
            new Promise((_,reject)=>{timeout=setTimeout(reject,5000)})
          ])
          const url=typeof ref==='string'?ref:ref?.downloadUrl||ref?.download_url
          if(allowedFile(url))urls.push(url)
        }catch{}finally{clearTimeout(timeout)}
      }
      if(waiting())return
      const url=urls.shift()
      if(!url)continue
      try{return await getBlob(url)}
      catch(e){
        reason=e instanceof TransferError?e:new TransferError('3DM 다운로드가 차단되었거나 연결이 끊겼습니다.')
        if(reason.message.startsWith('64MB'))throw reason
      }
    }
    if(delay>=250&&api()&&reason)break
  }
  throw reason||new TransferError('ChatGPT에서 원본 파일을 받을 수 없습니다. 이 대화에 완성된 3DM 원본을 다시 연결해 주세요.')
}
