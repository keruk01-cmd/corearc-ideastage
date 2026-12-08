import {useState} from 'react';
import {useChatGPTSession} from './SessionGate';
import {orderedModels} from './model-catalog.mjs';
export default function ModelPicker({disabled,onChanging,onError}:{disabled:boolean;onChanging:(value:boolean)=>void;onError:(message:string)=>void}){
 const {status,selectModel}=useChatGPTSession();const [changing,setChanging]=useState(false);
 if(!status?.connected)return null;
 const change=async(model:string)=>{setChanging(true);onChanging(true);try{await selectModel(model);}catch{onError('모델을 변경하지 못했습니다. 연결을 확인하고 다시 선택해 주세요.');}finally{setChanging(false);onChanging(false);}};
 return <select className="composer-model" aria-label="ChatGPT 모델" title="모델 선택" value={status.model} disabled={disabled||changing||status.mode==='company'} onChange={e=>void change(e.target.value)}>{orderedModels(status.models).map((m:{id:string;name:string})=><option key={m.id} value={m.id}>{m.name}</option>)}</select>;
}
