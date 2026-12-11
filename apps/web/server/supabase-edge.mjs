import {jobTicket,jobAction} from './model-jobs.mjs';
import {handleAPI,validatePlan} from './model-api.mjs';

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
  if(request.method==='POST'&&path.startsWith('api/workspace/')){
   const b=await request.json(), action=path.slice('api/workspace/'.length);
   if(action==='list'){
    if(typeof b.after!=='string'||b.after.length>220)return reply({},400);
    const filter=new URLSearchParams({owner_id:'eq.'+user.id,select:'item,stamp,parts,directory,directory_stamp',order:'item.asc',limit:'200'});
    if(b.after)filter.set('item','gt.'+b.after);
    return reply(await db('ideastage_workspace_items?'+filter));
   }
   if(!/^(version|note|setting):[\w:/.-]{0,210}$/.test(b.item)||!/^\d{13}-[a-zA-Z0-9-]{1,40}$/.test(b.stamp)||!Number.isInteger(b.part)||b.part<0||b.part>=512)return reply({},400);
   const args={p_owner:user.id,p_item:b.item,p_stamp:b.stamp,p_part:b.part};
   if(action==='read'){
    const bytes=await db('rpc/ideastage_workspace_part','POST',args);
    return bytes===null?reply({},409):reply({bytes});
   }
   if(action==='write'&&Number.isInteger(b.parts)&&b.parts>b.part&&b.parts<=512&&typeof b.bytes==='string'&&b.bytes.length<=524288){
    const chunk={...args,p_parts:b.parts,p_data:b.bytes};
    if(b.directory&&typeof b.directory==='object'){
     return reply({complete:await db('rpc/ideastage_workspace_put_indexed','POST',{...chunk,p_version:b.version??null,p_directory:b.directory})});
    }
    if(b.item.startsWith('version:')&&b.version){
     return reply({complete:await db('rpc/ideastage_publish_version_part','POST',{...chunk,p_request:b.version.requestId??null,p_parent:b.version.parent??null})});
    }
    return reply({complete:await db('rpc/ideastage_workspace_put','POST',chunk)});
   }
   return reply({},400);
  }
  const model=request.headers.get('x-ideastage-model')||models[0];
  if(!models.includes(model))return reply({error:'지원하지 않는 모델입니다.'},400);
  if(request.method==='POST'&&path==='api/timing'){
   const {id,effort,outcome,stages,total}=await request.json();
   const allowed=['prepare','submit','queue','plan','mesh','save','recover','memory'];
   const ms=n=>Number.isSafeInteger(n)&&n>=0;
   if(!/^[0-9a-f-]{36}$/i.test(id)||!['none','low','medium','high','xhigh','max'].includes(effort)||!['done','failed','cancelled','reused','scan','sketch-mass','clarification'].includes(outcome)||!ms(total)||!stages||!Object.entries(stages).every(([k,v])=>allowed.includes(k)&&ms(v)))return reply({},400);
   await db('ideastage_generation_timings','POST',{id,model,effort,outcome,stages_ms:stages,total_ms:total});return reply({ok:true});
  }
  if(request.method==='POST'&&['api/memory-get','api/memory-save'].includes(path)){
   const {signature,plan}=await request.json();if(!/^[0-9a-f]{64}$/.test(signature))return reply({},400);
   const filter='?owner_id=eq.'+user.id+'&signature=eq.'+signature;
   if(path==='api/memory-get'){const rows=await db('ideastage_approved_models'+filter+'&select=plan');return reply({plan:rows[0]?.plan??null});}
   if(!plan||plan.status!=='plan'||JSON.stringify(plan).length>180000)return reply({},400);
   validatePlan(plan,{current:[],target:'all'});
   const r=await fetch(url+'/rest/v1/ideastage_approved_models?on_conflict=owner_id,signature',{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates'},body:JSON.stringify({owner_id:user.id,signature,plan})});
   return reply({ok:r.ok},r.ok?200:503);
  }
  const key=Deno.env.get('IDEASTAGE_OPENAI_API_KEY');
  if(path==='api/chatgpt/status'&&request.method==='GET')return reply({mode:'company',localChatGPT:false,connected:!!key,account:'',model,models:models.map(id=>({id,name:id}))});
  if(!['api/model-plan','api/model-start','api/model-poll','api/model-cancel','api/model-release'].includes(path)||request.method!=='POST')return reply({},404);
  const chat=request.headers.get('x-ideastage-chat')||'create';
  if(!/^[a-zA-Z0-9:_-]{1,100}$/.test(chat))return reply({error:'대화 ID가 올바르지 않습니다.'},400);
  const ledger={
   reserve:input=>db('rpc/ideastage_reserve','POST',{p_id:input.requestId,p_user:user.id,p_email:email,p_chat:chat,p_prompt:input.prompt}),
   finish:(id,status,usage,usedModel=model,responseKind)=>db('ideastage_chat_inputs?id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(user.id),'PATCH',{status,model:usedModel,...usage,...(responseKind?{response_kind:responseKind}:{})})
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
