import {Vector3,Mesh,PlaneGeometry,ShadowMaterial,PCFShadowMap} from 'three';

export function createShadows(renderer,scene,sun){
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFShadowMap;
 // The viewer renders on demand. Keep maps current on model publication and camera changes.
 renderer.shadowMap.autoUpdate=true;
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0001;
 const ground=new Mesh(new PlaneGeometry(1,1),new ShadowMaterial({color:'#263026',opacity:.22,depthWrite:false}));
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;ground.name='display-shadow-ground';
 scene.add(ground,sun.target);
 return {
  update(bounds,model,enabled,azimuth=-56,elevation=48,sunEnabled=enabled,softness=25){
   sun.shadow.radius=.2+softness*.09;
   const center=bounds.getCenter(new Vector3()),radius=Math.max(bounds.getSize(new Vector3()).length()/2,.1);
   ground.position.set(center.x,Math.min(0,bounds.min.y)-Math.max(radius*.0005,.001),center.z);
   ground.scale.setScalar(radius*8);
   const az=azimuth*Math.PI/180,el=elevation*Math.PI/180;
   sun.visible=sunEnabled;sun.target.position.copy(center);sun.position.copy(center).addScaledVector(new Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),radius*4);
   const camera=sun.shadow.camera;camera.left=camera.bottom=-radius*3;camera.right=camera.top=radius*3;camera.near=radius*.01;camera.far=radius*10;camera.updateProjectionMatrix();
   sun.shadow.normalBias=radius*.001;
   model?.traverse(o=>{if(o.isMesh){o.castShadow=enabled&&o.material.opacity>0;o.receiveShadow=enabled;}});
   ground.visible=enabled;sun.castShadow=enabled;renderer.shadowMap.enabled=enabled;renderer.shadowMap.needsUpdate=true;
  },
  dispose(){sun.shadow.dispose();}
 };
}
