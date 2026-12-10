const lengths=['length','height','width','nozzleLength','gripWidth','gripDepth'];
const color={type:'string',pattern:'^#[0-9a-fA-F]{6}$'};
export function isGlueGunRequest(prompt){
 const named=/글루\s*건|핫멜트\s*건|glue[ -]?gun/i.test(prompt);
 const accessory=/거치대|보관함|수납함|케이스만|홀더|holder|storage case|stand only/i.test(prompt);
 return named&&!accessory&&!/건축|건물|스타일|inspired|building/i.test(prompt);
}
export const glueGunSchema={type:'object',additionalProperties:false,properties:{
 type:{type:'string',enum:['glueGun']},summary:{type:'string'},
 ...Object.fromEntries(lengths.map(k=>[k,{type:'number',minimum:.001,maximum:2}])),
 gripAngle:{type:'number',minimum:-40,maximum:40},stand:{type:'boolean'},vents:{type:'integer',minimum:0,maximum:8},
 housingColor:color,gripColor:color,triggerColor:color
},required:['type','summary',...lengths,'gripAngle','stand','vents','housingColor','gripColor','triggerColor']};
export function glueGunPlan(p){
 if(!lengths.every(k=>Number.isFinite(p[k])&&p[k]>=.001&&p[k]<=2)||!Number.isInteger(p.vents)||p.vents<0||p.vents>8||!Number.isFinite(p.gripAngle)||Math.abs(p.gripAngle)>40||typeof p.stand!=='boolean')throw Error('product');
 const {length:L,height:H,width:W,nozzleLength:N}=p,body=L-N;
 if(N>L*.5||body<.01||Math.min(W,H,p.gripWidth,p.gripDepth)<.005)throw Error('product');
 const objects=[],finishes=[],upper=H*.30,axis=H-upper/2,barrel=[0,0,-90],bodyX=-N/2;
 function put(id,kind,size,position,rotation,color,extra={},metal=false){
  objects.push({id,name:id,kind,size,position,rotation,...(kind==='productShell'?{}:{profile:[],sections:[]}),...extra});
  finishes.push({id,finish:{kind:metal?'metal':'plaster',color,opacity:1,roughness:metal ? .24 : .48,ior:1.5}});
 }
 const shell=(rows)=>({stations:rows.map(([y,w,d,n])=>[y,w,d,0,0,n])});
 put('housing','productShell',[upper,body,W],[bodyX,axis,0],barrel,p.housingColor,shell([[-.5,.75,.74,3],[-.42,.95,.93,3.4],[-.20,1,1,3.4],[.23,.95,.98,3],[.43,.71,.81,2.4],[.5,.47,.58,2.2]]));
 const theta=p.gripAngle*Math.PI/180,gripH=(H-upper*.67)/Math.cos(theta),attach=bodyX-body*.20;
 put('grip','productShell',[p.gripDepth,gripH,p.gripWidth],[attach-gripH*Math.sin(theta)/2,(H-upper*.67)/2,0],[0,0,-p.gripAngle],p.gripColor,shell([[-.5,.98,.95,3],[-.43,1,1,3],[-.18,.85,.87,3],[.19,.78,.82,2.8],[.5,1,1,2.6]]));
 const baseR=Math.min(W*.26,upper*.24),tipR=baseR*.19;
 put('nozzle','lathe',[2*baseR,N,2*baseR],[L/2-N,axis,0],barrel,'#aa8852',{profile:[[0,0],[baseR,0],[baseR,N*.25],[baseR*.73,N*.29],[tipR,N*.94],[tipR,N],[0,N]]},true);
 const feed=Math.min(W*.27,upper*.23),sleeve=Math.max(.001,body*.05);
 put('feed-collar','lathe',[feed*2,sleeve,feed*2],[-L/2,axis,0],barrel,'#383838',{profile:[[0,0],[feed,0],[feed,sleeve],[0,sleeve]]});
 const triggerH=H*.23;
 put('trigger','extrude',[p.gripDepth,Math.max(.001,W*.32),triggerH],[attach+p.gripDepth*.28,H-upper*.74,-W*.16],[90,0,0],p.triggerColor,{profile:[[0,0],[p.gripDepth*.72,0],[p.gripDepth*.53,triggerH*.65],[p.gripDepth*.12,triggerH],[0,triggerH*.83]]});
 for(let i=0;i<p.vents;i++)for(const side of [-1,1]){
  put('vent-'+i+'-'+side,'box',[Math.max(.001,body*.012),upper*.28,.001],[bodyX-body*.18+i*body*.035,axis,side*W*.49],[0,0,-12],'#282828');
 }
 if(p.stand){const span=W*.42,wire=Math.max(.0015,W*.045),drop=H*.34;
  for(const side of [-1,1])put('stand-arm-'+side,'panelLine',[wire,wire,drop],[bodyX+body*.30,axis-upper*.23,side*span],[90,0,0],'#898989',{profile:[[0,0],[N*.35,drop*.65],[N*.7,drop]]},true);
  put('stand-crossbar','box',[wire,wire,span*2],[bodyX+body*.30+N*.7,axis-upper*.23-drop,0],[0,0,0],'#898989',{},true);
 }
 return {status:'plan',summary:p.summary,questions:[],objects,edits:[],finishes};
}
