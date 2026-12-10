import * as T from 'three';

// Build shared edge adjacency once in world space so GLB primitive boundaries
// and duplicated vertices do not turn planar triangulation into visible lines.
export function modelOutline(model){
 model.updateWorldMatrix(true,true);
 const edges=new Map(), pointKey=p=>[p.x,p.y,p.z].map(x=>Math.round(x*1e6)).join(',');
 model.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const g=mesh.geometry,pos=g.attributes.position,idx=g.index;
  const point=i=>new T.Vector3().fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(mesh.matrixWorld);
  for(let i=0;i<(idx?.count??pos.count);i+=3){
   const p=[point(i),point(i+1),point(i+2)];
   const normal=new T.Triangle(...p).getNormal(new T.Vector3());if(!normal.lengthSq())continue;
   const keys=p.map(pointKey);
   for(let j=0;j<3;j++){
    const k=(j+1)%3,key=[keys[j],keys[k]].sort().join('/');
    const edge=edges.get(key)||{a:p[j],b:p[k],normals:[]};
    edge.normals.push(normal);edges.set(key,edge);
   }
  }
 });
 const fixed=[],curved=[];
 for(const e of edges.values()){
  const ns=e.normals.filter(n=>!e.normals.some(m=>m.dot(n)<-.999999));
  if(!ns.length)continue;
  if(ns.length===1||ns.some(n=>ns.some(m=>n.dot(m)<Math.cos(25*Math.PI/180))))fixed.push(e);
  else if(ns.some(n=>ns[0].dot(n)<.999999))curved.push({...e,normals:ns});
 }
 const array=new Float32Array(6*(fixed.length+curved.length));
 function write(e,i){e.a.toArray(array,i*6);e.b.toArray(array,i*6+3);}
 fixed.forEach(write);
 const g=new T.BufferGeometry(),attr=new T.BufferAttribute(array,3).setUsage(T.DynamicDrawUsage);g.setAttribute('position',attr);
 const lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0x242424}));lines.frustumCulled=false;lines.raycast=()=>{};
 const dir=new T.Vector3(),eye=new T.Vector3();
 return {lines,update(camera){
  camera.getWorldDirection(dir).negate();camera.getWorldPosition(eye);
  let count=fixed.length;
  for(const e of curved){
   if(!camera.isOrthographicCamera)dir.subVectors(eye,e.a);
   if(e.normals.some(n=>n.dot(dir)>0)&&e.normals.some(n=>n.dot(dir)<=0))write(e,count++);
  }
  attr.needsUpdate=true;g.setDrawRange(0,count*2);
 }};
}
