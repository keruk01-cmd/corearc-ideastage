const endpoint='https://flxwmafcbzrpwhtpnzzc.supabase.co/functions/v1/ideastage-pilot'
const policy='pilot-1',store='ideastage:'+policy
const $=id=>document.getElementById(id)
function read(){
  try{
    const p=JSON.parse(localStorage.getItem(store))
    if(p?.until>Date.now()&&/^[0-9a-f]{64}$/.test(p.key))return p
  }catch{}
}
async function request(action,key,extra={}){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),12000)
  try{
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({policy,action,key,...extra}),credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})
    if(!r.ok)throw Error('pilot')
  }finally{clearTimeout(timer)}
}
// Keep the original key, consent deadline and notice across viewer releases.
// A pending opt-in never authorizes uploads until the server confirms it.
let registration
function register(){
  const pending=read()
  if(!pending?.pending)return Promise.resolve()
  if(registration)return registration
  registration=(async()=>{
    try{
      await request('enable',pending.key)
      const latest=read()
      if(latest?.key===pending.key&&latest.pending)
        localStorage.setItem(store,JSON.stringify({key:pending.key,until:pending.until,enabled:true}))
    }catch{} // Retry with the same key when the connection or widget returns.
    finally{registration=null;sync()}
  })()
  sync()
  return registration
}
function sync(){
  const state=read()
  $('shareLines').hidden=!state?.enabled
  $('studySettings').hidden=!state
  $('consent').textContent=state?'Stop sharing & delete samples':'ACCEPT'
  $('studySettings').textContent=state?.pending?(registration?'Study · Connecting…':'Study · Pending'):'Study settings'
  $('pilotInfo').textContent=state?.pending?'Your choice is saved. Sharing starts after the server confirms it.':state?.enabled?'Sharing until '+new Date(state.until).toLocaleDateString('en-US')+'.':state?'Sharing is off. Retry deletion.':''
}
export function initPilot(currentLines){
  sync()
  void register()
  window.addEventListener('online',register)
  window.addEventListener('pageshow',register)
  // Remember presentation separately from permission, including after withdrawal.
  const seen=store+'-intro'
  const dialog=$('policy')
  function openPolicy(auto=false){
    sync()
    try{
      if(auto&&localStorage.getItem(seen))return
      localStorage.setItem(seen,'1')
      if(auto&&read())return
    }catch{if(auto)return}
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)||document.hidden)return
      observer.disconnect()
      document.removeEventListener('visibilitychange',observe)
      openPolicy(true)
    })
    function observe(){
      observer.disconnect()
      if(!document.hidden)observer.observe($('scene'))
    }
    document.addEventListener('visibilitychange',observe)
    observe()
  }
  window.addEventListener('storage',sync)
  window.addEventListener('pageshow',sync)
  $('studySettings').onclick=()=>{void register();openPolicy()}
  dialog.addEventListener('close',()=>{try{localStorage.setItem(seen,'1')}catch{}})
  $('closePolicy').onclick=()=>$('policy').close()
  let caseId
  $('shareLines').onclick=async()=>{
    const button=$('shareLines')
    button.disabled=true
    try{
      if(caseId){
        await removeSample(caseId)
        caseId=null
        $('pilotInfo').textContent='Sample removed.'
      }else{
        const lines=currentLines()
        if(!lines){$('pilotInfo').textContent='Draw a sketch first.';return}
        caseId=await submitSample(pilotSample(lines))
        if(!caseId)throw Error('sample')
        $('pilotInfo').textContent='Sketch lines shared for the study.'
      }
      button.textContent=caseId?'Remove shared sketch':'Share current sketch lines'
    }catch{$('pilotInfo').textContent='Could not confirm the request. Try again.'}
    finally{button.disabled=false}
  }
  $('consent').onclick=async()=>{
    const prior=read()
    $('consent').disabled=true
    $('pilotInfo').textContent='Please wait…'
    try{
      if(prior){
        localStorage.setItem(store,JSON.stringify({key:prior.key,until:prior.until,enabled:false}))
        await registration
        await request('withdraw',prior.key)
        localStorage.removeItem(store)
      }else{
        const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
        const until=Date.now()+30*86400000
        localStorage.setItem(store,JSON.stringify({enabled:false,pending:true,key,until}))
        dialog.close()
        void register()
        return
      }
      sync()
      dialog.close()
    }catch{
      sync()
      $('pilotInfo').textContent=prior?'Could not confirm deletion. Please retry.':'Could not join. Check your connection and storage settings.'
    }finally{$('consent').disabled=false}
  }
}
// Capture only submitted ink. No model pixels, raw stroke history or drafts.
export function pilotSample(canvas){
  const state=read()
  if(state?.pending)void register()
  if(!state?.enabled)return
  for(const size of [800,512,320]){
    const image=document.createElement('canvas')
    const scale=Math.min(1,size/Math.max(canvas.width,canvas.height))
    image.width=Math.max(1,Math.floor(canvas.width*scale))
    image.height=Math.max(1,Math.floor(canvas.height*scale))
    image.getContext('2d').drawImage(canvas,0,0,image.width,image.height)
    const ink=image.toDataURL().split(',')[1]
    if(ink.length<=180000)return {key:state.key,id:crypto.randomUUID(),ink}
  }
}
export async function submitSample(sample){
  const state=read()
  if(!sample||!state?.enabled||state.key!==sample.key)return
  const {id,ink}=sample
  await request('submit',state.key,{id,ink})
  return id
}
export async function removeSample(id){
  const state=read()
  if(state&&id)await request('remove',state.key,{id})
}
