// Read a one-use Site verification credential from hidden stdin only. Never persist it.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const allowedOrigin='https://ideation-studio-pilot-k01.the-system-l-2135.chatgpt.site';
process.stderr.write('Ready for verification JSON on stdin (input is hidden).\n');
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const request=await new Promise((resolve,reject)=>{
  let input='';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data',chunk=>{
    input+=chunk;
    if(input.includes('\u0003'))reject(new Error('Cancelled'));
    const end=input.search(/[\r\n]/);
    if(end>=0){
      process.stdin.pause();
      if(process.stdin.isTTY)process.stdin.setRawMode(false);
      try{resolve(JSON.parse(input.slice(0,end)));}
      catch{reject(new Error('Invalid input'));}
    }
  });
});
if(request.origin!==allowedOrigin||typeof request.token!=='string')throw new Error('Invalid verification configuration');
const root=path.resolve('apps/web/dist/client');
const sw=await fs.readFile(path.join(root,'sw.js'),'utf8');
const entries=JSON.parse(sw.match(/const ASSETS=(\[.*\]);/)[1]);
const shellBundles=JSON.parse(sw.match(/const SHELL_BUNDLES=(\[.*\]);/)[1]);
const rows=[];
for(const entry of [...entries,{url:'/sw.js'},{url:'/version.json'}]){
  const response=await fetch(allowedOrigin+entry.url,{headers:{'OAI-Sites-Authorization':'Bearer '+request.token},redirect:'manual',signal:AbortSignal.timeout(15000)});
  const bytes=Buffer.from(await response.arrayBuffer());const digest=crypto.createHash('sha256').update(bytes).digest('hex');
  const shell=entry.url==='/'?{hasRoot:bytes.toString().includes('id="root"'),contentType:response.headers.get('content-type'),moduleReferences:shellBundles.map(url=>({path:url,present:bytes.toString().includes(url)}))}:undefined;
  const integrity=shell?!!(shell.hasRoot&&shell.contentType?.includes('text/html')&&shell.moduleReferences.every(r=>r.present)):entry.hash?digest===entry.hash:null;
  rows.push({path:entry.url,status:response.status,contentType:response.headers.get('content-type'),integrity,validation:shell?'host-transformed HTML / expected bundle references':entry.hash?'sha256':'HTTP status',...(shell?{shell}: {})});
}
const report={origin:allowedOrigin,verifiedAt:new Date().toISOString(),scope:'Authenticated deployment asset integrity; does not verify interactive login or iPad installation',assets:rows};
await fs.writeFile('docs/TEST_REPORTS/pwa-preview/hosted-assets.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({assets:rows.length,failed:rows.filter(r=>r.status!==200||r.integrity===false)}));
if(rows.some(r=>r.status!==200||r.integrity===false))process.exitCode=1;
