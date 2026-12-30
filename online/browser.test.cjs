// Dev-only browser acceptance test. Playwright is installed to a temporary CI directory, never in the game runtime.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const base='http://127.0.0.1:18084';
async function clickPlacement(page){
  await page.locator('#btnCenter').click();
  const slot = await page.evaluate(()=>{
    const list=[...document.querySelectorAll('.ghost-slot')];
    const i=list.findIndex(e=>{
      const r=e.getBoundingClientRect();
      if(r.width<=0||r.height<=0)return false;
      const x=r.left+r.width/2,y=r.top+r.height/2;
      if(x<0||y<0||x>=innerWidth||y>=innerHeight)return false;
      const hit=document.elementFromPoint(x,y);
      return hit&&e.contains(hit);
    });
    return i;
  });
  assert.ok(slot>=0,'No unobstructed placement after centering field');
  await page.locator('.ghost-slot').nth(slot).click();
}
(async()=>{
  const {getValidPlacements}=await import('../src/engine/index.js');
  const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'carc-ux-browser-'));
  const child=spawn(process.execPath,['online/server.mjs'],{env:{...process.env,PORT:'18084',ROOM_DIR:scratch},stdio:'inherit'});
  let browser;
  try {
    for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
    assert.ok((await fetch(base+'/health')).ok);
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
    const a=await (await browser.newContext({viewport:{width:1366,height:900}})).newPage();
    const b=await (await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage();
    const errors=[];
    for(const page of [a,b])page.on('pageerror',e=>errors.push(e.message));
    await a.goto(base+'/online.html');
    await a.locator('#timerSelect').selectOption('90');
    assert.equal(await a.locator('#showTileCounts').isChecked(),false);
    await a.locator('#showTileCounts').check();
    await a.locator('#btnStartGame').click();
    await a.locator('#inviteLinks input').first().waitFor();
    const invite=await a.locator('#inviteLinks input').first().inputValue();
    const [room,tokenA]=new URL(a.url()).hash.slice(1).split('.');
    const tokenB=new URL(invite).hash.slice(1).split('.')[1];
    await b.goto(invite);await b.locator('#entryGuest').click();await b.locator('#entryNameForm button[type=submit]').click();
    await b.locator('#roomPreview').waitFor();
    await b.locator('#confirmJoin').click();
    await b.locator('#elapsedClock').waitFor();
    assert.match(await a.locator('#turnClock').innerText(),/Ход \d+:\d\d/);
    await a.locator('#remainingPanel summary').click();
    await a.waitForFunction(()=>document.querySelectorAll('#remainingGrid .remaining-tile').length===24,{},{timeout:5000});
    assert.equal(await a.locator('#remainingGrid .remaining-tile').count(),24);
    assert.match(await a.locator('#remainingTotal').innerText(),/70/);
    await a.locator('#remainingPanel summary').click();
    await clickPlacement(a);
    await b.waitForRequest(r=>r.url().includes("wait=1"),{timeout:12000});
    const deltaReceived=b.waitForResponse(r=>r.url().includes('delta=1')&&r.status()===200,{timeout:10000});
    await a.locator('#btnConfirmMove').click();
    const patch=await (await deltaReceived).json();
    assert.equal(patch.baseRevision,0);assert.ok(patch.boardPatch&&!('board' in patch));
    await b.locator('.ghost-slot').first().waitFor({timeout:8000});
    await clickPlacement(b);
    await b.locator('#btnConfirmMove').click();
    await a.locator('.ghost-slot').first().waitFor({timeout:8000});
    await b.reload();
    await b.waitForFunction(()=>document.querySelector('#logCount')?.textContent.includes('Ходов: 2'),{},{timeout:8000});
    const endpoint=base+'/api/rooms/'+room;
    const tokens=[tokenA,tokenB];
    const get=async()=>await (await fetch(endpoint,{headers:{Authorization:'Bearer '+tokenA}})).json();
    let state=await get();
    // Complete the test match through the exact same public command API; browsers must catch up.
    while(state.phase==='playing'){
      const input={type:'move',revision:state.revision,id:'browser-finish-'+state.revision,move:{...getValidPlacements(state)[0],meeple:null}};
      const r=await fetch(endpoint+'/move',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tokens[state.currentPlayerIndex]},body:JSON.stringify(input)});
      assert.equal(r.status,200);state=await r.json();
    }
    await a.locator('#resultsModal').waitFor({timeout:12000});
    await b.locator('#resultsModal').waitFor({timeout:12000});
    assert.ok((await a.locator('#resultsSummary').innerText()).includes('Ходов: '+state.revision));
    await a.locator('#matchStatsDetails summary').click();
    assert.equal(await a.locator('#matchStatsTable tbody tr').count(),2);
    await a.locator('#btnOpenReplay').click();await a.locator('#replayControls').waitFor();
    assert.match(await a.locator('#replayLabel').innerText(),/Стартовое поле/);
    assert.equal(await a.locator('#boardLayer .tile-cell').count(),1);
    assert.equal(await a.locator('#replayPrev').isEnabled(),false);
    await a.locator('#replayNext').click();assert.equal(await a.locator('#boardLayer .tile-cell').count(),2);
    await a.locator('#replayNext').click();assert.equal(await a.locator('#boardLayer .tile-cell').count(),3);
    await a.keyboard.press('ArrowLeft');assert.equal(await a.locator('#boardLayer .tile-cell').count(),2);
    await a.locator('#replaySlider').fill('5');assert.equal(await a.locator('#boardLayer .tile-cell').count(),6);
    await a.locator('#replayLast').click();assert.equal(await a.locator('#boardLayer .tile-cell').count(),state.revision+1);
    assert.equal(await a.locator('#replayNext').isEnabled(),false);
    assert.equal((await get()).revision,state.revision);
    await a.locator('#replayExit').click();await a.locator('#resultsModal').waitFor();
    await b.locator('#btnOpenReplay').click();await b.locator('#replayControls').waitFor();
    await b.locator('#replayNext').click();assert.equal(await b.locator('#boardLayer .tile-cell').count(),2);
    await b.locator('#replayExit').click();await b.locator('#resultsModal').waitFor();
    await a.locator('#btnRematch').click();
    await b.locator('#rematchNotice').waitFor({timeout:10000});
    assert.ok(new URL(a.url()).hash.startsWith('#'+room+'.'));
    assert.ok(new URL(b.url()).hash.startsWith('#'+room+'.'));
    await b.locator('#rematchDecline').click();
    await b.locator('#rematchNotice').waitFor({state:'hidden'});
    await a.locator('#rematchNotice').waitFor({state:'hidden',timeout:10000});
    assert.ok(await a.locator('#resultsModal').isVisible());assert.ok(await b.locator('#resultsModal').isVisible());
    assert.ok(new URL(b.url()).hash.startsWith('#'+room+'.'));
    await new Promise(r=>setTimeout(r,5200));
    await a.locator('#btnRematch').click();
    await b.locator('#rematchNotice').waitFor({timeout:10000});
    await b.locator('#rematchAccept').click();
    await a.waitForURL(u=>u.hash&&!u.hash.startsWith('#'+room+'.'),{timeout:10000});
    await b.waitForURL(u=>u.hash&&!u.hash.startsWith('#'+room+'.'),{timeout:10000});
    await a.locator('.ghost-slot').first().waitFor({timeout:12000});
    assert.equal(new URL(a.url()).hash.split('.')[0],new URL(b.url()).hash.split('.')[0]);
    assert.notEqual(new URL(a.url()).hash,new URL(b.url()).hash);
    assert.equal(errors.length,0,errors.join('; '));
    console.log('Browser UX OK: desktop/mobile, two player turns, timers, reload/journal, final result and rematch lobby');
  } finally {
    if(browser)await browser.close();
    if(child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}
    await fs.rm(scratch,{recursive:true,force:true});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
