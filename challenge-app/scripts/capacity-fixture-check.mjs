import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {CapacityFixture} from './capacity-fixture.mjs'
const root=mkdtempSync(join(tmpdir(),'tracker-fixture-check-'))
try{
 const bytes=Buffer.from('{ "synthetic": true }\n')
 const download={suggestedFilename:()=> 'ui-download.json',saveAs:async p=>writeFileSync(p,bytes),failure:async()=>null}
 writeFileSync(join(root,'existing.json'),'do not overwrite')
 const failed=new CapacityFixture(root);await failed.capture(download)
 await assert.rejects(failed.verifyAndPublish(async p=>{assert.deepEqual(readFileSync(p),bytes);throw Error('injected assertion failure')}),/injected/)
 assert.deepEqual(readdirSync(root),['existing.json'])
 const passed=new CapacityFixture(root);await passed.capture(download);const first=await passed.verifyAndPublish(async p=>{assert.deepEqual(readFileSync(p),bytes);return {verified:true}})
 const retry=new CapacityFixture(root);await retry.capture(download);const second=await retry.verifyAndPublish(async()=>({verified:true}))
 assert.notEqual(first.path,second.path);assert.deepEqual(readFileSync(first.path),bytes);assert.deepEqual(readFileSync(second.path),bytes);assert.equal(first.fileBytes,bytes.length);assert.equal(first.sha256,second.sha256)
 assert.equal(readFileSync(join(root,'existing.json'),'utf8'),'do not overwrite');assert.ok(readdirSync(root).every(n=>!n.startsWith('.pending-')))
 console.log('PASS failed verification publishes nothing and removes stage; repeat publication never clobbers; exact bytes/hash/receipt preserved')
}finally{rmSync(root,{recursive:true,force:true})}
