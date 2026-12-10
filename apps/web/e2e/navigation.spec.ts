import {test,expect} from '@playwright/test';
import {Vector3} from 'three';
import {authenticatedFixture,ready,createFixture,command,savedCamera,accept} from './helpers';
test.beforeEach(async({context})=>{await authenticatedFixture(context);});
async function snap(page:any){await command(page,'모델 마크업');await page.waitForTimeout(800);const c=await savedCamera(page);await command(page,'모델 탐색');return c;}
const distance=(c:any)=>new Vector3(...c.position).distanceTo(new Vector3(...c.target));
async function drag(page:any,button:'left'|'right'|'middle',keys:string[]=[]){for(const k of keys)await page.keyboard.down(k);await page.mouse.move(700,420);await page.mouse.down({button});await page.mouse.move(770,490,{steps:8});await page.mouse.up({button});for(const k of keys)await page.keyboard.up(k);}
test('Rhino mouse gestures select, orbit, pan and zoom without accidental left-drag rotation',async({page})=>{
 await ready(page);await createFixture(page);await command(page,'투시');let before=await snap(page);await drag(page,'left');let after=await snap(page);expect(after.position).toEqual(before.position);expect(new Vector3(...after.target).distanceTo(new Vector3(...before.target))).toBeLessThan(1e-8);
 await drag(page,'right');after=await snap(page);expect(after.position).not.toEqual(before.position);expect(new Vector3(...after.target).distanceTo(new Vector3(...before.target))).toBeLessThan(1e-8);expect(distance(after)).toBeCloseTo(distance(before),4);
 before=after;await drag(page,'right',['Shift']);after=await snap(page);expect(after.target).not.toEqual(before.target);expect(distance(after)).toBeCloseTo(distance(before),4);
 before=after;await drag(page,'right',['Control']);after=await snap(page);expect(distance(after)).not.toBeCloseTo(distance(before),2);
 before=after;await drag(page,'middle');after=await snap(page);expect(after.target).not.toEqual(before.target);expect(distance(after)).toBeCloseTo(distance(before),4);
 before=after;await page.mouse.move(700,400);await page.mouse.wheel(0,-180);after=await snap(page);expect(distance(after)).toBeLessThan(distance(before));
 await command(page,'ISO');before=await snap(page);await drag(page,'right');after=await snap(page);expect(new Vector3(...after.target).distanceTo(new Vector3(...before.target))).toBeLessThan(1e-8);expect(after.position).not.toEqual(before.position);expect(distance(after)).toBeCloseTo(distance(before),4);
 before=after;await drag(page,'right',['Control','Shift']);after=await snap(page);expect(after.position).not.toEqual(before.position);expect(new Vector3(...after.target).distanceTo(new Vector3(...before.target))).toBeLessThan(1e-8);
});
test('large sketch thumbnail replaces label and corner X removes the attachment',async({page})=>{
 await ready(page);await createFixture(page);await page.getByRole('button',{name:'스케치 그리기',exact:true}).click();const b=(await page.getByLabel('모델 마크업 캔버스').boundingBox())!;await page.mouse.move(b.width*.4,b.height*.4);await page.mouse.down();await page.mouse.move(b.width*.6,b.height*.5,{steps:5});await page.mouse.up();await page.getByRole('button',{name:'요청에 추가',exact:true}).click();const thumb=page.getByAltText('스케치 미리보기');await expect(thumb).toBeVisible();expect((await thumb.boundingBox())!.width).toBeGreaterThan(170);await expect(page.getByText('눌러서 계속 그리기')).toHaveCount(0);await expect(page.getByRole('button',{name:'스케치 1',exact:true})).toHaveCount(0);await page.screenshot({path:'test-results/sketch-card.png'});await page.getByRole('button',{name:'스케치 첨부 삭제'}).click();await expect(thumb).toHaveCount(0);await expect.poll(()=>savedCamera(page)).toBeUndefined();await page.reload();await expect(page.getByLabel('AI 요청')).toBeEnabled();await expect(thumb).toHaveCount(0);
});
test('stacked polygon surfaces render cleanly with default edge overlays removed',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|GL_INVALID/.test(m.text()))errors.push(m.text());});
 const objects=Array.from({length:30},(_,i)=>({id:'p'+i,name:'test polygon '+i,kind:'extrude',size:[10,.7,10],position:[0,i*.7,0],rotation:[0,i*7,0],profile:[[0,0],[8,0],[10,3],[7,7],[2,9],[-1,5]],sections:[]}));
 await page.route('**/api/model-plan',r=>r.fulfill({json:{plan:{status:'plan',summary:'fixture',objects,edits:[]},provenance:{provider:'fake_fixture'}}}));await ready(page);await page.getByLabel('AI 요청').fill('테스트 다각형 30개');await page.getByRole('button',{name:'보내기',exact:true}).click();await accept(page);await command(page,'투시');await page.screenshot({path:'test-results/polygon-surfaces.png'});await drag(page,'right');await page.screenshot({path:'test-results/polygon-surfaces-rotated.png'});expect(errors).toEqual([]);
});
