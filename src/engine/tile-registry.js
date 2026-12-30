import {CLASSIC_FERRIES,MODERN_FERRIES} from "../../data/tiles-ferries.js";
import {CLASSIC_FLYING,MODERN_FLYING} from "../../data/tiles-flying.js";
import {CLASSIC_CIRCUS,MODERN_CIRCUS} from "../../data/tiles-circus.js";
import {CLASSIC_SHEEP,MODERN_SHEEP} from "../../data/tiles-sheep.js";
import {CLASSIC_BUILDINGS,MODERN_BUILDINGS} from "../../data/tiles-buildings.js";
import {bridgeVariantsFor} from "./bridge-overlay.js";
import {MODERN_SIEGE_TILES} from "../../data/tiles-siege.js";
import {SIEGE_FORTRESS_DEFINITIONS} from "../../data/siege-setup-graph.js";
import {MODERN_JOUSTS_LAND,MODERN_JOUSTS_PRIZES} from "../../data/tiles-jousts.js";
import {JOUST_SETUP_DEFINITIONS} from "../../data/joust-setup-graph.js";
import {CLASSIC_COUNT_DEFINITIONS} from "../../data/count-city-graph.js";
import {CLASSIC_KING_ROBBER,CLASSIC_CULTISTS,CLASSIC_RIVER_II} from "../../data/tiles-count.js";
import {CLASSIC_CIVIC,MODERN_CIVIC,ABBEY_TILE,TOWN_HALL_TILE} from "../../data/tiles-civic.js";
import {withMessengerEnds} from "../../data/road-ends-civic.js";
import { BASE_TILES } from "../../data/tiles-base.js";
import { CLASSIC_RIVER, MODERN_RIVER } from "../../data/tiles-river.js";
import { CLASSIC_TRADERS, MODERN_TRADERS } from "../../data/tiles-traders.js";
import {CLASSIC_TOWER,MODERN_TOWERS_THIEVES} from "../../data/tiles-tower.js";
import { MODERN_DRAGON_RIVER } from "../../data/tiles-dragon-river.js";
import { MODERN_DRAGON_FAIRY } from "../../data/tiles-dragon-fairy.js";
import { CLASSIC_PRINCESS_DRAGON } from "../../data/tiles-princess-dragon.js";
import { CLASSIC_INNS, MODERN_INNS } from "../../data/tiles-inns.js";
// Eight garden-bearing physical copies in both official Big Box tile tables (p.22).
const gardenTypes=new Set(["E","H","I","M","N","R","U","V"]);
export const BASE_WITH_GARDENS=BASE_TILES.flatMap(tile=>gardenTypes.has(tile.id)
  ? [{...tile,count:tile.count-1},{...tile,id:tile.id+".g",count:1,garden:true}]
  : [tile]);
const maps=new Map();
export function tileDefinitions(state) {
  const isOfficial=state?.version===2, modules=isOfficial?state.ruleset?.expansions??[]:[];
  const abbot=modules.includes("abbot"),river=modules.includes("river"),inns=modules.includes("inns-cathedrals"),traders=modules.includes("traders-builders");
  const dragon=modules.includes("princess-dragon")||modules.includes("dragon-fairy");
  const tower=modules.includes("tower")||modules.includes("towers-thieves");
  const civic=modules.includes("abbey-mayor")||modules.includes("messengers-mayors");
  const king=modules.includes("count-king-robber")&&["king-robber","king-robber-cultists"].includes(state.ruleset.classicSixMode);
  const cultists=modules.includes("count-king-robber")&&["cultists","king-robber-cultists"].includes(state.ruleset.classicSixMode);
  const riverII=isOfficial&&["river-ii","river-i-ii"].includes(state.ruleset.start);
  const countCity=isOfficial&&state.ruleset.start==="count-city";
  const jousts=modules.includes("jousts-crests"),siege=modules.includes("sieges-defenders");
  const ferries=modules.includes("ferries");
  const flying=modules.includes("flying-machines");
  const circus=modules.includes("under-big-top")||modules.includes("circus-artists");
  const sheep=modules.includes("hills-sheep")||modules.includes("sheep-shepherds");
  const fullBuildings=modules.includes("castles-bridges")||modules.includes("bridges-castles-bazaars");
  const edition=ferries||flying||circus||sheep||fullBuildings||siege||jousts||countCity||river||inns||traders||dragon||tower||civic||king||cultists||riverII?state.ruleset.edition:"base";
  const bridges=!!state?.buildings||fullBuildings;
  const key=ferries+":"+flying+":"+circus+":"+sheep+":"+fullBuildings+":"+bridges+":"+edition+":"+abbot+":"+river+":"+inns+":"+traders+":"+dragon+":"+tower+":"+civic+":"+king+":"+cultists+":"+riverII+":"+countCity+":"+jousts+":"+siege;
  if(!maps.has(key)){
    const baseLand=abbot?BASE_WITH_GARDENS:BASE_TILES;
    const land=baseLand;
    const rII=riverII?CLASSIC_RIVER_II.map(t=>({...t,roads:t.roads.map(r=>({...r,inn:!!(inns&&r.inn)})),fields:t.fields.map(f=>({...f,pigsty:!!(traders&&f.pigsty)})),...(t.volcano&&dragon?{symbol:"volcano"}:{})})):[];
    const riverTiles=riverII?[...rII,...(river?CLASSIC_RIVER.slice(1,-1):[])]:river?(edition==="classic-2.1"?CLASSIC_RIVER:dragon?[...MODERN_RIVER.slice(1),...MODERN_DRAGON_RIVER]:MODERN_RIVER):siege?[MODERN_RIVER[0],MODERN_RIVER.at(-1)]:[];
    const innsTiles=inns?(edition==="classic-2.1"?CLASSIC_INNS:MODERN_INNS.filter(t=>river||t.expansion!=="river")):[];
    const tradersTiles=traders?(edition==="classic-2.1"?CLASSIC_TRADERS:MODERN_TRADERS.filter(t=>river||t.expansion!=="river")):[];
    const cards=[...land,...(ferries?(edition==="classic-2.1"?CLASSIC_FERRIES:MODERN_FERRIES):[]),...(flying?(edition==="classic-2.1"?CLASSIC_FLYING:MODERN_FLYING):[]),...(circus?(edition==="classic-2.1"?CLASSIC_CIRCUS:MODERN_CIRCUS.filter(t=>river||t.deckGroup!=="river")):[]),...(sheep?(edition==="classic-2.1"?CLASSIC_SHEEP:MODERN_SHEEP.filter(t=>river||t.deckGroup!=="river")):[]),...(fullBuildings?(edition==="classic-2.1"?CLASSIC_BUILDINGS.map(t=>({...t,roads:t.roads.map(r=>({...r,inn:!!(inns&&r.inn)}))})):MODERN_BUILDINGS.filter(t=>river||t.deckGroup!=="river")):[]),...(siege?[...MODERN_SIEGE_TILES.filter(t=>river||t.deckGroup!=="river"),...SIEGE_FORTRESS_DEFINITIONS]:[]),...(jousts?[...MODERN_JOUSTS_LAND.filter(t=>river||t.deckGroup!=="river"),...MODERN_JOUSTS_PRIZES,...JOUST_SETUP_DEFINITIONS.filter(t=>t.id.startsWith(river?"MJTR":"MJTP"))]:[]),...(countCity?CLASSIC_COUNT_DEFINITIONS:[]),...(king?CLASSIC_KING_ROBBER:[]),...(cultists?CLASSIC_CULTISTS:[]),...riverTiles,...innsTiles,...tradersTiles,...(tower?(edition==="classic-2.1"?CLASSIC_TOWER:MODERN_TOWERS_THIEVES.filter(t=>river||t.expansion!=="river")):[]),...(dragon?(edition==="classic-2.1"?CLASSIC_PRINCESS_DRAGON:MODERN_DRAGON_FAIRY):[]),...(civic?(edition==="classic-2.1"?[...CLASSIC_CIVIC,ABBEY_TILE]:[...MODERN_CIVIC.filter(t=>river||t.expansion!=="river"),TOWN_HALL_TILE]):[])].map(t=>civic&&edition==="modern-2025"?withMessengerEnds(t):t);
    maps.set(key,new Map([...cards,...(bridges?bridgeVariantsFor(cards):[])].map(t=>[t.id,t])));
  }
  return maps.get(key);
}
export function tileDefinition(state,id){return tileDefinitions(state).get(id);}
