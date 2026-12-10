import {createPortal} from 'react-dom';
import {useEffect,useRef} from 'react';
import ViewCube from './ViewCube';
import ColorSpectrum from './ColorSpectrum';
﻿import {useState} from 'react';
import {Camera,Sun,PaintBucket} from 'lucide-react';
import {finishes,type Finish} from './finishes';
import type {ViewMode} from './types';

type Props={modelId:string;loadReferences:()=>Promise<string[]>;ready:boolean;fit:()=>void;align:()=>void;measure:()=>void;orbit:(dx:number,dy:number)=>void;orient:(v:number[])=>void;wire:boolean;setWire:(v:boolean)=>void;softness:number;setSoftness:(v:number)=>void;mode:ViewMode;setMode:(v:ViewMode)=>void;fov:number;setFov:(v:number)=>void;sun:boolean;setSun:(v:boolean)=>void;azimuth:number;setAzimuth:(v:number)=>void;elevation:number;setElevation:(v:number)=>void;edges:boolean;setEdges:(v:boolean)=>void;finish:Finish;onFinish:(v:Finish)=>void;targetName:string;locked:boolean};
const cameraSymbols = {
 fit: <><path d="M3 9V3h6m14 0h6v6M3 23v6h6m14 0h6v-6"/><circle cx="12" cy="12" r="3"/><path d="m21 9 4.5 8h-9zM8 18h8v7H8z"/></>,
 align: <><path d="m22 8 7-5v26l-7-5zM2 16l4-4 5-2v12l-5-2zM13 16h11m-4-4 4 4-4 4"/></>,
 iso: <path d="m16 2 13 7.5v13L16 30 3 22.5v-13zM3 9.5 16 17l13-7.5M16 17v13"/>,
 perspective: <path d="m3 3 26 8v10L3 29zM3 12l26 2m-26 7 26-3M12 6v20m9-17.5v15"/>,
 'two-point': <path d="m16 3 13 6v14l-13 7L3 23V9zM16 3v27"/>
};
function CameraSymbol({name}:{name:keyof typeof cameraSymbols}){
 return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{cameraSymbols[name]}</svg>;
}
function Angle({label,value,min,max,change,disabled}:{label:string;value:number;min:number;max:number;change:(n:number)=>void;disabled?:boolean}){
 return <label className="view-angle"><span>{label}</span><output>{value}°</output><input type="range" aria-label={label} value={value} min={min} max={max} disabled={disabled} onChange={e=>change(+e.target.value)}/></label>;
}
export default function ViewPanel(p:Props){
 const [open,setOpen]=useState<"카메라"|"태양"|"재질"|null>(null);
 const [refs,setRefs]=useState<string[]>([]),[reference,setReference]=useState(0),[opacity,setOpacity]=useState(45),[compare,setCompare]=useState(false),[loading,setLoading]=useState(false),[notice,setNotice]=useState('');
 const loadId=useRef(0);
 useEffect(()=>{loadId.current++;setRefs([]);setCompare(false);setLoading(false);setNotice('');},[p.modelId]);
 const toggleCompare=async()=>{
  if(compare){setCompare(false);return;}
  if(refs.length){setCompare(true);return;}
  const id=++loadId.current;setLoading(true);setNotice('');
  try{const frames=await p.loadReferences();if(id!==loadId.current)return;
   if(frames.length){setRefs(frames);setReference(0);setCompare(true);}else setNotice('비교할 참고 이미지가 없습니다.');
  }catch{if(id===loadId.current)setNotice('참고 이미지를 열지 못했습니다.');}
  finally{if(id===loadId.current)setLoading(false);}
 };
 const viewport=document.querySelector('.full-viewport');
 return <aside className="view-panel glass">{(["카메라","태양","재질"] as const).map(k=><button key={k} className="view-trigger" title={k} aria-label={k} aria-expanded={open===k} onClick={()=>setOpen(open===k?null:k)}>{k==="카메라"?<Camera size={15}/>:k==="태양"?<Sun size={15}/>:<PaintBucket size={15}/>}</button>)}
 {compare&&viewport&&refs[reference]&&createPortal(<img alt="비교용 참고 이미지" draggable={false} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain',opacity:opacity/100,pointerEvents:'none'}} src={refs[reference]}/>,viewport)}
 {open&&<div className="view-options" role="dialog" aria-label={open}>{open==="카메라"&&<fieldset disabled={p.locked}><legend>카메라</legend><ViewCube orbit={p.orbit} orient={p.orient}/><div className="cad-faces"><button aria-label="화면 맞춤" title="화면 맞춤" disabled={!p.ready} onClick={()=>{p.fit();setOpen(null);}}><CameraSymbol name="fit"/><span>화면 맞춤</span></button><button aria-label="면 정렬" title="면 정렬" disabled={!p.ready} onClick={()=>{p.align();setOpen(null);}}><CameraSymbol name="align"/><span>면 정렬</span></button></div><div className="view-segments">{([['iso','아이소'],['perspective','투시'],['two-point','2점투시']] as const).map(([id,label])=><button key={id} title={label} aria-label={label} aria-pressed={p.mode===id} onClick={()=>p.setMode(id)}><CameraSymbol name={id}/><span>{label}</span></button>)}</div>
 <Angle label="시야각" value={p.fov} min={20} max={95} change={p.setFov} disabled={p.mode!=='perspective'&&p.mode!=='two-point'}/><label><input type="checkbox" checked={p.edges} onChange={e=>p.setEdges(e.target.checked)}/>외곽선</label><label><input type="checkbox" checked={p.wire} onChange={e=>p.setWire(e.target.checked)}/>와이어프레임</label><button disabled={!p.ready||loading} aria-pressed={compare} onClick={()=>void toggleCompare()}>참고 이미지 겹쳐 보기</button>{notice&&<small role="status">{notice}</small>}{compare&&<>{refs.length>1&&<div role="group" aria-label="참고 장면" className="view-segments">
  <button disabled={reference===0} onClick={()=>setReference(i=>i-1)}>이전 장면</button>
  <button disabled={reference===refs.length-1} onClick={()=>setReference(i=>i+1)}>다음 장면</button>
 </div>}<label>이미지 불투명도<input type="range" min="0" max="100" value={opacity} onChange={e=>setOpacity(+e.target.value)}/></label></>}</fieldset>}
 {open==="태양"&&<fieldset><legend>태양과 그림자</legend><label>그림자 선명도 <output>{100-p.softness}%</output><input aria-label="그림자 선명도" type="range" min="0" max="100" value={100-p.softness} disabled={!p.sun} onChange={e=>p.setSoftness(100-Number(e.target.value))}/></label><label><input type="checkbox" checked={p.sun} onChange={e=>p.setSun(e.target.checked)}/>태양</label>
 <Angle label="태양 방향" value={p.azimuth} min={0} max={359} change={p.setAzimuth} disabled={!p.sun}/><Angle label="태양 고도" value={p.elevation} min={1} max={90} change={p.setElevation} disabled={!p.sun}/>
 </fieldset>}
 {open==="재질"&&<fieldset disabled={p.locked}><legend>재질 · {p.targetName}</legend><select aria-label="건축 재질" value={p.finish.kind} onChange={e=>{const kind=e.target.value as Finish['kind'];p.onFinish({kind,color:finishes[kind].color});}}>{Object.entries(finishes).map(([id,v])=><option key={id} value={id}>{v.label}</option>)}</select><ColorSpectrum value={p.finish.color} change={color=>p.onFinish({...p.finish,color})}/>{([{key:'opacity',label:'투명도',value:1-(p.finish.opacity??finishes[p.finish.kind].opacity)},{key:'roughness',label:'광택',value:1-(p.finish.roughness??finishes[p.finish.kind].roughness)},{key:'ior',label:'굴절률',value:p.finish.ior??1.5}] as const).map(({key,label,value})=><label className="view-angle" key={key}><span>{label}</span><output>{key==='ior'?value.toFixed(2):Math.round(value*100)+'%'}</output><input aria-label={label} type="range" min={key==='ior'?1:0} max={key==='ior'?2.5:1} step={.01} value={value} onChange={e=>p.onFinish({...p.finish,[key]:key==='ior'?+e.target.value:1-Number(e.target.value)})}/></label>)}</fieldset>}</div>}</aside>;
}
