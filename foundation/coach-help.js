import {clips,lessons} from './coach-lessons.js';

const words=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/ +/);
const aliases={upload:'load',import:'load',connect:'pair',connected:'pair',substitutions:'substitution',subs:'substitution',sub:'substitution',wifi:'wi fi',internet:'wi fi',connection:'wi fi',dropped:'lost',drops:'lost',connectivity:'wi fi',ipads:'ipad',scoring:'score',syncing:'sync',mistake:'correct',mistakes:'correct',undo:'correct',recovery:'offline',pairing:'pair',managers:'manager',rosters:'roster',schedules:'schedule',excel:'documents',pdfs:'documents',scores:'score'};
export function searchLessons(query){
 const filler=new Set(['a','an','to','i','is','can','how','do','does','my','the','we','where','our','on','for','in','me','please','get','need','want','what','when','if']);
 const terms=words(query).filter(w=>!filler.has(w)).map(w=>Object.hasOwn(aliases,w)?aliases[w]:w);
 return lessons.filter(([chapter,,title,body])=>{
  const extra={
   'Set up your season':'load roster schedule spreadsheet',
   'Bring in your documents':'load roster schedule spreadsheet excel pdf',
   'Make a substitution':'swap change player sub players',
   'Handle lost Wi-Fi':'lost internet wifi offline disconnected down stopped working lose out',
   'Record a basket':'points make shot score basket',
   'Choose your stations':'assign manager duties ipad',
   'Pair the manager iPad':'second ipad pair device code login manager sign in helper',
   'Correct a mistake':'correct points fix wrong score delete play undo',
   'Post the final':'end finish game final score',
  };
  const haystack=words([clips[chapter][1],title,body,extra[title]].join(' ')).join(' ');
  return terms.every(t=>haystack.includes(t));
 });
}

const direct=()=>!!globalThis.webkit?.messageHandlers?.program;
const joinTip='Stay signed out. In the installed app open Game Day → Join game. Enter the code shown on the lead iPad.';
const leadTip='The program owner opens an unused scheduled game online. Tap Start game · 2–8 iPads → choose duties → Show join code. Compare the numbers on both iPads before tapping Numbers match.';
export function setupSteps({member=false,owner=false,teams=false,games=false}={}){
 if(!member)return [
  ['Join a staff','Open the private link from your head coach. Sign in with the invited email and request access. Wait for approval.'],
  ['Start a program','Head coach? Choose Create program on your first visit, or + Program above your team banner. Check for an existing program first. Choose a sport, enter the school and season, then add a level like Varsity.'],
  ['Keep stats for one game',direct()?joinTip:'Stay signed out. Choose Pair iPad and show the code to your coach.']];
 const steps=[];
 if(owner&&!teams)steps.push(['Add your first team','Start with one level, such as Varsity. You can add the others later.','team','Add a team']);
 if(owner&&teams)steps.push(['Check your roster and schedule','Pick a team. Upload your roster or schedule, or paste a table with headings. Check jersey numbers and dates before saving.','onboard','Season setup']);
 if(teams)steps.push(['Find your game',games?direct()?'Check the date and opponent. The program owner can tap Start game · 1 iPad for solo scoring. '+leadTip:'Check the opponent, team and date. Scoring alone? Tap Start / resume. Sharing the work? Ask the head coach to open Assign stats first.':'The schedule is empty. A coach with schedule access can use + Game.','nav','Game Day','Game Day']);
 if(games)steps.push(['Get your other iPads ready',direct()?joinTip:'Check the opponent, players and who records each stat. A manager helping for one game stays signed out and taps Pair iPad.','walkthrough','Program walkthrough']);
 steps.push(['Check this iPad','Run checks online before going to the gym. Keep a paper scorebook at the table.','pilot','Device checks']);
 return steps;
}

function add(parent,tag,text,cls){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(cls)node.className=cls;
 parent.append(node);
 return node;
}
function button(parent,text,click,cls){
 const b=add(parent,'button',text,cls);
 b.type='button';b.onclick=click;return b;
}
const displayKey='coachiq.largeControls';
export function largeControls(enabled){
 document.body.classList.toggle('coach-large',enabled);
 const toggle=document.getElementById('sizeToggle');
 if(toggle){
  toggle.setAttribute('aria-pressed',String(enabled));
  toggle.textContent=enabled?'✓ Larger buttons':'Larger buttons';
 }
 for(const b of document.querySelectorAll('[data-coach-size],[data-act=larger]')){
  b.setAttribute('aria-pressed',String(enabled));
  b.textContent=enabled?'Larger controls · On':'Larger controls · Off';
 }
 try{localStorage.setItem(displayKey,enabled?'1':'0');}catch{}
}
export function restoreSize(){
 try{if(localStorage.getItem(displayKey)==='1')largeControls(true);}catch{}
}

// The rehearsal is intentionally in-memory. No program, account or scorekeeper is connected.
const rounds=[
 ['Score a basket','The Comets win the tip. Tap #4 Reed, then Make 2 PT.',['#4 Reed','#12 Lee','#23 Ellis'],['Make 2 PT','Make 3 PT','Miss 2 PT'],['#4 Reed','Make 2 PT']],
 ['Fix a mistake','That shot was a three. Tap Undo last to take the two points off the board.',['Undo last','Keep play'],[],['Undo last']],
 ['Give the right credit','Choose Reed again and record the three.',['#4 Reed','#12 Lee','#23 Ellis'],['Make 2 PT','Make 3 PT','Miss 2 PT'],['#4 Reed','Make 3 PT']],
 ['Track a rebound','Flintvale misses. Tap #12 Lee, then Defensive rebounds.',['#4 Reed','#12 Lee','#23 Ellis'],['Offensive rebounds','Defensive rebounds'],['#12 Lee','Defensive rebounds']],
 ['Record a foul','Tap #23 Ellis, then Personal fouls.',['#4 Reed','#12 Lee','#23 Ellis'],['Team-only fouls','Personal fouls'],['#23 Ellis','Personal fouls']],
 ['Make a substitution','Tap Quick sub. Take Ellis out and put Park in.',['Quick sub'],['Out #23 Ellis','Out #4 Reed'],['Quick sub','Out #23 Ellis','In #15 Park'],['In #15 Park','In #31 Page']],
 ['Check both devices','One play is still pending. Keep the board open and reconnect. Never enter it twice.',['Reconnect','Re-enter play','Close board'],[],['Reconnect']],
 ['Compare the score','Both iPads show 3–0 and zero pending. The book agrees. Where do you check the team totals?',['Play log','Box score','Rotation'],[],['Box score']],
 ['Finish the rehearsal','The scorebook matches. In a real shared game the lead uses Game settings to post the final.',['Game settings','Entry'],['Next period','Post final'],['Game settings','Post final']]
];
const situations=[
 'Reed makes a two for the Comets.',
 'The referee signals a three. Remove the last basket.',
 'Credit the corrected basket to Reed.',
 'Flintvale misses. Lee secures the ball.',
 'The referee calls a personal foul on Ellis.',
 'Park checks in for Ellis.',
 'One play is waiting to upload. Wi-Fi is back.',
 'The book shows 3–0. Find the team totals.',
 'Time has expired. All devices agree. Finish the game.'
];
const outcomes=['Two points for Reed','Basket removed','Three points for Reed','Lee · 1 defensive rebound','Ellis · 1 personal foul','Park in for Ellis','Both iPads · 0 pending','Book matched · 3–0','Rehearsal complete'];
export function drillState(step,part){
 const round=rounds[step];
 return {score:step===1?2:step>=3?3:0,done:!round,title:round?.[0],cue:round?.[1],
  choices:round?.[part===2?5:2+part]||[],target:round?.[4][part],previous:outcomes[step-1]};
}
function rehearsal(root,finish,independent=false){
 let step=0,part=0;
 const review=new Set();
 function restart(){step=part=0;review.clear();draw();}
 const score=add(root,'div',null,'lesson-score');
 add(score,'small','PRACTICE ONLY  /  Nothing is saved');
 const points=add(score,'strong');
 const progress=add(root,'progress');progress.max=rounds.length;
 progress.setAttribute('aria-label','Practice game progress');
 const task=add(root,'div');task.tabIndex=-1;
 const flash=add(root,'p','','lesson-feedback');flash.setAttribute('role','status');
 const footer=add(root,'div',null,'lesson-row');
 button(footer,'Start over',restart);
 button(footer,'Leave practice',finish);
 function draw(){
  const state=drillState(step,part);
  points.textContent='Comets   '+state.score+' – 0   Flintvale';
  progress.value=step;task.replaceChildren();flash.textContent='';
  add(task,'small',state.done?'9 OF 9 COMPLETE':(independent?'YOUR TURN · ':'')+'STEP '+(step+1)+' OF '+rounds.length);
  add(task,'h2',state.done?'Final score · Comets win 3–0':independent?'What would you tap?':state.title);
  if(state.done){
   add(task,'p','Reed scored 3. Lee had 1 rebound. Ellis had 1 foul. Park came in for Ellis.');
   add(task,'p','You finished the sample game. For your first live game, check every iPad against the paper book before posting.');
   if(independent)add(task,'p',review.size?'Practice again · '+[...review].map(i=>rounds[i][0]).join(' · '):'All nine plays completed without hints or retries.');
   button(task,independent?'Play again with hints':'Try again without hints',()=>{
    independent=!independent;restart();
   },'primary');
  }else{
   add(task,'p',independent?situations[step]:state.cue);
   if(independent)button(task,'Show a hint',()=>{review.add(step);flash.textContent=state.cue;});
   if(part)add(task,'b','Selected · '+rounds[step][4].slice(0,part).join(' → '));
   const choices=add(task,'div',null,'lesson-row');
   for(const name of state.choices)button(choices,name,()=>{
    if(!choices.isConnected)return;
    if(name!==state.target){
     review.add(step);
     flash.textContent=independent?'No change. Try again or tap Show a hint.':'No change. Try “'+state.target+'”.';return;
    }
    if(++part===rounds[step][4].length){step++;part=0;}
    draw();
   });
  }
  if(state.previous)flash.textContent='✓ '+state.previous;
  task.focus({preventScroll:true});root.parentElement.scrollTop=0;
 }
 draw();
}

export const questions=[
 ['Which button starts my game?', 'Open Game Day and check the team, opponent and date. If you’re scoring alone, tap Start / resume. If your coach already assigned stats, tap Shared stats. Use one scoring method for the whole game.'],
 ['Does a manager need to sign in?', 'No. For one game, the coach opens Assign stats, adds the manager’s name and publishes the duties. The manager stays signed out and taps Pair iPad. The coach enters that code on the manager’s card.'],
 ['What if Wi-Fi drops?', 'Keep the game open and stay signed in. On Shared stats, tap the connection status to review unsent plays. Reconnect and wait for Synced. Check the play log before recording a play again. If the device can’t save, switch to paper.'],
 ['Can another iPad take over?', 'For one scorer, wait for Synced on the first iPad and stop entering plays there. On the next device, open the same game under Game Day → More → Cloud recovery. Compare the score and period before taking over. For shared stats, change duties in Assign stats instead.'],
 ['Where are single-iPad backup and roster options?', 'Under Game Day, open More → Tracker options for that game. Cloud backup needs school approval. Choose offline sign-in only on a personal device. Start / resume opens a saved live game directly.'],
 ['How do I change the Coach Board?', 'In the single tracker, tap Coach → Customize. Pick Live, Timeout or Halftime, choose a layout and tap Save board. Choose Alerts to change which notices appear. The program owner can set a default in Settings → Customize Coach Board.'],
 ['What do the numbers mean?', 'Points per possession (PPP) means points divided by possessions. Offensive rebounds keep a possession going. A stop means the opponent scored no points on a possession. A player gets credit only for stats recorded under their number.'],
 ['Where did my finished game go?', 'Open History. Check the team filter and search for the opponent or date. Tap Box score for shared stats or Game report for a single scorer. If it’s missing, check the original device before entering the game again.']
];

export function openScrimmage(){
 const shell=add(document.body,'dialog',null,'sample-court');
 shell.setAttribute('aria-label','Practice iPad scoring');
 const bar=add(shell,'div');
 add(bar,'strong','Sample game · Plays clear when you leave');
 button(bar,'Exit practice',()=>shell.close());
 const frame=add(shell,'iframe');
 frame.title='Practice iPad scoring';
 frame.setAttribute('sandbox','allow-scripts');
 frame.srcdoc=PRACTICE_HTML;
 shell.onclose=()=>shell.remove();
 shell.showModal();
}
export function coachHelp(context={},open,initial=0){
 const dialog=add(document.body,'dialog',null,'coach-help');
 dialog.setAttribute('aria-label','Coach help');
 const top=add(dialog,'div',null,'lesson-top');
 const brand=add(top,'div');add(brand,'small','COACHSENSE   /   BASKETBALL');add(brand,'h2','Coach help');
 button(top,'Close',()=>dialog.close());
 const tabs=add(dialog,'div',null,'lesson-tabs');
 const body=add(dialog,'div',null,'lesson-body');
 let query='',playing,request,url,cached,chapterIndex;
 const stop=()=>{
  request?.abort();
  if(url)URL.revokeObjectURL(url);
  url=null;
  if(playing){playing.onloadedmetadata=playing.ontimeupdate=playing.onerror=null;playing.pause();playing.removeAttribute('src');playing.load();playing=null;}
 };
 dialog.onclose=()=>{stop();cached=null;dialog.remove();};
 const buttons=['Start here','Videos','Try a game'].map((label,i)=>button(tabs,label,()=>select(i)));
 function select(i,independent=false){
  dialog.onBackdrop=i===2?()=>{if(confirm('Leave this practice game and start over next time?'))select(0);}:null;
  stop();body.replaceChildren();dialog.scrollTop=0;
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
  if(i===2)return rehearsal(body,()=>select(0),independent);
  if(i===1)return library();
  const hero=add(body,'div',null,'lesson-score');
  add(hero,'strong','Learn by keeping score');
  add(hero,'p','Run a short game on the lead iPad screen. Practice alone with both teams and all stats. No sign-in or second device needed.');
  button(hero,'Try iPad scoring',openScrimmage);
  add(hero,'p','Prefer a quick quiz? Try nine plays with sample teams. You won’t change your team’s records.');
  button(hero,'Start practice game',()=>select(2));
  button(hero,'Try without hints',()=>select(2,true));
  const size=button(body,'',()=>largeControls(!document.body.classList.contains('coach-large')));
  size.dataset.coachSize='';
  const enabled=document.body.classList.contains('coach-large');
  size.textContent='Larger controls · '+(enabled?'On':'Off');size.setAttribute('aria-pressed',String(enabled));
  add(body,'h3',context.member?'Before your next game':'Which role is yours?');
  for(const [title,text,act,label,id] of setupSteps(context)){
   const row=add(body,'div',null,'lesson-step');
   add(row,'b',title);add(row,'p',text);
   if(act&&open)button(row,label,()=>{dialog.close();open({act,id});});
  }
  add(body,'h3','Common questions');
  const help=direct()?[
   [questions[0][0],'In Program → Game Day, the program owner can tap Start game · 1 iPad for solo scoring. '+leadTip],
   [questions[1][0],'No. '+joinTip],
   [questions[2][0],'Keep the game open. Leave Wi-Fi and Bluetooth on. The direct link works without internet. If disconnected, keep both apps open nearby. Check waiting plays before entering anything again.'],
   ['How do we finish?','Check both scores and wait for Synced. Manager taps Ready for final. Lead taps Finish game → Save final. Go online and wait for Final saved to school before clearing either device.'],
   ...questions.slice(4)
  ]:questions;
  for(const [title,answer] of help){
   const item=add(body,'details');
   add(item,'summary',title);
   add(item,'p',answer);
  }
  add(body,'p','Can’t find a button? Check your school and team. Ask the head coach if you need access.');
 }
 function library(){
  const search=add(body,'input');search.type='search';search.placeholder='Search for a task, like “subs” or “pair”';
  search.setAttribute('aria-label','Search coach lessons');search.value=query;
  const count=add(body,'small');count.setAttribute('role','status');
  const results=add(body,'div');
  function filter(){
   query=search.value;results.replaceChildren();
   const rows=searchLessons(query);
   count.textContent=rows.length?rows.length+(rows.length===1?' lesson':' lessons')+' · Watch online or read the steps offline.':'Try a shorter search, like “score”, “roster” or “Wi-Fi”.';
   if(!rows.length)button(results,'Show all lessons',()=>{search.value='';filter();search.focus();});
   for(const [i,[,name]] of clips.entries()){
    const matches=rows.filter(r=>r[0]===i);
    if(!matches.length)continue;
    const group=add(results,'details');
    group.open=!!query.trim()||i===0;
    add(group,'summary',name+' · '+matches.length);
    for(const row of matches)button(group,row[2],()=>watch(row));
   }
  }
  search.oninput=filter;filter();
 }
 function watch(row){
  stop();body.replaceChildren();dialog.scrollTop=0;
  const [i,time,title]=row;
  dialog.onBackdrop=()=>back.click();
  const back=button(body,'← All lessons',()=>{select(1);body.querySelector('input').focus();});
  const strip=add(body,'div',null,'lesson-chapter');
  add(strip,'small','CoachSense Basketball · '+(i+1)+' of '+clips.length);
  add(strip,'strong',clips[i][1]);
  const chapterTitle=add(body,'h3',title);
  const video=playing=add(body,'video');video.controls=true;video.playsInline=true;
  video.setAttribute('aria-label',clips[i][1]);
  const status=add(body,'small','Plays from the selected lesson through the rest of this chapter.');
  const script=add(body,'div',null,'lesson-step');
  const heading=add(script,'b'),text=add(script,'p');
  const update=r=>{chapterTitle.textContent=r[2];heading.textContent='Step '+(chapter.indexOf(r)+1)+' of '+chapter.length;text.textContent=r[3];};
  const chapter=lessons.filter(r=>r[0]===i);
  update(row);
  video.ontimeupdate=()=>{
   if(playing!==video||video.readyState<1)return;
   const current=chapter.filter(r=>r[1]<=video.currentTime).pop();
   if(current&&chapterTitle.textContent!==current[2]){update(current);advance(current);}
  };
  video.onerror=()=>{video.hidden=true;update(row);advance(row);status.textContent='Video unavailable. Read the steps below or reconnect and reopen the lesson.';};
  // Load only the chosen small chapter. A local blob can seek even without HTTP range support.
  status.textContent='Loading video… You can read the steps below.';
  request=new AbortController();
  const reused=chapterIndex===i&&cached;
  if(reused||navigator.onLine)(reused?Promise.resolve(cached):fetch(clips[i][0],{signal:request.signal}).then(response=>{
   if(!response.ok)throw Error('Video unavailable');
   return response.blob();
  })).then(blob=>{
   if(playing!==video)return;
   cached=blob;chapterIndex=i;
   url=URL.createObjectURL(blob);
   video.onloadedmetadata=()=>{
    if(playing!==video)return;
    video.currentTime=time;
    status.textContent='Plays through the rest of this chapter.';
    video.play().catch(()=>{if(!video.error)status.textContent='Tap Play to watch. The written steps are below.';});
   };
   video.preload='auto';video.src=url;video.load();
  }).catch(()=>{if(playing===video)video.onerror();});
  const controls=add(body,'div',null,'lesson-controls');
  const previous=button(controls,'Previous',()=>watch(previous.row));
  const next=button(controls,'',()=>watch(next.row),'primary');
  const end=add(body,'div',null,'lesson-chapter');
  end.hidden=true;
  add(end,'small','CoachSense Basketball');
  add(end,'strong',i+1===clips.length?'Coach walkthrough complete':'Chapter complete · '+clips[i][1]);
  button(end,'Replay chapter',()=>watch(chapter[0]));
  button(end,'All lessons',()=>back.click());
  video.onended=()=>{if(playing===video){advance(chapter.at(-1));end.hidden=false;status.textContent='Chapter complete';}};
  video.onplay=()=>{end.hidden=true;};

  function advance(current){
   previous.row=lessons[lessons.indexOf(current)-1];previous.hidden=!previous.row;
   next.row=lessons[lessons.indexOf(current)+1];next.hidden=!next.row;
   if(next.row)next.textContent='Next · '+next.row[2];
  }
  advance(row);
  if(!navigator.onLine&&!reused)video.onerror();
  back.focus({preventScroll:true});
 }
 dialog.showModal();select(initial);
 return dialog;
}
