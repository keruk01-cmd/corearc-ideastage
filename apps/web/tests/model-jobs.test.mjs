import test from 'node:test';
import assert from 'node:assert/strict';
import {jobTicket,jobAction} from '../server/model-jobs.mjs';
const secret='test-only-signing-secret-for-fixture';
const input={requestId:'test-only-request-0001',target:'all',current:[]};
test('long-running jobs remain available to their owner until explicitly stopped',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date()});
 const ticket=await jobTicket({id:'resp_test'},input,'owner',secret,'model');
 const calls=[];const provider=async(url,init)=>{calls.push([url,init.method]);return Response.json({status:'in_progress'});};
 const run=(action,user='owner')=>jobAction(action,ticket,user,secret,'fixture',async()=>{},provider);
 await assert.rejects(run('poll','other'));assert.equal(calls.length,0);
 t.mock.timers.tick(599000);assert.equal((await run('poll')).status,202);
 t.mock.timers.tick(2000);assert.equal((await run('poll')).status,202);
 t.mock.timers.tick(86400000);assert.equal((await run('poll')).status,202);
 assert.ok(calls.every(([,method])=>method==='GET'));
});
test('explicit stop cancels at provider and clears stored response',async()=>{
 const ticket=await jobTicket({id:'resp_stop'},input,'owner',secret,'model'),calls=[];
 const result=await jobAction('cancel',ticket,'owner',secret,'fixture',async()=>{},async(url,init)=>{calls.push(init.method);return Response.json({status:'cancelled'});});
 assert.equal(result.data.cancelled,true);assert.deepEqual(calls,['POST','DELETE']);
});
