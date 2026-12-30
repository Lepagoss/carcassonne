const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const base='http://127.0.0.1:18124';
(async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-gameplay-browser-'));
  const child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18124',HOST:'127.0.0.1',ROOM_DIR:dir,AUTH_MODE:'disabled'},stdio:'inherit'});
  let browser;
  try{
    for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
    assert.ok((await fetch(base+'/health')).ok);
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
    const errors=[];
    const page=async(opts={})=>{const p=await (await browser.newContext(opts)).newPage();p.on('pageerror',e=>errors.push(e.message));return p};
    const a=await page({viewport:{width:1366,height:900}}),b=await page({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await a.goto(base+'/');await a.locator('#entryGuest').click();await a.locator('#entryNameForm button[type=submit]').click();
    await a.locator('#goCreate').click();
    await a.locator('#roomTimer').selectOption('30');
    await a.locator('#roomReady').check();await a.locator('#roomChat').check();await a.locator('#roomPenalty').check();
    await a.locator('#createRoomForm button[type=submit]').click();
    await a.locator('#inviteLinks input').first().waitFor();
    assert.equal(await a.locator('#elapsedClock').isVisible(),false);
    const invite=await a.locator('#inviteLinks input').first().inputValue();
    await b.goto(invite);await b.locator('#entryGuest').waitFor();await b.reload();await b.locator('#entryGuest').click();await b.locator('#entryNameForm button[type=submit]').click();await b.locator('#roomPreview').waitFor();
    assert.match(await b.locator('#previewSettings').innerText(),/Штраф за время/);
    await b.locator('#confirmJoin').click();
    await b.locator('#readyPanel').waitFor();
    await a.locator('#readyButton').click();
    await a.getByRole('button',{name:'Отменить готовность'}).waitFor();
    assert.equal(await a.locator('.ghost-slot').count(),0);
    await b.locator('#readyButton').click();
    await a.locator('#elapsedClock').waitFor({timeout:10000});
    await a.locator('.ghost-slot').first().waitFor({timeout:10000});
    assert.equal(await a.locator('#readyPanel').isVisible(),false);
    await a.locator('#chatDetails summary').click();await b.locator('#chatDetails summary').click();
    await a.locator('#chatInput').fill('Привет <b>текст</b>');
    await a.locator('#chatForm button').click();
    await b.locator('#chatMessages').getByText('Привет <b>текст</b>',{exact:false}).waitFor({timeout:12000});
    assert.equal(await b.locator('#chatMessages b').count(),0,'chat renders plain text');
    await a.locator('#btnCenter').click();
    const slot=await a.evaluate(()=>{
      return [...document.querySelectorAll('.ghost-slot')].findIndex(e=>{
        const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return r.width>0&&r.height>0&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&e.contains(document.elementFromPoint(x,y));
      });
    });
    assert.ok(slot>=0);await a.locator('.ghost-slot').nth(slot).click();
    await a.locator('#draftControls').waitFor();
    await b.locator('#chatEmojis').getByRole('button',{name:'👍',exact:true}).click();
    await a.locator('#chatMessages').getByText('👍',{exact:false}).waitFor({timeout:12000});
    assert.equal(await a.locator('#draftControls').isVisible(),true,'chat must not destroy current turn draft');
    await a.locator('#btnConfirmMove').click();
    await b.locator('.ghost-slot').first().waitFor({timeout:12000});
    await b.reload();
    await b.locator('#elapsedClock').waitFor();
    await b.locator('#chatDetails summary').click();
    await b.locator('#chatMessages').getByText('👍',{exact:false}).waitFor({timeout:12000});
    assert.equal(errors.length,0,errors.join('; '));
    console.log('Gameplay browser OK: lobby option preview, two explicit ready confirmations, timer start, literal chat, emojis and draft preservation, turn and reload');
  }finally{if(browser)await browser.close();if(child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
