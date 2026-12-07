// Copy this project's reviewed frontend only to the already opened Site checkout.
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const source=path.join(root,'apps/web');
const target=path.join(root,'.local/site-publish/.sites-checkout');
const expected='appgprj_6b167543ac1081919ca33f760278325a';
if(JSON.parse(fs.readFileSync(path.join(target,'.openai/hosting.json'),'utf8')).project_id!==expected)throw new Error('Wrong Site checkout');
const generated=path.resolve(target,'dist');
if(fs.existsSync(generated)){
  if(fs.realpathSync(generated)!==path.join(root,'.local/site-publish/.sites-checkout/dist'))throw new Error('Unexpected generated build path');
  fs.rmSync(generated,{recursive:true});
}
for(const name of ['src','server','drizzle','scripts','tests','e2e','public','dist','.openai','package.json','package-lock.json','tsconfig.json','vite.config.ts','playwright.config.ts','index.html','.gitignore','README.md']) {
  if(name==='dist'){
    fs.mkdirSync(path.join(target,name),{recursive:true});
    for(const part of ['client','server','drizzle','.openai'])fs.cpSync(path.join(source,name,part),path.join(target,name,part),{recursive:true,force:true});
  }else fs.cpSync(path.join(source,name),path.join(target,name),{recursive:true,force:true});
}
console.log('Copied reviewed PWA source and build to the private Site checkout');
