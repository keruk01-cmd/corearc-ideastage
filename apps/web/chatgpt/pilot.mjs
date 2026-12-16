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
function sync(){
  const state=read()
  $('studySettings').hidden=!state
  $('consent').textContent=state?'Stop sharing & delete samples':'ACCEPT'
  $('pilotInfo').textContent=state?.enabled?'Sharing until '+new Date(state.until).toLocaleDateString('en-US')+'.':state?'Sharing is off. Retry deletion.':''
}
export function initPilot(){
  sync()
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
  $('studySettings').onclick=()=>openPolicy()
  dialog.addEventListener('close',()=>{try{localStorage.setItem(seen,'1')}catch{}})
  $('closePolicy').onclick=()=>$('policy').close()
  $('consent').onclick=async()=>{
    const prior=read()
    $('consent').disabled=true
    $('pilotInfo').textContent='Please wait…'
    try{
      if(prior){
        localStorage.setItem(store,JSON.stringify({...prior,enabled:false}))
        await request('withdraw',prior.key)
        localStorage.removeItem(store)
      }else{
        const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
        localStorage.setItem(store+'-test','1')
        localStorage.removeItem(store+'-test')
        const until=Date.now()+30*86400000
        await request('enable',key)
        localStorage.setItem(store,JSON.stringify({enabled:true,key,until}))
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
