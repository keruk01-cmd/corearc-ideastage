import {test,expect} from '@playwright/test';
import {authenticatedFixture,ready} from './helpers';
test.beforeEach(async({context})=>{await authenticatedFixture(context);});
test('unsupported speech input reports limitation and keeps typed draft',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'SpeechRecognition',{value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined});});await ready(page);await page.getByLabel('AI 요청').fill('원래 입력');await page.getByRole('button',{name:'음성 입력',exact:true}).click();await expect(page.getByRole('alert')).toContainText('음성 입력을 지원하지 않습니다');await expect(page.getByLabel('AI 요청')).toHaveValue('원래 입력');
});
test('speech and recorder test doubles append transcript without attachment cards or auto-sending',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>({getTracks:()=>[{stop(){}}]})});
  class Recorder{state='inactive';mimeType='audio/webm';ondataavailable:any;onstop:any;start(){this.state='recording';}stop(){if(this.state==='inactive')return;this.state='inactive';this.ondataavailable?.({data:new Blob(['audio fixture'],{type:'audio/webm'})});this.onstop?.();}}
  class Recognition{lang='';continuous=false;interimResults=false;onresult:any;onerror:any;onend:any;start(){setTimeout(()=>this.onresult?.({resultIndex:0,results:[{isFinal:true,0:{transcript:'둥근 건물 만들어줘'}}]}),50);}stop(){this.onend?.();}abort(){}}
  Object.defineProperty(window,'MediaRecorder',{value:Recorder});Object.defineProperty(window,'SpeechRecognition',{value:Recognition});
 });
  let calls=0;await page.route('**/api/model-plan',r=>{calls++;return r.fulfill({status:502,json:{error:'fixture failure'}});});await ready(page);await page.getByLabel('AI 요청').fill('마당이 있는');await page.getByRole('button',{name:'음성 입력',exact:true}).click();await expect(page.getByLabel('AI 요청')).toHaveValue('마당이 있는\n둥근 건물 만들어줘');await page.getByRole('button',{name:'음성 입력 완료',exact:true}).click();await expect(page.locator('.attachment')).toHaveCount(0);await expect(page.getByText('음성 · 텍스트로 전달')).toHaveCount(0);await expect(page.getByRole('button',{name:'보내기',exact:true})).toBeEnabled();expect(calls).toBe(0);
});
