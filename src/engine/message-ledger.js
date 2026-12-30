// Preserve ordinary scoring awards across staged interrupts (e.g. pig return).
// Public observations omit the private ledger; previews do not allocate markers.
export function recordMessageAward(state,playerId,points){
 if(Array.isArray(state.messages?.awards)&&points>0)state.messages.awards.push({playerId,points});
}
