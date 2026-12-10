import {useEffect,useRef} from 'react';
import type {Stroke} from './types';
type Props={strokes:Stroke[];onChange:(s:Stroke[])=>void;color:string;active:boolean;erase?:boolean;aspect?:number;onAspect:(n:number)=>void};
export default function Markup({strokes,onChange,color,active,erase,aspect,onAspect}:Props){
 const canvas=useRef<HTMLCanvasElement>(null),owner=useRef<number|null>(null),current=useRef<Stroke|null>(null),latest=useRef(strokes),rect=useRef<DOMRect|null>(null);
 latest.current=strokes;
 function paint(stroke:Stroke,start=0){
  const ctx=canvas.current?.getContext('2d'),r=rect.current;if(!ctx||!r||!stroke.points.length)return;
  ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;ctx.lineWidth=4;ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();
  stroke.points.slice(start).forEach((p,i)=>i?ctx.lineTo(p.x*r.width,p.y*r.height):ctx.moveTo(p.x*r.width,p.y*r.height));
  if(stroke.points.length===1){const p=stroke.points[0];ctx.arc(p.x*r.width,p.y*r.height,2,0,Math.PI*2);ctx.fill();}else ctx.stroke();
 }
 function redraw(){const c=canvas.current;if(!c)return;const r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);rect.current=r;if(!r.width||!r.height)return;
  if(c.width!==Math.round(r.width*d)||c.height!==Math.round(r.height*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);}
  const ctx=c.getContext('2d')!;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,r.width,r.height);for(const s of latest.current)paint(s);if(current.current)paint(current.current);
 }
 useEffect(()=>{const o=new ResizeObserver(redraw);o.observe(canvas.current!);return()=>o.disconnect();},[]);
 useEffect(redraw,[strokes,aspect,active]);
 function point(e:PointerEvent){const r=rect.current!;return {x:Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),y:Math.min(1,Math.max(0,(e.clientY-r.top)/r.height)),pressure:e.pressure};}
 function eraseAt(e:PointerEvent){const r=rect.current!,px=e.clientX-r.left,py=e.clientY-r.top;
  const next=latest.current.filter(s=>!s.points.some((p,i)=>{const q=s.points[Math.max(0,i-1)],ax=q.x*r.width,ay=q.y*r.height,dx=p.x*r.width-ax,dy=p.y*r.height-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(px-ax-t*dx,py-ay-t*dy)<12;}));
  if(next.length!==latest.current.length){latest.current=next;onChange(next);}
 }
 return <div className={'markup-wrap '+(active?'active':'')} style={aspect?{aspectRatio:aspect}:undefined}><canvas ref={canvas} aria-label="모델 마크업 캔버스"
 onPointerDown={e=>{e.preventDefault();if(!active||(owner.current!==null&&e.pointerType!=='pen'))return;owner.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);rect.current=e.currentTarget.getBoundingClientRect();onAspect(rect.current.width/rect.current.height);if(erase){eraseAt(e.nativeEvent);return;}current.current={color,points:[point(e.nativeEvent)]};paint(current.current);}}
 onPointerMove={e=>{if(e.pointerId!==owner.current)return;if(erase){eraseAt(e.nativeEvent);return;}const s=current.current;if(!s)return;const start=s.points.length-1;const batch=e.nativeEvent.getCoalescedEvents?.();for(const p of batch?.length?batch:[e.nativeEvent])s.points.push(point(p));paint(s,start);}}
 onPointerUp={e=>{if(owner.current!==e.pointerId)return;owner.current=null;const s=current.current;current.current=null;if(s)onChange([...latest.current,s]);}}
 onPointerCancel={e=>{if(owner.current===e.pointerId){owner.current=null;current.current=null;redraw();}}} onContextMenu={e=>e.preventDefault()}/></div>;
}
