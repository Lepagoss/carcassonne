import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const script = readFileSync(new URL("../src/ui/pages-routing.js", import.meta.url), "utf8");
const root = "https://dmitriivps.vps.webdock.cloud";
const links = () => [
  {dataset:{pagesOnline:"club"},href:"./lobby.html"},
  {dataset:{pagesOnline:"profile"},href:"./lobby.html#profile"},
  {dataset:{pagesOnline:"room"},href:"./online.html"},
  {dataset:{pagesOnline:"unrecognized"},href:"./unchanged.html"}
];
function run(url) {
  const a=links(), loc=new URL(url), redirects=[];
  const window={location:{hostname:loc.hostname,pathname:loc.pathname,search:loc.search,hash:loc.hash,replace:v=>redirects.push(v)}};
  vm.runInNewContext(script,{window,URL,document:{querySelectorAll:s=>{assert.equal(s,"a[data-pages-online]");return a;}}});
  return {a,redirects};
}
for(const path of ["/carcassonne/","/carcassonne/index.html"]) {
  const result=run("https://lepagoss.github.io"+path);
  assert.deepEqual(result.a.map(x=>x.href),[root+"/lobby.html",root+"/lobby.html#profile",root+"/online.html","./unchanged.html"]);
  assert.deepEqual(result.redirects,[]);
}
for(const path of ["/lobby.html#profile","/online.html?room=abc#join=xyz"]) {
  const result=run("https://lepagoss.github.io/carcassonne"+path);
  assert.deepEqual(result.redirects,[root+path]);
}
for(const url of [root+"/index.html",root+"/lobby.html#profile","http://localhost:8000/lobby.html","https://lepagoss.github.io/other/lobby.html","https://lepagoss.github.io/carcassonne/game.html","https://example.com/carcassonne/lobby.html"]) {
  const result=run(url);
  assert.deepEqual(result.a,links());
  assert.deepEqual(result.redirects,[]);
}
const index = readFileSync(new URL("../index.html",import.meta.url),"utf8");
for(const file of ["game.html","tile-preview.html","expansion-picker-preview.html"]) assert.ok(index.includes('href="./'+file+'"'));
for(const file of ["index.html","online.html","lobby.html"]) assert.ok(readFileSync(new URL("../"+file,import.meta.url),"utf8").includes('src="./src/ui/pages-routing.js"'));
console.log("Pages routes: online links, old direct URLs, fragment/query preservation, local menus and preview links PASS");
