import {surfaceUV} from './finish-texture.mjs';
import {MeshPhysicalMaterial,ShaderChunk} from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

export function prepareSurface(mesh,index,wire=false){
 const original=mesh.geometry;
 mesh.geometry=toCreasedNormals(original,Math.PI/4);
 surfaceUV(mesh.geometry);
  if(mesh.geometry!==original)original.dispose();
 (Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(material=>material.dispose());
 mesh.material=new MeshPhysicalMaterial({color:'#e4e8dd',roughness:.86,metalness:0,wireframe:wire,
  // Stable depth tie-break for coplanar faces; does not move or modify saved geometry.
  polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:index+1});
  // Gloss controls surface reflection independently from clarity of transmitted light.
  mesh.material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <transmission_fragment>',ShaderChunk.transmission_fragment.replace('n, v, material.roughness,','n, v, 0.0,'));};
}
export function updateDepthRange(camera,bounds,target){
 const radius=Math.max(bounds.getBoundingSphere({center:target.clone(),radius:0}).radius,.01);
 const distance=camera.position.distanceTo(bounds.getCenter(target.clone()));
 camera.near=Math.max(.001,(distance-radius)*.05);
 camera.far=Math.max(200,distance+radius*3+100);
 camera.updateProjectionMatrix();
}
