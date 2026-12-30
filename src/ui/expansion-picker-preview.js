// Standalone draft-only view. No network request, room creation or runtime import.
import { expansionCatalog, normalizeRuleset, INITIAL_MODULES } from "../engine/ruleset-config.js";
const $=id=>document.getElementById(id);
let edition="classic-2.1", selected=new Set();
function changeEdition(next){
  if(edition===next)return;
  // Explicitly discard incompatible draft modules. Shared names remain.
  const allowed=new Set(expansionCatalog(next).map(x=>x.id));
  const removed=[...selected].filter(x=>!allowed.has(x));
  if(removed.length&&!window.confirm("Некоторые дополнения отсутствуют в этой редакции. Убрать их из черновика?"))return;
  edition=next;selected=new Set([...selected].filter(x=>allowed.has(x)));
  $("start").value="standard";render();
}
function render(){
  $("classic").setAttribute("aria-pressed",String(edition==="classic-2.1"));
  $("modern").setAttribute("aria-pressed",String(edition==="modern-2025"));
  $("editionHint").textContent=edition==="classic-2.1"?"Старые дракон, башни, строитель и риск незавершённых объектов.":"Переработанные в 2025 дополнения и соответствующие правила.";
  $("catalog").replaceChildren();
  for(const x of expansionCatalog(edition)){
    const card=document.createElement("label");card.className="card";
    const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.checked=selected.has(x.id);
    checkbox.addEventListener("change",()=>{if(checkbox.checked)selected.add(x.id);else selected.delete(x.id);render()});
    const label=document.createElement("div");label.className="label";
    const title=document.createElement("strong");title.textContent=x.label;
    const desc=document.createElement("small");desc.textContent=x.order?("Дополнение №"+x.order):"Мини-дополнение";
    label.append(title,desc);
    const status=document.createElement("span");status.className="status";status.textContent="План";
    card.append(checkbox,label,status);$("catalog").append(card);
  }
  const old=Number($("seats").value)||2;
  const max=selected.has("inns-cathedrals")?6:5;
  $("seats").replaceChildren(...Array.from({length:max-1},(_,i)=>{const o=document.createElement("option");o.value=i+2;o.textContent=i+2;return o}));
  $("seats").value=String(Math.min(old,max));
  $("startLabel").hidden=!(edition==="classic-2.1"&&selected.has("count-king-robber"));
  if($("startLabel").hidden)$("start").value="standard";
  if(selected.has("river")&&["river-ii","count-city"].includes($("start").value))$("start").value="standard";
  if(!selected.has("river")&&$("start").value==="river-i-ii")$("start").value="river-ii";
  $("summary").textContent=(edition==="classic-2.1"?"Классика":"Редакция 2025")+" · "+(selected.size?selected.size+" дополнений":"без дополнений");
  $("result").hidden=true;$("error").textContent="";
}
function selection(){return {edition,playerCount:Number($("seats").value),expansions:[...selected],classicStart:$("start").value}}
$("classic").onclick=()=>changeEdition("classic-2.1");$("modern").onclick=()=>changeEdition("modern-2025");
$("base").onclick=()=>{selected.clear();render()};
$("mini").onclick=()=>{selected=new Set(["river","abbot"]);render()};
$("starter").onclick=()=>{selected=new Set(INITIAL_MODULES);render()};
$("all").onclick=()=>{selected=new Set(expansionCatalog(edition).map(x=>x.id));render()};
$("start").onchange=()=>{if($("start").value==="river-i-ii")selected.add("river");else if(["river-ii","count-city"].includes($("start").value))selected.delete("river");render()};
$("draft").onclick=()=>{try{$("result").textContent=JSON.stringify(normalizeRuleset(selection()),null,2);$("result").hidden=false;$("error").textContent="Это черновик. Игровая комната не создана."}catch(e){$("error").textContent=e.message}};
render();
