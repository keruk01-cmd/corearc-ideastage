import test from 'node:test';
import assert from 'node:assert/strict';
import {reconstruct} from '../src/turntable.mjs';
import {validateMeshes} from '../src/mesh-core.mjs';
test('uniform turntable silhouettes produce a validated height-normalized mesh without inference',()=>{
 const views=Array.from({length:32},()=>{const w=128,h=128,left=new Int16Array(h).fill(w),right=new Int16Array(h).fill(-1);
 for(let y=25;y<=105;y++){left[y]=45;right[y]=83;}return {w,h,left,right,min:45,max:83,top:25,bottom:105,ok:true};});
 const {mesh,agreement}=reconstruct(views,.25);validateMeshes([mesh]);assert.ok(agreement>.65);
 const ys=mesh.positions.filter((_,i)=>i%3===1);assert.ok(Math.abs(Math.max(...ys)-.25)<1e-6);
 assert.throws(()=>reconstruct(views.map(f=>({...f,ok:false})),1));
});
