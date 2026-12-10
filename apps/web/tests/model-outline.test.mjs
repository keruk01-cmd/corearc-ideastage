import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {modelOutline} from '../src/model-outline.mjs';
function setup(geometries){
 const model=new T.Group();
 geometries.forEach(g=>model.add(new T.Mesh(g)));
 const outline=modelOutline(model);
 const camera=new T.OrthographicCamera(-3,3,3,-3,.1,30);
 camera.position.set(2,1,8);camera.lookAt(0,0,0);
 outline.update(camera);
 return outline.lines.geometry.drawRange.count;
}
test('coplanar adjacent primitives share a single face without seam or diagonal',()=>{
 assert.equal(setup([new T.PlaneGeometry(1,1),new T.PlaneGeometry(1,1).translate(1,0,0)]),12);
});
test('smooth sphere and cylinder include view-dependent outline segments',()=>{
 assert.ok(setup([new T.SphereGeometry(1,48,32)])>0);
 assert.ok(setup([new T.CylinderGeometry(1,1,2,48)])>2*48*2);
});
