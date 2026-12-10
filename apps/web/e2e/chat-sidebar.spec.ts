import {test,expect,type Page,type Locator} from '@playwright/test';
import {authenticatedFixture,createFixture,fixtureAPI,versions} from './helpers';

async function moveRow(page:Page,source:Locator,destination:Locator){
 const a=await source.boundingBox(),b=await destination.boundingBox();
 if(!a||!b)throw Error('Missing row');
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.waitForTimeout(400);
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6});await page.mouse.up();
}
test('새 채팅에서 이전 모델과 미완성 대화를 다시 연다',async ({context,page})=>{
 await authenticatedFixture(context);
 await page.goto('/');
 const menu=page.getByRole('button',{name:'메뉴',exact:true});
 const fresh=page.getByRole('button',{name:'새 채팅',exact:true});
 const input=page.getByLabel('AI 요청');
 await createFixture(page);
 await menu.click();
 await fresh.click();
 await expect(input).toHaveValue('');
 await input.fill('중정 스케치');
 await menu.click();
 await fresh.click();
 await menu.click();
 await page.getByRole('button',{name:'중정 스케치',exact:true}).click();
 await expect(input).toHaveValue('중정 스케치');
 await menu.click();
 await page.getByRole('button',{name:'테스트 매스 생성',exact:true}).click();
 await expect(page.locator('.viewer canvas')).toBeVisible();
});

test('project rename, chat drag and image file drop survive reload',async({context,page})=>{
 await authenticatedFixture(context);
 await page.goto('/');
 await createFixture(page);
 const menu=page.getByRole('button',{name:'메뉴',exact:true});
 await menu.click();
 await page.getByRole('button',{name:'새 프로젝트'}).click();await page.getByRole('textbox',{name:'이름',exact:true}).fill('스터디');await page.getByRole('button',{name:'저장',exact:true}).click();
 await page.getByLabel('스터디 이름 변경').click();await page.getByRole('textbox',{name:'이름',exact:true}).fill('건축');await page.getByRole('button',{name:'저장',exact:true}).click();
 await page.getByLabel('채팅 이름 변경').first().click();await page.getByRole('textbox',{name:'이름',exact:true}).fill('빌라');await page.getByRole('button',{name:'저장',exact:true}).click();
 await moveRow(page,page.getByRole('button',{name:'빌라',exact:true}),page.getByRole('heading',{name:'건축'}));
 await page.reload();await menu.click();
 await expect(page.getByRole('button',{name:'빌라',exact:true})).toHaveCount(2);await page.getByRole('button',{name:'건축',exact:true}).click();await expect(page.getByRole('button',{name:'빌라',exact:true})).toHaveCount(1);
 await menu.click();
 const drop=await page.evaluateHandle(async()=>{
  const canvas=document.createElement('canvas');
  const blob=await new Promise<Blob>(r=>canvas.toBlob(b=>r(b!)));
  const dt=new DataTransfer();dt.items.add(new File([blob],'drop.png',{type:'image/png'}));return dt;
 });
 await page.locator('.ai-composer').dispatchEvent('drop',{dataTransfer:drop});
 await expect(page.locator('.attachment')).toContainText('drop.png');
});

test('swipe reveals delete and removing a project keeps its chats accessible',async({context,page})=>{
 await authenticatedFixture(context);await page.goto('/');await createFixture(page);
 const menu=page.getByRole('button',{name:'메뉴',exact:true});await menu.click();
 await page.getByRole('button',{name:'새 프로젝트'}).click();await page.getByRole('textbox',{name:'이름',exact:true}).fill('개인 스터디');await page.getByRole('button',{name:'저장',exact:true}).click();
 const title=page.getByRole('heading',{name:'개인 스터디'}),chat=page.getByRole('button',{name:'테스트 매스 생성',exact:true});
 await moveRow(page,chat,title);await expect(page.locator('.project-child')).toHaveCount(1);const pin=page.getByRole('button',{name:'개인 스터디 상단 고정',exact:true});await pin.click();await expect(page.getByRole('button',{name:'개인 스터디 상단 고정 해제'})).toHaveAttribute('aria-pressed','true');
 async function swipe(row:ReturnType<typeof page.locator>){
  const box=await row.boundingBox();if(!box)throw Error('Missing row');
  await page.mouse.move(box.x+box.width*.52,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+6,box.y+box.height/2,{steps:6});await page.mouse.up();
  await row.locator('xpath=ancestor-or-self::*[contains(@class,"sidebar-row") and @data-destination][1]').getByRole('button',{name:'삭제',exact:true}).click();
 }
 await swipe(title.locator('..'));await expect(title).toHaveCount(0);await expect(chat).toBeVisible();
 await swipe(chat.locator('..'));await menu.click();await expect(chat).toHaveCount(0);
});

test('two chats generate concurrently and the background result stays unread until opened',async({context,page})=>{
 await authenticatedFixture(context);await fixtureAPI(page);
 const resume=new Map<string,()=>void>();await page.route('**/api/model-plan',async route=>{await new Promise<void>(resolve=>resume.set(route.request().postDataJSON().prompt,resolve));await route.fallback();});
 await page.goto('/');const input=page.getByLabel('AI 요청'),menu=page.getByRole('button',{name:'메뉴',exact:true});
 await input.fill('채팅 A');await input.press('Enter');await expect.poll(()=>resume.has('채팅 A')).toBe(true);
 await menu.click();await page.getByRole('button',{name:'새 채팅',exact:true}).click();await input.fill('채팅 B');await input.press('Enter');
 await expect.poll(()=>resume.size).toBe(2);resume.get('채팅 A')!();await expect.poll(async()=>(await versions(page)).length).toBe(1);
 await expect(page.getByRole('button',{name:'생성 중지'})).toBeVisible();resume.get('채팅 B')!();await expect.poll(async()=>(await versions(page)).length).toBe(2);
 await menu.click();const unread=page.getByRole('button',{name:/채팅 A.*읽지 않은 모델/});await expect(unread).toBeVisible();await unread.click();await menu.click();await expect(unread).toHaveCount(0);
});

test('touch long press moves a chat to a project and left swipe exposes its delete action',async({page,context})=>{
 await authenticatedFixture(context);await page.goto('/');await createFixture(page);
 await page.getByRole('button',{name:'메뉴',exact:true}).click();await page.getByRole('button',{name:'새 프로젝트'}).click();
 await page.getByRole('textbox',{name:'이름',exact:true}).fill('터치');await page.getByRole('button',{name:'저장',exact:true}).click();
 const chat=page.getByRole('button',{name:'테스트 매스 생성',exact:true}),folder=page.getByRole('button',{name:'터치',exact:true});
 const a=await chat.boundingBox(),b=await folder.boundingBox();if(!a||!b)throw Error('Missing touch target');
 const touch=await context.newCDPSession(page);
 await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 async function gesture(x:number,y:number,endX:number,endY:number,hold=false){
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  if(hold)await page.waitForTimeout(430);
  for(let n=1;n<=6;n++)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(endX-x)*n/6,y:y+(endY-y)*n/6}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 await gesture(a.x+60,a.y+a.height/2,b.x+60,b.y+b.height/2,true);
 const child=page.locator('.project-child');await expect(child).toHaveCount(1);
 const row=await child.boundingBox();if(!row)throw Error('Missing nested chat');
 await gesture(row.x+130,row.y+row.height/2,row.x+25,row.y+row.height/2);
 await expect(child.getByRole('button',{name:'삭제',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>window.getSelection()?.toString())).toBe('');
});
