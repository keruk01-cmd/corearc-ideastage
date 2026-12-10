// Local metres, Y up; the facade faces +Z and its origin is the assembly centre.
export function facadeParts(o){
 const [width,height,depth]=o.size, rows=o.rows;
 const valid=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
 const integer=(v,min,max)=>Number.isInteger(v)&&valid(v,min,max);
 const fail=()=>{throw Error('입면의 층·베이·창 치수를 확인해 주세요.');};
 if(!Array.isArray(rows)||!rows.length||rows.length>32||!valid(o.frameWidth,0,1))fail();
 let floors=0,cells=0,totalWeight=0;
 for(const row of rows){
  if(!row||!integer(row.repeat,1,32)||!integer(row.bays,1,64)||!valid(row.weight,.05,20)||
   !valid(row.openWidth,.01,1)||!valid(row.sill,0,.98)||!valid(row.head,.01,1)||row.head<=row.sill)fail();
  const exceptions=[...(Array.isArray(row.voidBays)?row.voidBays:fail()),...(Array.isArray(row.solidBays)?row.solidBays:fail())];
  if(new Set(exceptions).size!==exceptions.length||!exceptions.every(i=>integer(i,1,row.bays)))fail();
  floors+=row.repeat;cells+=row.repeat*row.bays;totalWeight+=row.repeat*row.weight;
 }
 if(floors>64||cells>256)fail();
 const parts=[];let floor=0,bottom=-height/2;
 for(const row of rows){
  const story=height*row.weight/totalWeight,bay=width/row.bays;
  const gap=bay*row.openWidth,pier=(bay-gap)/2,t=o.frameWidth;
  if(t*2>=Math.min(gap,story*(row.head-row.sill)))fail();
  for(let repeat=0;repeat<row.repeat;repeat++,bottom+=story){
   floor++;
   for(let i=1;i<=row.bays;i++){
    if(row.voidBays.includes(i))continue;
    const x=-width/2+(i-1)*bay,lo=bottom+row.sill*story,hi=bottom+row.head*story;
    const l=x+pier,r=l+gap;
    function add(role,x1,x2,y1,y2,d=depth,z=0){
     if(x2-x1<1e-8||y2-y1<1e-8)return;
     parts.push({name:floor+'F B'+i+' '+role,center:[(x1+x2)/2,(y1+y2)/2,z],size:[x2-x1,y2-y1,d]});
    }
    if(row.solidBays.includes(i)){add('wall',x,x+bay,bottom,bottom+story);continue;}
    add('sill',x,x+bay,bottom,lo);add('head',x,x+bay,hi,bottom+story);
    add('pier left',x,l,lo,hi);add('pier right',r,x+bay,lo,hi);
    if(t){const d=Math.min(depth,t*2);add('frame left',l,l+t,lo,hi,d);add('frame right',r-t,r,lo,hi,d);
     add('frame bottom',l+t,r-t,lo,lo+t,d);add('frame top',l+t,r-t,hi-t,hi,d);}
   }
  }
 }
 if(!parts.length)fail();return parts;
}
