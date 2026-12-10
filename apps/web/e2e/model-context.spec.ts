import {test,expect} from '@playwright/test';
import {authenticatedFixture,ready,fixtureAPI,versions} from './helpers';

test('a reopened revision keeps the original sketch, camera, instruction and clarification answer in its own branch',async({page,context})=>{
 await authenticatedFixture(context);
 const calls:any[]=[];await fixtureAPI(page,calls);
 await ready(page);
 const input=page.getByLabel('AI 요청'),send=page.getByRole('button',{name:'보내기',exact:true});
 await input.fill('높이 4m의 전시관');await send.click();await expect.poll(async()=>(await versions(page)).length).toBe(1);
 await page.getByRole('button',{name:'스케치 그리기',exact:true}).click();
 const b=(await page.getByLabel('모델 마크업 캔버스').boundingBox())!;
 await page.mouse.move(b.width*.4,b.height*.4);await page.mouse.down();await page.mouse.move(b.width*.6,b.height*.5,{steps:5});await page.mouse.up();
 await page.getByRole('button',{name:'요청에 추가',exact:true}).click();
 const request='빨간 표시 부분에 출입구를 둬',question='어느 쪽 문을 먼저 열까요?';
 await page.route('**/api/model-plan',async r=>{calls.push(r.request().postDataJSON());await r.fulfill({json:{plan:{status:'needs_clarification',questions:[question],summary:'',objects:[],edits:[]}}});},{times:1});
 await input.fill(request);await send.click();await expect(page.getByText(question,{exact:true})).toBeVisible();await expect(input).toHaveValue('');
 const original=calls[1],mark=original.sketchViews[0];
 await page.reload();await expect(page.getByText(question,{exact:true})).toBeVisible();
 await input.fill('오른쪽');await send.click();await expect.poll(async()=>(await versions(page)).length).toBe(2);
 expect(calls[2].conversation).toContainEqual(expect.objectContaining({request,question}));
 expect(calls[2].images).toContain(original.images[mark.image-1]);
 await page.reload();await input.fill('방금 정한 문 높이만 바꿔');await send.click();await expect.poll(async()=>(await versions(page)).length).toBe(3);
 const next=calls[3],prior=next.sketchViews.find((s:any)=>s.instruction===request);
 expect(next.pendingTurnCount).toBe(0);expect(next.imageOrigins[prior.image-1]).toBe('history');expect(prior.camera).toEqual(mark.camera);expect(next.images[prior.image-1]).toBe(original.images[mark.image-1]);
 expect(next.conversation.map((t:any)=>t.request)).toEqual(['높이 4m의 전시관',request,'오른쪽']);
 await page.getByRole('button',{name:'메뉴',exact:true}).click();await page.getByRole('button',{name:'새 채팅',exact:true}).click();
 await input.fill('별도 모델');await send.click();await expect.poll(()=>calls.length).toBe(5);
 expect(calls[4].conversation).toEqual([]);expect(calls[4].sketchViews).toEqual([]);
});

test('a new edit after an unanswered question is saved on its own',async({page,context})=>{
 await authenticatedFixture(context);await fixtureAPI(page);await ready(page);
 const input=page.getByLabel('AI 요청'),send=page.getByRole('button',{name:'보내기',exact:true});
 await input.fill('전시관');await send.click();await expect.poll(async()=>(await versions(page)).length).toBe(1);
 await page.route('**/api/model-plan',r=>r.fulfill({json:{plan:{status:'needs_clarification',questions:['어느 문인가요?']}}}),{times:1});
 await input.fill('출입구를 넓혀');await send.click();await expect(page.getByText('어느 문인가요?')).toBeVisible();
 await page.route('**/api/model-plan',async r=>{
  const b=r.request().postDataJSON();expect(b.pendingTurnCount).toBe(1);
  await r.fulfill({json:{plan:{turnRelation:'new_request',status:'plan',summary:'높이 변경',questions:[],objects:[],edits:[{target:b.current[0].id,operation:'height',value:8000,object:null}]}}});
 },{times:1});
 await input.fill('건물 높이를 8m로 바꿔');await send.click();
 await expect.poll(async()=>(await versions(page)).length).toBe(2);
 const revision=(await versions(page)).find(v=>v.parent);expect(revision.intent.exchanges).toEqual([]);expect(revision.intent.text).toBe('건물 높이를 8m로 바꿔');
 await page.reload();await expect(input).toBeEnabled();await expect(page.getByText('어느 문인가요?')).toHaveCount(0);
});
