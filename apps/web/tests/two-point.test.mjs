import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,Raycaster,Vector2} from 'three';
import {twoPointCamera} from '../src/two-point.mjs';
test('two-point keeps free heights, verticals parallel, target centered and picking consistent',()=>{
 for(const height of [-20,5,30]){
 const logical=new PerspectiveCamera(38,1.5,.01,10000);logical.position.set(20,height,25);const target=new Vector3(2,7,3);logical.lookAt(target);const before=logical.position.toArray();const view=twoPointCamera(logical,target);
 assert.deepEqual(logical.position.toArray(),before);assert.equal(target.y,7);
 const center=target.clone().project(view);assert.ok(Math.abs(center.x)<1e-10&&Math.abs(center.y)<1e-10);
 for(const p of [new Vector3(0,0,0),new Vector3(10,0,-5)])assert.ok(Math.abs(p.clone().project(view).x-p.clone().add(new Vector3(0,15,0)).project(view).x)<1e-10);
 const ray=new Raycaster();ray.setFromCamera(new Vector2(),view);assert.ok(ray.ray.distanceToPoint(target)<1e-8);
 }
});
