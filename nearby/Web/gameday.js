// Possession is independent of the stat recipient and the alternating arrow.
// Replaying from the latest decisive play also handles edits, undo and late receipts.
export function ball(g){
 const play=g.events.findLast(e=>!e.void&&(e.endTrip||['fg','to','oreb','dreb','stl','period'].includes(e.kind)));
 const key=play?.id||'tip';
 if(g.manualSide!=null)return {key,side:g.manualSide};
 if(g.ball?.key===key)return {key,side:g.ball.side};
 if(!play||play.kind==='period')return {key,side:null};
 return {key,side:play.kind==='to'||(play.kind==='fg'||play.endTrip)&&play.made?1-play.side:play.side};
}
export const measures={
 pts:['Points',t=>t.pts],
 dreb:['Defensive rebounds',t=>t.dreb],
 blk:['Blocks',t=>t.blk],
 to:['Turnovers',t=>t.to,true],
 reb:['Rebounds',t=>t.oreb+t.dreb],
 oreb:['Offensive rebounds',t=>t.oreb],
 ast:['Assists',t=>t.ast],
 stl:['Steals',t=>t.stl],
 foul:['Fouls',t=>t.foul,true],
 ft:['Free throws made',t=>t.ft],
 three:['Threes made',t=>t.three]
};
export const defaults=['to','reb','ast','oreb'];
export function liveSettings(g,patch){
 if(g.final)throw Error('Game is final.');
 return {...g,...patch,rev:g.rev+1};
}
export const validSpot=s=>s&&Number.isInteger(s.x)&&s.x>=0&&s.x<=500&&Number.isInteger(s.y)&&s.y>=0&&s.y<=420;
export function verifySettings(g){
 const c=g.clock;
 if(c!=null&&(!Number.isInteger(c.length)||c.length<1||c.length>99||!Number.isInteger(c.left)||c.left<0||c.left>c.length||c.until!==null&&!Number.isSafeInteger(c.until)))throw Error('Check shot clock.');
 if(g.solo!==undefined&&(typeof g.solo!=='boolean'||g.solo&&g.manager.length)||
    g.arrow!==undefined&&![0,1,null].includes(g.arrow)||
    g.ball!==undefined&&(!g.ball||![0,1].includes(g.ball.side)||typeof g.ball.key!=='string')||
    g.goals!==undefined&&(!g.goals||typeof g.goals!=='object'||Array.isArray(g.goals)||Object.entries(g.goals).some(([k,v])=>!Object.hasOwn(measures,k)||!Number.isInteger(v)||v<0||v>199))||
    g.cards!==undefined&&(!Array.isArray(g.cards)||g.cards.length>Object.keys(measures).length||new Set(g.cards).size!==g.cards.length||g.cards.some(k=>typeof k!=='string'||!Object.hasOwn(measures,k)))||
    g.events.some(e=>e.technical!==undefined&&(e.kind!=='ft'||e.technical!==true||e.endTrip)||e.endTrip!==undefined&&(e.endTrip!==true||e.kind!=='ft')||e.spot!==undefined&&(e.kind!=='fg'||!validSpot(e.spot))))throw Error('Check GameDay settings or shot location.');
}

// Optional bench aid. Time comes from the lead's deadline, so a background
// timer cannot skip seconds or create events. Never infer a turnover at zero.
export function remaining(clock,now=Date.now()){
 return clock.until==null?clock.left:Math.max(0,Math.min(clock.length,Math.ceil((clock.until-now)/1000)));
}
export function shotTimer(length){
 if(!Number.isInteger(length)||length<1||length>99)throw Error('Use 1 to 99 seconds.');
 return {length,left:length,until:null};
}
