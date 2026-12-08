import {test,expect} from '@playwright/test';
import {ready,fixtureAPI,createFixture,command,accept,versions} from './helpers';

test.beforeEach(async({context})=>{
 const models=[{id:'gpt-6.1-terra',name:'Terra'},{id:'gpt-6.2-sol',name:'Sol'},{id:'gpt-6.2-astra',name:'Astra'}];let model='gpt-6.2-astra';
 const status=()=>({localChatGPT:true,connected:true,account:'Test fixture',model,models});
 await context.route('**/api/chatgpt/status',r=>r.fulfill({json:status()}));
 await context.route('**/api/chatgpt/model',async r=>{model=r.request().postDataJSON().model;await r.fulfill({json:status()});});
});

test('composer model selection, ordered catalog and style survive refresh and reach generation',async({page})=>{
 await ready(page);const picker=page.getByLabel('ChatGPT 모델');
 await expect(picker).toHaveValue('gpt-6.2-astra');
 expect(await picker.locator('option').allTextContents()).toEqual(['Astra','Sol','Terra']);
 await picker.selectOption('gpt-6.2-sol');await expect(picker).toHaveValue('gpt-6.2-sol');
 await page.getByRole('button',{name:'유기적',exact:true}).click();
 await page.getByLabel('AI 요청').fill('부드러운 파빌리온');
 await expect.poll(()=>page.evaluate(()=>new Promise<string>(resolve=>{const r=indexedDB.open('ideation-preview-v1');r.onsuccess=()=>{const db=r.result,q=db.transaction('notes').objectStore('notes').get('ai:create');q.onsuccess=()=>{resolve(q.result?.stylePreset);db.close();};};}))).toBe('organic');
 await page.reload();await expect(picker).toHaveValue('gpt-6.2-sol');
 await expect(page.getByRole('button',{name:'유기적',exact:true})).toHaveAttribute('aria-pressed','true');
 const inputs:any[]=[];await fixtureAPI(page,inputs);
 await page.getByRole('button',{name:'보내기',exact:true}).click();await accept(page);
 expect(inputs[0].stylePreset).toBe('organic');expect(inputs[0].prompt).toBe('부드러운 파빌리온');
 expect((await versions(page))[0].intent.stylePreset).toBe('organic');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(picker).toBeVisible();await expect(page.locator('.toast')).toHaveCount(0);await page.screenshot({path:'test-results/model-options-mobile.png'});
});

test('shadows change the viewport but preserve stored model and do not create WebGL errors',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|GL_INVALID/i.test(m.text()))errors.push(m.text());});
 await ready(page);await createFixture(page);const original=await versions(page);
 const canvas=page.locator('.viewer canvas');const withShadow=await canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL());
 await expect(page.locator('.toast')).toHaveCount(0);await page.screenshot({path:'test-results/shadows-on.png'});
 await command(page,'앱 정보와 업데이트');await page.getByRole('button',{name:'그림자 켜짐',exact:true}).click();
 await expect.poll(async()=>await canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL())!==withShadow).toBe(true);
 await page.getByRole('button',{name:'패널 닫기'}).click();await page.screenshot({path:'test-results/shadows-off.png'});
 expect(await versions(page)).toEqual(original);expect(errors).toEqual([]);
});

test('failed model selection retains the active model and draft',async({page})=>{
 await ready(page);await page.getByLabel('AI 요청').fill('유지할 입력');
 await page.route('**/api/chatgpt/model',r=>r.fulfill({status:500,json:{error:'fixture failure'}}));
 await page.getByLabel('ChatGPT 모델').selectOption('gpt-6.2-sol');
 await expect(page.getByRole('alert')).toContainText('모델을 변경하지 못했습니다.');
 await expect(page.getByLabel('ChatGPT 모델')).toHaveValue('gpt-6.2-astra');await expect(page.getByLabel('AI 요청')).toHaveValue('유지할 입력');
});
