import {positions,statuses,validateDirectory} from './roster-data.js';

export const headings=['Jersey','Player name','Team','Position','Grad year','Status','Player ID'];
export const columns=p=>[p.jersey,p.name,p.team,p.position,p.year,p.status,p.id];
const key=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
function choice(options,value){
 const found=options.filter(x=>key(x)===key(value));
 return options.includes(value)?value:found.length===1?found[0]:null;
}
export function previewRoster(rows,players,teams,fallback,uuid=()=>crypto.randomUUID()){
 if(!rows.length)throw Error('Enter a jersey and player name starting in row 6.');
 const result=new Map(players.map(p=>[p.id,p]));
 const seen=new Set(),changes=[];
 for(const {line,values} of rows){
  const fail=message=>{throw Error('Row '+line+' · '+message);};
  const [jersey,name,teamText,position,year,status,id]=values.map(x=>x.trim());
  if(!name||name.length>80||/[\r\n\t]/.test(name))fail('Use a name on one line, up to 80 characters.');
  if(!/^\d{1,3}$/.test(jersey))fail('Enter a jersey number from 0 to 999.');
  if(year&&!/^20\d{2}$/.test(year))fail('Enter a four-digit graduation year or leave it blank.');
  const team=choice(teams,teamText||fallback);
  if(!team)fail('Check the team name or choose a default team.');
  let old;
  if(id){
   old=players.find(p=>p.id===id);
   if(!old)fail('This player doesn’t match a record at this school. Download the current roster and edit that copy.');
  }else{
   const matches=[...result.values()].filter(p=>key(p.name)===key(name));
   if(matches.length){
    if(matches.length!==1||matches[0].team!==team||matches[0].jersey!==jersey)
     fail('A player already has this name. Edit their row in the current roster file. If this is a different player, add them manually in Players.');
    old=matches[0];
   }
  }
  const next={...old,id:old?.id||uuid(),name,jersey,team,
   position:choice(positions,position||old?.position||'Unspecified'),
   status:choice(statuses,status||old?.status||'Active'),year:year||old?.year||''};
  if(!next.position||!next.status)fail('Choose a position and status from the template menus.');
  if(seen.has(next.id))fail('This player appears twice. Keep one row and remove the duplicate.');
  seen.add(next.id);
  const same=old&&columns(old).every((v,i)=>v===columns(next)[i]);
  if(old&&!same&&!id)fail('Download the current roster to update existing players by ID.');
  changes.push({line,old,next,action:!old?'Add':same?'Keep':'Update'});
  result.set(next.id,next);
 }
 const merged=[...result.values()];
 validateDirectory({version:1,players:merged},teams);
 return {players:merged,changes};
}
