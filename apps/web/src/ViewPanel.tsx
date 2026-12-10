import ViewCube from './ViewCube';
import ColorSpectrum from './ColorSpectrum';
﻿import {useState} from 'react';
import {Camera,Sun,PaintBucket} from 'lucide-react';
import {finishes,type Finish} from './finishes';
import type {ViewMode} from './types';

type Props={ready:boolean;fit:()=>void;align:()=>void;measure:()=>void;orbit:(dx:number,dy:number)=>void;orient:(v:number[])=>void;wire:boolean;setWire:(v:boolean)=>void;softness:number;setSoftness:(v:number)=>void;mode:ViewMode;setMode:(v:ViewMode)=>void;fov:number;setFov:(v:number)=>void;sun:boolean;setSun:(v:boolean)=>void;azimuth:number;setAzimuth:(v:number)=>void;elevation:number;setElevation:(v:number)=>void;edges:boolean;setEdges:(v:boolean)=>void;finish:Finish;onFinish:(v:Finish)=>void;targetName:string;locked:boolean};
function Angle({label,value,min,max,change,disabled}:{label:string;value:number;min:number;max:number;change:(n:number)=>void;disabled?:boolean}){
 return <label className="view-angle"><span>{label}</span><output>{value}°</output><input type="range" aria-label={label} value={value} min={min} max={max} disabled={disabled} onChange={e=>change(+e.target.value)}/></label>;
}
export default function ViewPanel(p:Props){
 const [open,setOpen]=useState<"카메라"|"태양"|"재질"|null>(null);
 return <aside className="view-panel glass">{(["카메라","태양","재질"] as const).map(k=><button key={k} className="view-trigger" title={k} aria-label={k} aria-expanded={open===k} onClick={()=>setOpen(open===k?null:k)}>{k==="카메라"?<Camera size={15}/>:k==="태양"?<Sun size={15}/>:<PaintBucket size={15}/>}</button>)}
 {open&&<div className="view-options" role="dialog" aria-label={open}>{open==="카메라"&&<fieldset disabled={p.locked}><legend>카메라</legend><ViewCube orbit={p.orbit} orient={p.orient}/><div className="cad-faces">{[["화면 맞춤",p.fit],["면 정렬",p.align],["길이 측정",p.measure]].map(([name,action])=><button key={String(name)} disabled={!p.ready} onClick={()=>{(action as ()=>void)();setOpen(null);}}>{String(name)}</button>)}</div><div className="view-segments">{([['iso','ISO'],['perspective','투시'],['two-point','2점투시']] as const).map(([id,label])=><button key={id} aria-pressed={p.mode===id} onClick={()=>p.setMode(id)}>{label}</button>)}</div>
 <Angle label="시야각" value={p.fov} min={20} max={95} change={p.setFov} disabled={p.mode!=='perspective'&&p.mode!=='two-point'}/><label><input type="checkbox" checked={p.edges} onChange={e=>p.setEdges(e.target.checked)}/>외곽선</label><label><input type="checkbox" checked={p.wire} onChange={e=>p.setWire(e.target.checked)}/>와이어프레임</label></fieldset>}
 {open==="태양"&&<fieldset><legend>태양과 그림자</legend><label>그림자 선명 ↔ 부드러움<input aria-label="그림자 부드러움" type="range" min="0" max="100" value={p.softness} disabled={!p.sun} onChange={e=>p.setSoftness(+e.target.value)}/></label><label><input type="checkbox" checked={p.sun} onChange={e=>p.setSun(e.target.checked)}/>태양</label>
 <Angle label="태양 방향" value={p.azimuth} min={0} max={359} change={p.setAzimuth} disabled={!p.sun}/><Angle label="태양 고도" value={p.elevation} min={1} max={90} change={p.setElevation} disabled={!p.sun}/>
 </fieldset>}
 {open==="재질"&&<fieldset disabled={p.locked}><legend>재질 · {p.targetName}</legend><select aria-label="건축 재질" value={p.finish.kind} onChange={e=>{const kind=e.target.value as Finish['kind'];p.onFinish({kind,color:finishes[kind].color});}}>{Object.entries(finishes).map(([id,v])=><option key={id} value={id}>{v.label}</option>)}</select><ColorSpectrum value={p.finish.color} change={color=>p.onFinish({...p.finish,color})}/>{([{key:'opacity',label:'투명도',value:1-(p.finish.opacity??finishes[p.finish.kind].opacity)},{key:'roughness',label:'광택',value:1-(p.finish.roughness??finishes[p.finish.kind].roughness)},{key:'ior',label:'굴절률',value:p.finish.ior??1.5}] as const).map(({key,label,value})=><label className="view-angle" key={key}><span>{label}</span><output>{key==='ior'?value.toFixed(2):Math.round(value*100)+'%'}</output><input aria-label={label} type="range" min={key==='ior'?1:0} max={key==='ior'?2.5:1} step={.01} value={value} onChange={e=>p.onFinish({...p.finish,[key]:key==='ior'?+e.target.value:1-Number(e.target.value)})}/></label>)}</fieldset>}</div>}</aside>;
}
