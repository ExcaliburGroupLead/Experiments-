// Original deterministic assets. No third-party artwork. Run: node scripts/generate-assets.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const directory = fileURLToPath(new URL('../assets/', import.meta.url));
await mkdir(directory, { recursive: true });
function stack(name, width, height, layers, spacing, paint) {
  return { version: 1, name, license: 'CC0-1.0', width, height, pivot: [width / 2, height / 2], footprint: [width, height], spacing, orientation: '+y', slices: Array.from({ length: layers }, (_, z) => {
    const data = Array(width * height * 4).fill(0);
    const rect = (x, y, w, h, color) => { const channels = color.match(/\w\w/g).map(v => parseInt(v, 16)); if (channels.length === 3) channels.push(255); for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { if (xx < 0 || yy < 0 || xx >= width || yy >= height) throw new Error('Painting outside asset'); data.splice((yy * width + xx) * 4, 4, ...channels); } };
    paint(z, rect); return { format: 'rgba', data };
  }) };
}
const vehicle = stack('Amber survey rover', 18, 28, 14, 1, (z,r) => {
  if (z < 4) { r(3,3,12,22,'243344'); r(0,4,3,7,'101924');r(15,4,3,7,'101924');r(0,18,3,7,'101924');r(15,18,3,7,'101924'); }
  else if (z < 8) {r(2,2,14,24,z===7?'efb844':'b7792e');r(3,24,3,2,'ffe3a1');r(12,24,3,2,'ffe3a1');}
  else if (z < 12) {r(4,8,10,12,'247d8c');r(5,17,8,2,'80d4de');}
  else {r(4,8,10,12,'edb74f');r(6,10,6,8,'bc8030');}
});
const tower = stack('Jade signal tower', 18, 18, 26, 1, (z,r) => {
  if (z < 3) {r(1,1,16,16,z===2?'839693':'506965');}
  else if(z < 18) {r(5,5,8,8,z%4===0?'8aa6a0':'627d78');r(5,5,2,8,'92a9a2');}
  else if(z < 21) {r(2,2,14,14,z===20?'e2bc61':'997b40');}
  else if(z < 25) {r(6,6,6,6,'5bdcc9');r(7,7,4,4,'b6fff0');}
  else r(5,5,8,8,'e2bc61');
});
// Exact geometry/colors of handoff's 40×64, 24-layer procedural vehicle.
const baseline = stack('Original handoff vehicle fixture',40,64,24,1.8,(z,r)=>{
if(z<5){r(7,8,26,48,'202b36');r(4,12,5,13,'0b1018');r(31,12,5,13,'0b1018');r(4,39,5,13,'0b1018');r(31,39,5,13,'0b1018');}
else if(z<11){r(8,8,24,48,z===10?'c64d3c':'9e382f');r(10,9,20,3,'ed9b7b');r(10,52,20,3,'62251f');}
else if(z<19){r(10,19,20,27,z>16?'b84737':'34758a');r(12,21,16,9,'1e465e');r(12,34,16,10,'1e465e');}
else if(z<22)r(12,22,16,21,'bd4b39');
});
for (const [name, asset] of Object.entries({vehicle,tower,baseline})) await writeFile(`${directory}/${name}.json`,JSON.stringify(asset)+'\n');
console.log('Generated vehicle.json, tower.json and baseline.json');
