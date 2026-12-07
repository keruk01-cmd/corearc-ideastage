import type {Note,Sample} from './types';
export type CreateSpec={width:number;depth:number;height:number;count:number;angle:number};
export type ChangeSpec={operation:'height'|'rotate'|'moveX'|'moveY'|'moveZ'|'scale';value:number;target:string};
export type ModelObject={id:string;name:string;bounds:number[][]};
export type ModelVersion={id:string;parent?:string;title:string;createdAt:string;source:string;cad:Uint8Array;glb:Uint8Array;objects:ModelObject[];intent:Note;change?:ChangeSpec;creation?:CreateSpec};
export type DesignJob={type:'create';spec:CreateSpec}|{type:'revise';cad:Uint8Array;objects:ModelObject[];change:ChangeSpec};
export type ModelOutput={cad:Uint8Array;glb:Uint8Array;objects:ModelObject[]};
export function generate(job:DesignJob):Promise<ModelOutput>{return new Promise((resolve,reject)=>{const worker=new Worker(new URL('./geometry.worker.ts',import.meta.url),{type:'module'});const timer=setTimeout(()=>{worker.terminate();reject(new Error('모델 계산 시간이 초과되었습니다. 기존 모델은 유지됩니다.'));},45000);worker.onmessage=e=>{clearTimeout(timer);worker.terminate();e.data.error?reject(new Error(e.data.error)):resolve(e.data);};worker.onerror=()=>{clearTimeout(timer);worker.terminate();reject(new Error('CAD 엔진을 시작하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.'));};worker.postMessage(job);});}
export function versionSample(v:ModelVersion):Sample {return {id:v.id,title:v.title,description:v.parent?'수정안':'새 매스',caption:'직접 생성 CAD · mm',objectCount:v.objects.length,glb:URL.createObjectURL(new Blob([new Uint8Array(v.glb)],{type:'model/gltf-binary'})),cad:URL.createObjectURL(new Blob([new Uint8Array(v.cad)],{type:'application/octet-stream'})),manifest:'',provenance:'local-cad'};}
