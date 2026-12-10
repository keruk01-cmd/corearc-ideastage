import { useCallback, useEffect, useRef, useState } from 'react';
import { decideUpdate } from './update-policy.mjs';
const BUILD=import.meta.env.VITE_BUILD_ID || 'development';
export type UpdateStatus='checking'|'current'|'offline'|'available'|'applying'|'error'|'unsupported';
export function useUpdates(dirty:boolean,saving:boolean) {
  const [status,setStatus]=useState<UpdateStatus>('checking');
  const [latest,setLatest]=useState('');
  const [waitingRevision,setWaitingRevision]=useState(0);
  const registration=useRef<ServiceWorkerRegistration | undefined>(undefined);
  const busy=useRef({dirty,saving});busy.current={dirty,saving};
  const reloading=useRef(false);
  const attempt=useCallback(async(manual=false)=>{
    const reg=registration.current;
    if(!reg?.waiting){setStatus('error');return;}
    const channel=new MessageChannel();
    const clients=await new Promise<number>(resolve=>{const timer=setTimeout(()=>resolve(2),1500);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data.count ?? 2);};reg.waiting!.postMessage({type:'CLIENT_COUNT'},[channel.port2]);});
    const policy=decideUpdate({available:true,...busy.current,online:navigator.onLine,otherClients:clients>1,attempted:!manual&&sessionStorage.getItem('ideation-update-attempt')===latest});
    if(policy!=='apply'){setStatus(policy==='offline'?'offline':'available');return;}
    sessionStorage.setItem('ideation-update-attempt',latest);setStatus('applying');
    reg.waiting.postMessage({type:'ACTIVATE_IF_IDLE'});
    setTimeout(()=>{if(!reloading.current)setStatus('error');},10000);
  },[latest]);
  const check=useCallback(async()=>{
    if(!navigator.onLine){setStatus('offline');return;}
    setStatus('checking');
    try{
      const response=await fetch(import.meta.env.BASE_URL+'version.json',{cache:'no-store',signal:AbortSignal.timeout(6000)});
      if(!response.ok)throw new Error();const version=await response.json();
      if(typeof version.build!=='string')throw new Error();setLatest(version.build);
      const reg=registration.current;
      await reg?.update();
      if(version.build===BUILD){setStatus('current');sessionStorage.removeItem('ideation-update-attempt');}
      else setStatus('available');
    }catch{setStatus(navigator.onLine?'error':'offline');}
  },[]);
  useEffect(()=>{
    if(!('serviceWorker' in navigator)||!window.isSecureContext){setStatus('unsupported');return;}
    if(import.meta.env.DEV){setStatus('unsupported');return;}
    let active=true;
    navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js',{scope:import.meta.env.BASE_URL,updateViaCache:'none'}).then(reg=>{
      if(!active)return;registration.current=reg;
      if(reg.waiting)setWaitingRevision(n=>n+1);
      reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller){setStatus('available');setWaitingRevision(n=>n+1);}if(worker.state==='redundant')setStatus('error');});});
      void check();
    }).catch(()=>setStatus('error'));
    const controller=()=>{if(!navigator.serviceWorker.controller||reloading.current)return;if(sessionStorage.getItem('ideation-update-attempt')){reloading.current=true;location.reload();}};
    navigator.serviceWorker.addEventListener('controllerchange',controller);
    const message=(event:MessageEvent)=>{if(event.data?.type==='UPDATE_DEFERRED')setStatus('available');};
    navigator.serviceWorker.addEventListener('message',message);
    const visible=()=>{if(document.visibilityState==='visible')void check();};
    const online=()=>void check();const offline=()=>setStatus('offline');
    document.addEventListener('visibilitychange',visible);window.addEventListener('online',online);window.addEventListener('offline',offline);
    return()=>{active=false;navigator.serviceWorker.removeEventListener('controllerchange',controller);navigator.serviceWorker.removeEventListener('message',message);document.removeEventListener('visibilitychange',visible);window.removeEventListener('online',online);window.removeEventListener('offline',offline);};
  },[check]);
  useEffect(()=>{if(status==='available'&&registration.current?.waiting&&latest&&!dirty&&!saving)void attempt();},[status,latest,dirty,saving,attempt,waitingRevision]);
  return {status,check,apply:()=>attempt(true),build:BUILD};
}
