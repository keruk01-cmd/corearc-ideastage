export type InputAsset={id:string;name:string;kind:'image'|'video'|'audio';blob?:Blob;camera?:import('./types').CameraState;aspect?:number;frames:string[];times:number[];strokes?:import('./types').Stroke[]};
const event=(target:EventTarget,name:string)=>new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('미디어 처리 시간이 초과되었습니다.')),15000);const ok=()=>finish(),bad=()=>finish(Error('이 파일 형식은 기기에서 읽을 수 없습니다.'));function finish(e?:Error){clearTimeout(timer);target.removeEventListener(name,ok);target.removeEventListener('error',bad);e?reject(e):resolve();}target.addEventListener(name,ok,{once:true});target.addEventListener('error',bad,{once:true});});
function frame(source:CanvasImageSource,width:number,height:number){if(!width||!height||width*height>40000000)throw Error('이미지 크기가 허용 범위를 벗어났습니다.');const c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(width,height));c.width=Math.round(width*scale);c.height=Math.round(height*scale);c.getContext('2d')!.drawImage(source,0,0,c.width,c.height);let quality=.84;let image=c.toDataURL('image/jpeg',quality);while(image.length>760000&&quality>.3){quality-=.1;image=c.toDataURL('image/jpeg',quality);}return image;}
export async function prepareMedia(file:File):Promise<InputAsset>{
 const video=file.type.startsWith('video/');if(!video&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('PNG·JPEG·WebP 이미지 또는 이 기기가 재생할 수 있는 영상을 선택해 주세요.');
 if(file.size>(video?100:10)*1024*1024)throw Error(video?'영상은 100MB 이하로 선택해 주세요.':'이미지는 10MB 이하로 선택해 주세요.');
 const url=URL.createObjectURL(file);try{
  if(!video){const img=new Image(),wait=event(img,'load');img.src=url;await wait;return {id:crypto.randomUUID(),name:file.name,kind:'image',frames:[frame(img,img.naturalWidth,img.naturalHeight)],times:[0]};}
  const el=document.createElement('video');el.muted=true;el.playsInline=true;el.preload='auto';let wait=event(el,'loadeddata');el.src=url;try{await wait;if(el.duration===Infinity){wait=event(el,'durationchange');el.currentTime=1e10;await wait;}if(!Number.isFinite(el.duration)||el.duration<=0||el.duration>60)throw Error('영상은 60초 이하로 선택해 주세요.');const frames:string[]=[],times:number[]=[];const count=Math.min(12,Math.max(6,Math.ceil(el.duration)));for(let i=0;i<count;i++){const time=el.duration*(i+.5)/count;wait=event(el,'seeked');el.currentTime=time;await wait;frames.push(frame(el,el.videoWidth,el.videoHeight));times.push(time);}return {id:crypto.randomUUID(),name:file.name,kind:'video',frames,times};}finally{el.removeAttribute('src');el.load();}
 }finally{URL.revokeObjectURL(url);}
}
export function sketchImage(strokes:import('./types').Stroke[],snapshot?:string):Promise<string>{return new Promise((resolve,reject)=>{const c=document.createElement('canvas');c.width=1280;c.height=850;const ctx=c.getContext('2d')!;const draw=()=>{ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=5;for(const s of strokes){ctx.strokeStyle=s.color;ctx.beginPath();s.points.forEach((p,i)=>i?ctx.lineTo(p.x*c.width,p.y*c.height):ctx.moveTo(p.x*c.width,p.y*c.height));ctx.stroke();}resolve(c.toDataURL('image/jpeg',.85));};ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);if(snapshot){const img=new Image();img.onload=()=>{c.height=Math.round(c.width*img.naturalHeight/img.naturalWidth);ctx.drawImage(img,0,0,c.width,c.height);draw();};img.onerror=()=>reject(Error('스케치 기준 화면을 읽지 못했습니다.'));img.src=snapshot;}else draw();});}
export async function frameColors(src:string){
 const image=new Image();image.src=src;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=24;const ctx=canvas.getContext('2d')!;ctx.drawImage(image,0,0,24,24);const pixels=ctx.getImageData(0,0,24,24).data;
 const colors:string[]=[];
 for(let y=0;y<3;y++)for(let x=0;x<3;x++){
  const bins=new Map<number,number[]>();
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){const at=4*((y*8+j)*24+x*8+i),[r,g,b]=pixels.subarray(at,at+3);const key=(r>>5)*64+(g>>5)*8+(b>>5);const sum=bins.get(key)||[0,0,0,0];sum[0]++;sum[1]+=r;sum[2]+=g;sum[3]+=b;bins.set(key,sum);}
  const first=[...bins.values()].sort((a,b)=>b[0]-a[0])[0];colors.push('#'+first.slice(1).map(n=>Math.round(n/first[0]).toString(16).padStart(2,'0')).join(''));
 }return colors;
}
