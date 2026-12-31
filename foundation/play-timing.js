// Teaching time in seconds. One field yard spans 20 diagram units.
export const timings=['On snap','Wait 0.5 s','Wait 1 s','Wait 1.5 s'];
export const metadata={cue:80,folder:36,install:90,situation:42,code:10,personnel:24};
export const installs=p=>[...new Set((p.install||'').split(',').map(x=>x.trim()).filter(Boolean))];
export function extrasValid(p,point){
 return Object.entries(metadata).every(([k,len])=>p[k]===undefined||typeof p[k]==='string'&&p[k].length<=len)
  &&[undefined,'Offense','Defense'].includes(p.unit)
  &&p.units.every(unit=>{
   const ids=unit.map(v=>v.athlete).filter(Boolean);
   return new Set(ids).size===ids.length;
  })
  &&p.units.flat().every(v=>(v.athlete===undefined||typeof v.athlete==='string'&&v.athlete.length>0&&v.athlete.length<=100)
   &&(v.delay===undefined||timings.includes(v.delay))
   &&(v.motion===undefined||Array.isArray(v.motion)&&v.motion.length<=8&&v.motion.every(t=>Array.isArray(t)&&t.length===2&&point(t))));
}
export function responsibility(p){
 return [p.motion?.length?'Pre-snap motion':'',p.delay&&p.delay!==timings[0]?p.delay:'',
  p.kind?p.kind+' · '+p.job:p.note?'':'No assignment'].filter(Boolean).join(' · ');
}
function path(points){
 let length=0;
 const legs=[];
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y;
  const size=Math.hypot(dx,dy);
  if(size)legs.push({x,y,dx,dy,start:length,size});
  length+=size;
 }
 return {length,at(t){
  const pos=Math.max(0,t)*length;
  const l=legs.find(s=>s.start+s.size>pos);
  if(!l)return points.at(-1);
  const ratio=(pos-l.start)/l.size;
  return [l.x+l.dx*ratio,l.y+l.dy*ratio];
 }};
}
export function timeline(play){
 const tracks=play.units.flat().map(v=>{
  const spot=[v.x,v.y],pre=path([...(v.motion||[]),spot]),post=path([spot,...v.path]);
  const delay=Math.max(0,timings.indexOf(v.delay))*.5;
  const duration=post.length/(v.kind==='Block'?85:152);
  return {pre,post,delay,duration};
 });
 const snap=Math.max(...tracks.map(t=>t.pre.length?Math.max(1.4,t.pre.length/175):0));
 const end=snap+Math.max(2,...tracks.map(t=>t.delay+t.duration))+.35;
 return {snap,end,at(time){
  return tracks.map(t=>time<snap?t.pre.at(time/snap):t.post.at((time-snap-t.delay)/(t.duration||1)));
 }};
}

// Repeated labels (such as two corners) need a side on printed cards.
export function positionName(unit,v){
 const peers=unit.filter(p=>p.label===v.label).sort((a,b)=>a.x-b.x);
 if(peers.length===1)return v.label;
 const rank=peers.indexOf(v);
 return v.label+' '+(peers.length===2?(rank?'R':'L'):rank+1);
}
export const rosterName=(v,roster)=>v.athlete?(roster.get(v.athlete)||'Check roster'):'';
