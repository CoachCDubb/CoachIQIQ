import {zones} from '../offline-app/dist/basketball.js';

function attempt(side,period,jersey,type,x,y){
 const spot=Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=500&&y>=0&&y<=420?{x,y}:null;
 const zone=spot?zones([{spot,type}])[0].label:'Unmapped';
 return {side,period:Number.isInteger(period)?period:null,jersey:String(jersey??''),type,spot,zone,
  made:type.startsWith('made'),value:Number(type.at(-1))};
}

export function trackerShots(log){
 return log.flatMap(p=>p.voided||!['offense','defense'].includes(p.teamSide)?[]:
  (p.playEvents||[]).filter(e=>/^(made|miss)[23]$/.test(e.type)).map(e=>
   attempt(p.teamSide==='offense'?0:1,p.period,e.jersey,e.type,e.spot?.x,e.spot?.y)));
}

// Device scoring stores exact half-court coordinates directly on the play.
export function courtShots(events){
 return events.filter(e=>!e.void&&e.kind==='fg').map(e=>({
  ...attempt(e.side,e.period,e.player,(e.made?'made':'miss')+e.value,e.spot?.x,e.spot?.y),
  id:e.id,game:0,key:e.player?e.side+'-'+e.player:undefined,label:e.player?'#'+e.player:'Team only'
 }));
}

export function boardShots(state){
 return state.log.filter(e=>!e.void&&e.kind==='fg'&&[2,3].includes(e.value)).map(e=>{
  const loc=state.spots.get(e.id);
  return attempt(e.side,e.period,e.player,(e.made?'made':'miss')+e.value,
   Number.isFinite(loc?.x)?loc.x*5:null,Number.isFinite(loc?.y)?loc.y*4.2:null);
 });
}

export function seasonShots(rows){
 return rows.flatMap((g,game)=>{
  if(!g.teams)return [];
  const byNumber=new Map(g.people.map(p=>[p.jersey,p]));
  return (g.shots||[]).map(s=>{
   const player=s.side===0?byNumber.get(s.jersey):null;
   return {...s,game,key:player?.key,label:player?.label||(s.jersey?'#'+s.jersey:'Uncredited')};
  });
 });
}

export function shotReport(shots,{side=0,key,game,period,value,zone}={}){
 const sample=shots.filter(s=>s.side===side&&(!key||key===s.key)&&(game==null||game===s.game)&&
  (!period||period===s.period)&&(!value||s.value===value));
 const mapped=sample.filter(s=>s.spot);
 const areas=zones(mapped).sort((a,b)=>b.n-a.n);
 const selected=zone?sample.filter(s=>s.zone===zone):sample;
 const points=selected.reduce((sum,s)=>sum+(s.made?s.value:0),0);
 return {sample,mapped,areas,selected,points,made:selected.filter(s=>s.made).length};
}
