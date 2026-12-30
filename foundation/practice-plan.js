import {mast} from './identity.js';
import {orderHandle} from './practice-builder.js';
import {fitMinutes} from './training.js';
import {add,group,actions,button,field,submit} from './practice-ui.js';
import {block,blankPlan,templateOf,attendance,captureRoll,duration,states,timeline,today} from './practice-data.js';

export function planEditor(ctx,old=null,source=null,day=today()){
 const {team,season,write,coaches}=ctx;
 const data=old?structuredClone(old.data):blankPlan(team,season,day,source??{});
 const form=ctx.screen(old?'Edit practice':'New practice');
 add(form,'small',team+' · '+season);
 field(form,'Practice title','title',data.title).required=true;
 const grid=group(form);
 field(grid,'Date','day',data.day,'date').required=true;
 const start=field(grid,'Start time','start',data.start,'time');
 start.required=true;
 field(grid,'Location','location',data.location);
 field(form,'Practice focus','focus',data.focus,'textarea',600);
 const toolbar=group(form,'training-fit');
 const summary=add(toolbar,'h3');
 const fit=field(toolbar,'Total minutes','length',duration(data.blocks),'number');
 // The fit field is optional and should never block saving a valid manual agenda.
 fit.type='text';fit.inputMode='numeric';fit.maxLength=3;
 const issue=add(form,'div',null,'training-issue');
 button(toolbar,'Fit time',()=>{
  try{
   const sizes=fitMinutes(data.blocks,Number(fit.value));
   data.blocks.forEach((b,i)=>b.minutes=sizes[i]);
   render();
  }catch(e){issue.textContent=e.message;}
 });
 const agenda=group(form,'training-agenda');
 const list=group(form,'p-blocks');
 const picker=group(form);
 const options=ctx.drills.map((d,i)=>[String(i),d.category+' · '+d.title]);
 const selected=field(picker,'Drill library','drill','0',options);
 button(picker,'Add drill',()=>append(ctx.drills[Number(selected.value)]));
 button(picker,'Custom block',()=>append({title:'',cue:'',minutes:10}));
 function append(drill){
  if(data.blocks.length>=30){summary.textContent='Maximum 30 blocks.';return;}
  data.blocks.push(block(drill));render();
  list.lastChild.querySelector('input').focus();
 }
 function refresh(){
  const mins=duration(data.blocks);
  issue.textContent='';
  agenda.replaceChildren();
  data.blocks.forEach((b,i)=>{
   const jump=button(agenda,(i+1)+' · '+(b.title||'Untitled')+' · '+b.minutes+'m',()=>list.children[i].scrollIntoView({block:'center'}));
   jump.style.flexGrow=Math.max(1,b.minutes);
  });
  const times=start.value&&Number.isFinite(mins)?timeline(start.value,data.blocks):[];
  summary.textContent=mins+' minutes · '+data.blocks.length+' blocks'+(times.length?' · Finish '+times.at(-1).to:'');
  [...list.children].forEach((el,i)=>el.querySelector('small').textContent=(i+1)+' · '+(times[i]?.from||'—'));
 }
 start.oninput=refresh;
 function render(){
  list.replaceChildren();
  data.blocks.forEach((b,i)=>{
   const box=add(list,'article');
   add(box,'small');
   orderHandle(list,box,i,move);
   const inputs=group(box);
   const title=field(inputs,'Block name','block',b.title);
   title.required=true;title.oninput=()=>{b.title=title.value.trim();refresh();};
   const minutes=field(inputs,'Minutes','minutes',b.minutes,'number');
   minutes.required=true;minutes.min=1;minutes.max=180;minutes.step=1;
   minutes.oninput=()=>{b.minutes=Number(minutes.value);refresh();};
   const lead=field(inputs,'Lead coach','lead',b.lead,[['','Unassigned'],...coaches]);
   if(lead.selectedIndex<0){lead.value='';b.lead='';}
   lead.onchange=()=>b.lead=lead.value;
   const cue=field(box,'Instructions','cue',b.cue,'textarea',1000);
   cue.oninput=()=>b.cue=cue.value.trim();
   const tools=actions(box);
   function move(to){
    data.blocks.splice(i,1);data.blocks.splice(to,0,b);render();list.children[to].scrollIntoView({block:"center"});
   }
   button(tools,'Move up',()=>move(i-1)).disabled=i===0;
   button(tools,'Move down',()=>move(i+1)).disabled=i===data.blocks.length-1;
   button(tools,'Copy block',()=>{
    if(data.blocks.length>=30){issue.textContent='Maximum 30 blocks.';return;}
    data.blocks.splice(i+1,0,{...block(b),lead:b.lead});render();
   });
   button(tools,'Remove',()=>{
    if((b.done||b.reps?.attempts)&&!confirm('Remove this block and its recorded results?'))return;
    data.blocks.splice(i,1);render();
   });
  });
  refresh();
 }
 render();
 if(old)field(form,'Status','state',data.state,states);
 submit(form,'Save practice',async v=>{
  const next={...data,title:v.title.trim(),day:v.day,start:v.start,location:v.location.trim(),focus:v.focus.trim(),state:v.state||data.state};
  const saved=await write('plan',next,old);
  ctx.day=next.day;
  planView(ctx,saved);
 });
}

function attendanceEditor(ctx,item){
 const form=ctx.screen('Attendance · '+item.data.title);
 const data=structuredClone(item.data);
 const marks=group(form,'p-marks');
 const tools=actions(form);
 const controls=[];
 function render(){
  controls.length=0;marks.replaceChildren();
  if(!data.roll.length)add(marks,'p','No active players on this team. Open Players and check the roster.');
  for(const row of data.roll){
   const mark=field(marks,'#'+row.jersey+' · '+row.name,row.playerId,row.mark,attendance);
   mark.onchange=()=>row.mark=mark.value;
   controls.push(mark);
  }
 }
 if(!data.roll.length)data.roll=captureRoll(ctx.players,data.team);
 render();
 button(tools,'Mark everyone left as present',()=>{
  for(const control of controls)if(control.value==='Unmarked'){control.value='Present';control.onchange();}
 });
 button(tools,'Include new players',()=>{data.roll=captureRoll(ctx.players,data.team,data.roll);render();});
 add(form,'p','Save to keep this attendance list with the practice. Mark the practice Completed to include it in attendance totals.','p-muted');
 submit(form,'Save attendance',async()=>planView(ctx,await ctx.write('plan',data,item)));
}

function runPractice(ctx,item){
 const data=structuredClone(item.data);
 const form=ctx.screen('Run practice · '+data.title);
 let index=Math.max(0,data.blocks.findIndex(b=>!b.done));
 const current=group(form,'p-clock');
 const steps=group(form,'p-steps');
 const times=data.blocks.map(b=>b.minutes*60000);
 let interval,stop=()=>{};
 function select(i){
  stop();index=i;
  const b=data.blocks[index];
  current.replaceChildren();
  add(current,'small','Block '+(index+1)+' of '+data.blocks.length+' · '+ctx.coach(b.lead));
  add(current,'h2',b.title);
  add(current,'p',b.cue);
  const time=add(current,'b');
  let remaining=times[index],until=0;
  add(current,'div',data.blocks.filter(x=>x.done).length+' complete · '+(data.blocks[index+1]?'Next up · '+data.blocks[index+1].title:'Last block'),'training-next');
  function tick(){
   if(!form.isConnected){clearInterval(interval);return;}
   if(until)remaining=Math.max(0,until-Date.now());
   const s=Math.ceil(remaining/1000);
   time.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
   if(!s){pause();time.textContent='Time up';}
  }
  function pause(){clearInterval(interval);until=0;start.textContent='Start timer';}
  function toggle(){
   if(until){tick();pause();return;}
   if(!remaining)remaining=b.minutes*60000;
   until=Date.now()+remaining;start.textContent='Pause';interval=setInterval(tick,250);tick();
  }
  const tools=actions(current);
  const start=button(tools,'Start timer',toggle,true);
  stop=()=>{if(until)tick();pause();times[index]=remaining;};
  button(tools,'+1 minute',()=>{
   if(until)until+=60000;
   else remaining+=60000;
   tick();
  });
  button(tools,'Reset',()=>{pause();remaining=b.minutes*60000;tick();});
  button(tools,b.done?'Reopen block':'Mark done',()=>{b.done=!b.done;select(Math.min(i+(b.done?1:0),data.blocks.length-1));});
  tick();
  const reps=group(current,'training-reps');
  const count=add(reps,'strong');
  function report(){
   const {makes,attempts}=b.reps||{makes:0,attempts:0};
   count.textContent='Team reps · '+makes+' / '+attempts+(attempts?' · '+Math.round(100*makes/attempts)+'%':'');
  }
  const history=[];
  function record(point){
   const old=b.reps||{makes:0,attempts:0};
   if(old.attempts>=9999)return;
   history.push(old);
   b.reps={makes:old.makes+point,attempts:old.attempts+1};undo.disabled=false;report();
  }
  button(reps,'Success',()=>record(1));
  button(reps,'Miss',()=>record(0));
  const undo=button(reps,'Undo rep',()=>{b.reps=history.pop();undo.disabled=!history.length;report();});
  undo.disabled=true;
  button(reps,'Clear reps',()=>{
   if(b.reps?.attempts&&confirm('Clear recorded reps for this block?')){history.push(b.reps);delete b.reps;undo.disabled=false;report();}
  });
  report();
  steps.replaceChildren();
  data.blocks.forEach((x,j)=>button(steps,(x.done?'✓ ':'')+(j+1)+'. '+x.title,()=>select(j),j===i));
 }
 select(index);
 add(form,'p','Changing drills pauses this timer. Tap Save so staff can see completed drills, repetitions and notes.','p-muted');
 field(form,'Practice recap','recap',data.recap,'textarea',2000);
 field(form,'Status','state',data.state,states);
 submit(form,'Save session',async v=>{
  const updated=await ctx.write('plan',{...data,state:v.state,recap:v.recap},item);
  clearInterval(interval);planView(ctx,updated);
 });
}

export function planView(ctx,item){
 const d=item.data;
 const body=ctx.screen(d.title,false);
 const sheet=group(body,'p-sheet');
 mast(sheet,d.team,'practice');
 add(sheet,'small',[ctx.name,d.team,d.season].join(' · '));
 add(sheet,'h2',d.title);
 const blocks=timeline(d.start,d.blocks);
 add(sheet,'strong',[d.day,d.start+'–'+blocks.at(-1).to,duration(blocks)+' min',d.location,d.state].filter(Boolean).join(' · '));
 add(sheet,'p',d.focus);
 const tools=actions(body);
 button(tools,'Run practice',()=>runPractice(ctx,item),true);
 button(tools,'Attendance',()=>attendanceEditor(ctx,item));
 button(tools,'Edit plan',()=>planEditor(ctx,item));
 if(ctx.season===ctx.current){
  button(tools,'Duplicate',()=>planEditor(ctx,null,d));
  button(tools,'Save as template',()=>{
   const form=ctx.screen('Save as template');
   field(form,'Template name','title',d.title).required=true;
   add(form,'p','The template copies drills and staff assignments. Attendance, notes and results stay with this practice.');
   submit(form,'Save template',async v=>{
    await ctx.write('template',{...templateOf(d),title:v.title.trim()});
    ctx.home('Library');
   });
  });
 }
 button(tools,'Print plan',()=>window.print());
 body.insertBefore(tools,sheet);
 for(const b of blocks){
  const box=add(sheet,'article');
  add(box,'small',[b.from+'–'+b.to,b.minutes+' min',ctx.coach(b.lead)].join(' · '));
  add(box,'h3',(b.done?'✓ ':'')+b.title);
  add(box,'p',b.cue);
 }
 const footer=group(body,'p-private');
 add(footer,'p','Last saved by '+ctx.coach(item.by)+' · '+d.roll.filter(r=>r.mark!=='Unmarked').length+' attendance marks');
 for(const b of d.blocks)if(b.reps?.attempts)add(footer,'p',b.title+' · '+b.reps.makes+' / '+b.reps.attempts+' successful reps');
 if(d.recap){add(footer,'h3','Practice recap');add(footer,'p',d.recap);}
}

export function libraryView(ctx){
 const {area,records}=ctx;
 add(area,'h3','Practice templates');
 const templates=records.filter(r=>r.kind==='template');
 if(!templates.length)add(area,'p','Open a saved practice and choose Save as template to reuse its agenda.');
 for(const {data:d} of templates){
  const row=group(area,'row');
  add(row,'div',d.title+' · '+duration(d.blocks)+' min');
  if(ctx.current===ctx.season)button(row,'Use template',()=>planEditor(ctx,null,d,ctx.day));
 }
 add(area,'h3','Drill library');
 function edit(old){
  const d=old?.data;
  const form=ctx.screen(old?'Edit drill':'New drill');
  field(form,'Drill name','title',d?.title).required=true;
  field(form,'Category','category',d?.category||'General','text',40).required=true;
  const mins=field(form,'Minutes','minutes',d?.minutes||10,'number');
  mins.required=true;mins.min=1;mins.max=180;mins.step=1;
  field(form,'Instructions','cue',d?.cue,'textarea',1000).required=true;
  submit(form,'Save drill',async v=>{
   await ctx.write('drill',{title:v.title.trim(),category:v.category.trim(),cue:v.cue.trim(),minutes:Number(v.minutes)},old);
   ctx.home('Library');
  });
 }
 button(area,'New drill',()=>edit(),true);
 const search=field(area,'Find drill or category','query','','search');
 const list=group(area,'p-library');
 function draw(){
  list.replaceChildren();
  for(const drill of ctx.drills){
   if(!(drill.title+' '+drill.category).toLowerCase().includes(search.value.toLowerCase()))continue;
   const box=add(list,'article');
   add(box,'small',drill.category+' · '+drill.minutes+' min');
   add(box,'h3',drill.title);add(box,'p',drill.cue);
   const row=actions(box);
   if(ctx.current===ctx.season)button(row,'Plan with drill',()=>planEditor(ctx,null,{title:drill.title,blocks:[drill]},ctx.day));
   const source=records.find(r=>r.data===drill);
   if(source)button(row,'Edit drill',()=>edit(source));
  }
  if(!list.children.length)add(list,'p','No drills match.');
 }
 search.oninput=draw;draw();
}
