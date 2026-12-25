// PW_MODULE may point to an existing Playwright install outside the checkout.
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
const artifact = fs.readFileSync(process.argv[2], 'utf8');
const captures=process.env.CAPTURE_DIR;
(async()=>{
  const server=http.createServer((req,res)=>{
    if(req.url!=='/'){res.writeHead(404);res.end();return}
    res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(artifact);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  try{
    for(const width of [390,320]){
      const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
      const page=await context.newPage(),errors=[],external=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))external.push(r.url())});
      await context.addInitScript(()=>{
        window.micCalls=0;
        if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{window.micCalls++;throw Error('Unexpected microphone request')};
      });
      await page.goto(url);await page.evaluate(()=>document.fonts.ready);
      const btn=(name)=>page.getByRole('button',{name,exact:true});
      const act=(name)=>page.locator('[data-act="'+name+'"]');
      const text=(label,value)=>page.getByLabel(label,{exact:true}).fill(value);
      const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const shot=async(file)=>{
        await fits();
        if(width===390&&captures){fs.mkdirSync(captures,{recursive:true});await page.screenshot({path:path.join(captures,file+'.png')})}
      };
      await btn('Goals').click();await btn('Add a challenge').click();
      await shot('Summit-Library');
      assert.equal(await page.locator('.row').count(),14);
      for(const [category,count] of Object.entries({Fitness:4,Wellbeing:3,Lifestyle:1,Learning:3,Finance:1,Originals:2})){
        await btn(category).click();assert.equal(await page.locator('.row').count(),count);
        assert.equal(await btn(category).getAttribute('aria-pressed'),'true');
      }
      await btn('All').click();
      for(let i=0;i<14;i++){
        await act('detail-'+i).first().click();assert.ok(await page.getByText('What counts as success',{exact:true}).isVisible());await fits();
        if(i===0)await shot('Summit-Template');
        await btn('Start standard').click();assert.equal(await page.locator('input').count(),0);await btn('Cancel').click();await btn('Library').click();
      }
      await act('detail-12').click();assert.equal(await page.locator('.detail li').count(),6);await btn('Customize ruleset').click();
      await text('Duration in days','20');await btn('Preview challenge').click();assert.match(await page.locator('main').innerText(),/20 days/);
      await btn('Cancel').click();await btn('Start standard').click();assert.match(await page.locator('main').innerText(),/75 days/);
      await btn('Confirm standard plan').click();await btn('Back to library').click();
      await act('compose').focus();await page.keyboard.press('Enter');await shot('Summit-Describe');
      assert.ok(await act('generate').isDisabled());
      await text('Describe your challenge','For 10 days I plan to walk 20 minutes daily.');
      await act('generate').click();assert.equal(await page.getByLabel('Duration in days').inputValue(),'10');
      assert.equal(await page.getByLabel('Required task 1').inputValue(),'walk');await btn('Cancel').click();
      const description=page.getByLabel('Describe your challenge')
      const startMic=btn('Start simulated dictation')
      const stopMic=btn('Stop simulated dictation')
      await description.fill('My typed idea.')
      await startMic.focus()
      await page.keyboard.press('Enter')
      await page.waitForFunction(()=>document.querySelector('#words').value.endsWith('4 weeks'))
      await stopMic.click()
      const stopped=await description.inputValue()
      assert.ok(stopped.startsWith('My typed idea. For 4 weeks'))
      await page.waitForTimeout(350)
      assert.equal(await description.inputValue(),stopped)
      await description.fill('')
      await startMic.click()
      await page.waitForFunction(()=>document.querySelector('#words').value.includes('15 minutes'))
      assert.ok(await act('generate').isDisabled())
      await shot('Summit-Inline-Voice')
      await description.fill('For 2 weeks I want to read 5 pages daily.')
      await page.waitForTimeout(400)
      assert.equal(await description.inputValue(),'For 2 weeks I want to read 5 pages daily.')
      await act('generate').click()
      assert.equal(await page.getByLabel('Duration in days').inputValue(),'14');assert.equal(await page.getByLabel('Target per check-in').inputValue(),'5 pages');
      assert.equal(await page.getByLabel('How often?').inputValue(),'daily');await btn('Cancel').click();
      await startMic.click()
      await btn('Library').click()
      await act('compose').click()
      await page.waitForTimeout(350)
      assert.equal(await description.inputValue(),'')
      await startMic.click()
      await startMic.waitFor()
      assert.ok((await description.inputValue()).endsWith('Keep mornings free.'))
      await act('generate').click()
      await shot('Summit-Draft')
      await page.getByText('Attach an optional goal',{exact:true}).click();await text('Personal goal (optional)','Make a postcard for a friend');
      await btn('Preview challenge').click();await shot('Summit-Preview');await btn('Edit draft').click();
      assert.equal(await page.getByLabel('Personal goal (optional)').inputValue(),'Make a postcard for a friend');await btn('Preview challenge').click();await btn('Confirm custom draft').click();
      assert.equal(await page.evaluate(()=>window.micCalls),0);
      await page.reload();assert.ok(await page.getByRole('heading',{name:'Challenge library'}).isVisible());
      await act('compose').click();await btn('Build manually').click();await btn('Preview challenge').click();assert.ok(await page.locator('#f-name').evaluate(e=>!e.validity.valid));
      await text('Challenge name','Hand-built');await text('Duration in days','21');await text('Required task 1','Draw a scene');await text('Target per check-in','1 drawing');
      await text('How often?','Every Thursday');await btn('+ Add a task').click();
      assert.ok(await page.getByLabel('Required task 2').evaluate(e=>e===document.activeElement));await btn('Remove task 2').click();
      await text('Rest or days off','Other days off');await text('What happens after a miss?','Keep going');await text('What counts as success?','Three drawings');
      await btn('Preview challenge').click();assert.match(await page.locator('main').innerText(),/Every Thursday/);await fits();
      await btn('Confirm custom draft').focus();await page.keyboard.press('Enter');assert.ok(await page.getByRole('heading',{name:'Plan confirmed'}).isVisible());
      assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
      console.log(width+'px passed: Goals entry, six filters, fourteen standard details, separate 75 Hard custom copy, typed and simulated transcript, manual edits, confirmation, reload, keyboard and bounds.');
      await context.close();
    }
    console.log('Chromium '+browser.version());
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
