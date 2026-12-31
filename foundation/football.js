export const footballRoles=['Offensive coordinator','Defensive coordinator','Special teams coordinator','Position coach','Assistant coach','Manager','Statistician','Read only'];
export const rulesets={'High school':'12-minute quarters','College':'15-minute quarters','Professional':'15-minute quarters'};
export const availability=['Available','Limited','Out','Unconfirmed'];
export const headings=['Name','Number','Grade','Offense','Defense','Special teams','Availability'];
export const columns=['name','number','grade','offense','defense','special','status'];
const aliases=[['name','player','playername','fullname','athlete','athletename'],['number','no','jersey','jerseynumber','uniform','jerseyno','num','#'],['grade','class','year','yr'],['offense','off','offpos','offensiveposition','offenseposition'],['defense','def','defpos','defensiveposition','defenseposition'],['specialteams','st','special','specialteamsposition'],['availability','status']];
const clean=x=>String(x??'').trim().replace(/\s+/g,' ');
const key=x=>clean(x).toLowerCase();
export function player(data){
 const p={};
 columns.forEach((k,i)=>{
  p[k]=clean(data[k]);
  if(p[k].length>(i===0?80:30))throw Error('Shorten '+headings[i]+'.');
 });
 if(!p.name)throw Error('Enter a player name.');
 p.status=availability.find(a=>key(a)===key(p.status||'Unconfirmed'));
 if(!p.status)throw Error('Use Available, Limited, Out or Unconfirmed.');
 if(p.number&&!/^\d{1,3}$/.test(p.number))throw Error('Use a jersey number or leave it blank.');
 return p;
}
export function duplicates(players){
 const seen=new Set(),numbers=new Set();
 for(const p of players)if(p.number){
  const n=Number(p.number);
  if(seen.has(n))numbers.add(n);
  seen.add(n);
 }
 return [...numbers];
}
const positionUnits={
 offense:['QB','RB','FB','HB','WR','TE','OL','LT','RT','OT','OG','C','LG','RG','G','T','H','ATH-O'],
 defense:['DL','DE','DT','NT','LB','MLB','ILB','OLB','DB','CB','S','FS','SS','EDGE','SAF','ATH-D'],
 special:['K','P','KR','PR','LS','PK','KOS','HOLDER']
};
export function positions(p){
 return [...new Set([p.offense,p.defense,p.special].flatMap(x=>(x||'').split(/[,;\/|]+/).map(t=>clean(t).toUpperCase())).filter(Boolean))];
}
export function rosterPreview(rows,saved,team){
 let headers,first,last,indexes,position,level;
 const start=rows.findIndex(row=>{
  headers=row.map(x=>key(x).replace(/[^a-z0-9#]/g,'').replace('jersey#','jersey'));
  first=headers.findIndex(x=>['first','firstname'].includes(x));
  last=headers.findIndex(x=>['last','lastname'].includes(x));
  position=headers.findIndex(x=>['position','pos','positions'].includes(x));
  level=headers.findIndex(x=>['team','level','squad'].includes(x));
  indexes=aliases.map(names=>headers.findIndex(h=>names.includes(h)));
  return (indexes[0]>=0||first>=0&&last>=0)&&(position>=0||indexes.slice(1).some(i=>i>=0));
 });
 if(start<0)throw Error('Include a Name column and another heading such as Number. Try the football template.');
 const added=[],skipped=[];
 const existing=new Map(saved.map(x=>[key(x.name),x]));
 rows.slice(start+1).forEach((row,i)=>{
  if(!row.some(x=>clean(x)))return;
  try{
   const values=Object.fromEntries(columns.map((c,j)=>[c,row[indexes[j]]]));
   if(team&&level>=0&&clean(row[level])&&key(row[level])!==key(team))throw Error('Use one team per sheet. Select '+team+' players only.');
   if(position>=0&&clean(row[position])){
    for(const code of positions({offense:clean(row[position])})){
     const unit=Object.keys(positionUnits).find(k=>positionUnits[k].includes(code));
     if(!unit)throw Error('Put '+code+' under Offense, Defense or Special teams in the template.');
     values[unit]=[...new Set([clean(values[unit]),code].filter(Boolean))].join(' / ');
    }
   }
   if(indexes[0]<0)values.name=[row[first],row[last]].map(clean).join(' ');
   const p=player(values),prev=existing.get(key(p.name));
   if(prev){
    if(prev.number!==p.number)throw Error(p.name+' already has a different number. Review the player or add an initial.');
    skipped.push(p.name);
   }else{added.push(p);existing.set(key(p.name),p);}
  }catch(e){throw Error('Row '+(start+i+2)+' · '+e.message);}
 });
 if(saved.length+added.length>300)throw Error('Each team can have up to 300 players. Check the selected team.');
 return {added,skipped};
}
