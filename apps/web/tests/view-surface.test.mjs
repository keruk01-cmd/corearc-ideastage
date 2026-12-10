import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial,PerspectiveCamera,Box3,Vector3,MOUSE} from 'three';
import {compileObject} from '../src/mesh-core.mjs';
import {prepareSurface,updateDepthRange} from '../src/view-surface.mjs';
import {navigationAction,orbitMouseAction} from '../src/view-navigation.mjs';
test('polygon caps have uniform normals without changing saved mesh positions',()=>{
 const source=compileObject({id:'p',name:'p',kind:'extrude',size:[4,3,4],position:[0,0,0],rotation:[0,0,0],profile:[[0,0],[4,0],[5,2],[2,4],[0,2]],sections:[]}),before=JSON.stringify(source);
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(source.positions,3));g.setIndex(source.indices);g.computeVertexNormals();const mesh=new Mesh(g,new MeshStandardMaterial());prepareSurface(mesh,0);
 const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;let top=0;
 for(let i=0;i<p.count;i+=3)if([i,i+1,i+2].every(j=>p.getY(j)===3)){top++;for(let j=i;j<i+3;j++){assert.ok(Math.abs(n.getY(j)-1)<1e-6);assert.ok(Math.abs(n.getX(j))+Math.abs(n.getZ(j))<1e-6);}}
 assert.ok(top>0);assert.equal(JSON.stringify(source),before);assert.equal(mesh.children.length,0);assert.equal(mesh.material.polygonOffset,true);mesh.geometry.dispose();mesh.material.dispose();
});
test('depth range covers the model at large distances without fixed excessive precision loss',()=>{const c=new PerspectiveCamera();c.position.set(0,20,100);const b=new Box3(new Vector3(-5,0,-5),new Vector3(5,10,5));updateDepthRange(c,b,new Vector3());assert.ok(c.near>1);assert.ok(c.far>110);assert.ok(c.far/c.near<1000);});
test('Rhino button actions compensate OrbitControls modifier swapping',()=>{for(const [button,mode,keys,want] of [[0,'perspective',{},null],[2,'perspective',{},'rotate'],[2,'iso',{},'rotate'],[2,'perspective',{shiftKey:true},'pan'],[2,'perspective',{ctrlKey:true},'zoom'],[2,'iso',{ctrlKey:true,shiftKey:true},'rotate'],[1,'iso',{},'pan'],[1,'iso',{shiftKey:true},'rotate'],[1,'iso',{ctrlKey:true},'zoom']]){assert.equal(navigationAction(button,mode,keys),want);const mapped=orbitMouseAction(want,keys);const swapped=keys.ctrlKey||keys.shiftKey;assert.equal(mapped===null?null:mapped===MOUSE.DOLLY?'zoom':(mapped===MOUSE.ROTATE)!==!!swapped?'rotate':'pan',want);}});
