import {test,expect} from '@playwright/test';
import {authenticatedFixture,accept,versions} from './helpers';

test('draw a recessed plan, save locally and revise with original sketch and project feedback',async({page,context})=>{
 await authenticatedFixture(context);
 const inputs:any[]=[];
 await page.route('**/api/model-plan',async route=>{
  const input=route.request().postDataJSON();inputs.push(input);
  await route.fulfill({json:{plan:{status:'plan',summary:'fixture',questions:[],objects:[],edits:[{target:'sketch-mass',operation:'height',value:6000,object:null}]},provenance:{provider:'fake_fixture'}}});
 });
 await page.goto('/');
 await page.getByRole('button',{name:'스케치 그리기'}).click();
 const rect=(await page.getByLabel('모델 마크업 캔버스').boundingBox())!;
 const paths=[[[.1,.1],[.7,.1],[.7,.35]],[[.1,.1],[.1,.8],[.4,.8]],[[.7,.35],[.4,.35],[.4,.8]]];
 for(const path of paths){
  for(const [i,[x,y]] of path.entries()){
   await page.mouse.move(rect.x+x*rect.width,rect.y+y*rect.height,{steps:i?10:1});
   if(!i)await page.mouse.down();
  }
  await page.mouse.up();
 }
 const start=Date.now();
 await page.getByRole('button',{name:/평면 매스 바로/}).click();
 await accept(page);
 console.log('Sketch button to visible viewer and ready composer (ms)',Date.now()-start);
 expect(inputs).toHaveLength(0);
 const [initial]=await versions(page);
 expect(initial.source).toBe('sketch-mass');
 expect(initial.intent.strokes).toHaveLength(3);
 expect(initial.meshes[0].recipe.profile).toHaveLength(6);
 const menu=page.getByRole('button',{name:'메뉴',exact:true});
 await menu.click();await page.getByRole('button',{name:'새 프로젝트'}).click();
 await page.getByLabel('이름',{exact:true}).fill('학교');
 await page.getByLabel('프로젝트 설계 기준').fill('운동장 쪽 열린 공간 유지');
 await page.getByRole('button',{name:'저장',exact:true}).click();
 const source=(await page.getByRole('button',{name:'스케치 평면 매스',exact:true}).boundingBox())!;
 const dest=(await page.getByRole('heading',{name:'학교'}).boundingBox())!;
 await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
 await page.mouse.down();await page.waitForTimeout(450);
 await page.mouse.move(dest.x+dest.width/2,dest.y+dest.height/2,{steps:8});await page.mouse.up();
 await page.reload();await accept(page);
 await page.getByLabel('AI 요청').fill('높이를 6m로 변경');
 await page.getByRole('button',{name:'보내기',exact:true}).click();
 await expect.poll(async()=>(await versions(page)).length).toBe(2);
 const elevated=(await versions(page)).find(v=>v.parent===initial.id);
 expect(elevated.source).toBe('sketch-mass-edit');
 expect(elevated.meshes[0].recipe.profile).toEqual(initial.meshes[0].recipe.profile);
 expect(elevated.meshes[0].recipe.size[1]).toBe(6);
 expect(inputs).toHaveLength(0);
 await accept(page);await page.getByLabel('AI 요청').fill('북쪽 외벽에 차양 추가');
 await page.getByRole('button',{name:'보내기',exact:true}).click();
 await expect.poll(()=>inputs.length).toBe(1);
 await expect.poll(async()=>(await versions(page)).length).toBe(3);
 expect(inputs[0].projectGuidance).toBe('운동장 쪽 열린 공간 유지');
 expect(inputs[0].sketchViews[0].planOutline).toHaveLength(6);
 expect(inputs[0].current[0].recipe.profile).toEqual(initial.meshes[0].recipe.profile);
 await menu.click();await page.getByLabel('학교 이름 변경').click();
 await page.getByRole('button',{name:'이번 수정 지시 추가'}).click();
 await expect(page.getByLabel('프로젝트 설계 기준')).toHaveValue('운동장 쪽 열린 공간 유지\n북쪽 외벽에 차양 추가');
 await page.getByRole('button',{name:'저장',exact:true}).click();
 await page.getByRole('button',{name:'새 채팅',exact:true}).click();
 await page.getByLabel('AI 요청').fill('다른 건물');await page.getByRole('button',{name:'보내기',exact:true}).click();
 await expect.poll(()=>inputs.length).toBe(2);
 expect(inputs[1]).not.toHaveProperty('projectGuidance');
});
