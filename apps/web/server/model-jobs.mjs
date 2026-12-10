import {buildingSources,checkResearch} from './building-sources.mjs';
import {SignJWT,jwtVerify} from 'jose';
import {validatePlan} from './model-api.mjs';
const root='https://api.openai.com/v1/responses/';
export async function jobTicket(data,input,user,secret,model){
 if(!/^resp_[a-zA-Z0-9_-]+$/.test(data.id))throw Error('provider');
 return new SignJWT({research:!!input.research,requireSources:!!input.requireSources,response:data.id,id:input.requestId,model,target:input.target,current:input.current.map(m=>({id:m.id,recipe:!!m.recipe}))}).setProtectedHeader({alg:'HS256'}).setIssuer('ideastage-jobs').setSubject(user).setIssuedAt().sign(new TextEncoder().encode(secret));
}
export async function jobAction(action,token,user,secret,key,finish,provider=fetch){
 const {payload:p}=await jwtVerify(token,new TextEncoder().encode(secret),{issuer:'ideastage-jobs',subject:user,algorithms:['HS256']});
 const url=root+encodeURIComponent(p.response);
 const call=(suffix='',method='GET')=>provider(url+suffix,{method,headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(18000)});
 if(action==='release'){const r=await call('','DELETE');return {status:r.ok||r.status===404?200:503,data:{released:r.ok||r.status===404}};}
 if(action==='cancel'){
  const r=await call('/cancel','POST');
  if(!r.ok&&r.status!==404){const check=await call();if(!check.ok||['queued','in_progress'].includes((await check.json()).status))return {status:503,data:{error:'AI 중지 확인에 실패했습니다. 다시 시도해 주세요.'}};}
  await finish(p.id,'failed',{},p.model);await call('','DELETE');
  return {status:200,data:{cancelled:true}};
 }
 const r=await call(p.research?'?include%5B%5D=web_search_call.results&include%5B%5D=web_search_call.action.sources':'');if(!r.ok)return {status:r.status===429||r.status>=500?503:410,data:{error:'AI 작업 상태를 조회하지 못했습니다.'}};
 const data=await r.json();
 if(['queued','in_progress'].includes(data.status))return {status:202,data:{state:data.status}};
 try{
  if(data.status!=='completed')throw Error(data.incomplete_details?.reason==='max_output_tokens'?'출력 토큰 한도에 도달했습니다.':'AI 생성이 완료되지 않았습니다.');
  const text=(data.output||[]).flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('');
  let plan;try{plan=validatePlan(JSON.parse(text),p);}catch{throw Error('생성된 형상 계획이 검증을 통과하지 못했습니다.');}
  try{checkResearch(data,plan.status==='plan'&&(p.requireSources||plan.intent==='existing-building'));}catch{throw Error('건물의 참고 출처를 확보하지 못했습니다. 건물명·위치 또는 도면을 추가해 주세요.');}
  const usage={input_tokens:data.usage?.input_tokens||0,output_tokens:data.usage?.output_tokens||0};
  await finish(p.id,'complete',usage,p.model,plan.status);
  return {status:200,data:{plan,provenance:{provider:'openai',sources:buildingSources(data),model:p.model,requestId:p.id,usage,timing:{providerMs:Math.max(0,Date.now()-p.iat*1000)}}}};
 }catch(e){await finish(p.id,'failed',{},p.model);await call('','DELETE');return {status:422,data:{error:e.message,code:data.incomplete_details?.reason==='max_output_tokens'?'output_limit':'invalid_result'}};}
}
