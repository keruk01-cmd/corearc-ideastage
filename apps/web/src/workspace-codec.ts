export function toBase64(bytes:Uint8Array){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}
export function fromBase64(value:string){return Uint8Array.from(atob(value),ch=>ch.charCodeAt(0));}
const formats={Uint8Array,Uint8ClampedArray,Int8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};
export async function packWorkspace(value:unknown){
 const blobs:Blob[]=[];
 const json=JSON.stringify(value,(_,v)=>{
  if(v instanceof Blob){blobs.push(v);return {__ideaBlob:blobs.length-1};}
  if(ArrayBuffer.isView(v))return {__ideaType:v.constructor.name,bytes:toBase64(new Uint8Array(v.buffer,v.byteOffset,v.byteLength))};
  return v;
 });
 const attachments=await Promise.all(blobs.map(async b=>({type:b.type,bytes:toBase64(new Uint8Array(await b.arrayBuffer()))})));
 const stream=new Blob([JSON.stringify({format:1,json,attachments})]).stream().pipeThrough(new CompressionStream('gzip'));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function unpackWorkspace(parts:Uint8Array<ArrayBuffer>[]){
 const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
 const record=await new Response(stream).json();
 if(record.format!==1)throw Error('workspace format');
 return JSON.parse(record.json,(_,v)=>{
  if(v&&typeof v==='object'&&Object.hasOwn(v,'__ideaBlob')){
   const b=record.attachments[v.__ideaBlob];return new Blob([fromBase64(b.bytes)],{type:b.type});
  }
  if(v&&typeof v==='object'&&Object.hasOwn(formats,v.__ideaType)){
   const Type=formats[v.__ideaType as keyof typeof formats];return new Type(fromBase64(v.bytes).buffer);
  }
  return v;
 });
}
