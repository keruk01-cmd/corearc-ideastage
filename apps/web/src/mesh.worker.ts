import {sketchMass} from './sketch-mass.mjs';
import {reconstruct} from './turntable.mjs';
import {applyPlan,compileObject,output,transformMeshes} from './mesh-core.mjs';
function deliver(result:ReturnType<typeof output>&{agreement?:number}){self.postMessage(result,{transfer:[result.glb.buffer]});}
self.onmessage=({data})=>{try{if(data.type==='sketch-mass'){deliver(output([compileObject(sketchMass(data.strokes,data.aspect))]));return;}if(data.type==='turntable'){const {mesh,agreement}=reconstruct(data.frames,data.height);deliver({...output([mesh]),agreement});return;}const meshes=data.type==='plan'?applyPlan(data.plan,data.meshes,data.target):data.type==='transform'?transformMeshes(data.meshes,data.change):data.objects.map(compileObject);deliver(output(meshes));}catch(e){self.postMessage({error:e instanceof Error?e.message:'3D 생성 실패'});}};
