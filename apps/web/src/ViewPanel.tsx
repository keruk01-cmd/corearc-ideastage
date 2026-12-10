import {useState} from 'react';
import {SlidersHorizontal,X} from 'lucide-react';
import {finishes,type Finish} from './finishes';
import type {ViewMode} from './types';

type Props={mode:ViewMode;setMode:(v:ViewMode)=>void;fov:number;setFov:(v:number)=>void;sun:boolean;setSun:(v:boolean)=>void;azimuth:number;setAzimuth:(v:number)=>void;elevation:number;setElevation:(v:number)=>void;edges:boolean;setEdges:(v:boolean)=>void;finish:Finish;onFinish:(v:Finish)=>void;targetName:string;locked:boolean};
function Angle({label,value,min,max,change,disabled}:{label:string;value:number;min:number;max:number;change:(n:number)=>void;disabled?:boolean}){
 return <label className="view-angle"><span>{label}</span><output>{value}°</output><input type="range" aria-label={label} value={value} min={min} max={max} disabled={disabled} onChange={e=>change(+e.target.value)}/></label>;
}
export default function ViewPanel(p:Props){
 const [open,setOpen]=useState(false);
 return <aside className="view-panel glass"><button className="view-trigger" aria-label="카메라 및 재질" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X size={18}/>:<SlidersHorizontal size={18}/>}<span>보기</span></button>
 {open&&<div className="view-options"><fieldset disabled={p.locked}><legend>카메라</legend><div className="view-segments">{([['iso','ISO'],['perspective','투시'],['two-point','2점투시']] as const).map(([id,label])=><button key={id} aria-pressed={p.mode===id} onClick={()=>p.setMode(id)}>{label}</button>)}</div>
 <Angle label="시야각" value={p.fov} min={20} max={95} change={p.setFov} disabled={p.mode!=='perspective'&&p.mode!=='two-point'}/></fieldset>
 <fieldset><legend>조명과 선</legend><label><input type="checkbox" checked={p.sun} onChange={e=>p.setSun(e.target.checked)}/>태양</label>
 <Angle label="태양 방향" value={p.azimuth} min={0} max={359} change={p.setAzimuth} disabled={!p.sun}/><Angle label="태양 고도" value={p.elevation} min={1} max={90} change={p.setElevation} disabled={!p.sun}/>
 <label><input type="checkbox" checked={p.edges} onChange={e=>p.setEdges(e.target.checked)}/>외곽선</label></fieldset>
 <fieldset disabled={p.locked}><legend>재질 · {p.targetName}</legend><select aria-label="건축 재질" value={p.finish.kind} onChange={e=>{const kind=e.target.value as Finish['kind'];p.onFinish({kind,color:finishes[kind].color});}}>{Object.entries(finishes).map(([id,v])=><option key={id} value={id}>{v.label}</option>)}</select><label>컬러<input aria-label="재질 색상" type="color" value={p.finish.color} onChange={e=>p.onFinish({...p.finish,color:e.target.value})}/></label>{([{key:'opacity',label:'투명도',value:1-(p.finish.opacity??finishes[p.finish.kind].opacity)},{key:'roughness',label:'광택',value:1-(p.finish.roughness??finishes[p.finish.kind].roughness)},{key:'ior',label:'굴절률',value:p.finish.ior??1.5}] as const).map(({key,label,value})=><label className="view-angle" key={key}><span>{label}</span><output>{key==='ior'?value.toFixed(2):Math.round(value*100)+'%'}</output><input aria-label={label} type="range" min={key==='ior'?1:0} max={key==='ior'?2.5:1} step={.01} value={value} onChange={e=>p.onFinish({...p.finish,[key]:key==='ior'?+e.target.value:1-Number(e.target.value)})}/></label>)}</fieldset></div>}</aside>;
}
