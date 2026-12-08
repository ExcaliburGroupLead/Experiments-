import test from 'node:test';
import assert from 'node:assert/strict';
import {SpriteStackRenderer} from '../src/renderer.js';
import {radians, normalizeAngle, validateCamera, projectPoint, transformPoint, depthAt, compareLayers} from '../src/math.js';
const near=(actual,expected)=>actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-9,`${actual} != ${expected}`));
function fixture() {
  const draws=[], transforms=[]; let saves=0,restores=0;
  const ctx={save(){saves++},restore(){restores++},setTransform(...v){transforms.push(v)},clearRect(){},fillRect(){},translate(){},beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},lineTo(){},drawImage(...v){draws.push(v)}};
  const canvas={width:640,height:480,getContext:()=>ctx};
  return {canvas,ctx,draws,transforms,balance:()=>saves-restores};
}
const asset=()=>({width:12,height:20,pivot:[6,10],footprint:[12,20],spacing:1,slices:[{name:'bottom'},{name:'middle'},{name:'top'}]});
test('normalizes angles and converts degrees',()=>{assert.equal(normalizeAngle(-90),270);assert.equal(normalizeAngle(720),0);assert.equal(radians(180),Math.PI)});
test('projection obeys origin, azimuth, elevation and zoom',()=>{
  near(projectPoint(0,0,0,{origin:[80,90]}),[80,90]);
  near(projectPoint(1,2,3,{azimuth:90,elevation:30,zoom:2}),[-4,1-3*Math.sqrt(3)]);
  near(projectPoint(4,8,2,{azimuth:360,elevation:45}),projectPoint(4,8,2,{azimuth:0,elevation:45}));
});
test('camera accepts documented bounds and rejects invalid controls',()=>{
  assert.equal(validateCamera({elevation:1}).elevation,1);assert.equal(validateCamera({elevation:89}).elevation,89);
  for(const camera of [{elevation:0},{elevation:90},{elevation:NaN},{azimuth:Infinity},{zoom:0},{zoom:-1},{origin:[1]},{origin:[1,2,3]},{origin:[NaN,0]}]) assert.throws(()=>validateCamera(camera));
});
test('pivot is fixed under all rotations and scales',()=>{
  const a=asset();for(const rotation of [0,35,90,180,270,359,360,-90])for(const scale of [.25,1,5]) near(transformPoint(6,10,0,{asset:a,x:12,y:2,z:3,rotation,scale}),[12,2,3]);
  near(transformPoint(7,10,2,{asset:a,x:12,y:2,z:3,rotation:90,scale:2}),[12,4,7]);
});
test('depth and stable layer ordering',()=>{
  assert.ok(depthAt(0,1,1)>depthAt(0,0,0));
  assert.ok(depthAt(1,0,0,{azimuth:90})>depthAt(0,0,0));
  const layers=[{depth:3,order:1},{depth:1,order:2},{depth:1,order:0}];layers.sort(compareLayers);assert.deepEqual(layers.map(l=>l.order),[0,2,1]);
});
test('default keeps alpha semantics: exactly one draw per slice, bottom to top',()=>{
  const f=fixture(), r=new SpriteStackRenderer(f.canvas,{shadows:false});const a=asset();
  const result=r.render([{asset:a}],{});assert.equal(result.slices,3);assert.equal(result.drawCalls,3);assert.deepEqual(f.draws.map(d=>d[0].name),['bottom','middle','top']);assert.equal(f.balance(),0);
});
test('opaque gap bridging is explicit and capped',()=>{
  const f=fixture(),r=new SpriteStackRenderer(f.canvas,{bridgeSlices:true,shadows:false});const a=asset();a.spacing=1000;
  r.render([{asset:a}],{zoom:10});assert.equal(r.stats.drawCalls,131);assert.equal(r.commands[0].bridge,0);assert.equal(r.commands[1].bridge,64);
});
test('independent transforms, angles, pixel options and command pooling',()=>{
  const f=fixture(),r=new SpriteStackRenderer(f.canvas,{grid:true,pixelated:true});const a=asset();
  r.render([{asset:a,x:10,rotation:90,scale:2},{asset:a,y:50,rotation:180}],{zoom:2,origin:[320,240]});
  assert.equal(r.stats.instances,2);assert.equal(r.stats.slices,6);assert.equal(f.ctx.imageSmoothingEnabled,false);
  const pooled=r.pool[0];r.options.pixelated=false;r.render([{asset:a}],{});assert.equal(r.pool[0],pooled);assert.equal(r.pool.length,3);assert.equal(f.ctx.imageSmoothingEnabled,true);assert.equal(f.balance(),0);
});
test('empty scene releases all source image references and remains usable',()=>{
  const f=fixture(),r=new SpriteStackRenderer(f.canvas);r.render([{asset:asset()}]);r.render([]);assert.equal(r.commands.length,0);assert.equal(r.pool.length,0);assert.equal(r.stats.drawCalls,0);r.render([{asset:asset()}]);assert.equal(r.stats.slices,3);
});
test('invalid canvas, transforms and unloaded assets fail clearly',()=>{
  assert.throws(()=>new SpriteStackRenderer({}),/canvas/);assert.throws(()=>new SpriteStackRenderer({getContext:()=>null}),/unavailable/);
  const r=new SpriteStackRenderer(fixture().canvas);for(const bad of [{},{asset:asset(),scale:0},{asset:asset(),rotation:NaN},{asset:asset(),x:Infinity},{asset:{...asset(),spacing:0}}])assert.throws(()=>r.render([bad]),/Invalid instance/);
});
test('draw errors restore host context; dispose is idempotent and terminal',()=>{
  const f=fixture(),r=new SpriteStackRenderer(f.canvas,{shadows:false});f.ctx.drawImage=()=>{throw new Error('decode failure')};assert.throws(()=>r.render([{asset:asset()}]),/decode failure/);assert.equal(f.balance(),0);
  r.dispose();r.dispose();assert.equal(r.pool.length,0);assert.equal(r.canvas,null);assert.throws(()=>r.render([]),/disposed/);
});
