import {Vector3,Matrix4,Box3} from 'three';
import {ConvexGeometry} from 'three/addons/geometries/ConvexGeometry.js';
import type {DesignJob,ModelObject} from './design';

// The compiler accepts only its own boxes and the four verified convex planar fixtures.
// Never apply this tessellator to imported, curved, or concave CAD.
function glb(meshes:{id:string;name:string;positions:number[];normals:number[]}[]){
  const binary:number[]=[];const views:object[]=[];const accessors:object[]=[];
  function attribute(values:number[],bounds=false){const bytes=new Uint8Array(new Float32Array(values).buffer);const index=views.length;views.push({buffer:0,byteOffset:binary.length,byteLength:bytes.length,target:34962});binary.push(...bytes);const acc:any={bufferView:index,componentType:5126,count:values.length/3,type:'VEC3'};if(bounds){acc.min=[0,1,2].map(a=>Math.min(...values.filter((_,i)=>i%3===a)));acc.max=[0,1,2].map(a=>Math.max(...values.filter((_,i)=>i%3===a)));}accessors.push(acc);return index;}
  const doc:any={asset:{version:'2.0',generator:'IDEATION local CAD'},scene:0,scenes:[{nodes:meshes.map((_,i)=>i)}],nodes:[],meshes:[],bufferViews:views,accessors};
  meshes.forEach((m,i)=>{doc.nodes.push({mesh:i,name:m.name,extras:{object_id:m.id}});doc.meshes.push({primitives:[{attributes:{POSITION:attribute(m.positions,true),NORMAL:attribute(m.normals)},mode:4}]});});doc.buffers=[{byteLength:binary.length}];
  let json=new TextEncoder().encode(JSON.stringify(doc));const padded=new Uint8Array(Math.ceil(json.length/4)*4).fill(32);padded.set(json);json=padded;const result=new Uint8Array(28+json.length+binary.length);const header=new DataView(result.buffer);[0x46546c67,2,result.length,json.length,0x4e4f534a].forEach((v,i)=>header.setUint32(i*4,v,true));result.set(json,20);header.setUint32(20+json.length,binary.length,true);header.setUint32(24+json.length,0x004e4942,true);result.set(binary,28+json.length);return result;
}
const finite=(n:number,min:number,max:number)=>Number.isFinite(n)&&n>=min&&n<=max;
self.onmessage=async({data:job}:{data:DesignJob})=>{let doc:any,check:any;try{
  const url=import.meta.env.BASE_URL+'cad/rhino3dm.module.js';const {default:factory}=await import(/* @vite-ignore */url);const r=await factory({locateFile:(name:string)=>import.meta.env.BASE_URL+'cad/'+name});doc=new r.File3dm();doc.settings().modelUnitSystem=r.UnitSystem.Millimeters;
  if(job.type==='create'){
    const {width,depth,height,count,angle}=job.spec;if(![width,depth,height].every(n=>finite(n,100,100000))||!Number.isInteger(count)||!finite(count,1,12)||!finite(angle,-180,180)||height*count>200000)throw new Error('치수는 100–100,000 mm, 매스 수는 1–12개, 전체 높이는 200,000 mm 이하로 입력해 주세요.');
    for(let i=0;i<count;i++){const bbox=new r.BoundingBox([0,0,i*height],[width,depth,(i+1)*height]);const b=r.Brep.createFromBoundingBox(bbox);const transform=r.Transform.rotation(i*angle*Math.PI/180,[0,0,1],[width/2,depth/2,0]);if(!b.transform(transform))throw new Error('회전 계산에 실패했습니다.');const a=new r.ObjectAttributes();a.name=`매스 ${i+1}`;a.setUserString('ideation_planar_convex','1');doc.objects().add(b,a);a.delete();b.delete();bbox.delete();transform.delete();}
  }else{
    const {operation,value,target}=job.change;const ranges={height:[100,100000],rotate:[-180,180],moveX:[-100000,100000],moveY:[-100000,100000],moveZ:[-100000,100000],scale:[.1,10]};const range=ranges[operation];if(!range||!finite(value,range[0],range[1]))throw new Error('수정 수치가 허용 범위를 벗어났습니다.');
    const source=r.File3dm.fromByteArray(job.cad);try{if(!source||source.objects().count!==job.objects.length)throw new Error('원본 CAD와 객체 정보가 일치하지 않습니다.');const selected=job.objects.filter(o=>target==='all'||o.id===target);if(!selected.length)throw new Error('수정할 매스를 선택해 주세요.');
      const bounds=new Box3();selected.forEach(o=>o.bounds.forEach(p=>bounds.expandByPoint(new Vector3(...p))));const center=bounds.getCenter(new Vector3());const base=bounds.min.z;const m=new Matrix4();
      if(operation==='rotate')m.makeTranslation(center.x,center.y,0).multiply(new Matrix4().makeRotationZ(value*Math.PI/180)).multiply(new Matrix4().makeTranslation(-center.x,-center.y,0));
      if(operation==='height')m.makeTranslation(0,0,base).multiply(new Matrix4().makeScale(1,1,value/(bounds.max.z-base))).multiply(new Matrix4().makeTranslation(0,0,-base));
      if(operation==='scale')m.makeScale(value,value,value);
      if(operation.startsWith('move'))m.makeTranslation(operation==='moveX'?value:0,operation==='moveY'?value:0,operation==='moveZ'?value:0);
      const t=new r.Transform(1);for(let row=0;row<4;row++)for(let col=0;col<4;col++)t[`m${row}${col}`]=m.elements[col*4+row];
      for(let i=0;i<source.objects().count;i++){const item=source.objects().get(i),b=item.geometry(),a=item.attributes();if(a.id!==job.objects[i].id)throw new Error('객체 ID가 일치하지 않습니다.');if(target==='all'||a.id===target){if(!b.transform(t))throw new Error('CAD 수정에 실패했습니다.');}doc.objects().add(b,a);b.delete();a.delete();item.delete();}t.delete();
    }finally{source?.delete();}
  }
  const cad=doc.toByteArray();check=r.File3dm.fromByteArray(cad);const objects:ModelObject[]=[];const meshes=[];
  for(let i=0;i<check.objects().count;i++){const item=check.objects().get(i),b=item.geometry(),a=item.attributes();if(!(b instanceof r.Brep)||!b.isValid||!b.isSolid)throw new Error('유효한 CAD 솔리드를 만들지 못했습니다.');const points:Vector3[]=[];const vertices=b.vertices();for(let j=0;j<vertices.count;j++){const v=vertices.get(j);const p=v.location;if(!p.every((n:number)=>finite(n,-1000000,1000000)))throw new Error('모델이 작업 범위를 벗어났습니다.');points.push(new Vector3(...p));v.delete();}const bounds=new Box3().setFromPoints(points);const size=bounds.getSize(new Vector3());if(Math.min(size.x,size.y,size.z)<1)throw new Error('너무 작은 매스는 만들 수 없습니다.');const geo=new ConvexGeometry(points.map(p=>new Vector3(p.x/1000,p.z/1000,-p.y/1000)));objects.push({id:a.id,name:a.name||`매스 ${i+1}`,bounds:[bounds.min.toArray(),bounds.max.toArray()]});meshes.push({id:a.id,name:a.name,positions:Array.from(geo.attributes.position.array),normals:Array.from(geo.attributes.normal.array)});geo.dispose();b.delete();a.delete();item.delete();}
  self.postMessage({cad,glb:glb(meshes),objects});
}catch(error){self.postMessage({error:error instanceof Error?error.message:'모델 생성에 실패했습니다. 기존 모델은 유지됩니다.'});}finally{check?.delete();doc?.delete();}};
