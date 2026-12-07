import {Vector3} from 'three';

// Keep navigation's position/target intact; correct only the rendered projection.
export function twoPointCamera(source,target){
 const camera=source.clone(),delta=target.clone().sub(source.position);
 const distance=Math.max(Math.hypot(delta.x,delta.z),.001);
 camera.up.set(0,1,0);
 camera.lookAt(new Vector3(target.x,source.position.y,target.z));
 camera.updateProjectionMatrix();
 camera.projectionMatrix.elements[9]=camera.projectionMatrix.elements[5]*delta.y/distance;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 camera.updateMatrixWorld(true);
 return camera;
}
