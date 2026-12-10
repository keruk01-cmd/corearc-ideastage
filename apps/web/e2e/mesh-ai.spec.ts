import {authenticatedFixture} from './helpers';
import {test,expect} from '@playwright/test';
test.beforeEach(async({context})=>{await authenticatedFixture(context);});
import {ready,command,fixtureAPI,accept,versions} from './helpers';
test('same input creates then revises; blank workspace does not delete history',async({page})=>{
 const inputs:any[]=[];await fixtureAPI(page,inputs);await ready(page);await command(page,'요청');await page.getByLabel('AI 요청').fill('낮은 건물');await page.getByRole('button',{name:'보내기',exact:true}).click();await expect(page.getByRole('button',{name:'원본 비교'})).toHaveCount(0);await accept(page);const original=(await versions(page))[0];expect(inputs[0].current).toEqual([]);expect(original.cad).toBeUndefined();expect(original.source).toBe('test-fixture');
 await command(page,'요청');await page.getByLabel('AI 요청').fill('더 높게');await page.getByRole('button',{name:'보내기',exact:true}).click();await accept(page);expect(inputs[1].current[0].id).toBe(original.objects[0].id);const all=await versions(page);expect(all.find(v=>v.id===original.id).glb).toEqual(original.glb);expect(all.find(v=>v.parent===original.id)).toBeTruthy();
 await command(page,'내보내기');await expect(page.getByRole('link',{name:'Rhino 8 파일 저장 · .3dm'})).toBeVisible();await command(page,'새 채팅');await expect(page.locator('.viewer canvas')).toHaveCount(0);await page.getByLabel('AI 요청').fill('다른 형태');await page.getByRole('button',{name:'보내기',exact:true}).click();await accept(page);expect(inputs[2].current).toEqual([]);expect(await versions(page)).toHaveLength(3);
});
test('provider failure preserves draft and attachment without replacement geometry',async({page})=>{
 await page.route('**/api/model-plan',r=>r.fulfill({status:502,json:{error:'AI 연결 실패 · 원본 유지'}}));await ready(page);await command(page,'요청');await page.getByLabel('AI 요청').fill('이미지처럼 만들어줘');const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64');await page.getByLabel('사진·영상 첨부',{exact:true}).setInputFiles({name:'reference.png',mimeType:'image/png',buffer:png});await expect(page.getByText('reference.png')).toBeVisible();await page.getByRole('button',{name:'보내기',exact:true}).click();await expect(page.getByRole('alert')).toContainText('AI 연결 실패');expect(await versions(page)).toHaveLength(0);await page.reload();await command(page,'요청');await expect(page.getByLabel('AI 요청')).toHaveValue('이미지처럼 만들어줘');await expect(page.getByText('reference.png')).toBeVisible();await expect(page.locator('.viewer canvas')).toHaveCount(0);
});
test('camera denial retains media input and video is sent as reference frames',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('Denied','NotAllowedError');}});});await ready(page);await command(page,'요청');await page.getByRole('button',{name:'직접 촬영',exact:true}).click();await expect(page.getByRole('alert')).toContainText('카메라를 사용할 수 없습니다');await page.getByRole('button',{name:'오류 닫기'}).click();let images=0;await page.route('**/api/model-plan',async r=>{images=r.request().postDataJSON().images.length;await r.fulfill({json:{plan:{status:'unsupported',summary:'테스트 영상 수신',questions:[],objects:[],edits:[]},provenance:{provider:'fake_fixture'}}});});await page.getByLabel('사진·영상 첨부',{exact:true}).setInputFiles('e2e/fixtures/model.webm');await expect(page.locator('.attachment')).toContainText('model.webm');await page.getByLabel('AI 요청').fill('영상 참고');await page.getByRole('button',{name:'보내기',exact:true}).click();await expect(page.getByRole('alert')).toContainText('테스트 영상 수신');expect(images).toBeGreaterThan(0);
});

test('video reference persists after reload and follows its model revision',async({page})=>{
 const inputs:any[]=[];
 await fixtureAPI(page,inputs);
 await ready(page);
 await page.getByLabel('사진·영상 첨부',{exact:true}).setInputFiles('e2e/fixtures/model.webm');
 await expect(page.locator('.attachment')).toContainText('model.webm');
 await expect(page.locator('.attachment small')).toHaveText('영상 참고');
 await page.getByLabel('AI 요청').fill('영상 참고');
 await page.getByLabel('AI 요청').press('Enter');
 await accept(page);
 await page.reload();
 await expect(page.locator('.viewer canvas')).toBeVisible();
 await page.getByLabel('AI 요청').fill('같은 영상으로 정교화');
 await page.getByLabel('AI 요청').press('Enter');
 await accept(page);
 expect(inputs[0].images.length).toBeGreaterThan(0);
 expect(new Set(inputs[1].images)).toEqual(new Set(inputs[0].images));
 const saved=await versions(page);
 expect(saved.find(v=>v.parent)?.assets).toHaveLength(0);
 expect(saved.find(v=>!v.parent)?.assets[0].blob).toBeUndefined();
 await page.getByRole('button',{name:'카메라',exact:true}).click();
 await page.getByRole('button',{name:'참고 이미지 겹쳐 보기'}).click();
 const overlay=page.getByAltText('비교용 참고 이미지');
 await expect(overlay).toBeVisible();
 await expect(page.getByRole('dialog',{name:'카메라'})).not.toContainText(/\d+\s*\/\s*\d+/);
 if(inputs[0].images.length>1){
  const first=await overlay.getAttribute('src');
  await page.getByRole('button',{name:'다음 장면'}).click();
  await expect(overlay).not.toHaveAttribute('src',first!);
  await page.getByRole('button',{name:'이전 장면'}).click();
  await expect(overlay).toHaveAttribute('src',first!);
 }
});

test('stopping generation keeps the draft and never publishes a late result',async({page})=>{
 await page.route('**/api/model-plan',async route=>{
  await new Promise(r=>setTimeout(r,1200));
  await route.fulfill({json:{plan:{status:'plan',summary:'fixture',questions:[],objects:[],edits:[]}}}).catch(()=>{});
 });
 await ready(page);
 const input=page.getByLabel('AI 요청');await input.fill('중지할 모델');await input.press('Enter');
 await page.getByRole('button',{name:/중지/}).click();
 await expect(page.getByText('생성을 중지했습니다.')).toBeVisible();
 await expect(input).toHaveValue('중지할 모델');
 await expect(input).toBeEnabled();expect(await versions(page)).toHaveLength(0);
});
