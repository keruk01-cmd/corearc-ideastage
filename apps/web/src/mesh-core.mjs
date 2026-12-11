import {assemblyParts,boxedKind,productSections} from './assemblies.mjs';
import * as T from 'three';

export const LIMITS = {objects:48, triangles:250000, bytes:32*1024*1024};
const fail = message => {throw new Error(message);};
const finite = (v,lo=-1000,hi=1000) => typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
const vector = (v,lo=-1000,hi=1000) => Array.isArray(v)&&v.length===3&&v.every(n=>finite(n,lo,hi));
export function polygon(points) {
  if(!Array.isArray(points)||points.length<3||points.length>64||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>finite(n))))fail('윤곽은 3–64개의 유효한 점이어야 합니다.');
  const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];if(Math.hypot(b[0]-a[0],b[1]-a[1])<1e-6)fail('중복된 윤곽 점입니다.');
    for(let j=i+1;j<points.length;j++){
      if(j===i+1||(i===0&&j===points.length-1))continue;
      const c=points[j],d=points[(j+1)%points.length];
      if(Math.max(a[0],b[0])+1e-9<Math.min(c[0],d[0])||Math.max(c[0],d[0])+1e-9<Math.min(a[0],b[0])||Math.max(a[1],b[1])+1e-9<Math.min(c[1],d[1])||Math.max(c[1],d[1])+1e-9<Math.min(a[1],b[1]))continue;
      if(orient(a,b,c)*orient(a,b,d)<=0&&orient(c,d,a)*orient(c,d,b)<=0)fail('교차하는 윤곽은 지원하지 않습니다.');
    }
  }
  const area=points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p[0]*q[1]-q[0]*p[1];},0);
  if(Math.abs(area)<1e-8)fail('면적이 없는 윤곽입니다.');
  return area>0?points:[...points].reverse();
}

export function panelOutline(o){
 const points=o.profile;
 if(!Array.isArray(points)||points.length<2||points.length>32||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>finite(v))))fail('패널라인 경로는 2–32개의 점이 필요합니다.');
 const left=[],right=[],normals=[];
 for(let i=1;i<points.length;i++){
  const dx=points[i][0]-points[i-1][0],dz=points[i][1]-points[i-1][1],len=Math.hypot(dx,dz);
  if(len<1e-6)fail('패널라인에 중복점이 있습니다.');
  normals.push(new T.Vector2(-dz/len,dx/len));
 }
 points.forEach(([x,z],i)=>{
  const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)],n=a.clone().add(b).normalize();
  if(n.dot(b)<.2)fail('패널라인 꺾임이 너무 급합니다.');
  n.multiplyScalar(o.size[0]/(2*n.dot(b)));left.push([x+n.x,z+n.y]);right.push([x-n.x,z-n.y]);
 });
 return polygon(left.concat(right.reverse()));
}

export function validateRecipe(o) {
  if(!o||typeof o.id!=='string'||!/^[-\w]{1,80}$/.test(o.id)||typeof o.name!=='string'||o.name.length>120||!vector(o.position)||!vector(o.rotation,-360,360)||!vector(o.size,['lathe','productShell'].includes(o.kind) ? .00001 : .001,200))fail('유효하지 않은 3D 객체입니다.');
  if(!['box','cylinder','cone','sphere','extrude','lathe','loft','panelLine','facade','stairFlight','structureGrid','massStack','productShell'].includes(o.kind))fail('지원하지 않는 3D 형상입니다.');
  if(boxedKind(o.kind))assemblyParts(o);
  if(o.kind==='productShell')productSections(o);
  if(o.kind==='panelLine')panelOutline(o);
  if(o.kind==='extrude')polygon(o.profile);
  if(o.kind==='lathe'){
    if(!Array.isArray(o.profile)||o.profile.length<3||o.profile.length>64||!o.profile.every(p=>Array.isArray(p)&&p.length===2&&finite(p[0],0,200)&&finite(p[1],-200,200))||o.profile[0][0]!==0||o.profile.at(-1)[0]!==0)fail('회전체 윤곽은 회전축에서 시작하고 끝나야 합니다.');
    polygon(o.profile);
  }
  if(o.kind==='loft'){
    if(!Array.isArray(o.sections)||o.sections.length<2||o.sections.length>16)fail('단면은 2–16개가 필요합니다.');
    let previous=-Infinity,n=0;
    for(const s of o.sections){if(!finite(s.height,-200,200)||s.height<=previous)fail('단면 높이는 증가해야 합니다.');previous=s.height;const p=polygon(s.points);if(n&&n!==p.length)fail('단면의 꼭짓점 수가 같아야 합니다.');n=p.length;}
  }
  return o;
}

function loftGeometry(sections){
  const rings=sections.map(s=>polygon(s.points)),n=rings[0].length,positions=[],indices=[];
  rings.forEach((r,i)=>r.forEach(p=>positions.push(p[0],sections[i].height,p[1])));
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n+i,b=k*n+j,c=(k+1)*n+j,d=(k+1)*n+i;indices.push(a,c,b,a,d,c);}
  T.ShapeUtils.triangulateShape(rings[0].map(p=>new T.Vector2(...p)),[]).forEach(f=>indices.push(...f));
  const offset=(rings.length-1)*n;
  T.ShapeUtils.triangulateShape(rings.at(-1).map(p=>new T.Vector2(...p)),[]).forEach(f=>indices.push(offset+f[2],offset+f[1],offset+f[0]));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);return g;
}

export function compileObject(o){
  validateRecipe(o);let g;const [x,y,z]=o.size;
  if(boxedKind(o.kind)){
    const unit=new T.BoxGeometry(1,1,1),v=unit.attributes.position,positions=[],indices=[];
    for(const {center,size} of assemblyParts(o)){const offset=positions.length/3;
      for(let i=0;i<v.count;i++)positions.push(center[0]+v.getX(i)*size[0],center[1]+v.getY(i)*size[1],center[2]+v.getZ(i)*size[2]);
      for(const j of unit.index.array)indices.push(offset+j);
    }
    unit.dispose();g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);
  }
  if(o.kind==='box')g=new T.BoxGeometry(x,y,z);
  if(o.kind==='sphere')g=new T.SphereGeometry(.5,64,32).scale(x,y,z);
  if(o.kind==='cylinder'||o.kind==='cone')g=new T.CylinderGeometry(o.kind==='cone'?0:.5,.5,y,80).scale(x,1,z);
  if(o.kind==='extrude')g=loftGeometry([{height:0,points:o.profile},{height:y,points:o.profile}]);
  if(o.kind==='panelLine'){const points=panelOutline(o);g=loftGeometry([{height:0,points},{height:y,points}]);}
  if(o.kind==='loft'||o.kind==='productShell')g=loftGeometry(o.kind==='loft'?o.sections:productSections(o));
  if(o.kind==='lathe')g=new T.LatheGeometry(o.profile.map(p=>new T.Vector2(...p)),48);
  const q=new T.Quaternion().setFromEuler(new T.Euler(...o.rotation.map(T.MathUtils.degToRad),'XYZ'));
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...o.position),q,new T.Vector3(1,1,1)));
  const mesh={id:o.id,name:o.name,positions:Array.from(g.attributes.position.array),indices:g.index?Array.from(g.index.array):Array.from({length:g.attributes.position.count},(_,i)=>i),recipe:structuredClone(o)};g.dispose();
  validateMeshes([mesh]);return mesh;
}

export function validateMeshes(meshes){
  if(!Array.isArray(meshes)||!meshes.length||meshes.length>LIMITS.objects)fail('객체 수는 1–48개여야 합니다.');
  const ids=new Set();let triangles=0;
  for(const m of meshes){
    if(!m||typeof m.id!=='string'||!/^[-\w]{1,80}$/.test(m.id)||ids.has(m.id)||typeof m.name!=='string'||m.name.length>120)fail('객체 ID가 잘못되었거나 중복되었습니다.');ids.add(m.id);
    if(!Array.isArray(m.positions)||m.positions.length<9||m.positions.length%3||!m.positions.every(n=>finite(n))||!Array.isArray(m.indices)||m.indices.length<3||m.indices.length%3||!m.indices.every(n=>Number.isInteger(n)&&n>=0&&n<m.positions.length/3))fail('손상된 3D 메시입니다.');
    triangles+=m.indices.length/3;if(triangles>LIMITS.triangles)fail('모델은 250,000개 이하의 삼각형이어야 합니다.');
    let area=0;const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i<m.indices.length;i+=3){a.fromArray(m.positions,m.indices[i]*3);b.fromArray(m.positions,m.indices[i+1]*3);c.fromArray(m.positions,m.indices[i+2]*3);area+=b.sub(a).cross(c.sub(a)).length();}
    if(!Number.isFinite(area)||area<1e-10)fail('면적이 없는 3D 모델입니다.');
  }
  return meshes;
}

export function transformMeshes(meshes,change){
  validateMeshes(meshes);const selected=meshes.filter(m=>change.target==='all'||m.id===change.target);if(!selected.length)fail('수정 대상이 없습니다.');
  const ranges={height:[1,200000],rotate:[-180,180],moveX:[-100000,100000],moveY:[-100000,100000],moveZ:[-100000,100000],scale:[.01,100]};const range=ranges[change.operation];if(!range||!finite(change.value,...range))fail('수정 수치가 허용 범위를 벗어났습니다.');
  const box=new T.Box3();selected.forEach(m=>{for(let i=0;i<m.positions.length;i+=3)box.expandByPoint(new T.Vector3().fromArray(m.positions,i));});const center=box.getCenter(new T.Vector3()),mat=new T.Matrix4();
  if(change.operation==='height'){const h=box.max.y-box.min.y;if(h<1e-6)fail('높이가 없는 모델입니다.');mat.makeTranslation(0,box.min.y,0).multiply(new T.Matrix4().makeScale(1,change.value/1000/h,1)).multiply(new T.Matrix4().makeTranslation(0,-box.min.y,0));}
  if(change.operation==='scale')mat.makeScale(change.value,change.value,change.value);
  if(change.operation==='rotate')mat.makeTranslation(center.x,0,center.z).multiply(new T.Matrix4().makeRotationY(change.value*Math.PI/180)).multiply(new T.Matrix4().makeTranslation(-center.x,0,-center.z));
  if(change.operation.startsWith('move'))mat.makeTranslation(change.operation==='moveX'?change.value/1000:0,change.operation==='moveZ'?change.value/1000:0,change.operation==='moveY'?-change.value/1000:0);
  return validateMeshes(meshes.map(m=>{if(!selected.includes(m))return structuredClone(m);
    // A vertical extrusion can change height without losing its editable footprint.
    if(change.operation==='height'&&selected.length===1&&m.recipe?.kind==='extrude'&&m.recipe.rotation[0]===0&&m.recipe.rotation[2]===0){
      const recipe=structuredClone(m.recipe);
      recipe.size[1]=change.value/1000;
      return {...m,...compileObject(recipe)};
    }
    if(change.operation==='scale'&&m.recipe){const r=structuredClone(m.recipe),scaled=a=>a.map(n=>n*change.value);r.size=scaled(r.size);r.position=scaled(r.position);if(r.kind==="facade")r.frameWidth*=change.value;else if(r.profile)r.profile=r.profile.map(scaled);if(r.sections)r.sections=r.sections.map(section=>({height:section.height*change.value,points:section.points.map(scaled)}));return compileObject(r);}const positions=[];for(let i=0;i<m.positions.length;i+=3)positions.push(...new T.Vector3().fromArray(m.positions,i).applyMatrix4(mat).toArray());return {...structuredClone(m),positions,recipe:undefined};}));
}

export function applyPlan(plan,current=[],target='all'){
  if(plan.status!=='plan')fail(plan.questions?.join('\n')||plan.summary||'3D 계획을 만들지 못했습니다.');
  if(!Array.isArray(plan.objects)||!Array.isArray(plan.edits))fail('유효하지 않은 생성 계획입니다.');
  let facadeTriangles=0;
  for(const o of [...plan.objects,...plan.edits.map(e=>e.object)])if(boxedKind(o?.kind)){
    validateRecipe(o);facadeTriangles+=assemblyParts(o).length*12;
    if(facadeTriangles>LIMITS.triangles)fail('입면의 전체 면 수가 모델 한도를 넘었습니다.');
  }
  if(!current.length){if(plan.edits.length)fail('새 모델에 수정 명령을 사용할 수 없습니다.');return validateMeshes(plan.objects.map(compileObject));}
  if(plan.objects.length&&target!=='all')fail('객체 추가는 전체 모델 요청에서만 가능합니다.');
  if((!plan.edits.length&&!plan.objects.length)||plan.edits.length>48||plan.objects.length>48)fail('유효하지 않은 수정 명령입니다.');
  let result=structuredClone(current);
  for(const edit of plan.edits){if(!result.some(m=>m.id===edit.target)||target!=='all'&&edit.target!==target)fail('존재하지 않거나 허용되지 않은 객체입니다.');
    if(edit.operation==='delete'){if(edit.object!==null||edit.value!==0)fail('유효하지 않은 삭제 명령입니다.');result=result.filter(m=>m.id!==edit.target);}
    else if(edit.operation==='replace'){
      const old=current.find(m=>m.id===edit.target);if(!old.recipe)fail('스캔 및 변형된 메시의 형상 재생성은 아직 지원하지 않습니다. 이동·회전·배율을 사용해 주세요.');
      if(edit.object?.id!==edit.target)fail('수정 객체 ID가 변경되었습니다.');result=result.map(m=>m.id===edit.target?compileObject(edit.object):m);
    }else result=transformMeshes(result,{target:edit.target,operation:edit.operation,value:edit.value});
  }
  const ids=new Set(current.map(m=>m.id));for(const object of plan.objects){if(ids.has(object.id))fail('중복 객체 ID입니다.');ids.add(object.id);result.push(compileObject(object));}
  return validateMeshes(result);
}

function exportGeometry(mesh){
  const positions=[],indices=[],map=new Map(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<mesh.indices.length;i+=3){a.fromArray(mesh.positions,mesh.indices[i]*3);b.fromArray(mesh.positions,mesh.indices[i+1]*3);c.fromArray(mesh.positions,mesh.indices[i+2]*3);if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-20)continue;
    for(let j=i;j<i+3;j++){const index=mesh.indices[j];if(!map.has(index)){map.set(index,positions.length/3);const at=index*3;positions.push(mesh.positions[at],mesh.positions[at+1],mesh.positions[at+2]);}indices.push(map.get(index));}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
  // Opposite faces can cancel a vertex normal in an open scan. Use a real incident face.
  const normals=g.attributes.normal;
  const probe=new T.Vector3();
  if(positions.some((_,i)=>i%3===0&&probe.fromBufferAttribute(normals,i/3).lengthSq()<.5)){
    for(let i=0;i<indices.length;i+=3){
      a.fromArray(positions,indices[i]*3);b.fromArray(positions,indices[i+1]*3);c.fromArray(positions,indices[i+2]*3);
      const normal=b.sub(a).cross(c.sub(a)).normalize();
      for(let j=i;j<i+3;j++){const index=indices[j];if(probe.fromBufferAttribute(normals,index).lengthSq()<.5)normals.setXYZ(index,normal.x,normal.y,normal.z);}
    }
  }
  g.computeBoundingBox();return g;
}
export function encodeGLB(meshes){
  validateMeshes(meshes);const chunks=[],views=[],accessors=[],nodes=[],out=[];let length=0;
  function attr(array,type,componentType,bounds){const bytes=new Uint8Array(array.buffer);views.push({buffer:0,byteOffset:length,byteLength:bytes.length,target:type==='SCALAR'?34963:34962});chunks.push(bytes);length+=bytes.length;const a={bufferView:views.length-1,componentType,count:array.length/(type==='VEC3'?3:1),type};if(bounds){a.min=bounds.min.toArray();a.max=bounds.max.toArray();}accessors.push(a);return accessors.length-1;}
  meshes.forEach((m,i)=>{const g=exportGeometry(m);const attributes={POSITION:attr(new Float32Array(g.attributes.position.array),'VEC3',5126,g.boundingBox),NORMAL:attr(new Float32Array(g.attributes.normal.array),'VEC3',5126)};const indices=attr(new Uint32Array(g.index.array),'SCALAR',5125);nodes.push({name:m.name,mesh:i,extras:{object_id:m.id}});out.push({primitives:[{attributes,indices,material:0}]});g.dispose();});
  const doc={asset:{version:'2.0',generator:'IDEATION mesh compiler'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes:out,materials:[{pbrMetallicRoughness:{baseColorFactor:[.8,.81,.79,1],metallicFactor:0,roughnessFactor:.9},doubleSided:true}],buffers:[{byteLength:length}],bufferViews:views,accessors};
  const json=new TextEncoder().encode(JSON.stringify(doc)),pad=new Uint8Array(Math.ceil(json.length/4)*4).fill(32);pad.set(json);const bytes=new Uint8Array(28+pad.length+length),v=new DataView(bytes.buffer);[0x46546c67,2,bytes.length,pad.length,0x4e4f534a].forEach((n,i)=>v.setUint32(i*4,n,true));bytes.set(pad,20);v.setUint32(20+pad.length,length,true);v.setUint32(24+pad.length,0x004e4942,true);let at=28+pad.length;chunks.forEach(c=>{bytes.set(c,at);at+=c.length;});if(bytes.length>LIMITS.bytes)fail('모델 파일이 너무 큽니다.');return bytes;
}

export function output(meshes){
  return {meshes,glb:encodeGLB(meshes),objects:meshes.map(m=>{const b=new T.Box3(),point=new T.Vector3();for(let i=0;i<m.positions.length;i+=3)b.expandByPoint(point.set(m.positions[i]*1000,-m.positions[i+2]*1000,m.positions[i+1]*1000));return {id:m.id,name:m.name,bounds:[b.min.toArray().map(n=>n===0?0:n),b.max.toArray().map(n=>n===0?0:n)]};})};
}
