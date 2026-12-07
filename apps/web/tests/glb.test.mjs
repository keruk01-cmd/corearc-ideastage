import {test} from 'node:test';
import assert from 'node:assert/strict';
import validator from 'gltf-validator';
import {compileObject,encodeGLB} from '../src/mesh-core.mjs';
for(const kind of ['box','sphere','cylinder','cone','extrude','loft','lathe'])test(`GLB specification: ${kind}`,async()=>{
 const recipe={id:kind,name:kind,kind,size:[4,3,4],position:[0,0,0],rotation:[0,0,0],profile:kind==='lathe'?[[0,0],[1,0],[.8,3],[0,3]]:[[0,0],[3,0],[3,1],[1,1],[1,3],[0,3]],sections:[{height:0,points:[[0,0],[2,0],[2,2],[0,2]]},{height:3,points:[[0,0],[1,0],[1,1],[0,1]]}]};
 const result=await validator.validateBytes(encodeGLB([compileObject(recipe)]));assert.equal(result.issues.numErrors,0,JSON.stringify(result.issues.messages));assert.equal(result.issues.numWarnings,0);
});
