import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderedModels,defaultModel} from '../src/model-catalog.mjs';
test('prefer newest available Astra, sort known families, preserve unknown catalog order',()=>{
 const ids=['future-z','gpt-6.1-terra','gpt-6-astra','gpt-6.2-sol','gpt-6.2-astra','gpt-6-luna','future-a'];
 const models=ids.map(id=>({id,name:id}));
 assert.equal(defaultModel(models),'gpt-6.2-astra');
 assert.deepEqual(orderedModels(models).map(m=>m.id),['gpt-6.2-astra','gpt-6-astra','gpt-6.2-sol','gpt-6.1-terra','gpt-6-luna','future-z','future-a']);
 assert.deepEqual(models.map(m=>m.id),ids);
 assert.equal(defaultModel([{id:'only-available'}]),'only-available');
});
