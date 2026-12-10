import {useRef} from 'react';
const faces=[
 {name:'Front',n:[0,0,1],r:[1,0,0],u:[0,1,0],turn:'rotateY(0deg)'},
 {name:'Right',n:[1,0,0],r:[0,0,-1],u:[0,1,0],turn:'rotateY(90deg)'},
 {name:'Back',n:[0,0,-1],r:[-1,0,0],u:[0,1,0],turn:'rotateY(180deg)'},
 {name:'Left',n:[-1,0,0],r:[0,0,1],u:[0,1,0],turn:'rotateY(-90deg)'},
 {name:'Top',n:[0,1,0],r:[1,0,0],u:[0,0,-1],turn:'rotateX(90deg)'},
 {name:'Bottom',n:[0,-1,0],r:[1,0,0],u:[0,0,1],turn:'rotateX(-90deg)'}
];
export default function ViewCube({orient,orbit}:{orbit:(dx:number,dy:number)=>void;orient:(v:number[])=>void}){
 const start=useRef<number[]>([]),moved=useRef(false),hit=useRef<number[]|null>(null);
 return <div><div className="cube-stage" onPointerDown={e=>{if(!e.isPrimary)return;const cell=(e.target as Element).closest<HTMLButtonElement>('button[data-direction]');hit.current=cell?.dataset.direction?.split(',').map(Number)||null;start.current=[e.clientX,e.clientY];moved.current=false;e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(!e.buttons||!start.current.length)return;const [x,y]=start.current,dx=e.clientX-x,dy=e.clientY-y;if(moved.current||Math.hypot(dx,dy)>8){moved.current=true;e.currentTarget.setPointerCapture(e.pointerId);orbit(dx,dy);start.current=[e.clientX,e.clientY];}}} onPointerUp={e=>{if(e.isPrimary&&start.current.length&&!moved.current&&hit.current)orient(hit.current);hit.current=null;start.current=[];}} onPointerCancel={()=>{start.current=[];}}>
 <div className="cube-body" style={{transform:'var(--cube-transform,rotateX(-24deg) rotateY(-32deg))'}}>{faces.map(f=><div key={f.name} className="cube-face" style={{transform:f.turn+' translateZ(32px)'}}>{Array.from({length:9},(_,i)=>{const x=i%3-1,y=1-Math.floor(i/3);const direction=f.n.map((n,j)=>n+x*f.r[j]+y*f.u[j]);return <button data-direction={direction.join(',')} key={i} aria-label={f.name+' '+(x||y?x+','+y:'면')} onClick={e=>{if(e.detail===0)orient(direction);}}>{i===4?f.name:''}</button>;})}</div>)}</div></div>
 </div>;
}
