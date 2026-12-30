const assert=require("node:assert/strict");
const http=require("node:http");
const fs=require("node:fs/promises");
const path=require("node:path");
const { chromium }=require("playwright");
const root=path.resolve(__dirname,"..");
const allowed=new Set(["/expansion-picker-preview.html","/src/ui/expansion-picker-preview.js","/src/engine/ruleset-config.js"]);
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  if(!allowed.has(url.pathname)){res.writeHead(404);res.end();return;}
  res.setHeader("Content-Type",url.pathname.endsWith(".js")?"text/javascript":"text/html");
  res.end(await fs.readFile(path.join(root,url.pathname)));
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 let browser;
 try{
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on("pageerror",e=>errors.push(String(e)));
  await page.goto("http://127.0.0.1:"+server.address().port+"/expansion-picker-preview.html");
  await page.click("#all");assert.equal(await page.locator("#catalog input:checked").count(),11);
  await page.selectOption("#seats","6");await page.selectOption("#start","river-i-ii");
  await page.click("#draft");
  let draft=JSON.parse(await page.locator("#result").textContent());assert.equal(draft.start,"river-i-ii");assert.equal(draft.playable,false);
  page.once("dialog",d=>d.accept());await page.click("#modern");await page.click("#all");assert.equal(await page.locator("#catalog input:checked").count(),12);
  await page.click("#draft");draft=JSON.parse(await page.locator("#result").textContent());assert.equal(draft.edition,"modern-2025");assert.equal(draft.playable,false);
  await page.click("#base");assert.equal(await page.locator("#seats option").count(),4);
  assert.deepEqual(errors,[]);
  console.log("Expansion picker mobile browser smoke: PASS");
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
