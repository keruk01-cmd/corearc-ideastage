import {client} from './hosted';
import {useState} from 'react';
import {useChatGPTSession} from './SessionGate';
export default function ChatGPTConnection({busy}:{busy:boolean}){
 const {status,refresh}=useChatGPTSession();const [error,setError]=useState('');
 const change=async(route:string,model?:string)=>{try{const r=await fetch('/api/chatgpt/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model})});if(!r.ok)throw Error();await refresh();setError('');}catch{setError('연결 설정을 변경하지 못했습니다.');}};
 if(client)return <button className="setting-row" disabled={busy} onClick={()=>void client!.auth.signOut({scope:'local'})}>Google 계정 로그아웃</button>;
 if(status?.mode==='company')return <p className="context-note">{status.localDevelopment?'로컬 API 키':'회사 API 키'} {status.connected?'설정됨':'설정 대기'}</p>;
 if(!status?.connected)return null;
 return <details className="chatgpt-connection"><summary>ChatGPT 연결됨</summary><small>{status.account}</small>
  <button className="text-button" disabled={busy} onClick={()=>void change('logout')}>로그아웃</button>
  <p className="context-note">앱 자체의 요청 횟수 제한은 없습니다. 본인의 ChatGPT 사용 한도가 적용됩니다.</p>{error&&<p role="alert">{error}</p>}
 </details>;
}
