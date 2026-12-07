import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
fs.mkdirSync('public/cad',{recursive:true});
for(const name of ['rhino3dm.module.js','rhino3dm.wasm'])fs.copyFileSync('node_modules/rhino3dm/'+name,'public/cad/'+name);
const build=process.env.VITE_BUILD_ID || new Date().toISOString().replace(/[-:.TZ]/g,'')+'-'+crypto.randomBytes(3).toString('hex');
const env={...process.env,VITE_BUILD_ID:build};
const steps=[['node_modules/typescript/bin/tsc','-b'],['node_modules/vite/bin/vite.js','build'],['scripts/build-pwa.mjs']];
if(!process.argv.includes('--local'))steps.push(['scripts/build-server.mjs']);
for(const args of steps){const result=spawnSync(process.execPath,args,{env,stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);}
