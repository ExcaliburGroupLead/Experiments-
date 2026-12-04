// Private staging and exclusive publication; never reconstruct downloaded JSON.
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,linkSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
export class CapacityFixture {
  constructor(root){this.root=resolve(root)}
  async capture(download){
    if(this.stage)throw Error('A fixture is already staged')
    mkdirSync(this.root,{recursive:true})
    this.stage=mkdtempSync(join(this.root,'.pending-'))
    this.file=join(this.stage,'download.json')
    this.downloadName=download.suggestedFilename()
    await download.saveAs(this.file)
    if(await download.failure())throw Error('Settings download failed')
  }
  async verifyAndPublish(verify){
    if(!this.file)throw Error('No Settings download staged')
    let final
    try{
      const evidence=await verify(this.file)
      const bytes=readFileSync(this.file),sha256=createHash('sha256').update(bytes).digest('hex')
      final=mkdtempSync(join(this.root,'verified-'))
      const name=`tracker-synthetic-150-${sha256.slice(0,12)}.json`
      const receipt={...evidence,downloadName:this.downloadName,file:name,fileBytes:bytes.length,sha256}
      const receiptPath=join(final,'receipt.json'),path=join(final,name)
      writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'})
      // link is atomic and fails if the destination exists; no partial final file.
      linkSync(this.file,path)
      this.close()
      return {...receipt,path,receiptPath}
    }catch(error){if(final)rmSync(final,{recursive:true,force:true});this.close();throw error}
  }
  close(){if(this.stage)rmSync(this.stage,{recursive:true,force:true});this.stage=null;this.file=null}
}
