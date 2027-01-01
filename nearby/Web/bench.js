// Jersey numbers are shared with the crew. Names require per-device approval. Scouting notes stay on the lead.
export function visitors(g){
 return [...new Set([...g.visitors||[],...g.events.filter(e=>!e.void&&e.side&&e.player).map(e=>e.player)])];
}
export function parseNumbers(value){
 const nums=value.trim().split(/[\s,]+/).filter(Boolean);
 if(nums.length>20||new Set(nums).size!==nums.length||nums.some(n=>!/^\d{1,3}$/.test(n)))throw Error('Use up to 20 different jersey numbers, separated by spaces.');
 return nums;
}
export function checkBench(g){
 if(g.visitors!==undefined&&(!Array.isArray(g.visitors)||g.visitors.some(n=>typeof n!=='string'||!/^\d{1,3}$/.test(n))||parseNumbers(g.visitors.join(' ')).length!==g.visitors.length))throw Error('Check opponent jerseys.');
 if(g.shortcuts!==undefined&&(!Array.isArray(g.shortcuts)||g.shortcuts.length!==2||g.shortcuts.some(list=>!Array.isArray(list)||list.length>6||new Set(list).size!==list.length||list.some(x=>typeof x!=='string'||!x.trim()||x.length>40||/[\x00-\x1f]/.test(x)))))throw Error('Check possession shortcuts.');
 if(g.manualSide!==undefined&&![0,1,null].includes(g.manualSide))throw Error('Check team with ball.');
 if(g.marks!==undefined&&(!Array.isArray(g.marks)||g.marks.length>200||g.marks.some(m=>
  !Number.isInteger(m.at)||m.at<0||m.at>g.events.length||!Number.isInteger(m.period)||m.period<1||m.period>g.period||
  !['gap','adjustment'].includes(m.kind)||typeof m.label!=='string'||m.label.length>60)))throw Error('Check tracking notes.');
}
export function segments(g,m){
 const totals=(from,to)=>g.events.slice(from,to).reduce((a,e)=>{
  if(!e.void&&e.made)a[e.side]+=e.value;
  return a;
 },[0,0]).join('–');
 const next=g.marks.find(n=>n.kind==='adjustment'&&n.at>m.at);
 const prior=g.marks.findLast(n=>n.kind==='adjustment'&&n.at<m.at);
 return 'Before '+totals(prior?.at||0,m.at)+' · After '+totals(m.at,next?.at??g.events.length);
}
