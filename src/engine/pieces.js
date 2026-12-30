// Board piece adapters. Keep the legacy first-slot field unchanged; additional
// followers/specials are introduced only by v2 rules that explicitly allow them.
export const followersAt=cell=>cell?[...(cell.meeple?[cell.meeple]:[]),...(cell.extraMeeples??[])]:[];
export const specialsAt=cell=>cell?[...(cell.special?[cell.special]:[]),...(cell.extraSpecials??[])]:[];
const samePiece=(a,b)=>a===b||a&&b&&(a.uid||b.uid?a.uid===b.uid:a.playerId===b.playerId&&a.segmentId===b.segmentId&&a.type===b.type&&a.piece===b.piece);
function setFollowers(cell,pieces){
 cell.meeple=pieces[0]??null;
 if(pieces.length>1)cell.extraMeeples=pieces.slice(1);else delete cell.extraMeeples;
}
function setSpecials(cell,pieces){
 if(pieces.length)cell.special=pieces[0];else delete cell.special;
 if(pieces.length>1)cell.extraSpecials=pieces.slice(1);else delete cell.extraSpecials;
}
export function addFollower(cell,piece,{allowOccupied=false}={}){
 const current=followersAt(cell);
 if(current.some(m=>m.segmentId===piece.segmentId)&&(!allowOccupied||typeof piece.uid!=="string"||!piece.uid))throw new RangeError("Feature spot already occupied");
 if(piece.uid&&current.some(m=>m.uid===piece.uid))throw new RangeError("Duplicate piece identity");
 setFollowers(cell,[...followersAt(cell),piece]);
}
export function removeFollower(cell,piece){
 const list=followersAt(cell),i=list.findIndex(m=>samePiece(m,piece));
 if(i<0)throw new RangeError("Follower not on tile");
 list.splice(i,1);setFollowers(cell,list);
}
export function addSpecial(cell,special){
 if(specialsAt(cell).some(s=>s.playerId===special.playerId&&s.type===special.type))throw new RangeError("Special already on tile");
 setSpecials(cell,[...specialsAt(cell),special]);
}
export function removeSpecialPiece(cell,piece){
 const list=specialsAt(cell),i=list.findIndex(s=>samePiece(s,piece));
 if(i<0)throw new RangeError("Special not on tile");
 list.splice(i,1);setSpecials(cell,list);
}

// An explicit UID disambiguates two figures on the same spot. Older saves
// omit it; their unique original figures keep the old reference format.
export const identityFields=m=>m.uid?{uid:m.uid}:{};
export function matchesFollowerReference(m,ref){return !!m&&!!ref&&m.playerId===ref.playerId&&m.segmentId===ref.segmentId&&(m.uid||ref.uid?m.uid===ref.uid:true)&&(ref.piece===undefined||m.piece===ref.piece);}
export function followerSupplyKey(piece){return !piece||piece==="normal"?"meeplesLeft":piece+"Left";}
export function returnFollowerToSupply(player,piece){const key=followerSupplyKey(piece);if(key==="meeplesLeft")player[key]++;else player[key]=1;}
