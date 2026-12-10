import {useEffect,useState,type ReactNode} from 'react';
import {client,setWorkspaceOwner,studioFetch} from './hosted';

export default function GoogleGate({children}:{children:ReactNode}){
 const [checking,setChecking]=useState(true);
 const [owner,setOwner]=useState(''),[message,setMessage]=useState('로그인 확인 중…');
 useEffect(()=>{
  let sequence=0;
  const {data}=client!.auth.onAuthStateChange((_event,session)=>{
   const current=++sequence;
   if(!session){setChecking(false);setWorkspaceOwner('');setOwner('');setMessage('');return;}
   setChecking(true);
   setOwner(previous=>previous===session.user.id?previous:'');
   setTimeout(async()=>{
    try{
     const response=await studioFetch('/api/chatgpt/status');
     if(current!==sequence)return;
     setChecking(false);
     if(!response.ok){setOwner('');setMessage(response.status===403?'@thesystemlab.com 회사 Google 계정으로 로그인해 주세요.':'연결을 확인하고 다시 로그인해 주세요.');return;}
     setWorkspaceOwner(session.user.id);setOwner(session.user.id);
    }catch{if(current===sequence){setChecking(false);setOwner('');setMessage('서버에 연결할 수 없습니다.');}}
   },0);
  });
  return()=>{sequence++;data.subscription.unsubscribe();};
 },[]);
 if(owner)return <div key={owner}>{children}</div>;
 if(checking)return <main className="login-screen" role="status" aria-label="작업 공간 여는 중"><span className="spinner"/></main>;
 return <main className="login-screen"><section className="login-card glass"><img width="48" height="48" alt="" src={import.meta.env.BASE_URL+"icon.svg"}/><h1>ideastage</h1><p>@thesystemlab.com 계정으로 이용할 수 있습니다.</p><p>채팅, 프로젝트, 모델과 참고 자료는 회사 Supabase에 계정별로 저장되어 PC와 iPad에서 이어서 사용할 수 있습니다. 운영 관리자는 업무 데이터를 조회할 수 있습니다. 장시간 생성은 OpenAI에 작업을 임시 저장하고, 결과 수신 또는 중지 후 삭제를 요청합니다.</p>{message&&<p role="status">{message}</p>}<button className="primary wide" onClick={async()=>{const {error}=await client!.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/ideastage/',queryParams:{prompt:'select_account',hd:'thesystemlab.com'}}});if(error)setMessage('Google 로그인을 시작하지 못했습니다.');}}>회사 Google 계정으로 로그인</button></section></main>;
}
