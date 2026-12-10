import {jobTicket,jobAction} from './model-jobs.mjs';
import {handleAPI} from './model-api.mjs';

const SITE='https://corearc.kr';
import referenceGuide from './media-modeling.md';
const models=['gpt-6.2-astra','gpt-6.2-sol','gpt-6.1-terra','gpt-6.1-sol'];
const cors={'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-ideastage-chat,x-ideastage-model','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
const reply=(data,status=200)=>Response.json(data,{status,headers:cors});
Deno.serve(async request=>{
 if(request.headers.get('Origin')!==SITE)return reply({error:'허용되지 않은 출처입니다.'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const url=Deno.env.get('SUPABASE_URL'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 const token=request.headers.get('Authorization');
 if(!token?.startsWith('Bearer '))return reply({error:'로그인이 필요합니다.'},401);
 try{
  const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY'),Authorization:token}});
  if(!auth.ok)return reply({error:'다시 로그인해 주세요.'},401);
  const user=await auth.json();
  if(!user.email_confirmed_at||user.app_metadata?.provider!=='google')return reply({error:'Google 계정으로 로그인해 주세요.'},403);
  const email=String(user.email||'').toLowerCase();
  if(!/^[^@\s]+@thesystemlab\.com$/.test(email))return reply({error:'@thesystemlab.com 회사 계정으로 로그인해 주세요.'},403);
  const db=async(path,method='GET',body)=>{
   const r=await fetch(url+'/rest/v1/'+path,{method,headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   if(!r.ok)throw Error('storage');
   const data=await r.text();return data?JSON.parse(data):null;
  };
  const path=new URL(request.url).pathname.split('/ideastage/').pop();
  const model=request.headers.get('x-ideastage-model')||models[0];
  if(!models.includes(model))return reply({error:'지원하지 않는 모델입니다.'},400);
  const key=Deno.env.get('IDEASTAGE_OPENAI_API_KEY');
  if(path==='api/chatgpt/status'&&request.method==='GET')return reply({mode:'company',localChatGPT:false,connected:!!key,account:'',model,models:models.map(id=>({id,name:id}))});
  if(!['api/model-plan','api/model-start','api/model-poll','api/model-cancel','api/model-release'].includes(path)||request.method!=='POST')return reply({},404);
  const chat=request.headers.get('x-ideastage-chat')||'create';
  if(!/^[a-zA-Z0-9:_-]{1,100}$/.test(chat))return reply({error:'대화 ID가 올바르지 않습니다.'},400);
  const ledger={
   reserve:input=>db('rpc/ideastage_reserve','POST',{p_id:input.requestId,p_user:user.id,p_email:email,p_chat:chat,p_prompt:input.prompt}),
   finish:(id,status,usage,usedModel=model)=>db('ideastage_chat_inputs?id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(user.id),'PATCH',{status,model:usedModel,...usage})
  };
  if(['api/model-poll','api/model-cancel','api/model-release'].includes(path)){
   const {ticket}=await request.json();if(typeof ticket!=='string'||ticket.length>16000)return reply({},400);
   try{const r=await jobAction(path.slice('api/model-'.length),ticket,user.id,service,key,ledger.finish);return reply(r.data,r.status);}catch(e){return reply({error:'작업 상태를 확인할 수 없습니다.'},String(e.code||'').startsWith('ERR_J')?403:503);}
  }
  const internal=new Request(SITE+'/api/model-plan',{method:'POST',headers:{origin:SITE,'content-type':request.headers.get('content-type')||'', 'oai-authenticated-user-id':user.id},body:request.body,duplex:'half'});
  const result=await handleAPI(internal,{OPENAI_API_KEY:key,OPENAI_MODEL:model},{ledger,referenceGuide,backgroundTicket:path==='api/model-start'?(data,input)=>jobTicket(data,input,user.id,service,model):undefined});
  return new Response(result.body,{status:result.status,headers:{...cors,'Content-Type':'application/json'}});
 }catch{return reply({error:'서버 연결을 확인해 주세요.'},503);}
});
