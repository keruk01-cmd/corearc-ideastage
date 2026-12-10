import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js';
import {MeshBasicMaterial} from 'three';

const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
export function reconstruct(frames,height){
 if(frames.length<16||!Number.isFinite(height)||height<=0||height>200)throw Error('회전 영상과 기준 높이를 확인해 주세요.');
 const good=frames.filter(f=>f.ok);if(good.length<frames.length*.8)throw Error('배경과 제품 윤곽을 충분히 분리하지 못했습니다. 단색 배경의 한 바퀴 회전 영상을 사용해 주세요.');
 const cx=median(good.map(f=>(f.max+f.min)/2)),cy=median(good.map(f=>(f.top+f.bottom)/2));
 const span=Math.max(...good.map(f=>Math.max(f.max-f.min,f.bottom-f.top)))*.64;
 const typicalHeight=median(good.map(f=>f.bottom-f.top));const views=frames.map((f,i)=>({...f,anchor:median(Array.from({length:5},(_,k)=>(f.left[f.bottom-2-k]+f.right[f.bottom-2-k])/2)),c:Math.cos(i*2*Math.PI/frames.length),s:Math.sin(i*2*Math.PI/frames.length)})).filter(f=>f.ok&&f.bottom-f.top>typicalHeight*.8);
 function projected(x,y,z,f,pitch){return [Math.round((Number.isFinite(f.anchor)?f.anchor:cx)+x*f.c+z*f.s),Math.round(f.bottom-typicalHeight/2-y*pitch.c+(z*f.c-x*f.s)*pitch.s)];}
 function inside(x,y,z,vs,pitch){let misses=0;for(const f of vs){const [u,v]=projected(x,y,z,f,pitch);if(v<0||v>=f.h||u<f.left[v]-1||u>f.right[v]+1){if(++misses>Math.max(1,Math.floor(vs.length*.12)))return false;}}return true;}
 const held=views.filter((_,i)=>i%4===0),train=views.filter((_,i)=>i%4!==0);
 let best=0,chosen={c:1,s:0};
 for(const deg of [-30,-15,0,15,30]){
  const a=deg*Math.PI/180,pitch={c:Math.cos(a),s:Math.sin(a)},stride=4;
  const masks=held.map(f=>new Uint8Array(Math.ceil(f.w/stride)*Math.ceil(f.h/stride)));
  for(let y=-span;y<=span;y+=stride)for(let z=-span;z<=span;z+=stride)for(let x=-span;x<=span;x+=stride){
   if(!inside(x,y,z,train,pitch))continue;held.forEach((f,i)=>{const [u,v]=projected(x,y,z,f,pitch);if(u>=0&&u<f.w&&v>=0&&v<f.h)masks[i][Math.floor(v/stride)*Math.ceil(f.w/stride)+Math.floor(u/stride)]=1;});
  }
  let union=0,intersection=0;held.forEach((f,i)=>{for(let y=0;y<f.h;y+=stride)for(let x=0;x<f.w;x+=stride){const seen=masks[i][Math.floor(y/stride)*Math.ceil(f.w/stride)+Math.floor(x/stride)],expected=x+2>=f.left[y]&&x+2<=f.right[y];if(seen||expected)union++;if(seen&&expected)intersection++;}});
  const score=intersection/Math.max(1,union);if(score>best){best=score;chosen=pitch;}
 }
 if(best<.62)throw Error('여러 방향에서 윤곽이 일치하지 않아 회전 복원을 중단했습니다 ('+Math.round(100*best)+'%).');
 const n=80,material=new MeshBasicMaterial(),mc=new MarchingCubes(n,material,false,false,90000);
 try{
  mc.isolation=.5;
  for(let z=2;z<n-2;z++)for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++)mc.field[x+n*(y+n*z)]=inside((2*x/n-1)*span,(2*y/n-1)*span,(2*z/n-1)*span,views,chosen)?1:0;
  mc.blur(.6);mc.update();if(!mc.count||mc.count>270000)throw Error('복원 메시 범위를 초과했습니다.');
  const positions=Array.from(mc.geometry.attributes.position.array.slice(0,3*mc.count));let low=Infinity,high=-Infinity;
  for(let i=1;i<positions.length;i+=3){low=Math.min(low,positions[i]);high=Math.max(high,positions[i]);}
  const scale=height/(high-low);for(let i=0;i<positions.length;i++)positions[i]=(positions[i]-(i%3===1?low:0))*scale;
  const welded=[],indices=[],lookup=new Map();
  for(let i=0;i<positions.length;i+=9){const triangle=[];for(let j=i;j<i+9;j+=3){const vertex=positions.slice(j,j+3),key=vertex.map(v=>Math.round(v/height*1e6)).join(',');let index=lookup.get(key);if(index===undefined){index=welded.length/3;lookup.set(key,index);welded.push(...vertex);}triangle.push(index);}if(new Set(triangle).size===3)indices.push(...triangle);}
  return {mesh:{id:'turntable-surface',name:'회전 영상 외형',positions:welded,indices},agreement:best};
 }finally{mc.geometry.dispose();material.dispose();}
}
