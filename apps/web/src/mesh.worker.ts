import {applyPlan,compileObject,output,transformMeshes} from './mesh-core.mjs';
self.onmessage=({data})=>{try{const meshes=data.type==='plan'?applyPlan(data.plan,data.meshes,data.target):data.type==='transform'?transformMeshes(data.meshes,data.change):data.objects.map(compileObject);self.postMessage(output(meshes));}catch(e){self.postMessage({error:e instanceof Error?e.message:'3D 생성 실패'});}};
