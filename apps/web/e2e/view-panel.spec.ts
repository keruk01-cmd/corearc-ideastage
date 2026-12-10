import {test,expect} from '@playwright/test';
import {authenticatedFixture,ready,fixtureAPI,accept} from './helpers';
test('Enter submits once, Shift+Enter inserts a line, and view finishes persist',async({page,context})=>{
 await authenticatedFixture(context);const calls:unknown[]=[];await fixtureAPI(page,calls);await ready(page);
 const input=page.getByLabel('AI 요청');await input.fill('첫 줄');await input.press('Shift+Enter');await input.press('End');await input.pressSequentially('model');
 expect(calls).toHaveLength(0);await input.press('Enter');await accept(page);expect(calls).toHaveLength(1);
 const toggle=page.getByRole('button',{name:'카메라 및 재질'});await toggle.click();
 await expect(page.getByRole('slider',{name:'시야각'})).toBeDisabled();
 await page.getByRole('button',{name:'투시',exact:true}).click();await page.getByRole('slider',{name:'시야각'}).press('ArrowRight');
 await page.getByRole('slider',{name:'태양 고도'}).press('ArrowDown');await page.getByRole('slider',{name:'태양 방향'}).press('ArrowLeft');
 await page.getByLabel('외곽선',{exact:true}).check();await page.getByLabel('건축 재질').selectOption('glass');
 await page.reload();await toggle.click();await expect(page.getByLabel('건축 재질')).toHaveValue('glass');
});
