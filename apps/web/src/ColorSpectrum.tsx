import {useState,type PointerEvent} from 'react';
export default function ColorSpectrum({value,change}:{value:string;change:(v:string)=>void}){
 const [lastHue,setHue]=useState(0);
 const [r,g,b]=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255),v=Math.max(r,g,b),d=v-Math.min(r,g,b),s=v?d/v:0;
 const h=d?((r===v?(g-b)/d:g===v?2+(b-r)/d:4+(r-g)/d)*60+360)%360:lastHue;
 function update(hue:number,sat:number,val:number){setHue(hue);const channel=(n:number)=>{const k=(n+hue/60)%6;return Math.round(255*val*(1-sat*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0');};change('#'+channel(5)+channel(3)+channel(1));}
 function pick(e:PointerEvent){const rect=e.currentTarget.getBoundingClientRect(),clamp=(x:number)=>Math.min(1,Math.max(0,x));update(h,clamp((e.clientX-rect.left)/rect.width),1-clamp((e.clientY-rect.top)/rect.height));}
 return <div className="color-spectrum"><div className="color-current"><i style={{background:value}}/>{value.toUpperCase()}</div><div className="sv-field" aria-label="채도와 밝기" style={{backgroundColor:'hsl('+h+' 100% 50%)'}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);pick(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))pick(e);}}><i style={{left:s*100+'%',top:(1-v)*100+'%'}}/></div>
 <label>색상<input className="hue-track" aria-label="색상 각도" type="range" min="0" max="359" value={Math.round(h)} onChange={e=>update(+e.target.value,s,v)}/></label>
 <label>채도<input type="range" min="0" max="100" value={Math.round(s*100)} onChange={e=>update(h,+e.target.value/100,v)}/></label><label>밝기<input type="range" min="0" max="100" value={Math.round(v*100)} onChange={e=>update(h,s,+e.target.value/100)}/></label></div>;
}

export function InkColor({value,change}:{value:string;change:(v:string)=>void}){
 const [open,set]=useState(false);
 return <div className="ink-picker"><button aria-label="스케치 색상" aria-expanded={open} onClick={()=>set(!open)}><i style={{backgroundColor:value}}/></button>{open&&<div className="ink-pop glass"><ColorSpectrum value={value} change={change}/></div>}</div>;
}
