// Run after a hosted build. Separate browser profiles share only a fixture transport.
const {chromium,webkit,devices,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const records=new Map(),store=new Map();
const site='https://workspace.example/ideastage/';
const tokenFor=id=>['fixture',Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'fixture'].join('.');
const main='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
async function device(browser,id,legacy=false,tablet=false,blocker){
 const context=await browser.newContext({...tablet?devices['iPad Pro 11']: {},serviceWorkers:'block'});
 const token=tokenFor(id);
 await context.addInitScript(({id,token})=>{
  window.sawLogin=false;
  new MutationObserver(()=>{if(document.querySelector('.login-card'))window.sawLogin=true;}).observe(document,{childList:true,subtree:true});
  localStorage.setItem('ideastage-auth',JSON.stringify({access_token:token,refresh_token:'fixture',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user:{id,email:'fixture@example.invalid',app_metadata:{provider:'google'},user_metadata:{}}}));
 },{id,token});
 await context.route(site+'**',async route=>{
  const rel=new URL(route.request().url()).pathname.slice('/ideastage/'.length)||'index.html';
  const ext=path.extname(rel),mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm'};
  await route.fulfill({body:await fs.readFile(path.join(__dirname,'../dist/hosted',rel)),contentType:mime[ext]||'application/octet-stream'});
 });
 await context.route('https://*.supabase.co/**',async route=>{
  const req=route.request(),action=new URL(req.url()).pathname.split('/').pop();
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  assert.equal(req.headers().authorization,'Bearer '+token);
  let data={};const b=req.method()==='POST'?req.postDataJSON():{};
  if(action==='status')data={mode:'company',connected:true,model:'gpt-6.2-astra',models:[{id:'gpt-6.2-astra',name:'Astra'}]};
  else if(action==='list')data=[...records.values()].filter(row=>row.owner===id&&row.item>b.after).sort((a,b)=>a.item<b.item?-1:1).slice(0,200);
  else if(action==='read'&&b.item==='version:000-unavailable')return route.fulfill({status:409,json:{},headers:{'access-control-allow-origin':'*'}});
  else if(action==='read'&&b.item==='note:background'&&blocker){await blocker;return route.fulfill({status:409,json:{},headers:{'access-control-allow-origin':'*'}});}
  else if(action==='read')data={bytes:store.get([id,b.item,b.stamp,b.part].join('|'))};
  else if(action==='write'){
   const key=id+'|'+b.item;store.set([key,b.stamp,b.part].join('|'),b.bytes);
   const complete=b.part===b.parts-1;
   if(complete)records.set(key,{owner:id,item:b.item,stamp:b.stamp,parts:b.parts,directory:b.directory,directory_stamp:b.stamp});
   data={complete};
  }else if(action==='model-start')data={plan:{status:'plan',summary:'fixture',questions:[],edits:[],objects:[{kind:'box',id:'box',name:'fixture',position:[0,1,0],rotation:[0,0,0],size:[2,2,2],profile:[],sections:[]}]},provenance:{provider:'fake_fixture'}};
  await route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
 });
 const page=await context.newPage();
 if(legacy){
  // Seed the previous release's database before the updated app runs on this profile.
  await page.route(site+'seed',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}));
  await page.goto(site+'seed');
  await page.evaluate(owner=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('ideation-preview-v1:'+owner,1);
   open.onupgradeneeded=()=>open.result.createObjectStore('notes');
   open.onsuccess=()=>{
    const db=open.result,tx=db.transaction('notes','readwrite');
    const frame='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
    tx.objectStore('notes').put({text:'기존 PC 초안',updatedAt:'2026-01-01T00:00:00.000Z',strokes:[],
     assets:[{id:'fixture-image',kind:'image',name:'도면.png',frames:[frame],times:[0],palettes:[Array(9).fill('#aaaaaa')]}]},'ai:create');
    tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);
   };open.onerror=()=>reject(open.error);
  }),id);
 }
 await page.goto(site);await expect(page.getByLabel('AI 요청')).toBeVisible();assert.equal(await page.evaluate(()=>window.sawLogin),false,'restoring a saved session must skip the login card');if(tablet)await page.getByRole('button',{name:'설치 안내 닫기'}).click();return page;
}
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const tablet=process.env.IDEASTAGE_TEST_WEBKIT?await webkit.launch():browser;
 try{
  const pc=await device(browser,main,true);
  await expect(pc.getByLabel('AI 요청')).toHaveValue('기존 PC 초안');
  await expect(pc.locator('.attachment')).toContainText('도면.png');
  await pc.getByLabel('AI 요청').fill('모델 동기화 테스트');await pc.getByLabel('AI 요청').press('Enter');
  await expect(pc.locator('.viewer canvas')).toBeVisible();
  await pc.getByRole('button',{name:'메뉴',exact:true}).click();
  await pc.getByRole('button',{name:'새 프로젝트'}).click();await pc.getByRole('textbox',{name:'이름',exact:true}).fill('스터디 폴더');await pc.getByRole('button',{name:'저장',exact:true}).click();
  await expect.poll(()=>[...records.values()].filter(row=>row.item.startsWith('version:')).length).toBe(1);
  await expect.poll(()=>[...records.values()].some(row=>row.item.startsWith('setting:project/'))).toBeTruthy();
  records.set('unavailable',{owner:main,item:'version:000-unavailable',stamp:'0000000000000-version',parts:1});
  records.set('slow-note',{owner:main,item:'note:background',stamp:'0000000000000-legacy',parts:1});
  let release;const blocker=new Promise(r=>release=r);
  const pad=await device(tablet,main,false,tablet!==browser,blocker);await pad.getByRole('button',{name:'메뉴',exact:true}).click();
  await expect(pad.getByRole('button',{name:'스터디 폴더',exact:true})).toBeVisible();
  await pad.getByRole('button',{name:'모델 동기화 테스트',exact:true}).click();await expect(pad.locator('.viewer canvas')).toBeVisible();
  release();
  await pad.getByRole('button',{name:'카메라',exact:true}).click();
  await expect(pad.getByRole('button',{name:'참고 이미지 겹쳐 보기'})).toHaveCount(0);
  assert.ok(await pad.evaluate(owner=>new Promise(resolve=>{
   const req=indexedDB.open('ideation-designs-v1:'+owner);req.onsuccess=()=>{const db=req.result,rows=db.transaction('versions').objectStore('versions').getAll();
    rows.onsuccess=()=>{resolve(rows.result.some(v=>v.assets?.some(a=>a.name==='도면.png'&&a.frames.length)));db.close();};};
  }),main));
  await pad.getByRole('button',{name:'카메라',exact:true}).click();
  await pad.getByRole('button',{name:'메뉴',exact:true}).click();
  await pad.getByLabel('스터디 폴더 이름 변경').click();await pad.getByRole('textbox',{name:'이름',exact:true}).fill('수정된 폴더');await pad.getByRole('button',{name:'저장',exact:true}).click();
  await expect.poll(async()=>{await pc.evaluate(()=>window.dispatchEvent(new Event('focus')));return await pc.getByRole('button',{name:'수정된 폴더',exact:true}).isVisible();},{intervals:[1000],timeout:12000}).toBeTruthy();
  const separate=await device(browser,other);await separate.getByRole('button',{name:'메뉴',exact:true}).click();
  await expect(separate.getByRole('button',{name:'수정된 폴더',exact:true})).toHaveCount(0);
  assert.equal([...records.values()].filter(r=>r.owner===other&&r.item.startsWith('version:')).length,0);
  console.log('Verified cross-profile model restore, bidirectional project edits and a separate account using fixture transport.');
 }finally{if(tablet!==browser)await tablet.close();await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
