const clean=x=>String(x??'').trim().replace(/\s+/g,' ');
const key=x=>clean(x).toLowerCase().replace(/[^a-z0-9#]/g,'');
const aliases={
 jersey:['#','number','no','num','jersey','jersey#','jerseynumber','uniform','uniform#','player#','playernumber'],
 name:['name','player','playername','fullname','athlete','athletename','student','studentname'],
 first:['first','firstname','givenname'],last:['last','lastname','surname'],
 team:['team','level','squad','division'],position:['pos','position'],year:['gradyear','graduationyear','classof'],
 day:['date','gamedate','matchdate'],opponent:['opponent','opponents','opposingteam','vs','opponentname'],
 site:['site','location','venue','homeaway','ha','gym','han'],time:['time','start','starttime','tip','tipoff','gametime','kickoff','kickofftime']
};
export const columns={
 roster:{jersey:'Jersey',name:'Player name',first:'First name',last:'Last name',team:'Team',position:'Position',year:'Grad year'},
 schedule:{day:'Date',opponent:'Opponent',site:'Site',time:'Tip time',team:'Team'}
};
const level=x=>({varsity:'varsity',v:'varsity',jv:'jv',juniorvarsity:'jv',fr:'freshman',freshman:'freshman',freshmen:'freshman',frosh:'freshman','9th':'freshman'})[key(x)]||key(x);
const match=(teams,value)=>teams.find(t=>level(t)===level(value));
export function layout(rows,kind){
 const fields=Object.keys(columns[kind]);
 // Some coaches put one jersey/name pair per level, side by side.
 if(kind==='roster'){
  for(const [index,row] of rows.slice(0,12).entries()){
   const labels=row.flatMap((v,i)=>['varsity','jv','freshman'].includes(level(v))?[{team:v,i}]:[]);
   if(labels.length<2)continue;
   const pairs=[];
   for(const {team,i} of labels){
    const j=[i,i-1].find(col=>col>=0&&rows.slice(index+1,index+10).some(line=>
     /^#?\s*\d{1,3}$/.test(line[col])&&/\p{L}/u.test(line[col+1]||'')));
    if(j!=null&&!pairs.some(p=>p.j===j))pairs.push({team,j});
   }
   if(pairs.length>=2)return {index,map:{jersey:pairs[0].j,name:pairs[0].j+1},tips:[],pairs};
  }
 }
 for(const [index,row] of rows.entries()){
  const map=Object.fromEntries(fields.map(f=>[f,row.findIndex(cell=>aliases[f].includes(key(cell)))]));
  if(kind==='roster'?map.jersey>=0&&Math.max(map.name,map.first,map.last)>=0:map.day>=0&&map.opponent>=0){
   const tips=kind==='schedule'?row.flatMap((v,i)=>['varsity','jv','freshman'].includes(level(v))?[{label:clean(v),i}]:[]):[];
   return {index,map,tips};
  }
 }
 return {index:-1,map:kind==='roster'?{jersey:0,name:1}:{day:0,opponent:1,site:2,time:3},tips:[]};
}
const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
export function gameDate(value,season){
 let s=clean(value).replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*[.,]?\s+/i,'');
 const word=/^([a-z]{3,})\.?\s+(\d{1,2})(?:,?\s+(\d{2,4}))?$/i.exec(s);
 if(word)s=[months.indexOf(word[1].slice(0,3).toLowerCase())+1,word[2],word[3]].filter(x=>x!=null).join('/');
 const iso=/^(20\d\d)-(\d{1,2})-(\d{1,2})$/.exec(s);
 const us=/^(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2}|20\d{2}))?$/.exec(s);
 if(!iso&&!us)return '';
 const m=Number(iso?iso[2]:us[1]),d=Number(iso?iso[3]:us[2]);
 let y=iso?iso[1]:us[3];
 if(!y){
  const start=/(20\d\d)\s*[-–/]\s*(?:20)?(\d\d)/.exec(season);
  if(!start||Number(start[2])!==Number(start[1])%100+1)return '';
  y=String(Number(start[1])+(m<7?1:0));
 }
 if(y.length===2)y='20'+y;
 const day=[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
 return Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day)?day:'';
}
export function localTip(value){
 const m=/^(\d{1,2})(?::([0-5]\d))?(?::00)?\s*([ap]m?)?$/i.exec(clean(value).replaceAll('.',''));
 if(!m||(!m[2]&&!m[3]))return '';
 let h=Number(m[1]);
 if(m[3]){
  if(h<1||h>12)return '';
  h=h%12+(/^p/i.test(m[3])?12:0);
 }
 return h>23?'':String(h).padStart(2,'0')+':'+(m[2]||'00');
}
function venue(s){
 const tail=clean(s).match(/\(([HAN])\)$/i);
 return ({h:'Home',home:'Home',a:'Away',away:'Away',road:'Away',n:'Neutral',neutral:'Neutral'})[key(tail?.[1]||s)]||'';
}
function splitLine(line,kind){
 if(kind==='roster'){
  const m=/^#?\s*(\d{1,3})[.)\s-]+(.+?)(?:\s+(PG|SG|SF|PF|G|F|C|Guard|Forward|Center))?$/i.exec(line);
  return m?[m[1],m[2],m[3]||'']:[line];
 }
 const m=/^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\w*[, .]+)?(20\d\d-\d\d?-\d\d?|\d\d?[/-]\d\d?(?:[/-]\d{2,4})?|[a-z]{3,} \d\d?(?:,? 20\d\d)?)\s+(.+)$/i.exec(line);
 if(!m)return [line];
 const time=m[2].match(/\s+(\d{1,2}(?::\d\d)?\s*[ap]m|\d{1,2}:\d\d)$/i);
 const rest=time?m[2].slice(0,time.index):m[2];
 const site=rest.match(/\s+(Home|Away|Neutral|\([HAN]\))$/i);
 return [m[1],site?rest.slice(0,site.index):rest,site?.[1]||'',time?.[1]||''];
}
export function prepareRows(rows,kind){
 return rows.map(row=>row.length===1?splitLine(clean(row[0]),kind):row.map(clean)).filter(row=>row.some(Boolean));
}
export function candidates(rows,kind,config,{teams,season,fallback}){
 const {index,map,tips}=config,found=[],ignored=[];
 for(const [n,row] of rows.entries()){
  if(n<=index)continue;
  const source=row.join(' · ').slice(0,300);
  if(config.pairs?.length){
   for(const {team,j} of config.pairs){
    const jersey=clean(row[j]).replace(/^#\s*/,'');
    const name=clean(row[j+1]);
    if(/^\d{1,3}$/.test(jersey)&&name)found.push({source:team+' · '+jersey+' · '+name,team:match(teams,team)||'',jersey,name,position:'',year:''});
    else if(name||jersey)ignored.push(team+' · '+jersey+' · '+name);
   }
   if(found.length>500)throw Error('Paste one team at a time.');
   continue;
  }
  const get=f=>clean(row[map[f]]);
  const team=get('team')?match(teams,get('team'))||'':fallback;
  if(kind==='roster'){
   const jersey=get('jersey').replace(/^#\s*/,'');
   const name=get('name')||[get('first'),get('last')].filter(Boolean).join(' ');
   if(!/^\d{1,3}$/.test(jersey)||!name||!/[\p{L}]/u.test(name)){ignored.push(source);continue;}
   const position=({g:'Guard',pg:'Guard',sg:'Guard',guard:'Guard',f:'Forward',sf:'Forward',pf:'Forward',forward:'Forward',c:'Center',center:'Center',wing:'Wing'})[key(get('position'))]||'';
   const year=/^20\d{2}$/.test(get('year'))?get('year'):'';
   found.push({source,team,jersey,name,position,year});
  }else{
   const date=get('day'),day=gameDate(date,season);
   let opponent=get('opponent');
   if(!opponent||(!day&&!/\d/.test(date))){ignored.push(source);continue;}
   const site=venue(get('site'))||(!get('site')&&/^@/.test(opponent)?'Away':'');
   opponent=opponent.replace(/^(@|vs\.?\s+|at\s+)/i,'').replace(/\*+$/,'').trim();
   const levels=tips.length?tips:[{label:'',i:map.time}];
   let any=false;
   for(const {label,i} of levels){
    const value=clean(row[i]);
    if(label&&(!value||/^[-–—]+$/.test(value)))continue;
    const time=localTip(value);
    const issues=[];
    if(!day)issues.push('Check date');
    else if(!/20\d\d|[/-]\d{1,2}[/-]\d\d$/.test(date))issues.push('Verify season year');
    if(!site)issues.push('Choose site');
    if(value&&!time)issues.push('Check tip time');
    if(/tbd|tba|cancel|postpon|tournament|scrimmage|\b[wl]\b\s*\d/i.test(source))issues.push('Check matchup');
    found.push({source,team:label?match(teams,label)||'':team,day,opponent,site,time,issues});
    any=true;
   }
   if(!any)ignored.push(source);
  }
  if(found.length>(kind==='roster'?500:120))throw Error('Select a smaller sheet or paste one team at a time.');
 }
 return {found,ignored};
}
