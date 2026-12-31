// A schedule handoff is not an invitation, login, Firestore reference or a
// score update. Only the matchup and active jersey numbers leave CoachSense.
export function matchup(input){
 const {team,opponent,day,time='',roster}=input;
 if(input.format!=='CoachIQ matchup 1'||![team,opponent].every(n=>typeof n==='string'&&n.trim()&&n.length<=80)||
    !/^\d{4}-\d\d-\d\d$/.test(day)||time!==''&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||
    !Array.isArray(roster)||roster.length>20||new Set(roster).size!==roster.length||
    !roster.every(j=>typeof j==='string'&&/^\d{1,3}$/.test(j)))throw Error('Select a matchup file from Game Day.');
 return {format:input.format,team,opponent,day,time,roster};
}
