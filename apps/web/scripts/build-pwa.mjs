import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(process.env.IDEASTAGE_HOSTED==='1'?'dist/hosted':'dist/client');
const prefix=process.env.IDEASTAGE_HOSTED==='1'?'/ideastage':'';
const home=prefix||'/';
if(prefix){
 const manifestFile=path.join(root,'manifest.webmanifest');
 const manifest=JSON.parse(await fs.readFile(manifestFile,'utf8'));
 Object.assign(manifest,{id:prefix+'/',scope:prefix+'/',start_url:prefix+'/?source=homescreen'});
 for(const icon of manifest.icons)icon.src=prefix+icon.src;
 await fs.writeFile(manifestFile,JSON.stringify(manifest));
 const samples=path.join(root,'samples.json');
 await fs.writeFile(samples,(await fs.readFile(samples,'utf8')).replaceAll('"/samples/','"'+prefix+'/samples/'));
}
const manifestPath=path.join(root,'manifest.webmanifest'),manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
let iconHtml=await fs.readFile(path.join(root,'index.html'),'utf8');
for(const name of new Set([...manifest.icons.map(icon=>path.basename(icon.src)),'apple-touch-icon.png'])){
 const bytes=await fs.readFile(path.join(root,'icons',name)),hash=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,10);
 const versioned=name.replace('.png','-'+hash+'.png');await fs.writeFile(path.join(root,'icons',versioned),bytes);
 iconHtml=iconHtml.replace('/icons/'+name,'/icons/'+versioned);for(const icon of manifest.icons)if(icon.src.endsWith('/'+name))icon.src=icon.src.replace(name,versioned);
}
await fs.writeFile(path.join(root,'index.html'),iconHtml);await fs.writeFile(manifestPath,JSON.stringify(manifest));
const entries=[];
async function walk(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())await walk(file);else if(!['sw.js','version.json'].includes(item.name)){const bytes=await fs.readFile(file);entries.push({url:prefix+'/'+path.relative(root,file).replaceAll('\\','/'),hash:crypto.createHash('sha256').update(bytes).digest('hex')});}}}
await walk(root);
// Hosted static sites may redirect /index.html to /. Cache the canonical URL.
for(const entry of entries)if(entry.url===prefix+'/index.html')entry.url=home;
const build=process.env.VITE_BUILD_ID || 'development';
const html=await fs.readFile(path.join(root,'index.html'),'utf8');
const shellBundles=entries.filter(a=>a.url.startsWith(prefix+'/assets/')&&html.includes(a.url)).map(a=>a.url);
if(build==='development')throw new Error('Production builds require VITE_BUILD_ID; use scripts/release.mjs');
await fs.writeFile(path.join(root,'version.json'),JSON.stringify({version:'0.3.0',build,minimumSupportedVersion:'0.2.0',publishedAt:new Date().toISOString()}));
const sw=`const CACHE='ideation-shell-${build}';
const ASSETS=${JSON.stringify(entries)};
const HOME_URL=${JSON.stringify(home)};
const BASE=${JSON.stringify(prefix)};
const SHELL_BUNDLES=${JSON.stringify(shellBundles)};
const ALLOWED=new Set(ASSETS.map(a=>a.url));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{for(const asset of ASSETS){const res=await fetch(asset.url,{cache:'reload',credentials:'same-origin'});if(!res.ok||res.redirected)throw new Error('asset fetch failed');
 if(asset.url===HOME_URL){const html=await res.clone().text();if(!res.headers.get('content-type')?.includes('text/html')||!html.includes('id="root"')||!SHELL_BUNDLES.every(url=>html.includes(url)))throw new Error('wrong application shell');}
 else{const data=await res.clone().arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('');if(digest!==asset.hash)throw new Error('asset mismatch');}
 await cache.put(asset.url,res);}}
 catch(error){await caches.delete(CACHE);throw error;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{await self.clients.claim();const keys=await caches.keys();for(const key of keys)if(key.startsWith('ideation-shell-')&&key!==CACHE)await caches.delete(key);})()));
self.addEventListener('message',event=>{event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const scope=new URL(self.registration.scope);const clients=windows.filter(client=>{const url=new URL(client.url);return url.origin===scope.origin&&(url.pathname.startsWith(scope.pathname)||url.pathname+'/'===scope.pathname);});if(event.data?.type==='CLIENT_COUNT')event.ports[0]?.postMessage({count:clients.length});if(event.data?.type==='ACTIVATE_IF_IDLE'){if(clients.length<=1)await self.skipWaiting();else for(const client of clients)client.postMessage({type:'UPDATE_DEFERRED'});}})());});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(url.pathname===BASE+'/version.json'||url.pathname===BASE+'/sw.js'||url.pathname.startsWith('/api/')||url.pathname.includes('sign'))return;
 if(event.request.mode==='navigate'){if(url.pathname!==HOME_URL&&url.pathname!==BASE+'/'&&url.pathname!==BASE+'/index.html')return;event.respondWith((async()=>{try{const res=await fetch(event.request);if(res.redirected||!res.ok)return res;const cache=await caches.open(CACHE);return await cache.match(HOME_URL)||res;}catch{return await caches.match('/')||Response.error();}})());return;}
 if(ALLOWED.has(url.pathname))event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(url.pathname)||fetch(event.request);})());
});`;
await fs.writeFile(path.join(root,'sw.js'),sw);
console.log('PWA release',build,entries.length,'verified precache assets');
