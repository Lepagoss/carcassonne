const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const base='http://127.0.0.1:18082';
(async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-product-browser-'));
  const outbox=path.join(dir,'outbox.json'),key='synthetic-browser-admin-key-0123456789-abcdefghijk';
  const child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18082',HOST:'127.0.0.1',ROOM_DIR:dir,NODE_ENV:'test',AUTH_MODE:'test',AUTH_TEST_OUTBOX:outbox,
    AUTH_PUBLIC_ORIGIN:base,AUTH_ADMIN_EMAILS:'admin@example.invalid',AUTH_ADMIN_KEY:key},stdio:'inherit'});
  let browser;
  try{
    for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
    assert.ok((await fetch(base+'/health')).ok);
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
    const errors=[];
    const page=async(opts={})=>{const p=await (await browser.newContext(opts)).newPage();p.on('pageerror',e=>errors.push(e.message));return p;};
    const guest=await page({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await guest.goto(base+'/');
    await guest.locator('[data-tab="settings"]').click();
    await guest.locator('#settingName').fill('Гостевой игрок');
    await guest.locator('#settingTimer').selectOption('120');
    await guest.locator('#settingCounts').check();
    await guest.locator('#settingsForm button[type=submit]').click();
    await guest.locator('[data-tab="play"]').click();
    await guest.getByRole('link',{name:'Создать комнату',exact:true}).click();
    assert.equal(await guest.locator('#timerSelect').inputValue(),'120');
    assert.equal(await guest.locator('#showTileCounts').isChecked(),true);
    assert.equal(await guest.locator('#setupPlayers input[type=text]').first().inputValue(),'Гостевой игрок');
    await guest.locator('#btnStartGame').click();
    await guest.locator('#inviteLinks input').first().waitFor();
    await guest.locator('#menuLink').click();
    await guest.locator('[data-tab="rooms"]').click();
    await guest.getByRole('link',{name:'Вернуться',exact:true}).waitFor();
    await guest.getByRole('link',{name:'Вернуться',exact:true}).click();
    await guest.locator('#elapsedClock').waitFor();
    const admin=await page({viewport:{width:1280,height:900}}),player=await page({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    async function signIn(p,email){
      await p.goto(base+'/');
      await p.locator('[data-tab="profile"]').click();
      await p.locator('#email').waitFor({timeout:8000});
      await p.locator('#email').fill(email);
      await p.locator('#loginForm button').click();
      await p.waitForFunction(()=>document.querySelector('#authStatus')?.textContent.includes('отправлено'),{},{timeout:8000});
      const mail=JSON.parse(await fs.readFile(outbox,'utf8'));assert.equal(mail.email,email);
      await p.goto(mail.link);
      await p.locator('#verify').waitFor({timeout:8000});
      await p.locator('#verify').click();
      await p.locator('#accountPanel').waitFor({timeout:8000});
      assert.match(await p.locator('#accountStats').innerText(),/1000/);
    }
    await signIn(admin,'admin@example.invalid');await signIn(player,'player@example.invalid');
    assert.equal(await player.locator('#adminNav').isVisible(),false);
    await admin.locator('#adminNav').click();
    await admin.locator('#adminKey').fill(key);
    await admin.locator('#adminForm button').click();
    await admin.waitForFunction(()=>document.querySelectorAll('#adminChart .chartbar').length===60,{},{timeout:8000});
    await admin.locator('[data-tab="play"]').click();
    await admin.locator('#lobbyTitle').fill('Открытая проверка');
    await admin.locator('#publicForm button').click();
    await admin.getByText('Ожидаем игроков',{exact:true}).waitFor({timeout:10000});
    await player.locator('[data-tab="play"]').click();
    await player.locator('#refreshPublic').click();
    await player.locator('#publicList').getByRole('button',{name:'Присоединиться'}).waitFor({timeout:10000});
    await player.locator('#publicList').getByRole('button',{name:'Присоединиться'}).click();
    await admin.locator('.ghost-slot').first().waitFor({timeout:12000});
    await player.locator('#elapsedClock').waitFor({timeout:12000});
    assert.equal(new URL(admin.url()).hash.split('.')[0],new URL(player.url()).hash.split('.')[0]);
    assert.notEqual(new URL(admin.url()).hash,new URL(player.url()).hash);
    assert.equal(errors.length,0,errors.join('; '));
    console.log('Product browser OK: mobile menu/settings/guest rejoin; verified-email login; profile; protected admin charts; public lobby and 2-player readiness');
  }finally{if(browser)await browser.close();if(child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
