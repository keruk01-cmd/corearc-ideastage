import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve('dist/client');
const entries=[];
async function walk(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,item.name);if(item.isDirectory())await walk(file);else if(!['sw.js','version.json'].includes(item.name)){const bytes=await fs.readFile(file);entries.push({url:'/'+path.relative(root,file).replaceAll('\\','/'),hash:crypto.createHash('sha256').update(bytes).digest('hex')});}}}
await walk(root);
// Hosted static sites may redirect /index.html to /. Cache the canonical URL.
for(const entry of entries)if(entry.url==='/index.html')entry.url='/';
const build=process.env.VITE_BUILD_ID || 'development';
const html=await fs.readFile(path.join(root,'index.html'),'utf8');
const shellBundles=entries.filter(a=>a.url.startsWith('/assets/')&&html.includes(a.url)).map(a=>a.url);
if(build==='development')throw new Error('Production builds require VITE_BUILD_ID; use scripts/release.mjs');
await fs.writeFile(path.join(root,'version.json'),JSON.stringify({version:'0.3.0',build,minimumSupportedVersion:'0.2.0',publishedAt:new Date().toISOString()}));
const sw=`const CACHE='ideation-shell-${build}';
const ASSETS=${JSON.stringify(entries)};
const SHELL_BUNDLES=${JSON.stringify(shellBundles)};
const ALLOWED=new Set(ASSETS.map(a=>a.url));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{for(const asset of ASSETS){const res=await fetch(asset.url,{cache:'reload',credentials:'same-origin'});if(!res.ok||res.redirected)throw new Error('asset fetch failed');
 if(asset.url==='/'){const html=await res.clone().text();if(!res.headers.get('content-type')?.includes('text/html')||!html.includes('id="root"')||!SHELL_BUNDLES.every(url=>html.includes(url)))throw new Error('wrong application shell');}
 else{const data=await res.clone().arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('');if(digest!==asset.hash)throw new Error('asset mismatch');}
 await cache.put(asset.url,res);}}
 catch(error){await caches.delete(CACHE);throw error;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{await self.clients.claim();const keys=await caches.keys();for(const key of keys)if(key.startsWith('ideation-shell-')&&key!==CACHE)await caches.delete(key);})()));
self.addEventListener('message',event=>{event.waitUntil((async()=>{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});if(event.data?.type==='CLIENT_COUNT')event.ports[0]?.postMessage({count:clients.length});if(event.data?.type==='ACTIVATE_IF_IDLE'){if(clients.length<=1)await self.skipWaiting();else for(const client of clients)client.postMessage({type:'UPDATE_DEFERRED'});}})());});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 if(url.pathname==='/version.json'||url.pathname==='/sw.js'||url.pathname.startsWith('/api/')||url.pathname.includes('sign'))return;
 if(event.request.mode==='navigate'){if(url.pathname!=='/'&&url.pathname!=='/index.html')return;event.respondWith((async()=>{try{const res=await fetch(event.request);if(res.redirected||!res.ok)return res;const cache=await caches.open(CACHE);return await cache.match('/')||res;}catch{return await caches.match('/')||Response.error();}})());return;}
 if(ALLOWED.has(url.pathname))event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(url.pathname)||fetch(event.request);})());
});`;
await fs.writeFile(path.join(root,'sw.js'),sw);
console.log('PWA release',build,entries.length,'verified precache assets');
