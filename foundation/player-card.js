import {mast} from './identity.js';
import {add,group,actions,button,field,table} from './practice-ui.js';
import {progress} from './practice-data.js';
import {shooting,line,gameNumbers,ranges,tracks,trackFor} from './practice-intel.js';
import {buildSession} from './training.js';
import {planEditor} from './practice-plan.js';

export function positionPlan(ctx,person,root){
 const details=add(root,'details',null,'role-track');
 add(details,'summary','Position program · four sessions');
 const choice=field(details,'Position track','track',trackFor(person.position),Object.keys(tracks));
 const list=group(details,'role-steps');
 function show(){
  list.replaceChildren();
  tracks[choice.value].forEach((focus,i)=>{
   const draft=buildSession(focus,45);
   const step=group(list,'training-focus');
   add(step,'small','SESSION '+(i+1)+' / 45 MIN');
   add(step,'h3',focus);
   add(step,'p',draft.focus);
   button(step,'Draft '+focus,()=>planEditor(ctx,null,draft,ctx.day));
  });
 }
 choice.onchange=show;show();
 add(details,'p','Choose a session to draft a team agenda. No player information is copied.');
}

export function reportCard(ctx,person,workouts,profile,attended,all){
 const body=ctx.screen('Player report',false);
 const controls=actions(body);
 button(controls,'Print player report',()=>window.print(),true);
 const sheet=group(body,'p-sheet player-card');
 mast(sheet,ctx.team);
 const hero=group(sheet,'training-hero');
 add(hero,'small',[ctx.name,ctx.team,ctx.season].join(' / '));
 add(hero,'h2',person.name);
 add(hero,'p',[person.position,'Attendance '+(attended?.rate||'—'),(profile?.met||0)+' goals met'].filter(Boolean).join(' · '));
 const active=()=>body.isConnected&&ctx.panel.open;
 const compare=group(sheet,'report-compare');
 function draw(players=[]){
  compare.replaceChildren();
  add(compare,'h3','Workout and game shooting');
  const games=gameNumbers(players);
  table(compare,['Shot','Workouts','Games'],ranges.map((r,i)=>[
   i===1?'Midrange / game 2PT':r,line(shooting(workouts,r)),line(games[i])
  ]));
  add(compare,'p',players.length+' linked or confirmed player lines. Game twos include finishes at the rim. Rates use all recorded attempts.','p-muted');
 }
 draw();
 if(ctx.compare){
  const review=group(body,'review-links');
  const load=button(controls,'Compare games',async()=>{
   load.disabled=true;review.textContent='Reading finals…';
   try{
    const rows=await ctx.compare(active);
    if(!active())return;
    review.replaceChildren();
    const linked=rows.flatMap(r=>r.people.filter(p=>p.linked&&p.key==='id:'+person.id));
    const shared=rows.filter(r=>r.source==='Shared iPads'&&r.people.length);
    const selected=new Map();
    draw(linked);
    add(review,'p',linked.length+' verified lines · Only complete, score-matched finals qualify.');
    if(shared.length){
     const details=add(review,'details');
     add(details,'summary','Confirm shared games ('+shared.length+')');
     add(details,'p','Check player and season for each game. Shared logs lack permanent player IDs. Choices apply to this report only.');
     shared.forEach((r,i)=>{
      const select=field(details,r.day+' · '+r.opponent+' · '+r.us+'–'+r.them,'match'+i,'',[['','Skip game'],...r.people.map((p,j)=>[String(j),p.label])]);
      select.onchange=()=>{
       if(select.value==='')selected.delete(i);
       else selected.set(i,r.people[Number(select.value)]);
       draw([...linked,...selected.values()]);
      };
     });
    }
   }catch{review.textContent='Could not read finals. Check your results access and connection.';load.disabled=false;}
  });
  body.insertBefore(review,sheet);
 }
 const chart=shooting(workouts,'Three-point');
 if(chart.total){
  add(sheet,'h3','Three-point workouts by spot');
  table(sheet,['Spot','Makes / shots'],chart.zones.map(z=>[z.label,line(z)]));
  if(chart.priority)add(sheet,'p','Lowest rate with 5+ attempts · '+chart.priority.label+' · '+line(chart.priority));
 }
 const goals=all.filter(r=>r.kind==='goal'&&r.data.team===ctx.team&&r.data.season===ctx.season);
 if(goals.length){
  add(sheet,'h3','Goal progress');
  table(sheet,['Goal','Baseline','Current','Target'],goals.map(({data:g})=>[g.title+' · '+g.unit,g.baseline,progress(g).current,g.target]));
 }
 if(profile?.ratings.size){
  add(sheet,'h3','Skill reviews · out of 5');
  table(sheet,['Skill','First','Latest','Reviews'],[...profile.ratings].map(([name,items])=>[name,items.at(-1).rating,items[0].rating,items.length]));
 }
 if(profile?.focus){
  const focus=add(sheet,'article');
  add(focus,'small','NEXT SESSION');
  add(focus,'h3',profile.focus);
  add(focus,'p',buildSession(profile.focus,60).focus);
 }
 add(body,'p','Private staff report. Review before printing. Written evaluation notes stay off the printout.','p-muted');
}
