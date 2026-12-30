export const rules={
 swing:['Change in points scored between two sets of 5 possessions',5,20],
 early:['First quarter · fouls',2,5],half:['First half · fouls',3,5],late:['Any period · fouls',4,6],
 kill:['Consecutive stops per alert',3,10],run:['Opponent scoring run',6,30],dry:['Our scoreless possessions',3,10],
 leak:['Opponent scoring possessions in a row',4,10],solo:['Team points in a row scored by one player',6,30],
 hot:['Consecutive makes by one player',3,10],cold:['Consecutive misses by one player',4,10],
 boards:['Opponent offensive rebounds in their last 5 possessions',3,10],glass:['How many of our last 6 possessions included an offensive rebound',4,6],
 losses:['Our turnovers in our last 5 possessions',3,5],pressure:['Opponent turnovers in their last 7 possessions',4,7],
 paint:['Our possessions without a paint touch',4,12],lift:['Extra points per possession with a paint touch · at least 4 possessions with and 4 without',0.5,3,0.1],
 transition:['Transition points allowed this period',10,40],drive:['Consecutive opponent scores on drives to the right',3,8],
 rim:['Opponent baskets in the paint among their last 7 shots with locations',5,7],outside:['Missed threes in last 9 threes',7,9],
 efficiency:['Opponent points per possession over their last 10',1.2,4,0.1],goal:['Goals on target · minimum possessions by both teams combined',10,50]
};
rules.periodLoss=['Our turnovers this period',4,20];
rules.ftMiss=['Our consecutive missed free throws',3,12];
export const views={live:'Live',timeout:'Timeout',half:'Halftime'};
export const limits={live:6,timeout:4,half:8};
// Sample copy is never used as a fallback for unrecorded stats.
export const catalog={
 recent:['Last five possessions','We scored on 2 of 5','Opponent scored on 4 of 5'],
 losses:['Turnovers','Us 4 · Opponent 7','1 turnover in our last 5 possessions'],
 boards:['Rebounds','Us 21 · Opponent 15','Offensive rebounds · Us 6 · Opponent 3'],
 paint:['Paint points','Us 16 · Opponent 22','Only shots with a recorded location'],
 players:['Players to watch','Opponent #12 scored 9 of their 13 points','Each team’s last 5 possessions'],
 goals:['Game plan','2 of 3 on target','Limit turnovers · 4 of 10'],
 run:['Scoring run','Opponent 8–0','8 straight points'],
 second:['Second chances','Us 8 · Opponent 4','Points after offensive rebounds'],
 transition:['Transition','Us 10 · Opponent 4','Tagged fast breaks'],
 shots:['Shooting','Us 12/28 · Opponent 9/26','Threes 3/9 vs 2/8'],
 ft:['Free throws','Us 7/10 · Opponent 4/6','3 misses'],
 stops:['Defensive stops','3 straight stops','4 stops in their last 5'],
 fouls:['Foul trouble','Our #23 · 4 fouls','Their #11 · 3 fouls'],
 five:['Current five','Us 12 · Opponent 6','Since the lineup change'],
 plays:['Play calls','Horns · 5 of 7','Possessions with a score'],
 since:['Since timeout','Us 8 · Opponent 2','Four stops in five possessions'],
 tags:['Program stats','Paint touches · 12','Recorded tags and custom goals']
};
export const presets={
 Essentials:['recent','losses','boards','paint','players','goals'],
 'Defensive Identity':['stops','boards','paint','fouls','losses','goals'],
 'Fast-Paced':['run','transition','recent','losses','second','stops'],
 Advanced:['shots','five','plays','since','tags','ft']
};
export const defaults={live:presets.Essentials,timeout:['recent','losses','fouls','goals'],half:['shots','boards','losses','paint','ft','players','fouls','goals']};
export function clean(input){
 const result={alerts:{}};
 if(['facts','insights','suggestions'].includes(input?.mode))result.mode=input.mode;
 if(typeof input?.follow==='boolean')result.follow=input.follow;
 for(const view of Object.keys(views)){
  const list=Array.isArray(input?.[view])?[...new Set(input[view].filter(id=>typeof id==='string'&&Object.hasOwn(catalog,id)))]:[];
  result[view]=(list.length?list:defaults[view]).slice(0,limits[view]);
 }
 for(const [key,[,base,max,step=1]] of Object.entries(rules)){
  const value=input?.alerts?.[key];
  if(!Array.isArray(value)||!['off','highlight','popup'].includes(value[0]))continue;
  const n=value[1];
  result.alerts[key]=[value[0],Number.isFinite(n)&&n>=step&&n<=max&&Number.isInteger(n*10/(step*10))?n:base];
 }
 return result;
}
export function ruleValue(config,key,legacy={}){
 const n=legacy?.[key];
 return config.alerts[key]||[n===0?'off':['run','late','early','half','losses','boards','solo','dry','leak'].includes(key)?'popup':'highlight',n||rules[key][1]];
}
export function delivery(config,h,g){
 const [kind,side,,n]=h.key.split(':');
 const id=kind==='shot'?(h.key.endsWith(':true')?'hot':'cold'):kind;
 if(kind==='foul'){
  const keys=['late'];
  if(g.gameFormat!=='Halves'&&g.period===1)keys.push('early');
  if(g.period<=(g.gameFormat==='Halves'?1:2))keys.push('half');
  const modes=keys.map(k=>ruleValue(config,k,g.alertSettings)).filter(([,v])=>Number(n)>=Math.min(v,g.program?.limit||Infinity)).map(([mode])=>mode);
  return modes.includes('popup')?'popup':modes.includes('highlight')?'highlight':'off';
 }
 if(kind==='run'&&side==='offense')return 'highlight';
 return Object.hasOwn(rules,id)?ruleValue(config,id,g.alertSettings)[0]:'highlight';
}
export function preferences(scope,gameId,remote){
 const prefix='coach-board-v1:'+JSON.stringify(scope);
 const local=gameId?prefix+':game:'+gameId:null;
 function read(k){try{return k&&JSON.parse(localStorage.getItem(k));}catch{return null;}}
 const program=()=>remote?.read?.()||read(prefix);
 return {
  game:!!local,remote:!!remote,canPublish:!!remote?.save,
  overridden:()=>!!read(local),
  read:()=>clean(read(local)||program()),
  async save(value,where){
   const data=clean(value);
   if(where==='game'&&local){localStorage.setItem(local,JSON.stringify(data));return;}
   if(where!=='inherit'){
    if(remote?.save)await remote.save(data);
    else if(remote)throw Error('Only the program owner can change the default.');
    else localStorage.setItem(prefix,JSON.stringify(data));
   }
   if(local)localStorage.removeItem(local);
  }
 };
}
