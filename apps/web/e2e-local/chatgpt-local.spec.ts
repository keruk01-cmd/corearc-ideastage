import {test,expect} from '@playwright/test';
import {loginCompletePage} from '../server/login-complete.mjs';
test('successful callback page closes popup and notifies original app',async({page})=>{
 let connected=false;await page.route('**/api/chatgpt/status',r=>r.fulfill({json:{localChatGPT:true,connected,account:'UI fixture',model:'fixture',models:[]}}));await page.goto('/');await expect(page.getByRole('button',{name:'Continue with ChatGPT'})).toBeVisible();
 const completed=loginCompletePage('http://127.0.0.1:8789');await page.context().route('**/test-auth-complete',r=>{connected=true;return r.fulfill({status:200,headers:completed.headers,body:completed.body});});const closed=new Promise<void>(resolve=>page.once('popup',popup=>popup.once('close',()=>resolve())));await page.evaluate(()=>{window.open('/test-auth-complete','_blank');});await closed;await expect(page.getByLabel('AI 요청')).toBeVisible();
});
test('startup requires login and actual button reaches OpenAI authorization',async({page,context})=>{
 await page.route('**/api/chatgpt/status',r=>r.fulfill({json:{localChatGPT:true,connected:false,account:'',models:[],model:''}}));
 await context.route('https://auth.openai.com/**',r=>r.fulfill({contentType:'text/html',body:'<p>Authorization boundary fixture</p>'}));
 await page.goto('/');await expect(page.getByRole('button',{name:'Continue with ChatGPT'})).toBeVisible();await expect(page.getByRole('button',{name:'메뉴',exact:true})).toHaveCount(0);await expect(page.getByLabel('AI 요청')).toHaveCount(0);
 const popupPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'Continue with ChatGPT'}).click();const popup=await popupPromise;await expect(popup).toHaveURL(/^https:\/\/auth\.openai\.com\/api\/accounts\/authorize\?/);await popup.close();await expect(page.getByRole('button',{name:'메뉴',exact:true})).toHaveCount(0);
});
test('company policy help is available; cross-origin and unauthenticated API calls remain blocked',async({page,request})=>{
 await page.route('**/api/chatgpt/status',r=>r.fulfill({json:{localChatGPT:true,connected:false,account:'',models:[],model:''}}));
 await page.goto('/');await expect(page.getByRole('button',{name:'Continue with ChatGPT'})).toBeVisible();await page.locator('.login-help summary').click();await expect(page.getByText('모든 오픈 소스 소프트웨어(OSS)',{exact:false})).toBeVisible();
 expect((await request.post('/api/chatgpt/login',{headers:{origin:'https://untrusted.example'}})).status()).toBe(403);expect((await request.get('/api/chatgpt/status')).status()).toBe(401);expect((await page.request.get('/auth/callback?code=fake&state=wrong')).status()).toBe(400);
 await page.screenshot({path:'test-results-local/login-help.png'});
});
test('validated status fixture unlocks dock; session loss locks workspace while preserving draft',async({page})=>{
 let connected=false;await page.route('**/api/chatgpt/status',r=>r.fulfill({json:{localChatGPT:true,connected,account:'UI fixture',model:'fixture',models:[{id:'fixture',name:'Fixture'}]}}));
 await page.goto('/');await expect(page.getByRole('button',{name:'Continue with ChatGPT'})).toBeVisible();connected=true;await page.getByRole('button',{name:'연결 다시 확인'}).click();await expect(page.getByLabel('AI 요청')).toBeVisible();await expect(page.getByRole('button',{name:'음성 입력',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'직접 촬영',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'스케치 그리기',exact:true})).toBeVisible();
 await page.getByLabel('AI 요청').fill('연결 만료에도 보존할 초안');await page.screenshot({path:'test-results-local/chat-dock.png'});connected=false;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page.getByRole('button',{name:'Continue with ChatGPT'})).toBeVisible();await expect(page.getByLabel('AI 요청')).toBeHidden();connected=true;await page.getByRole('button',{name:'연결 다시 확인'}).click();await expect(page.getByLabel('AI 요청')).toHaveValue('연결 만료에도 보존할 초안');
});
test('failed status check never bypasses login',async({page})=>{
 await page.route('**/api/chatgpt/status',r=>r.fulfill({status:503,json:{error:'test unavailable'}}));await page.goto('/');await expect(page.getByRole('alert')).toContainText('로그인 서버에 연결하지 못했습니다');await expect(page.getByRole('button',{name:'메뉴',exact:true})).toHaveCount(0);await expect(page.getByLabel('AI 요청')).toHaveCount(0);
});
