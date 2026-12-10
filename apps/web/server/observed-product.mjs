// Parameters share one side elevation; dimensions and offsets are fractions of referenceLength.
const number=(minimum,maximum)=>({type:'number',minimum,maximum});
const tuple=(n)=>({type:'array',minItems:n,maxItems:n,items:{type:'number'}});
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const part=object({name:{type:'string'},shape:{type:'string',enum:['turned','shell']},start:tuple(2),end:tuple(2),z:number(-1,1),
 stations:{type:'array',minItems:2,maxItems:16,items:tuple(5)},material:{type:'string',enum:['plaster','metal','glass','timber']},
 color:{type:'string',pattern:'^#[0-9a-fA-F]{6}$'},opacity:number(0,1),roughness:number(0,1),ior:number(1,2.5)});
export const observedSchema=object({type:{type:'string',enum:['observedProduct']},status:{type:'string',enum:['plan','needs_clarification']},summary:{type:'string'},referenceLength:number(.01,2),parts:{type:'array',maxItems:48,items:part}});
export const observedGuide=`Fit the particular product visible across the supplied views. Inspect the broadest side and an end view. Put the rear at the left and front at the right. Use a shared orthographic side elevation for ALL parts, not independent bounding boxes. Coordinates in fractions of the product's longest dimension referenceLength (metres, estimated unless given). x right, y up from floor, z toward viewer. Each part has start and end [x,y] on its axis and a z centre. A turned part is circular; choose it for any observed cylinder, foot, collar or stepped axial tip. Shells support asymmetric side profiles. Stations are [fraction along axis (0 to 1), full breadth in elevation, full depth in end view, offset perpendicular to axis toward its local right, section exponent 1–8]. Both diameters and offsets are fractions of referenceLength. Use strictly increasing stations with first 0 and last 1; for a turned part set depth=breadth, offset=0, exponent=2. Match junctions, overhangs, grip angle, base silhouette, contrasting housing sections and transparent tips. Include accessories only when visible or requested. Do not add a standard glue feed or generic folding stand. Use the conversation and annotated views to estimate obscured portions. Ask one question only if the subject itself cannot be identified well enough to produce a useful model. Korean summary, including unknown scale. Return measured parts in the observedProduct schema.`;
export function observedProductPlan(p){
 if(p.status==='needs_clarification')return {status:p.status,summary:p.summary,questions:[p.summary],objects:[],edits:[],finishes:[]};
 if(p.status!=='plan'||!Number.isFinite(p.referenceLength)||p.referenceLength<.01||p.referenceLength>2||!Array.isArray(p.parts)||!p.parts.length||p.parts.length>48)throw Error('product');
 const objects=[],finishes=[],scale=p.referenceLength;
 for(const [i,part] of p.parts.entries()){
  const {start,end,stations,shape}=part;
  if(![start,end].every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=2))||!Array.isArray(stations)||stations.length<2||stations.length>16||!['turned','shell'].includes(shape))throw Error('product');
  const dx=end[0]-start[0],dy=end[1]-start[1],h=Math.hypot(dx,dy)*scale;
  if(stations[0][0]!==0||stations.at(-1)[0]!==1)throw Error('stations');
  for(const [j,s] of stations.entries())if(s.length!==5||!s.every(Number.isFinite)||(j&&s[0]<=stations[j-1][0])||s[1]<=0||s[2]<=0||s[4]<1||s[4]>8)throw Error('stations');
  const width=Math.max(...stations.map(s=>s[1]+2*Math.abs(s[3]))),depth=Math.max(...stations.map(s=>s[2]));
  const id='part-'+(i+1),rotation=[0,0,-Math.atan2(dx,dy)*180/Math.PI];
  if(shape==='turned'){
   const diameter=Math.max(...stations.map(s=>s[1]))*scale;
   objects.push({id,name:part.name,kind:'lathe',size:[diameter,h,diameter],position:[start[0]*scale,start[1]*scale,part.z*scale],rotation,profile:[[0,0],...stations.map(s=>[s[1]*scale/2,s[0]*h]),[0,h]],sections:[]});
  }else{
   objects.push({id,name:part.name,kind:'productShell',size:[width*scale,h,depth*scale],position:[(start[0]+dx/2)*scale,(start[1]+dy/2)*scale,part.z*scale],rotation,
    stations:stations.map(([t,b,d,off,n])=>[t-.5,b/width,d/depth,off/width,0,n])});
  }
  finishes.push({id,finish:{kind:part.material,color:part.color,opacity:part.opacity,roughness:part.roughness,ior:part.ior}});
 }
 return {status:'plan',summary:p.summary,questions:[],objects,edits:[],finishes,intent:'product'};
}
