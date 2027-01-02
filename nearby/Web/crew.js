// Seat numbers are assigned by the lead's transport, never by an incoming play.
export const effort={paint:'Paint touches',deflection:'Deflections',charge:'Charges taken',loose:'Loose balls'};
export const available=(g,k)=>!Object.hasOwn(effort,k)||g?.effort===true;
export const jobs={...effort,fg:'Field goals',ft:'Free throws',oreb:'Offensive rebounds',dreb:'Defensive rebounds',foul:'Personal fouls',ast:'Assists',to:'Turnovers',stl:'Steals',blk:'Blocks',sub:'Substitutions',spot:'Shot locations'};
export function seats(g){return g.solo?[]:g.crew?.seats??[2];}
export function owner(g,k){return g.crew?.owners[k]??(g.manager.includes(k)?2:1);}
export function suggested(count){
 if(!Number.isInteger(count)||count<1||count>8)throw Error('Choose 1 to 8 iPads.');
 const seats=Array.from({length:count-1},(_,i)=>i+2);
 const owners={};
 const groups=[[],[],['oreb','dreb','foul'],['ast','to','stl','blk'],['spot'],['sub'],['foul'],['ft']];
 for(const n of seats)for(const k of groups[n]||[])owners[k]=n;
 return {seats,owners};
}
export function checkCrew(c){
 if(!Array.isArray(c?.seats)||c.seats.length>7||c.seats.some(n=>!Number.isInteger(n)||n<2||n>8)||
    new Set(c.seats).size!==c.seats.length||!c.owners||typeof c.owners!=='object'||Array.isArray(c.owners)||
    Object.entries(c.owners).some(([k,n])=>!Object.hasOwn(jobs,k)||!c.seats.includes(n)))throw Error('Check iPad assignments.');
}
export function assign(g,crew){
 if(g.final)throw Error('Game is final.');
 checkCrew(crew);
 return {...g,crew,manager:Object.keys(crew.owners).filter(k=>!['sub','spot'].includes(k)),solo:!crew.seats.length,plan:g.plan+1,rev:g.rev+1};
}
export function confirmations(g,peers,now=Date.now()){
 const rows=seats(g).map(n=>peers.get(n));
 if(!rows.length||rows.some(p=>!p?.online||!Number.isFinite(p.at)||now<p.at||now-p.at>=18000||p.ack?.game!==g.id||p.ack.rev!==g.rev))return null;
 return {game:g.id,rev:g.rev,pending:rows.reduce((sum,p)=>sum+p.ack.pending,0),ready:rows.every(p=>p.ack.ready===true)};
}

// Use identical freshness and game checks in the header and the device list.
export function seatStatus(g,p,now=Date.now()){
 if(!p?.online)return p?.proof?'Compare numbers':p?.code&&!p.at?'Waiting to join':'Disconnected';
 if(!Number.isFinite(p.at)||p.at>now||now-p.at>=18000)return 'No recent reply';
 if(p.ack?.game!==g.id||p.ack.rev!==g.rev)return 'Syncing';
 if(p.ack.pending!==0)return p.ack.pending>0?p.ack.pending+' waiting':'Checking plays';
 return p.ack.ready?'Ready for final':'Synced';
}
