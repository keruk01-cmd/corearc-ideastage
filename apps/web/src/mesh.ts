import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Mesh,Vector3} from 'three';
import {LIMITS,validateMeshes,output} from './mesh-core.mjs';
export type MeshData={id:string;name:string;positions:number[];indices:number[];recipe?:any};
export type MeshOutput={agreement?:number;meshes:MeshData[];glb:Uint8Array;objects:{id:string;name:string;bounds:number[][]}[]};
export function meshJob(job:unknown,signal?:AbortSignal):Promise<MeshOutput>{
 return new Promise((resolve,reject)=>{
  signal?.throwIfAborted();
  const worker=new Worker(new URL('./mesh.worker.ts',import.meta.url),{type:'module'});
  const close=()=>{signal?.removeEventListener('abort',abort);worker.terminate();};
  const abort=()=>{close();reject(signal?.reason);};
  signal?.addEventListener('abort',abort,{once:true});
  worker.onmessage=e=>{close();e.data.error?reject(Error(e.data.error)):resolve(e.data);};
  worker.onerror=()=>{close();reject(Error('3D 생성 엔진을 실행하지 못했습니다.'));};
  try{worker.postMessage(job);}catch(error){close();reject(error);}
 });
}
export function recipeFromSpec(spec:{width:number;depth:number;height:number;count:number;angle:number}){
 const {width,depth,height,count,angle}=spec;if(![width,depth,height].every(v=>Number.isFinite(v)&&v>=100&&v<=100000)||!Number.isInteger(count)||count<1||count>12||!Number.isFinite(angle)||Math.abs(angle)>180||height*count>200000)throw Error('치수는 100–100,000 mm, 매스 수는 1–12개로 입력해 주세요.');
 return Array.from({length:count},(_,i)=>({id:crypto.randomUUID(),name:`매스 ${i+1}`,kind:'box',size:[width/1000,height/1000,depth/1000],position:[width/2000,(i+.5)*height/1000,-depth/2000],rotation:[0,i*angle,0],profile:[],sections:[]}));
}
export async function importGLB(bytes:Uint8Array):Promise<MeshOutput>{
 if(bytes.length>LIMITS.bytes||bytes.length<28)throw Error('GLB 파일은 32MB 이하이어야 합니다.');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.length||v.getUint32(16,true)!==0x4e4f534a)throw Error('유효한 GLB 2.0 파일이 아닙니다.');
 const len=v.getUint32(12,true);if(len>bytes.length-20)throw Error('손상된 GLB 파일입니다.');
 const doc=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+len)));
 if((doc.nodes?.length||0)>96||(doc.meshes?.length||0)>48||(doc.accessors?.length||0)>300||(doc.bufferViews?.length||0)>300||(doc.meshes||[]).reduce((n:number,m:any)=>n+(m.primitives?.length||0),0)>48)throw Error('GLB 객체 또는 데이터 한도를 초과했습니다.');
 const visit=(i:number,ancestors:Set<number>)=>{if(!Number.isInteger(i)||!doc.nodes?.[i]||ancestors.has(i))throw Error('손상된 GLB 객체 계층입니다.');const next=new Set(ancestors);next.add(i);for(const child of doc.nodes[i].children||[])visit(child,next);};(doc.nodes||[]).forEach((_:unknown,i:number)=>visit(i,new Set()));
 // No network fetches, compressed payloads, scripts, external textures, animations or skins.
 if(doc.extensionsRequired?.length||doc.extensionsUsed?.length||doc.animations?.length||doc.skins?.length||doc.images?.length||(doc.buffers||[]).some((b:any)=>b.uri)||(doc.meshes||[]).some((m:any)=>m.primitives?.some((p:any)=>p.targets||p.mode!==undefined&&p.mode!==4)))throw Error('외부 자산·텍스처·압축·애니메이션 없는 삼각형 GLB를 사용해 주세요.');
 if((doc.accessors||[]).some((a:any)=>!Number.isInteger(a.count)||a.count<0||a.count>LIMITS.triangles*3||a.sparse))throw Error('GLB 데이터 한도를 초과했습니다.');
 const instanceVertices=(doc.nodes||[]).reduce((total:number,n:any)=>total+(doc.meshes?.[n.mesh]?.primitives||[]).reduce((sum:number,p:any)=>sum+(doc.accessors?.[p.attributes?.POSITION]?.count||0),0),0);if(instanceVertices>LIMITS.triangles*3)throw Error('GLB 정점 한도를 초과했습니다.');
 const gltf=await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'');gltf.scene.updateMatrixWorld(true);const meshes:MeshData[]=[];const used=new Set<string>();
 try{gltf.scene.traverse(object=>{if(!(object instanceof Mesh))return;const g=object.geometry,p=g.getAttribute('position');if(!p)throw Error('정점이 없는 메시입니다.');const positions:number[]=[];for(let i=0;i<p.count;i++)positions.push(...new Vector3().fromBufferAttribute(p,i).applyMatrix4(object.matrixWorld).toArray());let id=object.userData.object_id;if(typeof id!=='string'||!/^[-\w]{1,80}$/.test(id)||used.has(id))id=crypto.randomUUID();used.add(id);meshes.push({id,name:(object.name||`스캔 ${meshes.length+1}`).slice(0,120),positions,indices:g.index?Array.from(g.index.array):Array.from({length:p.count},(_,i)=>i)});});validateMeshes(meshes);return output(meshes);}finally{gltf.scene.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});}
}
