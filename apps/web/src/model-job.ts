import {studioFetch} from './hosted';
export async function jobRequest(action:string,ticket:string,signal?:AbortSignal){
 return studioFetch('/api/model-'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(22000)]):AbortSignal.timeout(22000)});
}
export async function cancelJob(ticket:string){
 for(let attempt=0;attempt<3;attempt++){
  try{const r=await jobRequest('cancel',ticket);if(r.ok)return true;}catch{}
 }
 return false;
}
export async function pollJob(ticket:string,signal:AbortSignal,onState?:(queued:boolean)=>void){
 while(true){
  signal.throwIfAborted();
  await new Promise<void>((resolve,reject)=>{
   const abort=()=>{clearTimeout(timer);reject(signal.reason);};
   const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},2000);
   signal.addEventListener('abort',abort,{once:true});
  });
  let r:Response;try{r=await jobRequest('poll',ticket,signal);}catch{signal.throwIfAborted();continue;}
  if(r.status===202){const state=await r.json().catch(()=>({}));if(state.state)onState?.(state.state==="queued");continue;}
  if(r.status===408||r.status===429||r.status>=500)continue;
  return r;
 }
}
