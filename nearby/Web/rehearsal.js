// Each task inspects the real scorebook. Keep the last correct game so a
// learner can recover even from a period change or premature final.
const starters=['00','0','2','3','4'];
const five=(e,players)=>e?.kind==='sub'&&players.every(n=>e.five.includes(n));
const shot=(e,side,player,value,made=true)=>e?.kind===(value===1?'ft':'fg')&&e.side===side&&e.player===player&&e.value===value&&e.made===made;
const tasks=[
 ['We’re Emberbay. Start #00, #0, #2, #3 and #4.','Set our starting five → tap each jersey → Confirm five.',e=>five(e,starters)],
 ['Our #00 makes a three.','Emberbay → #00 → Make 3 PT.',e=>shot(e,0,'00',3)],
 ['The official calls it a two. Fix that basket.','Under Last play tap Correct → change Shot value to 2 → Save correction.',e=>shot(e,0,'00',2)&&e.edits?.length],
 ['Flintvale makes a two. You missed the jersey number.','Flintvale → Team only → Make 2 PT. You can add a number later in Play log.',e=>shot(e,1,'',2)],
 ['Flintvale #8 misses a three.','Flintvale → Other jersey → enter 8 → Select → Miss 3 PT.',e=>shot(e,1,'8',3,false)],
 ['Our #0 grabs that miss.','Emberbay → #0 → Defensive rebounds. Check the number, #0 and #00 are different.',e=>e?.kind==='dreb'&&!e.side&&e.player==='0'],
 ['Our #5 comes in for #00.','Change five → #00 out → #5 in → Confirm five.',e=>five(e,['5','0','2','3','4'])],
 ['The first period ends. Start the second.','Next period → Start period 2.',e=>e?.kind==='period'&&e.period===2],
 ['Our #5 makes a free throw.','Emberbay → #5 → Make FT.',e=>shot(e,0,'5',1)],
 ['Check the score and player totals.','Tap Box score. Look for 2 points for #00 and 1 for #5.',(_,view)=>view==='Box score'],
 ['The short game is over. Save the 3–2 final.','Finish game → check both period totals → Save final. In a real two-iPad game the manager taps Ready for final first.',(_,view,g)=>g.final]
];
export function lesson(){
 let index=0,checkpoint,hint=false;
 return {
  get checkpoint(){return checkpoint;},
  showHint(){hint=!hint;},
  update(g,view){
   if(!checkpoint)checkpoint=g;
   const changed=g!==checkpoint;
   const active=g.events.filter(e=>!e.void);
   const last=active.at(-1);
   const task=tasks[index];
   if(!task)return {done:true};
   const review=index===tasks.length-2;
   const prefix=index===2?checkpoint.events.slice(0,-1):checkpoint.events;
   const valid=prefix.every((e,i)=>g.events[i]===e)&&g.events.length===prefix.length+(index<tasks.length-2?1:0)
    &&(index!==2||last?.id===checkpoint.events.at(-1).id)&&g.final===(index===tasks.length-1);
   if(valid&&(review?!changed:changed)&&task[2](last,view,g)){
    checkpoint=g;index++;hint=false;
   }
   if(index===tasks.length)return {done:true};
   return {number:index+1,count:tasks.length,prompt:tasks[index][0],hint:hint?tasks[index][1]:'',retry:checkpoint!==g};
  }
 };
}
