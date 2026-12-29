export const freshReply=()=>({read:false,film:false,workout:false,progress:0,evaluation:'',attendance:{}});
export function replyAfter(old,next){
 const before=old.sheet;
 if(!before)return freshReply();
 const r={...old.reply};
 if(before.notice!==next.notice)r.read=false;
 if(before.film!==next.film||before.prep!==next.prep)r.film=false;
 if(before.workout!==next.workout)r.workout=false;
 if(before.goal!==next.goal)r.progress=0;
 r.attendance=Object.fromEntries(next.events.filter(e=>before.events.some(p=>JSON.stringify(p)===JSON.stringify(e))&&r.attendance[e.id]).map(e=>[e.id,r.attendance[e.id]]));
 return r;
}
export function credit(row,person){
 const {jersey,pts,ast,fg,fga,three,threes,ft,fta,oreb,dreb,stl,blk,to,foul}=person;
 return {day:row.day,opponent:row.opponent,pts,ast,fg,fga,three,threes,ft,fta,reb:oreb+dreb,stl,blk,to,foul,
  shots:row.shots.filter(s=>s.side===0&&s.jersey===String(jersey)&&s.spot).map(({spot,type,zone})=>({spot,type,zone}))};
}
export function safeFilm(url){
 try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}
}
export function calendar(e){
 const text=s=>s.replaceAll('\\','\\\\').replace(/[;,]/g,c=>'\\'+c).replace(/\r?\n/g,'\\n');
 const day=e.day.replaceAll('-','');
 const start=/^\d{2}:\d{2}$/.test(e.time)?':'+day+'T'+e.time.replace(':','')+'00':';VALUE=DATE:'+day;
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CoachIQ//PlayerIQ//EN','BEGIN:VEVENT','UID:'+text(e.id)+'@playeriq',
  'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART'+start,'SUMMARY:'+text(e.title),
  'LOCATION:'+text(e.location),'DESCRIPTION:'+text(e.instructions),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
