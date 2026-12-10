import {expect, test} from '@playwright/test';

test('company workspace keeps the draft accessible during a status outage', async ({page}) => {
  let unavailable = false;
  await page.route('**/api/chatgpt/status', route => unavailable
    ? route.fulfill({status: 503})
    : route.fulfill({json: {mode: 'company', connected: false, localChatGPT: false, model: '', account: '', models: []}}));
  await page.goto('/');
  const input = page.getByLabel('AI 요청');
  await input.fill('중정이 있는 건물');
  unavailable = true;
  const refresh = page.waitForResponse(response => response.url().endsWith('/api/chatgpt/status') && response.status() === 503);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await refresh;
  await input.fill('중정이 있는 두 동');
  await expect(input).toHaveValue('중정이 있는 두 동');
  await expect(page.locator('.login-screen')).toHaveCount(0);
});
