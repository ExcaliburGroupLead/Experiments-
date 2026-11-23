import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateAsset, loadAsset } from '../src/importer.js';
const valid = () => ({ version:1,width:1,height:1,pivot:[0.5,0.5],footprint:[1,1],spacing:1,orientation:'+y',slices:[{format:'rgba',data:[20,30,40,128]}] });
test('valid RGBA preserves ordered slices and partial alpha',()=>{const data=valid();data.slices.push({format:'rgba',data:[0,0,0,0]}); assert.equal(validateAsset(data),data);assert.equal(data.slices[0].data[3],128);});
for (const [label, modify, match] of [
  ['unknown version', d=>d.version=2,/version/], ['invalid width', d=>d.width=0,/width/], ['invalid height', d=>d.height=1.5,/height/],
  ['oversize',d=>d.width=513,/width/],['bad pivot',d=>d.pivot=[NaN,0],/pivot/],['bad footprint',d=>d.footprint=[0,1],/footprint/],
  ['bad spacing',d=>d.spacing=Infinity,/spacing/],['orientation',d=>d.orientation='-x',/orientation/],['missing slices',d=>delete d.slices,/slices/],
  ['empty slices',d=>d.slices=[],/slices/],['bad slice',d=>d.slices=[null],/slice 0/],['bad format',d=>d.slices[0].format='jpeg',/format/],
  ['wrong dimensions',d=>d.slices[0].data=[0,0,0],/length/],['overflow channel',d=>d.slices[0].data[0]=256,/0–255/],
  ['fractional channel',d=>d.slices[0].data[0]=1.5,/0–255/],['missing PNG',d=>d.slices=[{format:'png',src:''}],/src/],
  ['mixed format',d=>d.slices[0].src='x.png',/combine/],['decoded budget',d=>{d.width=512;d.height=512;d.slices=Array(17).fill({});},/budget/],
]) test(`rejects ${label}`,()=>{const data=valid();modify(data);assert.throws(()=>validateAsset(data),match);});
test('original generated asset fixtures validate',async()=>{
 for(const name of ['vehicle','tower','baseline']) {const data=JSON.parse(await readFile(new URL(`../assets/${name}.json`,import.meta.url),'utf8'));validateAsset(data);if(name==='baseline'){assert.equal(data.slices.length,24);assert.equal(data.width,40);assert.equal(data.height,64);}}
});
test('browser loader validation, cleanup, PNG error paths and URL safety',async()=>{
 const original={document:globalThis.document,ImageData:globalThis.ImageData,fetch:globalThis.fetch,createImageBitmap:globalThis.createImageBitmap};
 const canvases=[];
 globalThis.document={createElement:()=>{const c={width:0,height:0,getContext:()=>({putImageData:image=>{c.pixels=image.data;}})};canvases.push(c);return c;}};
 globalThis.ImageData=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
 const options={baseURL:'https://game.example/assets/manifest.json'};
 try {
   const asset=await loadAsset(valid(),options); assert.equal(asset.slices[0].pixels[3],128);asset.dispose();asset.dispose();assert.equal(asset.slices.length,0);assert.equal(canvases[0].width,0);
   await assert.rejects(loadAsset('https://evil.example/a.json',options),/same-origin/);
   await assert.rejects(loadAsset('javascript:alert(1)',options),/same-origin/);
   const controller=new AbortController();controller.abort();await assert.rejects(loadAsset(valid(),{...options,signal:controller.signal}),/abort/i);
   globalThis.fetch=async()=>new Response('missing',{status:404});await assert.rejects(loadAsset('./missing.json',options),/HTTP 404/);
   globalThis.fetch=async()=>new Response('not JSON');await assert.rejects(loadAsset('./bad.json',options),/failed to read JSON/);
   const png=valid();png.slices=[{format:'png',src:'slice.png'}];
   globalThis.fetch=async()=>new Response('not PNG');await assert.rejects(loadAsset(png,options),/not a PNG/);
   const bytes=new Uint8Array(24);bytes.set([137,80,78,71,13,10,26,10]);const header=new DataView(bytes.buffer);header.setUint32(16,2);header.setUint32(20,1);
   globalThis.fetch=async()=>new Response(bytes);await assert.rejects(loadAsset(png,options),/dimensions/);
   header.setUint32(16,1);globalThis.createImageBitmap=async()=>{throw new Error('decode error');};await assert.rejects(loadAsset(png,options),/corrupt/);
   let closed=0;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){closed++;}});
   const loaded=await loadAsset(png,options);loaded.dispose();assert.equal(closed,1);
   // Earlier decoded resources are released when a later slice fails.
   png.slices.push({format:'png',src:'bad.png'});let n=0;globalThis.fetch=async()=>new Response(n++===0?bytes:'broken');await assert.rejects(loadAsset(png,options),/not a PNG/);assert.equal(closed,2);
 } finally {for(const [key,value]of Object.entries(original)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}
});
test('PNG packaging preserves distinct layer bytes in fresh and overlapping output', async () => {
 const {mkdtemp, writeFile, rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {execFileSync}=await import('node:child_process');
 const {fileURLToPath}=await import('node:url');
 const directory=await mkdtemp(join(tmpdir(),'sprite-png-'));
 try {
   // Complete 1×1 RGBA PNGs: solid red and blue.
   const red=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==','base64');
   const blue=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/5ncLrgAAAABJRU5ErkJggg==','base64');
   const bottom=join(directory,'red.png'), top=join(directory,'blue.png');
   await writeFile(bottom,red);
   await writeFile(top,blue);
   const script=fileURLToPath(new URL('../scripts/pack-png-slices.mjs',import.meta.url));
   const out=join(directory,'output');
   const run=(dest,width,...sources)=>execFileSync(process.execPath,[script,dest,width,'1','1',...sources],{stdio:'pipe'});
   async function checkPacked(expected) {
     const manifest=await readFile(join(out,'asset.json'),'utf8');
     const descriptor=JSON.parse(manifest);
     validateAsset(descriptor);
     const paths=descriptor.slices.map(({src})=>src);
     assert.deepEqual(paths,['slice-000.png','slice-001.png']);
     const packed=paths.map(path=>join(out,path));
     assert.deepEqual(await Promise.all(packed.map(path=>readFile(path))),expected);
     return {paths:packed,manifest};
   }

   run(out,'1',bottom,top);
   const {paths:[first,second],manifest}=await checkPacked([red,blue]);
   const malformed=join(directory,'not.png');
   await writeFile(malformed,'not a PNG');
   assert.throws(()=>run(out,'1',second,malformed),/not a PNG/);
   assert.equal((await checkPacked([red,blue])).manifest,manifest);
   assert.throws(()=>run(join(directory,'bad'),'2',bottom),/mismatched PNG dimensions/);
   await assert.rejects(readFile(join(directory,'bad','asset.json')), {code:'ENOENT'});
   run(out,'1',second,first);
   await checkPacked([blue,red]);
   assert.deepEqual(await Promise.all([readFile(bottom),readFile(top)]),[red,blue]);
 } finally {await rm(directory,{recursive:true,force:true});}
});

test('aborting during the final PNG decode closes every decoded bitmap', async () => {
 const original = { fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap };
 const bytes = new Uint8Array(24);
 bytes.set([137,80,78,71,13,10,26,10]);
 new DataView(bytes.buffer).setUint32(16,1);
 new DataView(bytes.buffer).setUint32(20,1);
 const controller = new AbortController();
 const reason = new Error('scene closed during decode');
 const closes = [0,0];
 let decoded = 0;
 let finish, started;
 const finalDecode = new Promise(resolve => { finish = resolve; });
 const finalStarted = new Promise(resolve => { started = resolve; });
 const png = valid();
 png.slices = ['bottom.png','top.png'].map(src => ({ format:'png', src }));
 try {
   globalThis.fetch = async () => new Response(bytes);
   globalThis.createImageBitmap = async () => {
     const index = decoded++;
     if (index === 1) {
       started();
       await finalDecode;
     }
     return { width:1, height:1, close(){ closes[index]++; } };
   };
   const load = loadAsset(png, { signal:controller.signal });
   const rejected = assert.rejects(load, error => error === reason);
   await Promise.race([finalStarted, rejected.then(() => assert.fail('load ended before the final decode'))]);
   controller.abort(reason);
   finish();
   await rejected;
   assert.deepEqual(closes,[1,1]);
 } finally {
   globalThis.fetch = original.fetch;
   if (original.createImageBitmap === undefined) delete globalThis.createImageBitmap;
   else globalThis.createImageBitmap = original.createImageBitmap;
 }
});
