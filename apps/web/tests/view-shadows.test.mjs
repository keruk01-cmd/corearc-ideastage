import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,DirectionalLight,Mesh,BoxGeometry,MeshStandardMaterial,Box3} from 'three';
import {createShadows} from '../src/view-shadows.mjs';
test('shadow receiver tracks translated models without changing geometry and supports disabling',()=>{
 const scene=new Scene(),sun=new DirectionalLight(),renderer={shadowMap:{}},mesh=new Mesh(new BoxGeometry(4,8,4),new MeshStandardMaterial());
 mesh.position.set(50,4,-30);scene.add(mesh,sun);
 const before=Array.from(mesh.geometry.attributes.position.array),bounds=new Box3().setFromObject(mesh),shadows=createShadows(renderer,scene,sun);
 shadows.update(bounds,mesh,true);
 const ground=scene.getObjectByName('display-shadow-ground');
 assert.equal(ground.position.x,50);assert.equal(ground.position.z,-30);assert.ok(ground.position.y<0);
 assert.equal(mesh.castShadow,true);assert.equal(mesh.receiveShadow,true);assert.equal(renderer.shadowMap.needsUpdate,true);
 assert.deepEqual(Array.from(mesh.geometry.attributes.position.array),before);
 assert.ok(sun.shadow.camera.far>sun.shadow.camera.near);
 shadows.update(bounds,mesh,false);assert.equal(ground.visible,false);assert.equal(mesh.castShadow,false);assert.equal(renderer.shadowMap.enabled,false);
 shadows.dispose();ground.geometry.dispose();ground.material.dispose();mesh.geometry.dispose();mesh.material.dispose();
});
