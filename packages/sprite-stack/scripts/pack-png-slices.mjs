/** Package already-authored PNG slices, in the explicit bottom-to-top CLI order. */
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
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
// Validate everything before creating output. Full PNG decode occurs in the browser importer.
for (const filename of inputs) {
 const buffer=await readFile(filename);
 if(buffer.length<24 || !Buffer.from([137,80,78,71,13,10,26,10]).equals(buffer.subarray(0,8)))throw new Error(`${filename}: not a PNG`);
 if(buffer.readUInt32BE(16)!==width || buffer.readUInt32BE(20)!==height)throw new Error(`${filename}: mismatched PNG dimensions`);
}
const output=resolve(destination);await mkdir(output,{recursive:true});
for (let i=0;i<inputs.length;i++) await copyFile(inputs[i],join(output,descriptor.slices[i].src));
await writeFile(join(output,'asset.json'),JSON.stringify(descriptor,null,2)+'\n');
console.log(`Packaged ${inputs.length} slices in ${join(output,'asset.json')}`);
