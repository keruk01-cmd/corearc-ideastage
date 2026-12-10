import type {Note,Sample} from './types';
export type CreateSpec={width:number;depth:number;height:number;count:number;angle:number};
export type ChangeSpec={operation:'height'|'rotate'|'moveX'|'moveY'|'moveZ'|'scale';value:number;target:string};
export type ModelObject={id:string;name:string;bounds:number[][]};
export type ModelVersion={approvedCandidate?:{signature:string;plan:unknown};durationSeconds?:number;referenceCount?:number;finishes?:import("./finishes").Finishes;draftId?:string;id:string;parent?:string;title:string;createdAt:string;source:string;cad?:Uint8Array;glb:Uint8Array;objects:ModelObject[];intent:Note;change?:ChangeSpec;creation?:CreateSpec;meshes?:import('./mesh').MeshData[];assets?:import('./media').InputAsset[];provenance?:{sources?:{url:string;title:string}[];provider:string;model?:string;requestId?:string;usage?:unknown;timing?:{providerMs?:number;firstTextMs?:number|null;meshMs?:number}};summary?:string};
export type DesignJob={type:'create';spec:CreateSpec}|{type:'revise';cad:Uint8Array;objects:ModelObject[];change:ChangeSpec};
export type ModelOutput={cad:Uint8Array;glb:Uint8Array;objects:ModelObject[]};
export function versionSample(v:ModelVersion):Sample {return {id:v.id,title:v.title,description:v.parent?'수정안':'새 모델',caption:'3D 모델 · mm',objectCount:v.objects.length,glb:URL.createObjectURL(new Blob([new Uint8Array(v.glb)],{type:'model/gltf-binary'})),cad:v.cad?URL.createObjectURL(new Blob([new Uint8Array(v.cad)],{type:'application/octet-stream'})):'',manifest:'',provenance:v.provenance?.provider||v.source};}
