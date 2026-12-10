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
