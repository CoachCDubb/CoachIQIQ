import {add,actions,button,field,group,submit} from './practice-ui.js';
import {today,shift} from './practice-data.js';

const assessments=[
 ['Shooting','Free throws','Shoot two sets of five with the same routine. Count makes.'],
 ['Shooting','Five-spot shooting','Shoot twice from each of five marked spots. Count makes. Repeat at the same distance.'],
 ['Finishing','Weak-hand finishes','Attack from the wing using the weak hand. Count controlled makes with that hand.'],
 ['Ball handling','Pressure advances','Play 1-on-1 in a channel. Count clean advances across half court without a turnover.'],
 ['Passing','Passes on target','Alternate wings. Hit the moving receiver in stride without a bobble. Count clean catches.'],
 ['Defense','Containment','Close out to a wing. Count reps that prevent a paint touch for three dribbles without a foul.'],
 ['Rebounding','Seal and secure','On a shot, establish position and secure the ball with two hands. Count complete possessions.'],
 ['Decision making','Two-on-one reads','Attack a single defender. Count correct pass or finish decisions regardless of the shot result.']
];
export const testUnit='successful reps / 10';

export function skillTest(ctx,person,item){
 const form=ctx.screen(person.name+' · Ten-rep test');
 add(form,'p','Private development record · Save only after reviewing all ten reps.','p-muted');
 const old=item?.data;
 const choice=old?null:field(form,'Test','test','0',assessments.map(([,name],i)=>[String(i),name]));
 const card=group(form,'training-hero');
 const title=add(card,'small');
 const cue=add(card,'p');
 const score=add(card,'h2');score.setAttribute('role','status');
 const marks=group(card,'training-ten');
 const reps=[];
 const buttons=actions(card);
 const hit=button(buttons,'Success',()=>record(true));
 const miss=button(buttons,'Miss',()=>record(false));
 const undo=button(buttons,'Undo rep',()=>{reps.pop();render();});
 function record(pass){if(reps.length<10)reps.push(pass);render();}
 function render(){
  title.textContent=old?.title||assessments[choice.value][1];
  cue.textContent=old?.action||assessments[choice.value][2];
  marks.replaceChildren();
  for(let i=0;i<10;i++){
   const mark=add(marks,'b',reps[i]===undefined?i+1:reps[i]?'✓':'×');
   if(i<reps.length)mark.dataset.hit=String(reps[i]);
  }
  score.textContent=reps.filter(Boolean).length+' successful · '+reps.length+' of 10 taken';
  hit.disabled=miss.disabled=reps.length===10;undo.disabled=!reps.length;
  if(choice)choice.disabled=!!reps.length;
 }
 if(choice)choice.onchange=render;
 render();
 if(old){
  add(form,'p','Target · '+old.target+' / 10');
  field(form,'Progress note','note','','textarea',600);
 }else{
  const grid=group(form);
  const target=field(grid,'Goal out of 10','target',8,'number');
  target.required=true;target.min=1;target.max=10;target.step=1;
  field(grid,'Target date','day',shift(today(),28),'date').required=true;
 }
 submit(form,old?'Save test result':'Save baseline and goal',async v=>{
  if(reps.length!==10)throw Error('Complete all ten reps first.');
  const value=reps.filter(Boolean).length;
  if(old){
   if(today()<(old.log.at(-1)?.day||''))throw Error('Check the device date before saving.');
   await ctx.write('goal',{...old,log:[...old.log,{day:today(),value,note:v.note,by:ctx.uid}]},item);
  }else{
   const [skill,title,action]=assessments[choice.value];
   if(value>=Number(v.target))throw Error(value===10?'Perfect set. Return to Development and try a harder test.':'Choose a target above this baseline.');
   if(v.day<today())throw Error('Choose today or a future date.');
   await ctx.write('goal',{team:ctx.team,season:ctx.season,playerId:person.id,skill,title,action,
    unit:testUnit,baseline:value,target:Number(v.target),day:v.day,log:[]});
  }
  ctx.home('Development');
 });
}
