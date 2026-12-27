const name=value=>String(value||'').trim().replace(/\s+/g,' ').toLowerCase();
export function validateFinal(game,match){
 if(game.status!=='completed'||!game.transferLocked||game.practice||game.gameDate!==match.day||
    name(game.team)!==name(match.team)||name(game.opponent)!==name(match.opponent))
  throw Error('Game details differ from the schedule. Check the date and both teams.');
 const {our:us,opponent:them}=game.finalScore||{};
 if(![us,them].every(n=>Number.isInteger(n)&&n>=0&&n<=999))throw Error('Invalid final score.');
 return {us,them};
}
export function resultChange(existing,match,score){
 if(!existing||existing.team!==match.team||existing.opponent!==match.opponent||existing.day!==match.day)
  throw Error('The scheduled game changed or was removed.');
 if(existing.us===null&&existing.them===null)return score;
 if(existing.us===score.us&&existing.them===score.them)return null;
 throw Error('A different final is already saved. Review it in Game Day. Nothing was overwritten.');
}
