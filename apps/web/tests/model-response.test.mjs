import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readModelResponse} from '../src/model-response.ts';
import {completedResponse} from '../server/response-stream.mjs';
test('completed provider stream returns immediately and cancels open transport',async()=>{
 let cancelled=false;const stream=new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('data: '+JSON.stringify({type:'response.completed',response:{status:'completed',output:[]}})+'\n\n'));},cancel(){cancelled=true;}});
 const result=await Promise.race([completedResponse(new Response(stream)),new Promise((_,reject)=>setTimeout(()=>reject(Error('waited for EOF')),1000))]);assert.equal(result.status,'completed');assert.equal(cancelled,true);
});
test('model progress streams metadata and final result; mid-stream failure never yields a plan',async()=>{
 const events=[];const data={plan:{status:'plan'}};const bytes=new TextEncoder().encode(JSON.stringify({type:'progress',phase:'receiving',characters:40})+'\n'+JSON.stringify({type:'result',status:200,data})+'\n');
 const response=new Response(new ReadableStream({start(c){for(const b of bytes)c.enqueue(new Uint8Array([b]));c.close();}}),{headers:{'content-type':'application/x-ndjson'}});assert.deepEqual(await readModelResponse(response,e=>events.push(e)),data);assert.equal(events[0].characters,40);
 await assert.rejects(readModelResponse(new Response('{"type":"progress","characters":40}\n',{headers:{'content-type':'application/x-ndjson'}}),()=>{}),/중단/);
 await assert.rejects(readModelResponse(new Response(JSON.stringify({type:'result',status:502,data:{error:'test failure'}})+'\n',{headers:{'content-type':'application/x-ndjson'}}),()=>{}),/test failure/);
});
