/** Package already-authored PNG slices, in the explicit bottom-to-top CLI order. */
import { readFile, mkdir, writeFile, copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { validateAsset } from '../src/importer.js';
const [destination, widthArg, heightArg, spacingArg, ...inputs] = process.argv.slice(2);
if (!destination || !inputs.length) {
 console.error('Usage: node scripts/pack-png-slices.mjs OUT_DIR WIDTH HEIGHT SPACING bottom.png ... top.png');
 process.exit(1);
}
const width=Number(widthArg),height=Number(heightArg),spacing=Number(spacingArg);
const descriptor={version:1,name:'Imported PNG stack',width,height,pivot:[width/2,height/2],footprint:[width,height],spacing,orientation:'+y',slices:inputs.map((_,i)=>({format:'png',src:`slice-${String(i).padStart(3,'0')}.png`}))};
validateAsset(descriptor);
// Validate and stage one input at a time before touching the output. In-place
// reordering can otherwise overwrite a source that has not yet been copied.
const staging=await mkdtemp(join(tmpdir(),'sprite-stack-pack-'));
const output=resolve(destination);
try {
 for (const [i, filename] of inputs.entries()) {
  const buffer=await readFile(filename);
  // Full PNG decode occurs in the browser importer.
  if(buffer.length<24 || !Buffer.from([137,80,78,71,13,10,26,10]).equals(buffer.subarray(0,8)))throw new Error(`${filename}: not a PNG`);
  if(buffer.readUInt32BE(16)!==width || buffer.readUInt32BE(20)!==height)throw new Error(`${filename}: mismatched PNG dimensions`);
  await writeFile(join(staging,descriptor.slices[i].src),buffer);
 }
 await mkdir(output,{recursive:true});
 for (const {src} of descriptor.slices) await copyFile(join(staging,src),join(output,src));
 await writeFile(join(output,'asset.json'),JSON.stringify(descriptor,null,2)+'\n');
} finally {
 await rm(staging,{recursive:true,force:true});
}
console.log(`Packaged ${inputs.length} slices in ${join(output,'asset.json')}`);
