import test from 'node:test';
import assert from 'node:assert/strict';
import {handleCompanyAPI} from '../server/company-api.mjs';
test('company metadata never includes server credential and needs no user login',async()=>{
 const result=await handleCompanyAPI(new Request('https://example.test/api/chatgpt/status'),{OPENAI_API_KEY:'test-secret',DB:{},OPENAI_MODEL:'configured-model'});
 const text=await result.text();assert.ok(!text.includes('test-secret'));
 const status=JSON.parse(text);assert.equal(status.mode,'company');assert.equal(status.connected,true);assert.equal(status.model,'configured-model');
});
test('missing company credential reports unconfigured without pretending connected',async()=>{
 const response=await handleCompanyAPI(new Request('https://example.test/api/chatgpt/status'),{DB:{}});
 assert.equal((await response.json()).connected,false);
});
test('company mode does not start end-user OAuth and preserves origin check',async()=>{
 assert.equal((await handleCompanyAPI(new Request('https://example.test/api/chatgpt/login',{method:'POST'}),{})).status,404);
 assert.equal((await handleCompanyAPI(new Request('https://example.test/api/model-plan',{method:'POST',headers:{origin:'https://other.test','content-type':'application/json'},body:'{}'}),{})).status,403);
});
