import {test,expect} from '@playwright/test';
import {OrthographicCamera,PerspectiveCamera,Vector3} from 'three';
import {twoPointCamera} from '../src/two-point.mjs';
import {authenticatedFixture,ready,command,shape,accept,savedCamera,versions} from './helpers';
test.beforeEach(async({context})=>{await authenticatedFixture(context);});
async function cameraState(page:any){await command(page,'모델 마크업');await expect.poll(()=>savedCamera(page)).toBeTruthy();await page.waitForTimeout(800);const c=await savedCamera(page);await command(page,'모델 탐색');return c;}
test('double click frames one object and blank-space double click pans without changing distance',async({page})=>{
 await page.route('**/api/model-plan',r=>r.fulfill({json:{plan:{status:'plan',summary:'fixture',objects:[shape,{...shape,id:'second',position:[40,2,0]}],edits:[]},provenance:{provider:'fake_fixture'}}}));await ready(page);await page.getByLabel('AI 요청').fill('fixture');await page.getByRole('button',{name:'보내기',exact:true}).click();await accept(page);
 for(const mode of ['ISO','투시','2점투시']){
 await command(page,mode);const before=await cameraState(page),half=before.orthoHeight/2;
 const c=mode==='ISO'?new OrthographicCamera(-half*1366/1024,half*1366/1024,half,-half,.01,10000):new PerspectiveCamera(38,1366/1024,.01,10000);c.position.fromArray(before.position);c.up.fromArray(before.up);c.lookAt(new Vector3(...before.target));c.updateMatrixWorld();const view=mode==='2점투시'?twoPointCamera(c,new Vector3(...before.target)):c,p=new Vector3(0,2,0).project(view);
 await page.locator('.viewer canvas').dblclick({position:{x:(p.x+1)*683,y:(1-p.y)*512}});const focused=await cameraState(page);focused.target.forEach((n:number,i:number)=>expect(n).toBeCloseTo([0,2,0][i],3));
 if(mode==='ISO')expect(focused.orthoHeight).toBeLessThan(before.orthoHeight);else expect(new Vector3(...focused.position).distanceTo(new Vector3(...focused.target))).toBeLessThan(new Vector3(...before.position).distanceTo(new Vector3(...before.target)));
 await page.locator('.viewer canvas').dblclick({position:{x:1300,y:100}});const moved=await cameraState(page);expect(new Vector3(...moved.target).distanceTo(new Vector3(...focused.target))).toBeGreaterThan(.1);expect(new Vector3(...moved.position).sub(new Vector3(...focused.position)).distanceTo(new Vector3(...moved.target).sub(new Vector3(...focused.target)))).toBeLessThan(.001);
 }
});
test('selected object does not block global reduction; accepted version preserves the original 30',async({page})=>{
 const objects=Array.from({length:30},(_,i)=>({...shape,id:'p'+String(i+1).padStart(2,'0'),position:[0,2+i*5,0]}));let request:any;
 await page.route('**/api/model-plan',r=>{request=r.request().postDataJSON();return r.fulfill({json:{plan:{status:'plan',summary:'fixture',objects:request.current.length?[]:objects,edits:request.current.length?objects.slice(10).map(o=>({target:o.id,operation:'delete',value:0,object:null})):[]},provenance:{provider:'fake_fixture'}}});});
 await ready(page);await page.getByLabel('AI 요청').fill('30개');await page.getByRole('button',{name:'보내기',exact:true}).click();await accept(page);await page.locator('.viewer canvas').click({position:{x:683,y:512}});await page.getByLabel('AI 요청').fill('10개로 줄여줘');await page.getByRole('button',{name:'보내기',exact:true}).click();await expect(page.getByRole('button',{name:'적용',exact:true})).toBeEnabled();expect(request.target).toBe('all');expect(request.selectedHint).not.toBe('all');await accept(page);const all=await versions(page);expect(all.find(v=>!v.parent).objects).toHaveLength(30);expect(all.find(v=>v.parent).objects).toHaveLength(10);
});
