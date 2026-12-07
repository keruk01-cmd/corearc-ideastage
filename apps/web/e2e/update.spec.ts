import {authenticatedFixture} from './helpers';
import { test, expect } from '@playwright/test';
test.beforeEach(async({context})=>{await authenticatedFixture(context);});
import {command,createFixture} from './helpers';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

async function releaseServer(){
  const root=path.resolve('dist/client');const original=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8')).build;
  let next=false;let corrupt=false;
  function content(url:string):Buffer {
    const name=url==='/'?'index.html':url.slice(1);let data=fs.readFileSync(path.join(root,name));
    // Hosting may add its own HTML. Verify app references rather than a raw HTML digest.
    if(name==='index.html')data=Buffer.concat([data,Buffer.from('\n<!-- hosting marker -->')]);
    if(!next)return data;
    if(name==='version.json')return Buffer.from(JSON.stringify({build:'update-test-v2'}));
    if(name.endsWith('.js')&&name!=='sw.js')return Buffer.from(data.toString().replaceAll(original,'update-test-v2'));
    if(name==='sw.js'){
      let code=data.toString().replaceAll(original,'update-test-v2');
      const entries=JSON.parse(code.match(/const ASSETS=(\[.*\]);/)![1]);
      for(const entry of entries){const bytes=content(entry.url);entry.hash=crypto.createHash('sha256').update(bytes).digest('hex');if(corrupt&&entry.url.endsWith('.glb'))entry.hash='0'.repeat(64);}
      code=code.replace(/const ASSETS=\[.*\];/,'const ASSETS='+JSON.stringify(entries)+';');return Buffer.from(code);
    }
    return data;
  }
  const server=createServer((req,res)=>{const url=new URL(req.url||'/','http://localhost').pathname;if(url.includes('..')){res.writeHead(400);res.end();return;}try{const data=content(url);const ext=path.extname(url);res.setHeader('Content-Type',url==='/'?'text/html':({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml'}[ext]||'application/octet-stream'));res.setHeader('Cache-Control','no-store');res.end(data);}catch{res.writeHead(404);res.end();}});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address() as {port:number};
  return {url:`http://127.0.0.1:${address.port}`,upgrade:(broken=false)=>{next=true;corrupt=broken;},close:()=>new Promise<void>(resolve=>{server.closeAllConnections();server.close(()=>resolve());})};
}

test('new release automatically activates and saved notes survive',async({page})=>{
  const server=await releaseServer();try{
    await page.goto(server.url);await expect(page.getByRole('button',{name:'메뉴',exact:true})).toBeEnabled();
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
    await command(page,'요청');
    await page.getByRole('textbox',{name:'AI 요청'}).fill('업데이트 후에도 보존');
    await expect.poll(()=>page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('ideation-preview-v1');r.onsuccess=()=>{const q=r.result.transaction('notes').objectStore('notes').get('ai:create');q.onsuccess=()=>{resolve(q.result?.text);r.result.close();};};}))).toBe('업데이트 후에도 보존');
    if(await page.getByRole('button',{name:'패널 닫기'}).isVisible())await page.getByRole('button',{name:'패널 닫기'}).click();
    server.upgrade();await command(page,'앱 정보와 업데이트');await page.getByRole('button',{name:'업데이트 확인',exact:true}).click();
    await expect.poll(()=>page.evaluate(async()=>{const names=await caches.keys();return names.includes('ideation-shell-update-test-v2');})).toBe(true);
    await expect(page.getByRole('dialog')).toHaveCount(0); // activation reloaded the application
    await command(page,'요청');await expect(page.getByRole('textbox',{name:'AI 요청'})).toHaveValue('업데이트 후에도 보존');if(await page.getByRole('button',{name:'패널 닫기'}).isVisible())await page.getByRole('button',{name:'패널 닫기'}).click();
    await command(page,'앱 정보와 업데이트');await expect(page.getByText('최신 버전',{exact:true})).toBeVisible();
  }finally{await page.close();await server.close();}
});

test('broken update keeps the previous working application',async({page})=>{
  const server=await releaseServer();try{
    await page.goto(server.url);await expect(page.getByRole('button',{name:'메뉴',exact:true})).toBeEnabled();
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
    server.upgrade(true);await command(page,'앱 정보와 업데이트');await page.getByRole('button',{name:'업데이트 확인',exact:true}).click();
    await expect(page.getByText('업데이트 확인 실패')).toBeVisible();
    if(await page.getByRole('button',{name:'패널 닫기'}).isVisible())await page.getByRole('button',{name:'패널 닫기'}).click();await expect(page.getByRole('button',{name:'메뉴',exact:true})).toBeEnabled();
    expect(await page.evaluate(()=>caches.keys())).not.toContain('ideation-shell-update-test-v2');
  }finally{await page.close();await server.close();}
});

test('second open window defers automatic updates',async({page,context})=>{
  const server=await releaseServer();const second=await context.newPage();try{
    await page.goto(server.url);await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await second.goto(server.url);
    server.upgrade();await command(page,'앱 정보와 업데이트');await page.getByRole('button',{name:'업데이트 확인',exact:true}).click();
    await expect(page.getByText('업데이트 대기')).toBeVisible();
    await expect.poll(()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true);
    await expect(page.getByRole('dialog')).toBeVisible();
  }finally{if(!second.isClosed())await second.close();await page.close();await server.close();}
});

test('active markup mode defers update until returning to model navigation',async({page})=>{
  const server=await releaseServer();try{
    await page.goto(server.url);await createFixture(page);
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await command(page,'모델 마크업');
    server.upgrade();await command(page,'앱 정보와 업데이트');await page.getByRole('button',{name:'업데이트 확인',exact:true}).click();
    await expect(page.getByText(/업데이트 대기/)).toBeVisible();await expect(page.getByRole('dialog')).toBeVisible();
    if(await page.getByRole('button',{name:'패널 닫기'}).isVisible())await page.getByRole('button',{name:'패널 닫기'}).click();await expect(page.getByLabel('모델 마크업 캔버스')).toBeVisible();
    const navigation=page.waitForEvent('framenavigated',frame=>frame===page.mainFrame());await command(page,'모델 탐색');await navigation;
    await expect(page.getByRole('button',{name:'메뉴',exact:true})).toBeEnabled();
  }finally{await page.close();await server.close();}
});
