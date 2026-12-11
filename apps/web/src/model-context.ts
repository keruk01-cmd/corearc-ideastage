import type {ModelVersion} from './design';
import type {InputAsset} from './media';
import type {ConversationTurn} from './types';
import {sketchMass} from './sketch-mass.mjs';
import {fullVersion} from './storage';

export function branchHistory(current:ModelVersion|undefined,versions:ModelVersion[]){
 const byId=new Map(versions.map(v=>[v.id,v])),chain:ModelVersion[]=[],seen=new Set<string>();
 while(current&&!seen.has(current.id)){
  chain.push(current);seen.add(current.id);current=current.parent?byId.get(current.parent):undefined;
 }
 return chain.reverse();
}
export function conversationTurns(branch:ModelVersion[],pending:ConversationTurn[]){
 const all=[...branch.flatMap(v=>[...(v.intent.exchanges||[]),{request:v.intent.text,result:v.summary}]),...pending];
 const turns=all.length>12?[all[0],...all.slice(-11)]:all;
 return turns.map(t=>({request:t.request.slice(0,1200),result:t.result?.slice(0,320),question:t.question?.slice(0,400)}));
}
export async function modelReferences(current:string[],assets:InputAsset[],pending:InputAsset[],branch:ModelVersion[]){
 const fresh=new Set(current),historic:string[]=[],marked=new Map<string,{asset:InputAsset;instruction:string}>(),palettes=new Map<string,string[]>();
 function collect(items:InputAsset[],instruction:string,prior:boolean){
  for(const asset of items){
   const first=asset.frames[0];
   if(first&&asset.strokes?.length&&!marked.has(first))marked.set(first,{asset,instruction:asset.instruction??instruction});
   asset.palettes?.forEach((colors,i)=>{if(colors?.length===9)palettes.set(asset.frames[i],colors);});
   if(prior)historic.push(...asset.frames);
  }
 }
 collect(pending,'',true);collect(assets,'',false);
 for(const ancestor of branch.filter(v=>v.referenceCount!==0).slice(-8).reverse()){
  collect((await fullVersion(ancestor.id))?.assets||[],ancestor.intent.text,true);
 }
 // Reserve space for sketches before selecting photographic frames within the request budget.
 const images:string[]=[];let bytes=0;
 function include(frame:string){
  if(images.length===48||images.includes(frame)||bytes+frame.length>10*1024*1024)return;
  images.push(frame);bytes+=frame.length;
 }
 for(const frame of marked.keys())if(fresh.has(frame))include(frame);
 for(const frame of [...marked.keys()].filter(f=>!fresh.has(f)).slice(0,12))include(frame);
 function sample(frames:string[]){
  const unique=[...new Set(frames)].filter(f=>!images.includes(f)),room=Math.min(48-images.length,unique.length);
  for(let i=0;i<room;i++)include(unique[Math.round(i*(unique.length-1)/Math.max(1,room-1))]);
 }
 sample(current);sample(historic);
 const sketchViews=images.flatMap((frame,i)=>{
  const mark=marked.get(frame);if(!mark)return [];
  // Supply scale-free plan coordinates only for unprojected freehand input.
  // The original raster remains available for elevations and other interpretations.
  let planOutline;
  if(!mark.asset.camera&&mark.asset.aspect&&mark.asset.strokes?.length){
   try{planOutline=sketchMass(mark.asset.strokes,mark.asset.aspect).profile.map((point:number[])=>point.map(value=>Math.round(value*50)/1000));}catch{/* Open marks and complex drawings use the image. */}
  }
  return [{image:i+1,...(planOutline?{planOutline}:{}),camera:mark.asset.camera,aspect:mark.asset.aspect,colors:[...new Set(mark.asset.strokes?.map(s=>s.color))].slice(0,12),instruction:mark.instruction.slice(0,420)}];
 });
 const pendingFrames=new Set(pending.flatMap(a=>a.frames));
 const imageOrigins=images.map(frame=>pendingFrames.has(frame)?'pending':fresh.has(frame)?'current':'history');
 return {images,imageOrigins,sketchViews,palettes};
}
// Retain the compact image inputs for unanswered questions; the video binary stays in its original draft.
export function questionAssets(current:InputAsset[],previous:InputAsset[],prompt:string,images:string[]){
 const seen=new Set<string>();
 return [...current.map(a=>({...a,instruction:a.instruction??previous.find(p=>p.frames[0]===a.frames[0])?.instruction??prompt})),...previous].flatMap(a=>{
  const indices=a.frames.map((f,i)=>images.includes(f)&&!seen.has(f)?i:-1).filter(i=>i>=0);
  if(!indices.length)return [];
  const frames=indices.map(i=>a.frames[i]);frames.forEach(f=>seen.add(f));
  return [{id:a.id,name:a.name,kind:a.kind,frames,times:indices.map(i=>a.times[i]),palettes:a.palettes&&indices.map(i=>a.palettes![i]),strokes:a.strokes,camera:a.camera,aspect:a.aspect,instruction:a.instruction}];
 });
}
