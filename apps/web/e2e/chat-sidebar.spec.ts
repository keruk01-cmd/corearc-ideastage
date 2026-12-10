import {test,expect} from '@playwright/test';
import {authenticatedFixture,createFixture} from './helpers';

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
 page.once('dialog',d=>d.accept('스터디'));
 await page.getByRole('button',{name:'새 프로젝트'}).click();
 page.once('dialog',d=>d.accept('건축'));
 await page.getByLabel('스터디 이름 변경').click();
 page.once('dialog',d=>d.accept('빌라'));
 await page.getByLabel('채팅 이름 변경').first().click();
 await page.getByRole('button',{name:'빌라',exact:true}).locator('..').dragTo(page.getByRole('heading',{name:'건축'}));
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
 page.once('dialog',d=>d.accept('개인 스터디'));await page.getByRole('button',{name:'새 프로젝트'}).click();
 const title=page.getByRole('heading',{name:'개인 스터디'}),chat=page.getByRole('button',{name:'테스트 매스 생성',exact:true});
 await chat.locator('..').dragTo(title);await expect(page.locator('.project-child')).toHaveCount(1);const pin=page.getByRole('button',{name:'개인 스터디 상단 고정',exact:true});await pin.click();await expect(page.getByRole('button',{name:'개인 스터디 상단 고정 해제'})).toHaveAttribute('aria-pressed','true');
 async function swipe(row:ReturnType<typeof page.locator>){
  await row.dispatchEvent('pointerdown',{pointerType:'touch',clientX:180,clientY:80});
  await row.dispatchEvent('pointerup',{pointerType:'touch',clientX:80,clientY:81});
  await row.getByRole('button',{name:'삭제',exact:true}).click();
 }
 await swipe(title.locator('..'));await expect(title).toHaveCount(0);await expect(chat).toBeVisible();
 await swipe(chat.locator('..'));await menu.click();await expect(chat).toHaveCount(0);
});
