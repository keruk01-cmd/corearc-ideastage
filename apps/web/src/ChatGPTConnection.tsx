import {useState} from 'react';
import {useChatGPTSession} from './SessionGate';
export default function ChatGPTConnection({busy}:{busy:boolean}){
 const {status,refresh}=useChatGPTSession();const [error,setError]=useState('');
 const change=async(route:string,model?:string)=>{try{const r=await fetch('/api/chatgpt/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model})});if(!r.ok)throw Error();await refresh();setError('');}catch{setError('연결 설정을 변경하지 못했습니다.');}};
 if(!status?.connected)return null;
 return <details className="chatgpt-connection"><summary>ChatGPT 연결됨</summary><small>{status.account}</small>
  <label className="field">AI 모델<select aria-label="ChatGPT 모델" disabled={busy} value={status.model} onChange={e=>void change('model',e.target.value)}>{status.models.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
  <button className="text-button" disabled={busy} onClick={()=>void change('logout')}>로그아웃</button>
  <p className="context-note">시연 요청은 최대 20회이며 실패도 포함됩니다.</p>{error&&<p role="alert">{error}</p>}
 </details>;
}
