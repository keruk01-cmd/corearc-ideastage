import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handleAPI,validateInput,validatePlan,compactCurrent} from '../server/model-api.mjs';
import {localDatabase} from '../server/local-runtime.mjs';
const request=(id=crypto.randomUUID(),extra={})=>new Request('https://test.local/api/model-plan',{method:'POST',headers:{'content-type':'application/json',origin:'https://test.local','oai-authenticated-user-id':'tester',...extra},body:JSON.stringify({requestId:id,prompt:'모델 생성',images:[],current:[],target:'all'})});
const plan={status:'plan',summary:'테스트 fixture · AI 아님',questions:[],objects:[{id:'one',name:'one',kind:'box',size:[1,1,1],position:[0,.5,0],rotation:[0,0,0],profile:[],sections:[]}],edits:[]};
function db(){return localDatabase(':memory:');}
test('a standalone uploaded sketch uses the attachment without web search or precedent injection',async()=>{
 const DB=db();
 try{
  const r=request();
  const body={...await r.clone().json(),prompt:'',images:['data:image/png;base64,AA=='],designRules:3};
  const result=await handleAPI(new Request(r,{body:JSON.stringify(body)}),{DB,OPENAI_API_KEY:'fixture'},{fetchImpl:async(_,options)=>{
   const payload=JSON.parse(options.body);
   assert.equal(payload.tools,undefined);
   assert.equal(payload.input[0].content[1].type,'input_image');
   assert.doesNotMatch(payload.input[0].content[0].text,/archiveLeads/);
   assert.match(payload.instructions,/match its level of abstraction/);
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(plan)}]}]});
  }});
  assert.equal(result.status,200);
 }finally{DB.close();}
});
test('named comparisons receive the reviewed archive locators and still need retrieved evidence',async()=>{
 const DB=db();
 try{
  for(const [prompt,expected] of [['스튜디오 알토 스케치와 실물 비교',true],['스튜디오 알토 느낌으로 새 정원 설계',false],['compare a terraced house',false]]){
   const body={requestId:crypto.randomUUID(),prompt,images:[],current:[],target:'all',designRules:3};
   const req=new Request('https://test.local/api/model-plan',{method:'POST',headers:{origin:'https://test.local','content-type':'application/json','oai-authenticated-user-id':'tester'},body:JSON.stringify(body)});
   let payload;
   const result=await handleAPI(req,{DB,OPENAI_API_KEY:'fixture'},{fetchImpl:async(url,options)=>{
    payload=JSON.parse(options.body);
    return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(plan)}]}]});
   }});
   const context=JSON.parse(payload.input[0].content[0].text.split('): ')[1]);
   if(expected){
    assert.equal(context.archiveLeads[0].title,'Studio Aalto');
    assert.equal(context.archiveLeads[0].sketch,'3');
    assert.equal(payload.tool_choice,'required');
    assert.equal((await result.json()).code,'research_missing');
   }else{
    assert.equal(context.archiveLeads,undefined);
    assert.equal(result.status,200);
   }
  }
 }finally{DB.close();}
});
test('ChatGPT plan uses SSE without unsupported output cap and validates completed plan',async()=>{const DB=db();try{const r=await handleAPI(request(),{DB,OPENAI_API_KEY:'fixture-oauth-token',CHATGPT_PLAN:true,OPENAI_MODEL:'fixture-model'},{fetchImpl:async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.stream,true);assert.equal(body.store,false);assert.equal(body.model,'fixture-model');assert.ok(!('max_output_tokens' in body));return new Response('data: '+JSON.stringify({type:'response.completed',response:{status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(plan)}]}]}})+'\n\n');}});assert.equal(r.status,200);assert.deepEqual((await r.json()).plan,plan);}finally{DB.close();}});
test('authentication, same origin and missing key fail before provider calls',async()=>{let count=0;const options={fetchImpl:async()=>{count++;throw Error();}},env={};const r=request();r.headers.delete('oai-authenticated-user-id');assert.equal((await handleAPI(r,env,options)).status,401);assert.equal((await handleAPI(request(undefined,{origin:'https://evil.local'}),env,options)).status,403);assert.equal((await handleAPI(request(),env,options)).status,503);assert.equal(count,0);});
test('input boundaries and selection scope enforced server-side',()=>{assert.throws(()=>validateInput({requestId:'x',prompt:'a'}));assert.throws(()=>validatePlan({...plan,objects:[],edits:[{target:'other',operation:'scale',value:2,object:null}]},{current:[{id:'one'}],target:'one'}));});

test('project feedback and style are bounded context and the latest instruction stays separate',async()=>{
 const input={requestId:crypto.randomUUID(),prompt:'keep this prompt',images:[],current:[],target:'all',stylePreset:'organic',projectGuidance:'Keep the courtyard open'};
 assert.equal(validateInput({...input,projectGuidance:'x'.repeat(1000)}).projectGuidance.length,800);assert.equal(validateInput(input).stylePreset,'organic');assert.throws(()=>validateInput({...input,stylePreset:'untrusted style instruction'}));
 const DB=db();try{
  const r=request();const req=new Request(r,{body:JSON.stringify(input)});
  const result=await handleAPI(req,{DB,OPENAI_API_KEY:'test-double'},{fetchImpl:async(_,options)=>{
   const body=JSON.parse(options.body),text=body.input[0].content[0].text;assert.equal(body.input.at(-1).content[0].text,'keep this prompt');assert.ok(text.includes('organic'));assert.ok(text.includes(input.projectGuidance));assert.ok(body.instructions.includes('latest request'));
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(plan)}]}]});
  }});assert.equal(result.status,200);
 }finally{DB.close();}
});
test('requests beyond twenty, duplicate protection and token accounting',async()=>{const DB=db(),env={DB,OPENAI_API_KEY:'test-double-not-a-secret'};let calls=0;const options={fetchImpl:async()=>{calls++;return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(plan)}]}],usage:{input_tokens:20,output_tokens:30}});}};try{const id=crypto.randomUUID();assert.equal((await handleAPI(request(id),env,options)).status,200);assert.equal((await handleAPI(request(id),env,options)).status,409);for(let i=1;i<20;i++)assert.equal((await handleAPI(request(),env,options)).status,200);assert.equal((await handleAPI(request(),env,options)).status,200);assert.equal(calls,21);const row=await DB.prepare('SELECT used FROM ai_budget WHERE id=?').bind(1).first();assert.equal(row.used,21);}finally{DB.close();}});
test('provider failure consumes one attempt, no automatic retry or fixture fallback',async()=>{const DB=db();let calls=0;try{const r=await handleAPI(request(),{DB,OPENAI_API_KEY:'test-double'},{fetchImpl:async()=>{calls++;return new Response('secret provider details',{status:401});}});assert.equal(r.status,502);assert.ok(!(await r.text()).includes('secret provider'));assert.equal(calls,1);assert.equal((await DB.prepare('SELECT busy_until FROM ai_budget WHERE id=?').bind(1).first()).busy_until,0);}finally{DB.close();}});

test('personal ChatGPT passes 20 calls while rejecting duplicate IDs and allowing parallel chats',async()=>{
 const DB=db(),env={DB,OPENAI_API_KEY:'fixture-token',CHATGPT_PLAN:true,OPENAI_MODEL:'gpt-6.2-astra'};let calls=0;
 const options={fetchImpl:async()=>{calls++;return new Response('data: '+JSON.stringify({type:'response.completed',response:{status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(plan)}]}]}})+'\n\n');}};
 try{
  // Existing trial exhaustion must not prevent personal-token requests.
  await DB.prepare('INSERT INTO ai_budget (id,used) VALUES (?,?)').bind(1,20).run();
  const id=crypto.randomUUID();
  for(let i=0;i<25;i++){const r=await handleAPI(request(i===0?id:undefined),env,options);assert.equal(r.status,200);assert.equal((await r.json()).remaining,null);}
  assert.equal((await handleAPI(request(id),env,options)).status,409);
  await DB.prepare('UPDATE ai_budget SET busy_until=? WHERE id=?').bind(Date.now()+60000,2).run();
  const blocked=await handleAPI(request(),env,options);assert.equal(blocked.status,200);
  assert.equal(calls,26);
  const status=await handleAPI(new Request('https://test.local/api/model-status',{headers:{'oai-authenticated-user-id':'tester'}}),env);
  assert.equal((await status.json()).trialLimit,null);
 }finally{DB.close();}
});
test('hosted submissions reserve before inference and complete the same request',async()=>{
 const id=crypto.randomUUID(),events=[];
 const ledger={reserve:async input=>{events.push(['reserve',input.requestId,input.prompt]);return 1;},finish:async(...args)=>events.push(args)};
 const response=await handleAPI(request(id),{OPENAI_API_KEY:'fixture'},{ledger,fetchImpl:async()=>Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(plan)}]}]})});
 assert.equal(response.status,200);
 assert.deepEqual(events,[['reserve',id,'모델 생성'],[id,'complete',{input_tokens:0,output_tokens:0},undefined,'plan']]);
});
test('hosted reservation denial never calls the provider',async()=>{
 const result=await handleAPI(request(),{OPENAI_API_KEY:'fixture'},{ledger:{reserve:async()=>-3},fetchImpl:()=>assert.fail()});
 assert.equal(result.status,403);
});
test('timeout, output cap and invalid geometry have distinct diagnostic codes',async()=>{
 const database=db();
 try {
  for(const [code,fetchImpl] of [
   ['timeout',async()=>{throw new DOMException('deadline','TimeoutError');}],
   ['output_limit',async()=>Response.json({status:'incomplete',incomplete_details:{reason:'max_output_tokens'}})],
   ['invalid_plan',async()=>Response.json({status:'completed',output:[{content:[{type:'output_text',text:'{}'}]}]})]
  ]){
   const response=await handleAPI(request(),{OPENAI_API_KEY:'fixture',DB:database},{fetchImpl});
   assert.equal(response.status,code==='timeout'?504:502);
   assert.equal((await response.json()).code,code);
  }
 }finally{database.close();}
});

test('exact instances preserve loft detail, individual placement and finish overrides',async()=>{
 const {compileObject,output}=await import('../src/mesh-core.mjs');
 const points=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
 const base={id:'fin0',name:'Fin 0',kind:'loft',size:[2,2,2],position:[0,0,0],rotation:[0,15,0],profile:[],sections:[{height:0,points},{height:1,points:points.map(([x,y])=>[x*.8,y])}]};
 const objects=Array.from({length:12},(_,i)=>({...base,id:'fin'+i,name:'Fin '+i,position:[i*1.1,0,0]}));
 const finish={kind:'metal',color:'#ababab',opacity:1,roughness:.25,ior:1.5},other={...finish,color:'#663311'};
 const full={status:'plan',summary:'test',questions:[],edits:[],objects,finishes:objects.map((o,i)=>({id:o.id,finish:i===1?other:finish}))};
 const small={...full,objects:[base,...objects.slice(1).map(({id,name,position})=>({id,name,position,rotation:null,copyOf:base.id}))],finishes:full.finishes.slice(0,2)};
 const restored=validatePlan(small,{current:[],target:'all'});
 assert.deepEqual(restored,full);assert.deepEqual(output(restored.objects.map(compileObject)).glb,output(objects.map(compileObject)).glb);
 assert.ok(Buffer.byteLength(JSON.stringify(small))<Buffer.byteLength(JSON.stringify(full))*.4);
 const current=objects.map(o=>({id:o.id,recipe:o})),context=compactCurrent(current);assert.equal(context[1].recipe.geometryFrom,base.id);assert.deepEqual(context[1].recipe.position,objects[1].position);
 assert.throws(()=>validatePlan({...small,objects:[small.objects[1],base]},{current:[],target:'all'}));
});

test('a completed question is background and only a still-pending exchange can be answered',async()=>{
 const past={request:'동관을 수정해줘',question:'높이는 얼마인가요?'},done={request:'6m',result:'동관 높이 6m'},pending={request:'문을 추가해줘',question:'어느 쪽인가요?'};
 const req=new Request(request(),{body:JSON.stringify({requestId:crypto.randomUUID(),prompt:'서관을 2m 옮겨줘',conversation:[past,done,pending],pendingTurnCount:1,images:[],current:[],target:'all'})});
 const DB=db();try{
  const r=await handleAPI(req,{DB,OPENAI_API_KEY:'fixture'},{fetchImpl:async(_,options)=>{
   const b=JSON.parse(options.body),ctx=JSON.parse(b.input[0].content[0].text.split('): ')[1]);
   assert.deepEqual(ctx.completedHistory,[past,done]);assert.deepEqual(ctx.unansweredHistory,[pending]);
   assert.equal(b.input.at(-1).content[0].text,'서관을 2m 옮겨줘');assert.ok(b.text.format.schema.required.includes('turnRelation'));
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({...plan,turnRelation:'new_request'})}]}]});
  }});assert.equal((await r.json()).plan.turnRelation,'new_request');
 }finally{DB.close();}
});
