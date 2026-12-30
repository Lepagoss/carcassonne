const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {randomBytes,createHash}=require('node:crypto');
const {spawn}=require('node:child_process');
const base='http://127.0.0.1:18126';
(async()=>{
  const {createSession}=await import('../src/engine/index.js');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carc-afk-browser-'));
  const id=randomBytes(16).toString('hex'),tokens=[0,1,2].map(()=>randomBytes(32).toString('hex'));
  // At fixture creation the turn limit has expired; give the browser 22 seconds of grace.
  const updated=Date.now()-68000;
  const room={id,seats:tokens.map(t=>createHash('sha256').update(t).digest('hex')),session:createSession({players:[{name:'Дима'},{name:'Паша'},{name:'Макар'}],seed:123}),createdAt:updated,updated,timerSeconds:30,afkForfeitEnabled:true,afkGraceSeconds:60};
  await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify(room));
  const child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18126',HOST:'127.0.0.1',ROOM_DIR:dir,AUTH_MODE:'disabled'},stdio:'inherit'});
  let browser;
  try{
    for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
    assert.ok((await fetch(base+'/health')).ok);
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
    const p=await (await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'/online.html#'+id+'.'+tokens[1]);
    await p.locator('#elapsedClock').waitFor();
    assert.match(await p.locator('#timerWarning').innerText(),/тех\. поражения/);
    await p.locator('#resultsModal').waitFor({timeout:35000});
    const result=await p.locator('#winnerBanner').innerText();
    assert.match(result,/Техническое поражение: Дима/);assert.match(result,/Паша, Макар/);
    assert.match(await p.locator('#resultsSummary').innerText(),/Ходов: 0/);
    await p.locator('#btnOpenReplay').click();await p.locator('#replayControls').waitFor();
    assert.match(await p.locator('#replayLabel').innerText(),/Стартовое поле/);
    await p.locator('#replayNext').click();assert.match(await p.locator('#replayLabel').innerText(),/Технический итог/);
    assert.equal(await p.locator('#boardLayer .tile-cell').count(),1);
    await p.locator('#replayExit').click();await p.locator('#resultsModal').waitFor();
    assert.equal(errors.length,0,errors.join('; '));
    console.log('AFK browser OK: grace countdown and same-revision terminal result with tied survivors');
  }finally{if(browser)await browser.close();if(child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
