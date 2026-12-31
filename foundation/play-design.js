import {extrasValid} from './play-timing.js';
// Field coordinates run left to right. Offense attacks toward the top.
export const formations={
 'Trips right':[[90,442],[600,548],[700,487],[802,482],[920,442],[500,540]],
 'Trips left':[[80,442],[400,548],[198,482],[300,487],[910,442],[500,540]],
 'Spread doubles':[[90,442],[425,550],[250,490],[750,490],[910,442],[500,535]],
 'Empty spread':[[70,442],[210,490],[685,490],[810,490],[940,442],[500,538]],
 'Pistol':[[90,442],[500,595],[235,485],[660,442],[900,484],[500,519]],
 'I formation':[[85,442],[500,595],[500,533],[659,442],[899,485],[500,481]],
 'Singleback':[[95,442],[500,565],[260,481],[660,442],[900,487],[500,484]],
 'Tight bunch':[[77,442],[411,550],[679,490],[733,442],[785,490],[500,538]],
 'Double tight':[[94,488],[500,570],[340,442],[660,442],[903,488],[500,488]]
};
export const fronts={
 '4–2–5':[[340,385],[441,385],[532,385],[660,385],[421,303],[578,303],[757,316]],
 '4–3':[[341,385],[428,385],[531,385],[666,385],[326,299],[500,295],[674,299]],
 '3–4':[[390,385],[500,385],[610,385],[305,346],[438,290],[562,290],[695,346]],
 '3–3 stack':[[395,385],[500,385],[605,385],[389,301],[500,301],[611,301],[761,327]],
 '5–2':[[329,385],[440,385],[500,385],[560,385],[671,385],[432,292],[568,292]],
 'Bear':[[326,368],[448,385],[500,385],[552,385],[674,368],[420,292],[580,292]]
};
export const schemes=['Blank','Cover 3','Cover 2','Cover 4','Cover 6','Cover 1','Cover 0'];
export const concepts=['Blank','Four verticals','Smash','Slants & flats','Mesh','Flood right','Inside zone right','Outside zone left','Power right','Counter left'];
export const tools={
 Route:['Go','Slant','Post','Corner','Out','In','Hitch','Curl','Comeback','Flat','Wheel','Drag','Seam','Dig','Fade','Whip','Screen'],
 Block:['Pass set','Drive','Reach left','Reach right','Down left','Down right','Pull left','Pull right','Climb','Kick out','Cutoff','Hinge'],
 Run:['Dive','Sweep left','Sweep right','Off tackle','Rollout','Draw'],
 Zone:['Flat','Hook','Curl flat','Deep half','Deep third','Quarter','Middle'],
 Man:['Match','Press','Trail','Spy'],
 Rush:['Edge','Bull','Slant in','Loop','Contain'],
 Blitz:['A gap','B gap','C gap','Off edge','Cross']
};
export const kinds=side=>Object.keys(tools).slice(...(side?[3]:[0,3]));
export const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const bounded=([x,y])=>[clamp(Math.round(x),23,977),clamp(Math.round(y),23,597)];
export function lineup(side,name){
 const front=side?fronts[name]:formations[name];
 const coords=side?[...front,[98,307],[348,176],[652,176],[902,307]]:
  [...[396,448,500,552,604].map(x=>[x,442]),...front];
 const labels=side?({
  '4–2–5':'E T T E W M N','4–3':'E T T E W M S','3–4':'E N E W M B S',
  '3–3 stack':'E N E W M S $','5–2':'E T N T E W M','Bear':'E T N T E W M'
 }[name]+' C FS SS C').split(' '):'LT LG C RG RT X R H Y Z QB'.split(' ');
 return coords.map(([x,y],i)=>({label:labels[i],x,y,kind:'',job:'',path:[],note:''}));
}
export function assign(player,kind,job,path){
 Object.assign(player,{kind,job,path:path.map(bounded)});
}
export function move(p,x,y){
 const [nx,ny]=bounded([x,y]);
 p.path=p.path.map(([a,b])=>bounded([a+nx-p.x,b+ny-p.y]));
 p.x=nx;p.y=ny;
}
export function mirror(players){
 const swap=s=>s.replace(/left|right/g,x=>x==='left'?'right':'left');
 for(const p of players){
  if(p.motion)p.motion=p.motion.map(([x,y])=>[1000-x,y]);
  p.x=1000-p.x;p.path=p.path.map(([x,y])=>[1000-x,y]);
  p.job=swap(p.job);
  if(['LT','RT','LG','RG'].includes(p.label))p.label=(p.label[0]==='L'?'R':'L')+p.label[1];
 }
}
export function preset(p,kind,job){
 const {x,y}=p,d=x<500?1:-1;
 const line=(...pts)=>assign(p,kind,job,pts.map(([a,b])=>[x+d*a,y+b]));
 const gap=(offset)=>assign(p,kind,job,[[500-d*offset,409],[500-d*offset,493]]);
 if(kind==='Zone')return line([0,job.startsWith('Deep')||job==='Quarter'?-192:-96]);
 if(kind==='Man')return line([0,job==='Spy'?58:111]);
 if(kind==='Blitz')return gap([26,78,131,178,-30][tools.Blitz.indexOf(job)]);
 if(kind==='Rush')return line(...({
  Edge:[[-49,40],[-48,103],[27,145]],Bull:[[0,105]],'Slant in':[[71,95]],Loop:[[81,-26],[119,30],[115,111]],Contain:[[-63,88]]
 })[job]);
 if(kind==='Run')return line(...({
  Dive:[[0,-179]],'Sweep left':[[-d*157,-10],[-d*271,-82],[-d*291,-182]],
  'Sweep right':[[d*157,-10],[d*271,-82],[d*291,-182]],'Off tackle':[[-99,-72],[-121,-214]],
  Rollout:[[-113,24],[-182,0]],Draw:[[0,32],[55,-17],[56,-181]]
 })[job]);
 if(kind==='Block')return line(...({
  'Pass set':[[-16,54]],Drive:[[0,-71]],'Reach left':[[-39*d,-63]],'Reach right':[[39*d,-63]],
  'Down left':[[-65*d,-51]],'Down right':[[65*d,-51]],'Pull left':[[0,54],[-185*d,54],[-237*d,-48]],
  'Pull right':[[0,54],[185*d,54],[237*d,-48]],Climb:[[23,-65],[23,-150]],'Kick out':[[-99,-81]],
  Cutoff:[[54,-108]],Hinge:[[0,42],[-45,42]]
 })[job]);
 line(...({
  Go:[[0,-338]],Slant:[[0,-66],[163,-209]],Post:[[0,-186],[134,-335]],Corner:[[0,-170],[-125,-320]],
  Out:[[0,-148],[-152,-148]],In:[[0,-152],[221,-152]],Hitch:[[0,-115],[24,-89]],
  Curl:[[0,-205],[49,-154]],Comeback:[[0,-206],[-54,-148]],Flat:[[-149,-65]],
  Wheel:[[-117,-49],[-160,-110],[-160,-336]],Drag:[[0,-79],[277,-91]],Seam:[[24,-320]],
  Dig:[[0,-219],[283,-219]],Fade:[[-45,-330]],Whip:[[47,-81],[0,-112],[-111,-112]],Screen:[[23,32],[103,32]]
 })[job]);
}
export const lineCalls=['Pass protect','Slide left','Slide right','Zone left','Zone right','Pull left','Pull right','Wedge'];
export function protection(play,call){
 const line=play.units[0].slice(0,5).sort((a,b)=>a.x-b.x);
 const left=call.endsWith('left'),dir=left?-1:1;
 line.forEach((p,i)=>{
  if(call==='Wedge')assign(p,'Block',call,[[p.x+(2-i)*22,p.y-80]]);
  else if(call.startsWith('Slide'))assign(p,'Block',call,[[p.x+dir*36,p.y+53]]);
  else if(call==='Pass protect')preset(p,'Block','Pass set');
  else if(call.startsWith('Pull'))preset(p,'Block',i===(left?3:1)?call:left?'Down right':'Down left');
  else preset(p,'Block',left?'Reach left':'Reach right');
 });
}
export function offense(play,name){
 play.concept=name;
 const a=play.units[0];
 for(const p of a)assign(p,'','',[]);
 if(name==='Blank')return;
 const run=concepts.indexOf(name)>=6,left=name.endsWith('left'),power=name.startsWith('Power'),counter=name.startsWith('Counter');
 a.slice(0,5).forEach((p,i)=>preset(p,'Block',!run?'Pass set':power&&i===1?'Pull right':counter&&i===3?'Pull left':left?'Reach left':'Reach right'));
 if(run){
  const [x,y]=[574,374];
  const path=counter?[[556,539],[361,486],[310,354],[310,236]]:power?[[579,487],[631,370],[651,242]]:
   left?[[342,519],[183,412],[160,264]]:[[x,461],[x,y],[x+27,239]];
  assign(a[6],'Run',name,path);
  for(const i of [5,7,8,9])preset(a[i],'Block','Drive');
  return;
 }
 const routes={
  'Four verticals':['Go','Seam','Seam','Go'],'Smash':['Hitch','Corner','Corner','Hitch'],
  'Slants & flats':['Slant','Flat','Flat','Slant'],'Mesh':['Post','Drag','Drag','Go'],
  'Flood right':['Post','Dig','Out','Go']
 }[name];
 const targets=[a[5],a[7],a[8],a[9]].sort((l,r)=>l.x-r.x);
 targets.forEach((p,i)=>preset(p,'Route',routes[i]));
 if(name==='Mesh'){
  assign(targets[1],'Route','Drag',[[targets[1].x,355],[810,338]]);
  assign(targets[2],'Route','Drag',[[targets[2].x,309],[190,298]]);
 }
 if(play.formation==='Empty spread')preset(a[6],'Route','Flat');
 else if(name==='Flood right')assign(a[6],'Route','Flat',[[720,507],[920,365]]);
 else preset(a[6],'Block','Pass set');
}
export function coverage(play,name){
 play.scheme=name;
 const [o,a]=play.units;
 if(name==='Blank')return a.forEach(p=>assign(p,'','',[]));
 const rush=play.front.startsWith('3')?3:['Bear','5–2'].includes(play.front)?5:4;
 for(const p of a.slice(0,rush))preset(p,'Rush','Bull');
 const deep={
  'Cover 0':[],'Cover 1':[[8,500,'Middle']],'Cover 2':[[8,250,'Deep half'],[9,750,'Deep half']],
  'Cover 3':[[7,167,'Deep third'],[8,500,'Deep third'],[10,833,'Deep third']],
  'Cover 4':[[7,125,'Quarter'],[8,375,'Quarter'],[9,625,'Quarter'],[10,875,'Quarter']],
  'Cover 6':[[7,125,'Quarter'],[8,375,'Quarter'],[9,750,'Deep half']]
 }[name];
 const underneath=a.filter((p,i)=>i>=rush&&!deep.some(([j])=>j===i)).sort((l,r)=>l.x-r.x);
 deep.forEach(([i,x,job])=>assign(a[i],'Zone',job,[[x,86]]));
 if(name==='Cover 0'||name==='Cover 1'){
  const eligible=o.slice(5,10).sort((l,r)=>l.x-r.x);
  while(underneath.length>5)preset(underneath.splice(2,1)[0],'Blitz','A gap');
  return underneath.forEach((p,i)=>assign(p,'Man','Match',[[eligible[i].x,eligible[i].y]]));
 }
 underneath.forEach((p,i)=>{
  const wide=i===0||i===underneath.length-1;
  assign(p,'Zone',wide?'Flat':'Hook',[[Math.round((i+.5)*1000/underneath.length),wide?284:230]]);
 });
}
export function fresh(){
 const play={name:'',formation:'Spread doubles',front:'4–2–5',notes:'',units:[lineup(0,'Spread doubles'),lineup(1,'4–2–5')]};
 offense(play,'Smash');coverage(play,'Cover 3');return play;
}
// Never interpolate untrusted Firestore coordinates, paths or labels into SVG.
export function decode(payload){
 const p=JSON.parse(payload);
 const str=(s,n)=>typeof s==='string'&&s.length<=n;
 const point=([x,y])=>Number.isInteger(x)&&Number.isInteger(y)&&x>=23&&x<=977&&y>=23&&y<=597;
 if(!concepts.includes(p.concept)||!schemes.includes(p.scheme)||!str(p.formation,40)||!str(p.front,40)
 ||!str(p.name,72)||!p.name.trim()||!str(p.notes,800)||!(p.customFormation===true?customName(p.formation)===p.formation:Object.hasOwn(formations,p.formation))||!Object.hasOwn(fronts,p.front)
 ||!Array.isArray(p.units)||p.units.length!==2||!p.units.every((unit,s)=>Array.isArray(unit)&&unit.length===11&&unit.every(v=>
  str(v.label,4)&&v.label.trim()&&point([v.x,v.y])&&str(v.note,160)&&str(v.job,36)&&(v.kind===''||kinds(s).includes(v.kind))
  &&Array.isArray(v.path)&&v.path.length<=32&&v.path.every(t=>Array.isArray(t)&&t.length===2&&point(t))
  &&!!v.kind===!!v.path.length))||!extrasValid(p,point))throw Error('Unsupported diagram');
 return p;
}

// Templates carry only the eleven offensive spots. Each play gets a copy.
export const formationKey=name=>name.trim().replace(/\s+/g,' ').toLowerCase();
export function customName(value){
 const name=value.trim().replace(/\s+/g,' ');
 if(!name||name.length>40||/[\x00-\x1f]/.test(name))throw Error('Enter a formation name up to 40 characters.');
 if(Object.keys(formations).some(s=>formationKey(s)===formationKey(name)))throw Error('That name is built in. Choose a different formation name.');
 return name;
}
export function formationTemplate(name,unit){
 name=customName(name);
 const positions=unit.map(({label,x,y})=>({label:label.trim(),x,y}));
 if(positions.length!==11||positions.some(v=>!v.label||v.label.length>4||
   !Number.isInteger(v.x)||v.x<23||v.x>977||!Number.isInteger(v.y)||v.y<23||v.y>597))
  throw Error('Check the labels and locations of all 11 positions.');
 return {template:true,name,positions};
}
export function readBookItem(payload){
 const item=JSON.parse(payload);
 return item.template===true?formationTemplate(item.name,item.positions):decode(payload);
}
export function applyFormation(play,template){
 const {name,positions}=formationTemplate(template.name,template.positions);
 play.formation=name;play.customFormation=true;play.concept='Blank';
 play.units[0]=positions.map(v=>({...v,kind:'',job:'',path:[],note:''}));
}
