import {test,expect} from '@playwright/test';
import {authenticatedFixture,ready,createFixture,command,accept,versions} from './helpers';
import {readFile} from 'node:fs/promises';

test.beforeEach(async({context})=>{await authenticatedFixture(context);});

test('post-generation review survives reload, informs the next request and exports only the selected branch',async({page})=>{
 await ready(page);await createFixture(page);
 const history=()=>page.getByRole('button',{name:'채팅 히스토리'}).click();
 await history();await page.getByText('모델 피드백',{exact:true}).click();
 const note=page.getByLabel('이 버전의 검토 메모');
 await note.fill('중정 폭은 유지하고 동측 차양은 좁게');
 await page.getByRole('button',{name:'메모 저장'}).click();
 await expect(page.getByText('이 버전에 피드백을 저장했습니다.')).toBeVisible();
 await page.reload();await history();await page.getByText('모델 피드백',{exact:true}).click();
 await expect(note).toHaveValue('중정 폭은 유지하고 동측 차양은 좁게');
 await page.getByRole('button',{name:'패널 닫기'}).click();
 const request=page.waitForRequest(r=>r.url().endsWith('/api/model-plan'));
 await page.getByLabel('AI 요청').fill('표시한 깊이를 반영');await page.getByRole('button',{name:'보내기',exact:true}).click();
 expect((await request).postDataJSON().versionFeedback).toBe('중정 폭은 유지하고 동측 차양은 좁게');
 await expect.poll(async()=>(await versions(page)).length).toBe(2);
 await history();await page.getByText('모델 피드백',{exact:true}).click();
 const download=page.waitForEvent('download');
 await page.getByRole('button',{name:'피드백 MD 받기'}).click();
 const md=await readFile((await (await download).path())!,'utf8');
 expect(md).toContain('중정 폭은 유지하고 동측 차양은 좁게');
 expect(md).toContain('표시한 깊이를 반영');expect(md).toContain('경계 상자 변경');
 expect(md.match(/^## 모델 버전 /gm)).toHaveLength(2);
});

test('history navigates both branches after reload without changing published originals',async({page})=>{
 await ready(page);await createFixture(page);
 const root=(await versions(page))[0];
 const revise=async(text:string)=>{
  await page.getByLabel('AI 요청').fill(text);
  await page.getByRole('button',{name:'보내기',exact:true}).click();await accept(page);
 };
 await revise('첫 번째 분기');
 await command(page,'버전 이력');
 await page.getByRole('button',{name:'이전 버전 · V001',exact:true}).click();
 await revise('두 번째 분기');
 const before=await versions(page);
 expect(before).toHaveLength(3);
 expect(before.filter(v=>v.parent===root.id)).toHaveLength(2);
 expect(before.find(v=>v.id===root.id)).toEqual(root);
 await page.reload();await command(page,'버전 이력');
 await expect(page.getByText('현재 V003',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'이전 버전 · V001',exact:true}).click();
 await command(page,'버전 이력');
 await expect(page.getByText('이어갈 분기를 선택하세요.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'분기 열기 · V002',exact:true}).click();
 await command(page,'버전 이력');
 await expect(page.getByText('현재 V002',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'이전 버전 · V001',exact:true}).click();
 await command(page,'버전 이력');
 await page.getByRole('button',{name:'분기 열기 · V003',exact:true}).click();
 expect(await versions(page)).toEqual(before);
});

test('history orders stored UUID keys by creation time and handles a missing legacy parent',async({page})=>{
 await ready(page);await createFixture(page);
 await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open('ideation-designs-v1');r.onsuccess=()=>resolve(r.result);});
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('versions','readwrite'),store=tx.objectStore('versions'),r=store.getAll();
   r.onsuccess=()=>{const v=r.result[0];store.clear();store.add({...v,id:'z-old',createdAt:'2026-12-01T00:00:00.000Z',parent:'legacy-sample'});store.add({...v,id:'a-new',createdAt:'2026-12-02T00:00:00.000Z',parent:'z-old'});};
   tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
  });db.close();localStorage.setItem('ideation-last-model','z-old');
 });
 await page.reload();await command(page,'버전 이력');
 await expect(page.getByText('현재 V001',{exact:true})).toBeVisible();
 await expect(page.getByText('이전 버전이 이 기기에 없습니다.',{exact:true})).toBeVisible();
 await expect(page.locator('.library-row').first()).toHaveAccessibleName('V002 · 테스트 매스 생성');
 await page.getByRole('button',{name:'다음 버전 · V002',exact:true}).click();
 await command(page,'버전 이력');await expect(page.getByText('현재 V002',{exact:true})).toBeVisible();
});
