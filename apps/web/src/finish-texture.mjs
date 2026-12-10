import * as T from 'three';
const maps=new Map();
export function finishMap(kind){
 if(!['timber','brick','concrete'].includes(kind))return null;
 if(maps.has(kind))return maps.get(kind);
 const size=128,bytes=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const noise=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)%101/100;
  let shade=225+18*noise;
  if(kind==='brick'){const joint=y%32<2||(x+(Math.floor(y/32)%2)*32)%64<2;shade=joint?145:224+22*noise;}
  if(kind==='timber'){const wave=2*Math.PI*(8*y/size+.28*Math.sin(2*Math.PI*x/size));shade=205+30*Math.sin(wave)+12*noise;}
  if(kind==='concrete')shade=noise<.05?175:220+24*noise;
  const i=4*(x+y*size);bytes[i]=bytes[i+1]=bytes[i+2]=Math.round(shade);bytes[i+3]=255;
 }
 const texture=new T.DataTexture(bytes,size,size,T.RGBAFormat);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.minFilter=T.LinearMipMapLinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;maps.set(kind,texture);return texture;
}
export function surfaceUV(g){
 const p=g.attributes.position,uv=new Float32Array(p.count*2);
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
 for(let i=0;i+2<p.count;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);b.cross(c);
 const nx=Math.abs(b.x),ny=Math.abs(b.y),nz=Math.abs(b.z);
 for(let j=i;j<i+3;j++){uv[2*j]=nx>ny&&nx>nz?p.getZ(j):p.getX(j);uv[2*j+1]=ny>nx&&ny>nz?p.getZ(j):p.getY(j);}}
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
}
