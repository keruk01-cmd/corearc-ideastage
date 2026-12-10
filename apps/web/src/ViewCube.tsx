import {useRef,useState} from 'react';
const faces=[
 {name:'Front',n:[0,0,1],r:[1,0,0],u:[0,1,0],turn:'rotateY(0deg)'},
 {name:'Right',n:[1,0,0],r:[0,0,-1],u:[0,1,0],turn:'rotateY(90deg)'},
 {name:'Back',n:[0,0,-1],r:[-1,0,0],u:[0,1,0],turn:'rotateY(180deg)'},
 {name:'Left',n:[-1,0,0],r:[0,0,1],u:[0,1,0],turn:'rotateY(-90deg)'},
 {name:'Top',n:[0,1,0],r:[1,0,0],u:[0,0,-1],turn:'rotateX(90deg)'},
 {name:'Bottom',n:[0,-1,0],r:[1,0,0],u:[0,0,1],turn:'rotateX(-90deg)'}
];
export default function ViewCube({orient}:{orient:(v:number[])=>void}){
 const [angle,set]=useState([ -24,-32 ]),start=useRef<number[]>([]),moved=useRef(false);
 return <div><div className="cube-stage" onPointerDown={e=>{start.current=[e.clientX,e.clientY,...angle];moved.current=false;}} onPointerMove={e=>{if(!e.buttons||!start.current.length)return;const [x,y,a,b]=start.current,dx=e.clientX-x,dy=e.clientY-y;if(Math.hypot(dx,dy)>4){moved.current=true;e.currentTarget.setPointerCapture(e.pointerId);set([Math.max(-89,Math.min(89,a-dy)),b+dx]);}}} onPointerUp={()=>{start.current=[];}} onPointerCancel={()=>{start.current=[];}}>
 <div className="cube-body" style={{transform:'rotateX('+angle[0]+'deg) rotateY('+angle[1]+'deg)'}}>{faces.map(f=><div key={f.name} className="cube-face" style={{transform:f.turn+' translateZ(32px)'}}>{Array.from({length:9},(_,i)=>{const x=i%3-1,y=1-Math.floor(i/3);return <button key={i} aria-label={f.name+' '+(x||y?x+','+y:'면')} onClick={()=>{if(!moved.current)orient(f.n.map((n,j)=>n+x*f.r[j]+y*f.u[j]));}}>{i===4?f.name:''}</button>;})}</div>)}</div></div>
 <div className="cad-faces">{faces.map(f=><button key={f.name} onClick={()=>orient(f.n)}>{f.name}</button>)}</div></div>;
}
