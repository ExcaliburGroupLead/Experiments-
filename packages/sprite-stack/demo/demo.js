import {SpriteStackRenderer} from '../src/renderer.js';
import {loadAsset} from '../src/importer.js';
import {advanceRotation} from './rotation.js';
import {createFileImport,takeSelectedFile} from './file-import.js';
const $=id=>document.getElementById(id),canvas=$('scene');
const renderer=new SpriteStackRenderer(canvas,{grid:true,bridgeSlices:true,background:'#182620'});
const assets=[];
try { for (const n of ['vehicle','tower','baseline']) assets.push(await loadAsset(`../assets/${n}.json`)); }
catch(error){assets.forEach(a=>a.dispose());renderer.dispose();$('status').textContent=`Asset loading failed: ${error.message}. Run npm run assets, then reload.`;throw error;}
const originalSpacing=assets.map(a=>a.spacing);
assets.forEach((a,i)=>$('asset').add(new Option(a.name||`Asset ${i+1}`,i)));
let frame=0,last=performance.now(),disposed=false;
const camera={azimuth:35,elevation:35,zoom:2.5,origin:[500,390]};
function instancesFor(count=9){return Array.from({length:count},(_,i)=>({id:`unit-${i}`,asset:assets[i%2],x:(i%Math.ceil(Math.sqrt(count))-(Math.ceil(Math.sqrt(count))-1)/2)*82,y:(Math.floor(i/Math.ceil(Math.sqrt(count)))-(Math.ceil(count/Math.ceil(Math.sqrt(count)))-1)/2)*82,z:0,rotation:i*41,scale:1}));}
let formation=instancesFor();
function render(now){if(disposed)return;const dt=Math.min(.05,(now-last)/1000);last=now;if($('spin').checked)$('rotation').value=advanceRotation(+$('rotation').value,dt);
for(const key of ['rotation','elevation','zoom','spacing'])$(key+'-value').textContent=$(key).value+(key==='rotation'||key==='elevation'?'°':'');
camera.azimuth=+$('rotation').value;camera.elevation=+$('elevation').value;camera.zoom=+$('zoom').value;
assets.forEach((a,i)=>a.spacing=originalSpacing[i]*+$('spacing').value);
renderer.options.pixelated=$('pixel').checked;renderer.options.shadows=$('shadow').checked;
const instances=$('mode').value==='inspect'?[{asset:assets[+$('asset').value],scale:1.6}]:formation;
renderer.options.bridgeSlices=$('mode').value!=='inspect'||+$('asset').value<3;
renderer.render(instances,camera);$('count').textContent=`${instances.length} INSTANCES`;
frame=requestAnimationFrame(render);}
const importFile=createFileImport({
  isDisposed:()=>disposed,
  loadAsset,
  attach(asset,_file,{activate,label}){
    assets.push(asset);
    originalSpacing.push(asset.spacing);
    $('asset').add(new Option(label,assets.length-1));
    if(!activate)return;
    $('asset').value=assets.length-1;
    $('mode').value='inspect';
    $('status').textContent=`Imported ${label}`;
  },
  reportError(error){$('status').textContent=`Import error: ${error.message}`}
});
$('import').onchange=()=>importFile(takeSelectedFile($('import')));
$('asset').onchange=$('mode').onchange=importFile.keepPreview;
$('status').textContent='Ready · original assets loaded';
window.spriteLab={renderer,assets,camera,instancesFor,stop(){cancelAnimationFrame(frame)},start(){if(disposed)throw Error('Demo disposed');cancelAnimationFrame(frame);last=performance.now();frame=requestAnimationFrame(render)},dispose(){if(disposed)return;disposed=true;$('import').disabled=true;$('import').onchange=null;cancelAnimationFrame(frame);renderer.dispose();assets.forEach(a=>a.dispose())}};
window.addEventListener('pagehide',event=>{if(event.persisted)window.spriteLab.stop();else window.spriteLab.dispose()});window.addEventListener('pageshow',event=>{if(event.persisted)window.spriteLab.start()});frame=requestAnimationFrame(render);
$('import').disabled=false;
