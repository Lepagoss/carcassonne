const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const base='http://127.0.0.1:18292';
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-ranked-browser-')),outbox=path.join(dir,'outbox.json');
 const child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18292',HOST:'127.0.0.1',ROOM_DIR:dir,NODE_ENV:'test',AUTH_MODE:'test',AUTH_TEST_OUTBOX:outbox,AUTH_PUBLIC_ORIGIN:base},stdio:'inherit'});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,75));}
  assert.ok((await fetch(base+'/health')).ok);
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CARC_CHROMIUM?{executablePath:process.env.CARC_CHROMIUM}:{})});
  const errors=[];
  async function sign(name,email){
   const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),opts={headers:{Origin:base},data:{email}};
   assert.equal((await ctx.request.post(base+'/api/auth/start',opts)).status(),202);
   const mail=JSON.parse(await fs.readFile(outbox,'utf8'));const token=new URL(mail.link).hash.slice('#verify='.length);
   assert.equal((await ctx.request.post(base+'/api/auth/verify',{headers:{Origin:base},data:{token}})).status(),200);
   assert.equal((await ctx.request.post(base+'/api/auth/profile',{headers:{Origin:base},data:{name}})).status(),200);
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/');
   await p.locator('#goCreate').waitFor({timeout:15000});return p;
  }
  const a=await sign('Дима','a@example.invalid'),b=await sign('Паша','b@example.invalid');
  await a.locator('#goCreate').click();await a.locator('#roomRanked').check();assert.equal(await a.locator('#roomReady').isChecked(),true);assert.equal(await a.locator('#roomReady').isDisabled(),true);
  await a.locator('#createRoomForm button[type=submit]').click();
  await a.locator('#inviteLinks input').first().waitFor({timeout:15000});
  const link=await a.locator('#inviteLinks input').first().inputValue();
  await b.goto(link);await b.locator("#confirmJoin").waitFor({timeout:15000});assert.match(await b.locator("#previewMode").innerText(),/рейтинговая/);await b.locator("#confirmJoin").click();await b.locator('#readyButton').waitFor({timeout:15000});
  await b.waitForFunction(()=>!document.querySelector('#readyButton').disabled,{},{timeout:15000});
  await a.waitForFunction(()=>document.querySelector('#readyPlayers').textContent.includes('Паша')&&document.querySelector('#readyPlayers').textContent.match(/Elo 1000/g)?.length===2,{},{timeout:15000});
  await a.locator('#readyButton').click();await b.locator('#readyButton').click();
  await a.waitForFunction(()=>document.querySelector('#readyPanel').hidden,{},{timeout:15000});
  await b.waitForFunction(()=>document.querySelector('#readyPanel').hidden,{},{timeout:15000});
  assert.deepEqual(errors,[]);console.log('Ranked browser: mobile opt-in, forced readiness, authenticated private link claim and both Elo badges visible PASS');
 }finally{await browser?.close();const done=new Promise(r=>child.once('exit',r));child.kill();await done;await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
