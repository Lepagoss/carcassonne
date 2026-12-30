import {CLASSIC_CIVIC,MODERN_CIVIC,ABBEY_TILE,TOWN_HALL_TILE} from "../../data/tiles-civic.js";
import {withBaseMessengerEnds} from "../../data/road-ends-civic.js";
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
  const edition=river||inns||traders||dragon||tower||civic?state.ruleset.edition:"base";
  const key=edition+":"+abbot+":"+river+":"+inns+":"+traders+":"+dragon+":"+tower+":"+civic;
  if(!maps.has(key)){
    const baseLand=abbot?BASE_WITH_GARDENS:BASE_TILES;
    const land=civic&&edition==="modern-2025"?baseLand.map(withBaseMessengerEnds):baseLand;
    const riverTiles=river?(edition==="classic-2.1"?CLASSIC_RIVER:dragon?[...MODERN_RIVER.slice(1),...MODERN_DRAGON_RIVER]:MODERN_RIVER):[];
    const innsTiles=inns?(edition==="classic-2.1"?CLASSIC_INNS:MODERN_INNS.filter(t=>river||t.expansion!=="river")):[];
    const tradersTiles=traders?(edition==="classic-2.1"?CLASSIC_TRADERS:MODERN_TRADERS.filter(t=>river||t.expansion!=="river")):[];
    maps.set(key,new Map([...land,...riverTiles,...innsTiles,...tradersTiles,...(tower?(edition==="classic-2.1"?CLASSIC_TOWER:MODERN_TOWERS_THIEVES.filter(t=>river||t.expansion!=="river")):[]),...(dragon?(edition==="classic-2.1"?CLASSIC_PRINCESS_DRAGON:MODERN_DRAGON_FAIRY):[]),...(civic?(edition==="classic-2.1"?[...CLASSIC_CIVIC,ABBEY_TILE]:[...MODERN_CIVIC.filter(t=>river||t.expansion!=="river"),TOWN_HALL_TILE]):[])].map(t=>[t.id,t])));
  }
  return maps.get(key);
}
export function tileDefinition(state,id){return tileDefinitions(state).get(id);}
