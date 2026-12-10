import {test,expect} from '@playwright/test';
import {authenticatedFixture,ready,createFixture,command} from './helpers';
test.beforeEach(async({context})=>{await authenticatedFixture(context);});
test('Rhino 8 download and OS file sharing use the same prepared file',async({page},testInfo)=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async(data:any)=>{(window as any).shared={name:data.files[0].name,size:data.files[0].size};}});});
 await ready(page);await createFixture(page);await command(page,'내보내기');await expect(page.getByRole('button',{name:/PNG/})).toHaveCount(0);const link=page.getByRole('link',{name:'Rhino 8 파일 저장 · .3dm'});await expect(link).toBeVisible();
 const header=await link.evaluate(async(a:HTMLAnchorElement)=>{const b=await (await fetch(a.href)).arrayBuffer();return new TextDecoder().decode(b.slice(0,32));});expect(header).toContain('3D Geometry File Format       80');
 const download=page.waitForEvent('download');await link.click();const saved=await download;await saved.saveAs(testInfo.outputPath("verified.3dm"));expect(saved.suggestedFilename()).toMatch(/\.3dm$/);
 await page.getByRole('button',{name:'다른 앱으로 공유'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).shared?.name)).toMatch(/\.3dm$/);expect(await page.evaluate(()=>(window as any).shared.size)).toBeGreaterThan(1000);
 await page.screenshot({path:'test-results/rhino-export.png'});
});
test('unsupported sharing keeps file download available',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'canShare',{value:()=>false}));await ready(page);await createFixture(page);await command(page,'내보내기');await expect(page.getByRole('link',{name:'Rhino 8 파일 저장 · .3dm'})).toBeVisible();await expect(page.getByRole('button',{name:'다른 앱으로 공유'})).toBeDisabled();await expect(page.getByText('이 브라우저는 파일 공유를 지원하지 않습니다.',{exact:false})).toBeVisible();
});
