import {summarize,sample,kicks} from '../../foundation/grid-intel.js';
import {spot} from '../../foundation/gridiron.js';

const metric=(label,value)=>'<div><strong>'+value+'</strong><small>'+label+'</small></div>';
const panel=(title,stats,detail='')=>'<section class="brief42"><b>'+title+'</b><div>'+stats+'</div>'+(detail?'<p>'+detail+'</p>':'')+'</section>';
const ratio=(a,b)=>b?a+' of '+b:'—';
function half(rows,side){
 const snaps=sample(rows,side,'First half');
 const quarter=q=>{
  const s=summarize(snaps.filter(r=>r.q===q));
  return metric('Q'+q+' yards per snap · '+s.n+' plays',s.avg)+metric('Q'+q+' dropbacks',ratio(s.passes,s.known));
 };
 return panel((side?'Opponent':'Our offense')+' · first half · '+snaps.length+' snaps',quarter(1)+quarter(2));
}
function starting(log,state,side,range){
 const {starts}=kicks(log,state,side,range);
 const recent=starts.slice(-3),label=side?'Their':'Our';
 return metric(label+' last start',recent.length?spot(recent.at(-1).spot):'—')+
  metric(label+' starts at own 35 or better',ratio(recent.filter(r=>r.spot>=35).length,recent.length));
}
export function fieldBrief(log,state,rows,unit,range){
 if(unit===3)return half(rows,0)+half(rows,1);
 if(unit===2)return panel('Last 3 starts per team after kicks · '+range,starting(log,state,0,range)+starting(log,state,1,range),'Punts and kickoffs only. Excludes return touchdowns and onside kicks.');
 const selected=sample(rows,unit,range);
 if(!selected.length)return '';
 const last=selected.slice(-5),prev=selected.slice(-10,-5),s=summarize(last);
 const trend=prev.length===5?'Previous 5 averaged '+summarize(prev).avg+' yards per snap. ':'';
 const late=summarize(last.filter(r=>r.down>=3));
 const pressure=last.filter(r=>r.pressure).length;
 return panel((unit?'Opponent':'Our offense')+' · last '+s.n+' '+(s.n===1?'snap':'snaps')+' · '+range,
  metric('Yards per snap',s.avg)+metric('3rd & 4th converted',ratio(late.converted,late.n))+
  metric('Dropbacks with recorded pressure',ratio(pressure,s.passes))+metric(unit?'Our takeaways':'Giveaways',s.turnovers),
  trend+'Pressure includes sacks, hurries and tagged pressure.');
}
