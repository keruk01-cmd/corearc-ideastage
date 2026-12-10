// Uniform turntable capture, weak perspective, upright rotation axis.
// Keep the central connected foreground and discard disconnected backdrop edges.
export function silhouette(rgb,w,h){
 const mask=new Uint8Array(w*h),queue=new Int32Array(mask.length);
 // Local contrast rejects the gradual illumination gradient of studio backdrops.
 const edge=new Uint8Array(w*h);
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const i=y*w+x;let contrast=0;
  for(let c=0;c<3;c++){const lum=(dx,dy)=>rgb[4*(i+dx+w*dy)+c];
   const gx=lum(1,-1)+2*lum(1,0)+lum(1,1)-lum(-1,-1)-2*lum(-1,0)-lum(-1,1);
   const gy=lum(-1,1)+2*lum(0,1)+lum(1,1)-lum(-1,-1)-2*lum(0,-1)-lum(1,-1);
   contrast=Math.max(contrast,Math.hypot(gx,gy));
  }
  if(contrast>70)edge[i]=1;
 }
 // Follow shallow backdrop/turntable edges entering from the image border.
 // Stop at an occlusion instead of connecting the table rim to the product.
 const rim=new Uint8Array(edge.length);
 for(const sign of [1,-1]){const border=sign===1?2:w-3;
  for(let row=2;row<h-2;row++){if(!edge[row*w+border])continue;let y=row;
   for(let x=border;x>=2&&x<w-2;x+=sign){let next=-1;
    for(const dy of [0,-1,1,-2,2])if(y+dy>=2&&y+dy<h-2&&edge[(y+dy)*w+x]){next=y+dy;break;}
    if(next<0)break;y=next;for(let dy=-2;dy<=2;dy++)rim[(y+dy)*w+x]=1;
   }
  }
 }
 for(let i=0;i<edge.length;i++)if(rim[i])edge[i]=0;
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const i=y*w+x;if(edge[i]||edge[i-1]||edge[i+1]||edge[i-w]||edge[i+w])mask[i]=1;
 }
 let best=[],score=0;
 for(let i=0;i<mask.length;i++){if(mask[i]!==1)continue;let head=0,tail=1,central=0;queue[0]=i;mask[i]=2;
  while(head<tail){const p=queue[head++],x=p%w,y=Math.floor(p/w);if(Math.abs(x/w-.5)<.22&&Math.abs(y/h-.5)<.3)central++;
   for(const n of [x?p-1:-1,x+1<w?p+1:-1,p-w,p+w])if(n>=0&&n<mask.length&&mask[n]===1){mask[n]=2;queue[tail++]=n;}
  }
  if(central>score){score=central;best=Array.from(queue.subarray(0,tail));}
 }
 const left=new Int16Array(h).fill(w),right=new Int16Array(h).fill(-1);
 for(const p of best){const x=p%w,y=Math.floor(p/w);left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x);}
 // Close narrow highlight gaps. Broad row intervals give an outer envelope.
 for(let y=1;y<h-1;y++)if(right[y]<0&&right[y-1]>=0&&right[y+1]>=0){left[y]=(left[y-1]+left[y+1])/2;right[y]=(right[y-1]+right[y+1])/2;}
 let top=0,bottom=h-1;while(top<h&&right[top]<0)top++;while(bottom>top&&right[bottom]<0)bottom--;
 // Suppress isolated horizontal rim streaks without erasing persistent edges.
 const rawL=left.slice(),rawR=right.slice();
 for(let y=top+3;y<=bottom-3;y++){const L=[],R=[];for(let j=y-3;j<=y+3;j++)if(rawR[j]>=0){L.push(rawL[j]);R.push(rawR[j]);}if(L.length>=4){left[y]=Math.max(left[y],L.sort((a,b)=>a-b)[Math.floor(L.length/2)]-2);right[y]=Math.min(right[y],R.sort((a,b)=>a-b)[Math.floor(R.length/2)]+2);}}
 const min=Math.min(...left),max=Math.max(...right);
 return {w,h,left,right,top,bottom,min,max,ok:score>w*h*.018&&bottom-top>h*.18&&max-min>w*.1&&max-min<w*.85&&top>1&&bottom<h-2};
}
