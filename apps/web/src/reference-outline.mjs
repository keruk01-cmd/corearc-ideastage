// Use the exact submitted image index, including when redundant video frames were dropped.
export function referenceOutlines(assets,images){
 const candidates=[];
 for(const a of assets){
  for(const [index,frame] of a.frames.entries()){
   const image=images.indexOf(frame)+1;
   const sample=a.kind==='video'?Math.round(a.times[index]/(2*a.times[0])-.5):index;
   const f=a.outlines?.[sample];
   if(!image||!f?.ok||f.max<=f.min||f.bottom<=f.top)continue;
   const rows=[];
   for(let j=1;j<16;j++){
    const y=Math.round(f.top+(f.bottom-f.top)*j/16);
    if(f.left[y]>f.right[y])continue;
    rows.push([j,Math.round(100*(f.left[y]-f.min)/(f.max-f.min)),Math.round(100*(f.right[y]-f.min)/(f.max-f.min))]);
   }
   candidates.push({image,widthHeight:+((f.max-f.min)/(f.bottom-f.top)).toFixed(3),rows});
  }
 }
 candidates.sort((a,b)=>a.widthHeight-b.widthHeight);
 const count=Math.min(candidates.length,8);
 return Array.from({length:count},(_,i)=>candidates[Math.round(i*(candidates.length-1)/Math.max(count-1,1))]);
}
