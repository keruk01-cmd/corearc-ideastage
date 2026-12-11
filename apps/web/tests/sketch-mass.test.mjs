import test from 'node:test';
import assert from 'node:assert/strict';
import {compileObject,output} from '../src/mesh-core.mjs';
import {requestedMassHeight,sketchMass} from '../src/sketch-mass.mjs';

const outline=[[.1,.1],[.5,.1],[.5,.3],[.3,.3],[.3,.7],[.1,.7],[.1,.1]];
test('only unambiguous absolute height edits qualify for local execution',()=>{
 assert.equal(requestedMassHeight('매스 높이를 6m로 변경'),6000);
 assert.equal(requestedMassHeight('높이 350cm'),3500);
 for(const text of ['높이를 3m 더 높여줘','높이 3m로 바꾸고 창을 늘려줘','층고를 3m로 변경','높이 10','높이 250m','높이를 6m로 변경할까?']){
  assert.equal(requestedMassHeight(text),undefined);
 }
});
const ink=vertices=>[{points:vertices.map(([x,y])=>({x,y}))}];
test('shuffled and reversed strokes preserve a concave footprint and snap small gaps at drawing aspect',()=>{
 const segments=outline.slice(1).map((end,i)=>[outline[i],end]);
 const strokes=[2,5,4,0,3,1].flatMap((i,index)=>ink(index%2?[...segments[i]].reverse():segments[i]));
 const mesh=recipe=>output([compileObject(recipe)]);
 const single=sketchMass(ink(outline),2),joined=sketchMass(strokes,2);
 assert.deepEqual([...joined.profile].sort(),[...single.profile].sort());
 assert.deepEqual(mesh(joined).objects[0].bounds,mesh(single).objects[0].bounds);
 strokes[0].points[0].x+=.003;
 const snapped=mesh(sketchMass(strokes,2));
 assert.equal(snapped.meshes[0].indices.length/3,20);
 assert.equal(snapped.objects[0].bounds[1][0]-snapped.objects[0].bounds[0][0],20000);
});
test('disjoint or nested cycles, branches, wide gaps and crossing multi-stroke plans stay unresolved',()=>{
 const rect=(x,y,w)=>[[x,y],[x+w,y],[x+w,y+w],[x,y+w],[x,y]];
 const sides=vertices=>vertices.slice(1).flatMap((end,i)=>ink([vertices[i],end]));
 const outer=sides(rect(.1,.1,.8));
 for(const strokes of [
  [...outer,...sides(rect(.3,.3,.2))],
  [...sides(rect(.1,.1,.2)),...sides(rect(.6,.6,.2))],
  [...outer,...ink([[.1,.1],[.5,.5]])],outer.slice(1),
  sides([[.1,.1],[.9,.9],[.9,.1],[.1,.9],[.1,.1]]),
 ])assert.throws(()=>sketchMass(strokes,1));
});
test('freehand L-plan retains its recess, aspect and ground datum through mesh generation',()=>{
 const dense=outline.slice(1).flatMap(([x,y],i)=>Array.from({length:100},(_,j)=>[
  outline[i][0]+(x-outline[i][0])*j/100,outline[i][1]+(y-outline[i][1])*j/100]));
 const recipe=sketchMass(ink([...dense,outline[0]]),2);
 assert.equal(recipe.profile.length,6);
 const area=recipe.profile.reduce((s,[x,z],i,p)=>s+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0)/2;
 assert.ok(Math.abs(area-200)<1e-8);
 const model=output([compileObject(recipe)]);
 assert.equal(model.meshes[0].indices.length/3,20);
 assert.deepEqual(model.objects[0].bounds,[[-10000,-7500,0],[10000,7500,3000]]);
});
test('ambiguous paths remain available for AI interpretation',()=>{
 for(const path of [outline.slice(0,-1),[[0,0],[1,1],[1,0],[0,1],[0,0]],[[0,0],[.2,.2],[.4,.4],[0,0]]]){
  assert.throws(()=>sketchMass(ink(path),1));
 }
 assert.throws(()=>sketchMass([...ink(outline),...ink(outline)],1));
 assert.throws(()=>sketchMass(ink(outline),undefined));
});
