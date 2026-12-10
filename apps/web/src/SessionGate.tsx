import {hosted,studioFetch,workspaceKey} from './hosted';
import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
export type ChatGPTStatus={mode?:'company';localDevelopment?:boolean;localChatGPT:boolean;connected:boolean;account:string;model:string;models:{id:string;name:string}[]};
const SessionContext=createContext<{status:ChatGPTStatus|null;refresh:()=>Promise<void>;selectModel:(model:string)=>Promise<void>}>({status:null,refresh:async()=>{},selectModel:async()=>{}});
export const useChatGPTSession=()=>useContext(SessionContext);
export default function SessionGate({children}:{children:ReactNode}){
 const [status,setStatus]=useState<ChatGPTStatus|null>(null),[entered,setEntered]=useState(false),[phase,setPhase]=useState<'loading'|'ready'|'error'|'unavailable'>('loading'),[waiting,setWaiting]=useState(false);
 const mounted=useRef(false),pending=useRef(false);
 const refresh=useCallback(async()=>{
  if(pending.current)return;pending.current=true;
  const markDisconnected=()=>setStatus(previous=>previous?.mode==='company'?{...previous,connected:false}:null);
  try{
   const r=await studioFetch('/api/chatgpt/status',{cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(r.status===404){if(mounted.current){setPhase('unavailable');markDisconnected();}return;}
   if(!r.ok)throw Error('connection');const next=await r.json();
   if((next.localChatGPT!==true&&next.mode!=='company')||typeof next.connected!=='boolean')throw Error('connection');
   if(mounted.current){setStatus(next);setPhase('ready');if(next.connected||next.mode==='company'){setEntered(true);setWaiting(false);}}
  }catch{if(mounted.current){setPhase('error');markDisconnected();}}finally{pending.current=false;}
 },[]);
 useEffect(()=>{mounted.current=true;void refresh();const focus=()=>void refresh();const message=(event:MessageEvent)=>{if(event.origin===location.origin&&event.data?.type==='ideation-login-complete')void refresh();};window.addEventListener('focus',focus);window.addEventListener('message',message);return()=>{mounted.current=false;window.removeEventListener('focus',focus);window.removeEventListener('message',message);};},[refresh]);
 useEffect(()=>{const timer=setInterval(()=>void refresh(),waiting?1500:10000);return()=>clearInterval(timer);},[waiting,refresh]);
 const connected=phase==='ready'&&status?.connected===true;
 const showWorkspace=entered&&(connected||status?.mode==='company'||phase==='error'||phase==='unavailable');
 const selectModel=async(model:string)=>{if(hosted&&status?.models.some(item=>item.id===model)){localStorage.setItem(workspaceKey('ideastage-model'),model);setStatus({...status,model});return;}const r=await studioFetch('/api/chatgpt/model',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model}),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('model');const next=await r.json();if(!next.connected||next.model!==model)throw Error('model');setStatus(next);};
 if(!entered&&phase==='loading')return <main className="login-screen" role="status" aria-label="작업 공간 여는 중"><span className="spinner"/></main>;
 return <SessionContext.Provider value={{status,refresh,selectModel}}>
  {entered&&<div hidden={!showWorkspace} inert={!showWorkspace}>{children}</div>}
  {!showWorkspace&&<main className="login-screen"><section className="login-card glass" aria-label="로그인">
   <h1>ideastage</h1>
   {phase==='loading'?<p role="status">연결 확인 중…</p>:<>
    <p>{entered?'작업은 보존됩니다. 다시 로그인해 주세요.':'ChatGPT로 로그인하고 시작하세요.'}</p>
    {phase==='ready'&&<form action="/api/chatgpt/login" method="post" target="_blank" onSubmit={()=>setWaiting(true)}><button data-oai-siwc-button className="primary wide">Continue with ChatGPT</button></form>}
    {waiting&&phase==='ready'&&<p className="context-note" role="status">열린 로그인 창에서 완료하면 자동으로 시작합니다.</p>}
    {phase==='error'&&<p role="alert">로그인 서버에 연결하지 못했습니다. 로컬 실행 상태와 연결을 확인해 주세요.</p>}
    {phase==='unavailable'&&<p role="alert">이 실행 환경에는 ChatGPT 로그인이 연결되지 않았습니다. 로컬 시연판으로 접속해 주세요.</p>}
    <button className="text-button" onClick={()=>void refresh()}>연결 다시 확인</button>
    <small>AI 요청에 본인의 ChatGPT 사용 한도를 사용합니다.</small>
    <details className="login-help"><summary>회사 계정으로 로그인되지 않나요?</summary>
     <p>조직에서 OSS 앱의 ChatGPT 플랜 사용을 제한하면 로그인이 차단됩니다. 관리자에게 아래 설정을 확인해 달라고 요청하세요.</p>
     <p>글로벌 관리자 콘솔 → 외부 액세스 → 모든 오픈 소스 소프트웨어(OSS) → ChatGPT 플랜 사용</p>
     <p>플랜·워크스페이스·개별 앱 제한도 적용됩니다. 관리자 허용 후 다시 로그인하세요.</p>
     <a href="https://admin.openai.com" target="_blank" rel="noreferrer">관리자 콘솔 열기</a>
    </details>
   </>}
  </section></main>}
 </SessionContext.Provider>;
}
