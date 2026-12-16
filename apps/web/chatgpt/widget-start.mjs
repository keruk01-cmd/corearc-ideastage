// Only check at startup. Replacing a mounted card would discard ink and camera state.
export function startWidget(bundled,release){
  if(parent===window)return bundled()
  const base='https://corearc.kr/ideastage/'
  const pending=[]
  function collect(e){
    if(e.source===parent&&e.data?.jsonrpc==='2.0'&&
       ['ui/notifications/tool-input','ui/notifications/tool-result','ui/notifications/host-context-changed'].includes(e.data.method)){
      pending.push(e.data)
    }
  }
  window.addEventListener('message',collect)
  const controller=new AbortController()
  let started=false,script
  const timer=setTimeout(()=>start(bundled),2600)
  function start(run){
    if(started)return
    started=true
    clearTimeout(timer)
    controller.abort()
    script?.remove()
    delete window.ideastageRuntime
    window.removeEventListener('message',collect)
    run()
    for(const data of pending)window.dispatchEvent(new MessageEvent('message',{data,source:parent}))
    pending.length=0
  }
  async function check(){
    const res=await fetch(base+'view-release.json',{cache:'no-store',credentials:'omit',
      redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal})
    if(!res.ok)return start(bundled)
    const {version,runtime,integrity,api}=await res.json()
    if(started)return
    if(api!==1||!/^\d+\.\d+\.\d+$/.test(runtime)||runtime.localeCompare(release,'en',{numeric:true})<=0||
       !/^[a-f0-9]{12}$/.test(version)||!/^sha384-[A-Za-z0-9+/]{64}$/.test(integrity))return start(bundled)
    script=document.createElement('script')
    script.crossOrigin='anonymous'
    script.integrity=integrity
    script.referrerPolicy='no-referrer'
    script.onerror=()=>start(bundled)
    script.onload=()=>start(bundled)
    window.ideastageRuntime=(id,run)=>{
      if(id===version&&typeof run==='function')start(run)
    }
    script.src=base+'viewer-runtime.js?v='+version
    document.head.append(script)
  }
  check().catch(()=>start(bundled))
}
