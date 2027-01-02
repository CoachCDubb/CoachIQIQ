// Only jersey numbers and optional stable roster IDs travel with the play.
export const labels={
 qb:'Quarterback',target:'Receiver',runner:'Runner',lost:'Fumbled',tackle:'Tackle',assist:'Assist',
 sack:'Sack',split:'Shared sack',pick:'Interception',breakup:'Pass breakup',hurry:'QB hurry',
 forced:'Forced fumble',recovery:'Recovery',kicker:'Kicker',returner:'Returner',punter:'Punter'
};
export function slots(type,side){
 const offense=[],defense=[];
 if(['Complete','Incomplete','Interception','Sack'].includes(type))offense.push('qb');
 if(['Complete','Incomplete','Interception'].includes(type))offense.push('target');
 if(type==='Run')offense.push('runner');
 if(type==='Fumble lost'){offense.push('lost');defense.push('forced','recovery');}
 if(['Run','Complete'].includes(type))defense.push('tackle','assist');
 if(type==='Sack')defense.push('sack','split');
 if(type==='Interception')defense.push('pick');
 if(type==='Incomplete')defense.push('breakup');
 if(['Complete','Incomplete','Interception'].includes(type))defense.push('hurry');
 if(['Field goal','Missed FG','PAT good','PAT missed'].includes(type))offense.push('kicker');
 if(type==='Punt'){offense.push('punter');defense.push('returner');}
 if(type==='Kickoff'){offense.push('returner');defense.push('kicker');}
 return side?[defense,offense]:[offense,defense];
}
export const jersey=key=>key.split('@')[0];
export const identity=key=>key.split('@')[1]||key;
export function validateCredits(e,before){
 const c=e.credit||{};
 if(!Object.keys(c).length)return;
 const allowed=slots(e.type,before.side);
 for(const [role,value] of Object.entries(c)){
  if(!allowed.flat().includes(role)||typeof value!=='string'||!/^\d{1,3}(@[\da-f-]{36})?$/i.test(value)||
   (allowed[1].includes(role)&&value.includes('@')))throw Error('Check the player numbers.');
 }
 for(const [a,b] of [['qb','target'],['tackle','assist'],['sack','split']]){
  if(c[a]&&c[b]&&identity(c[a])===identity(c[b]))throw Error('Choose two different players for '+labels[a]+' and '+labels[b]+'.');
 }
 if(c.split&&!c.sack)throw Error('Enter the first sack defender before sharing the sack.');
 if((c.tackle||c.assist)&&before.ball+e.yards===100)throw Error('Clear tackle credit on a touchdown.');
 if(e.onside&&c.returner)throw Error('Clear the returner on a kick recovered by the kicking team.');
}
export const categories=[
 ['Passing','passer',[['cmp','Comp'],['att','Attempts'],['pct','Comp %'],['passing','Yards'],['passTD','TD'],['int','INT'],['taken','Sacked'],['passLong','Long'],['ypa','Yd / attempt'],['passFirst','1st downs'],['passConversions','3rd + 4th made']]],
 ['Rushing','carries',[['carries','Carries'],['rush','Yards'],['avg','Avg'],['rushTD','TD'],['rushLong','Long'],['rushFirst','1st downs'],['rushConversions','3rd + 4th made']]],
 ['Receiving','targets',[['targets','Targets'],['rec','Catches'],['receiving','Yards'],['perCatch','Avg'],['recTD','TD'],['recLong','Long'],['catchRate','Catch %'],['recFirst','1st downs'],['recConversions','3rd + 4th made']]],
 ['Defense','defense',[['tackles','Tackles'],['solo','Solo'],['assists','Assists'],['tfl','TFL'],['sacks','Sacks'],['picks','INT'],['breakups','Breakups'],['hurries','Hurries'],['forced','Forced'],['recovered','Recovered'],['defTD','TD']]],
 ['Special teams','special',[['fg','FG made'],['fga','FG tries'],['pat','PAT made'],['pata','PAT tries'],['punts','Punts'],['kickoffs','Kickoffs'],['returns','Returns'],['returnTD','TD']]],
 ['Ball security','lost',[['lost','Fumbles lost']]]
];
export function boxScore(log,state,quarter=0){
 const teams=[new Map(),new Map()],missing=[];
 for(const [index,e] of log.entries()){
  const h=state.history[index],s=h.before,side=s.side,t=e.type,c=e.credit||{};
  if(quarter&&s.q!==quarter)continue;
  const byTeam=slots(t,side);
  const main={Run:['runner'],Complete:['qb','target'],Incomplete:['qb'],Sack:['qb','sack'],Interception:['qb','pick'],'Fumble lost':['lost','recovery']}[t]||[];
  if(main.some(k=>!c[k]))missing.push({index,roles:main.filter(k=>!c[k])});
  const y=e.yards||0,td=s.ball+y===100;
  const moved=(t==='Run'||t==='Complete')&&s.ball+y>=s.line;
  const conversion=(s.down===3||s.down===4)&&moved;
  function add(role,values,group){
   const key=c[role];if(!key)return;
   const table=teams[byTeam[0].includes(role)?0:1],id=identity(key);
   if(!table.has(id))table.set(id,{key,entries:new Set()});
   const a=table.get(id);a.entries.add(index);
   if(group)a[group]=true;
   for(const [k,n] of Object.entries(values)){
    if(k.endsWith('Long'))a[k]=Math.max(a[k]??-Infinity,n);
    else a[k]=(a[k]||0)+Number(n);
   }
  }
  if(t==='Run')add('runner',{carries:1,rush:y,rushTD:td,rushLong:y,rushFirst:moved&&!td,rushConversions:conversion},'rushing');
  if(['Complete','Incomplete','Interception'].includes(t)){
   const hit=t==='Complete',gain=hit?y:0;
   add('qb',{att:1,cmp:hit,passing:gain,passFirst:moved&&!td,passConversions:conversion,passTD:hit&&td,int:t==='Interception',...(hit?{passLong:y}:{})},'passer');
   add('target',{targets:1,rec:hit,receiving:gain,recFirst:moved&&!td,recConversions:conversion,recTD:hit&&td,...(hit?{recLong:y}:{})});
   add('hurry',{hurries:1},'defense');
  }
  if(t==='Sack'){
   add('qb',{taken:1},'passer');
   for(const role of ['sack','split']){
    const share=c.split?0.5:1;
    add(role,{sacks:share,solo:!c.split,assists:!!c.split,tfl:y<0?share:0},'defense');
   }
  }
  if(t==='Run'||t==='Complete'){
   add('tackle',{solo:!c.assist,assists:!!c.assist,tfl:y<0?(c.assist?0.5:1):0},'defense');
   add('assist',{assists:1,tfl:y<0?0.5:0},'defense');
  }
  if(t==='Incomplete')add('breakup',{breakups:1},'defense');
  if(t==='Interception')add('pick',{picks:1,defTD:!!e.td},'defense');
  if(t==='Fumble lost'){
   add('lost',{lost:1});add('forced',{forced:1},'defense');add('recovery',{recovered:1,defTD:!!e.td},'defense');
  }
  if(t==='Punt')add('punter',{punts:1},'special');
  if(t==='Kickoff')add('kicker',{kickoffs:1},'special');
  if(['Kickoff','Punt'].includes(t))add('returner',{returns:1,returnTD:!!e.td},'special');
  if(['Field goal','Missed FG'].includes(t))add('kicker',{fg:t==='Field goal',fga:1},'special');
  if(['PAT good','PAT missed'].includes(t))add('kicker',{pat:t==='PAT good',pata:1},'special');
 }
 for(const table of teams)for(const a of table.values()){
  a.tackles=(a.solo||0)+(a.assists||0);
  a.ypa=a.att?(a.passing/a.att).toFixed(1):'—';
  a.catchRate=a.targets?(100*a.rec/a.targets).toFixed(1):'—';
  a.pct=a.att?(100*a.cmp/a.att).toFixed(1):'—';
  a.avg=a.carries?(a.rush/a.carries).toFixed(1):'—';
  a.perCatch=a.rec?(a.receiving/a.rec).toFixed(1):'—';
 }
 return {teams:teams.map(t=>[...t.values()]),missing};
}
