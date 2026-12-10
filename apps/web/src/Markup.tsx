import { useEffect, useRef } from 'react';
import type { Stroke } from './types';

export default function Markup({strokes,onChange,color,active,aspect,onAspect}:{strokes:Stroke[];onChange:(s:Stroke[])=>void;color:string;active:boolean;aspect?:number;onAspect:(n:number)=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const pointer=useRef<number|null>(null);
  const drawing=useRef<Stroke|null>(null);
  const strokesRef=useRef(strokes);strokesRef.current=strokes;
  const redraw=()=>{const c=canvas.current;if(!c)return;const ctx=c.getContext('2d')!;const rect=c.getBoundingClientRect();const dpr=Math.min(devicePixelRatio,2);c.width=rect.width*dpr;c.height=rect.height*dpr;ctx.scale(dpr,dpr);ctx.lineCap='round';ctx.lineJoin='round';
    for(const stroke of [...strokesRef.current,...(drawing.current?[drawing.current]:[])]){ctx.strokeStyle=stroke.color;ctx.globalAlpha=.85;ctx.lineWidth=4;ctx.beginPath();stroke.points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x*rect.width,p.y*rect.height);else ctx.lineTo(p.x*rect.width,p.y*rect.height);});ctx.stroke();}
  };
  useEffect(()=>{const observer=new ResizeObserver(redraw);observer.observe(canvas.current!);return()=>observer.disconnect();},[]);
  useEffect(redraw,[strokes,aspect,active]);
  return <div className={`markup-wrap ${active?'active':''}`} style={aspect?{aspectRatio:aspect,width:'100%',maxHeight:'100%'}:undefined}><canvas ref={canvas} aria-label="모델 마크업 캔버스"
    onPointerDown={e=>{e.preventDefault();if(!active||(pointer.current!==null&&e.pointerType!=="pen"))return;pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();onAspect(r.width/r.height);drawing.current={color,points:[{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height,pressure:e.pressure}]};redraw();}}
    onPointerMove={e=>{if(!drawing.current||pointer.current!==e.pointerId)return;const r=e.currentTarget.getBoundingClientRect();drawing.current.points.push({x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)),pressure:e.pressure});redraw();}}
    onPointerUp={e=>{if(pointer.current!==e.pointerId)return;pointer.current=null;if(drawing.current){const next=[...strokesRef.current,drawing.current];drawing.current=null;onChange(next);}}}
    onContextMenu={e=>e.preventDefault()} onPointerCancel={e=>{if(pointer.current!==e.pointerId)return;pointer.current=null;drawing.current=null;redraw();}} /></div>;
}
