import {build} from 'esbuild';
import fs from 'node:fs/promises';
await fs.mkdir('dist/server',{recursive:true});await build({entryPoints:['server/index.mjs'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true});
await fs.mkdir('dist/.openai',{recursive:true});await fs.copyFile('.openai/hosting.json','dist/.openai/hosting.json');await fs.cp('drizzle','dist/drizzle',{recursive:true});
await fs.writeFile('dist/server/wrangler.json',JSON.stringify({name:'ideation-studio',main:'index.js',compatibility_date:'2026-01-01',assets:{directory:'../client',binding:'ASSETS',run_worker_first:['/api/*']},d1_databases:[{binding:'DB',database_name:'ideation-ai',database_id:'00000000-0000-0000-0000-000000000000'}]}));
