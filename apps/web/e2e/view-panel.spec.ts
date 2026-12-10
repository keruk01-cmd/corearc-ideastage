import {test,expect} from '@playwright/test';
import {authenticatedFixture,ready,fixtureAPI,accept,versions,savedCamera} from './helpers';
test('Enter submits once, Shift+Enter inserts a line, and view finishes persist',async({page,context})=>{
 await authenticatedFixture(context);const calls:unknown[]=[];await fixtureAPI(page,calls);await ready(page);
 const input=page.getByLabel('AI 요청');await input.fill('첫 줄');await input.press('Shift+Enter');await input.press('End');await input.pressSequentially('model');
 expect(calls).toHaveLength(0);await input.press('Enter');await accept(page);expect(calls).toHaveLength(1);
 const toggle=page.getByRole('button',{name:'카메라',exact:true});await toggle.click();
 await expect(page.getByRole('slider',{name:'시야각'})).toBeDisabled();
 await page.getByRole('button',{name:'투시',exact:true}).click();await page.getByRole('slider',{name:'시야각'}).press('ArrowRight');
 await page.getByLabel('외곽선',{exact:true}).check();await page.getByRole('button',{name:'태양',exact:true}).click();await page.getByRole('slider',{name:'태양 고도'}).press('ArrowDown');await page.getByRole('slider',{name:'태양 방향'}).press('ArrowLeft');
 await page.getByRole('button',{name:'재질',exact:true}).click();await page.getByLabel('건축 재질').selectOption('glass');
 await page.getByRole('slider',{name:'광택'}).press('Home');await page.getByRole('slider',{name:'투명도'}).press('End');await page.getByRole('slider',{name:'굴절률'}).press('End');await page.reload();await page.getByRole('button',{name:'재질',exact:true}).click();await expect(page.getByRole('slider',{name:'굴절률'})).toHaveValue('2.5');await expect(page.getByLabel('건축 재질')).toHaveValue('glass');
});

test('collapse preserves draft, depth reaches the request and the camera panel excludes scale',async({page,context})=>{
 await authenticatedFixture(context);const calls:any[]=[];await fixtureAPI(page,calls);await ready(page);
 const input=page.getByLabel('AI 요청');await input.fill('제품 스터디');
 await page.getByRole('button',{name:'접기',exact:true}).click();await expect(input).toBeHidden();
 await page.getByRole('button',{name:'채팅 열기',exact:true}).click();await expect(input).toHaveValue('제품 스터디');
 const depth=page.getByRole('slider',{name:'사고 깊이'});await expect(depth).toHaveValue('2');
 await depth.press('Home');await input.press('Enter');await accept(page);expect(calls[0].effort).toBe('low');
 await page.getByRole('button',{name:'카메라',exact:true}).click();
 await expect(page.getByRole('spinbutton',{name:'모델 배율'})).toHaveCount(0);
});


test('CAD views, material spectrum and shared wire setting',async({page,context})=>{
 await authenticatedFixture(context);await fixtureAPI(page);await ready(page);
 await page.getByLabel('AI 요청').fill('테스트 모델');await page.getByLabel('AI 요청').press('Enter');await accept(page);
 await page.getByRole('button',{name:'카메라',exact:true}).click();
 await page.getByLabel('와이어프레임').check();
 await page.getByRole('button',{name:'Top 면',exact:true}).click();
 await page.getByRole('button',{name:'태양',exact:true}).click();await expect(page.getByLabel('와이어프레임')).toHaveCount(0);await page.getByRole('slider',{name:'그림자 선명도'}).press('End');
 await page.getByRole('button',{name:'재질',exact:true}).click();await page.getByLabel('건축 재질').selectOption('brick');
 await page.getByRole('slider',{name:'색상 각도'}).press('Home');await page.getByRole('slider',{name:'채도',exact:true}).press('End');await page.getByRole('slider',{name:'밝기',exact:true}).press('End');
 await expect(page.locator('.color-current')).toContainText('#FF0000');
});

test('orthographic cube snaps to the selected edge around the model target',async({page,context})=>{
 await authenticatedFixture(context);await fixtureAPI(page);await ready(page);
 await page.getByLabel('AI 요청').fill('테스트 모델');await page.getByLabel('AI 요청').press('Enter');await accept(page);
 const camera=page.getByRole('button',{name:'카메라',exact:true});await camera.click();
 await page.getByRole('button',{name:'Front 1,0',exact:true}).click();await camera.click();
 await page.getByRole('button',{name:'스케치 그리기'}).click();
 await expect.poll(async()=>{const c=await savedCamera(page);if(!c)return false;const d=c.position.map((a:number,i:number)=>a-c.target[i]);return d[0]>0&&Math.abs(d[0]-d[2])<.001&&Math.abs(d[1])<.001;}).toBe(true);
});


test('right orbit and wheel zoom remain available after a cube top view',async({page,context})=>{
 await authenticatedFixture(context);await fixtureAPI(page);await ready(page);
 await page.getByLabel('AI 요청').fill('탐색 시험');await page.getByLabel('AI 요청').press('Enter');await accept(page);
 const panel=page.getByRole('button',{name:'카메라',exact:true});
 await panel.click();await page.getByRole('button',{name:'Top 면',exact:true}).click();await panel.click();
 const snapshot=async()=>{await page.getByRole('button',{name:'스케치 그리기'}).click();await page.waitForTimeout(850);const camera=await savedCamera(page);await page.getByRole('button',{name:'요청에 추가'}).click();return camera;};
 const before=await snapshot();await page.mouse.move(580,410);await page.mouse.down({button:'right'});await page.mouse.move(700,500,{steps:8});await page.mouse.up({button:'right'});await page.mouse.wheel(0,270);await page.waitForTimeout(150);
 const after=await snapshot();expect(after.position).not.toEqual(before.position);expect(after.zoom).toBeLessThan(before.zoom);
});

test('recovers once from output limit with original input',async({page,context})=>{
 await authenticatedFixture(context);const calls:any[]=[];await fixtureAPI(page,calls);
 await page.route('**/api/model-plan',route=>route.fulfill({status:502,json:{code:'output_limit',error:'output limit'}}),{times:1});
 await ready(page);await page.getByLabel('AI 요청').fill('복구 시험');await page.getByLabel('AI 요청').press('Enter');
 await accept(page);expect(calls).toHaveLength(1);expect(calls[0].effort).toBe('low');expect(calls[0].prompt).toBe('복구 시험');
});

test('model undo and redo restore the first generated mesh',async({page,context})=>{
 await authenticatedFixture(context);await fixtureAPI(page);await ready(page);
 await page.getByLabel('AI 요청').fill('되돌리기 검증');await page.getByLabel('AI 요청').press('Enter');await accept(page);
 await page.getByRole('button',{name:'모델 실행 취소'}).click();await expect(page.locator('.viewer canvas')).toHaveCount(0);
 await page.getByRole('button',{name:'모델 다시 실행'}).click();await expect(page.locator('.viewer canvas')).toBeVisible();
});
