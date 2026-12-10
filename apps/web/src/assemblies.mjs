import {facadeParts} from './facade.mjs';
export const boxedKind=k=>['facade','stairFlight','structureGrid','massStack'].includes(k);
const count=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max;
const ratio=v=>Number.isFinite(v)&&v>0&&v<=1;
function requireShape(ok){if(!ok)throw Error('부재의 개수 또는 치수를 확인해 주세요.');}
export function assemblyParts(o){
 if(o.kind==='facade')return facadeParts(o);
 const [w,h,d]=o.size,parts=[];
 function add(name,x,y,z,a,b,c){parts.push({name,center:[x,y,z],size:[a,b,c]});}
 if(o.kind==='stairFlight'){
  requireShape(count(o.steps,128)&&typeof o.solid==='boolean'&&ratio(o.treadRatio));
  const rise=h/o.steps,going=d/o.steps;
  for(let i=0;i<o.steps;i++){const top=-h/2+(i+1)*rise,t=o.solid?(i+1)*rise:rise*o.treadRatio;
   add('tread '+(i+1),0,top-t/2,-d/2+(i+.5)*going,w,t,going);}
 }else if(o.kind==='structureGrid'){
  const {baysX:n,baysZ:m,floors:f,member,thickness:t}=o;
  requireShape(count(n,40)&&count(m,40)&&count(f,64)&&Array.isArray(t)&&t.length===3&&t.every(ratio)&&['columns','beamsX','beamsZ','slabs','wallsX','wallsZ'].includes(member));
  const dx=w/n,dz=d/m,dy=h/f;
  const nx=['beamsZ','wallsZ','columns'].includes(member)?n+1:1,nz=['beamsX','wallsX','columns'].includes(member)?m+1:1;
  requireShape(f*nx*nz<=512);
  for(let k=0;k<f;k++)for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const fullHeight=['columns','wallsX','wallsZ'].includes(member);
   const a=nx===1?w:dx*t[0],c=nz===1?d:dz*t[2],b=fullHeight?dy:dy*t[1];
   add(member+' '+(k+1)+'F '+(i+1)+'-'+(j+1),nx===1?0:-w/2+a/2+i*(w-a)/n,-h/2+(k+1)*dy-b/2,nz===1?0:-d/2+c/2+j*(d-c)/m,a,b,c);}
 }else if(o.kind==='massStack'){
  requireShape(Array.isArray(o.tiers)&&count(o.tiers.length,32));let sum=0;
  for(const s of o.tiers){requireShape(s.length===5&&s.every(Number.isFinite)&&ratio(s[0])&&s[1]>0&&ratio(s[2])&&Math.abs(s[3])+s[0]/2<=.500001&&Math.abs(s[4])+s[2]/2<=.500001);sum+=s[1];}
  let y=-h/2;for(const [i,[a,weight,c,x,z]] of o.tiers.entries()){const b=h*weight/sum;add('mass '+(i+1),w*x,y+b/2,d*z,w*a,b,d*c);y+=b;}
 }else requireShape(false);
 return parts;
}
// Rounded cross-sections use signed superellipse coordinates. Stations follow local Y.
export function productSections(o){
 const [w,h,d]=o.size;requireShape(Array.isArray(o.stations)&&o.stations.length>=2&&o.stations.length<=16);
 let last=-1;
 return o.stations.map(s=>{
  requireShape(s.length===6&&s.every(Number.isFinite));const [y,a,b,x,z,n]=s;
  requireShape(y>=-.5&&y<=.5&&y>last&&ratio(a)&&ratio(b)&&Math.abs(x)<=.5&&Math.abs(z)<=.5&&n>=1&&n<=8);last=y;
  const signed=v=>Math.sign(v)*Math.abs(v)**(2/n);
  return {height:y*h,points:Array.from({length:24},(_,i)=>{const t=i*Math.PI/12;return [w*(x+.5*a*signed(Math.cos(t))),d*(z+.5*b*signed(Math.sin(t)))];})};
 });
}
