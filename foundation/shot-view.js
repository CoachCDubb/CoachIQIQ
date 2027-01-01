import {court} from '../offline-app/dist/court.js';
import {shotReport} from './shot-data.js';

const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const percent=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—';
const select=(label,id,list,current)=>'<label>'+label+'<select data-shot="'+id+'">'+list.map(([k,text])=>
 '<option value="'+k+'" '+(k===current?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';

const centers={'Rim':[50,14],'Left corner 3':[12,14],'Right corner 3':[88,14],'Midrange':[24,43],'Other paint':[53,39],'Above break 3':[50,74]};
function badge(area,i){
 const [x,y]=centers[area.label];
 return '<button data-area="'+i+'" style="left:'+x+'%;top:'+y+'%" aria-label="'+area.label+' · '+area.fg+'"><b>'+area.fg+'</b>'+area.made+'/'+area.n+'</button>';
}

export function mountShots(body,shots,rows,people,name,player,openProfile,live){
 const state=live?.filters??{side:0,key:player?.key,zone:'',result:''};
 const periods=[...new Set(shots.map(s=>s.period).filter(Boolean))].sort((a,b)=>a-b);
 const games=new Set(shots.map(s=>s.game));
 const gameLabel=i=>live?live.title:rows[i].day+' · '+rows[i].opponent;
 let current=0,overview=live?!!state.overview:!player&&shots.filter(s=>!s.side&&s.spot).length>180;
 function draw(focus){
  if(live)state.overview=overview;
  const who=people.findIndex(p=>p.key===state.key);
  const {sample,mapped,areas,selected,made,points}=shotReport(shots,state);
  const visible=selected.filter(s=>s.spot&&(!state.result||state.result===(s.made?'Makes':'Misses')));
  const shooters=[[-1,name],[-2,live?.opponent||'Opponents'],...people.map((p,i)=>[i,p.label])];
  const source=who>=0?who:state.side?-2:-1;
  const zones=areas.map((a,i)=>'<button data-area="'+i+'" aria-pressed="'+(state.zone===a.label)+'"><span>'+a.label+
   '<small>'+a.made+'/'+a.n+' · '+a.pps+' pts / shot</small></span><b>'+a.fg+'</b><i style="width:'+100*a.n/mapped.length+'%"></i></button>');
  const summary=(k,v)=>'<div><small>'+k+'</small><b>'+v+'</b></div>';
  body.innerHTML='<div class="growth-title"><small>'+(live?esc(live.title):esc(name)+' · '+esc(rows.at(-1).day)+' → '+esc(rows[0].day))+'</small><h2>'+esc(shooters.find(([i])=>i===source)[1])+' · Shot chart</h2></div>'+
   '<div class="growth-tools shot-filters">'+select('Shooter','who',shooters,source)+
   (live?'':select('Game','game',[['','All games'],...[...games].map(i=>[i,gameLabel(i)])],state.game??''))+
   select('Period','period',[['','All periods'],...periods.map(n=>[n,'Period '+n])],state.period??'')+
   select('Shot','value',[['','All shots'],[2,'2 PT'],[3,'3 PT']],state.value??'')+
   '<button data-clear>Reset filters</button></div>'+
   '<div class="growth-cards">'+summary('Field goals',made+' / '+selected.length)+summary('FG %',percent(made,selected.length))+
   summary('Effective FG',percent(points,2*selected.length))+summary('Pts / shot',selected.length?(points/selected.length).toFixed(2):'—')+'</div>'+
   '<div class="shot-layout"><div><div class="shot-key">'+['Zones','All','Makes','Misses'].map((k,i)=>
    '<button data-result="'+i+'" aria-pressed="'+((overview?'Zones':state.result||'All')===k)+'">'+['Zones','Shots','● Makes','× Misses'][i]+'</button>').join('')+'</div>'+
   '<div class="shot-map">'+court(overview?[]:visible)+(overview?areas.map(badge).join(''):'')+'</div><div class="shot-review"><button aria-label="Previous shot">‹</button><div role="status"></div><button aria-label="Next shot">›</button></div></div>'+
   '<div class="shot-areas"><h3>Shot zones</h3><p>'+mapped.length+' of '+sample.length+' attempts mapped · Bar shows share of mapped shots</p>'+
   '<button data-area="-1" aria-pressed="'+!state.zone+'">All areas <b>'+percent(sample.filter(s=>s.made).length,sample.length)+'</b></button>'+zones.join('')+
   (who>=0?'<button data-profile>View player profile →</button>':'')+'</div></div>'+
   '<p>Tap a mark or step through attempts. Makes and misses filter marks only. Zone selection changes the numbers above. All areas includes unlocated shots.</p>'+
   (live?'':'<p>'+rows.filter(g=>g.teams).length+' of '+rows.length+' finals with complete scoring. Reference arc only. Shot value follows the log. Period numbers can span different formats.</p>');
  const map=body.querySelector('.shot-map svg'),review=body.querySelector('.shot-review');
  live?.entry?.(map,state);
  const ring=document.createElementNS(map.namespaceURI,'circle');
  ring.setAttribute('r','15');ring.setAttribute('class','shot-ring');
  function inspect(i){
   review.querySelectorAll('button').forEach(b=>b.disabled=overview||visible.length<2);
   const status=review.querySelector('div');
   if(!visible.length){
    status.textContent=!sample.length?'No attempts for this selection.':!mapped.length?'No locations recorded.':'No matching marks.';
    return;
   }
   if(overview){status.textContent='Tap a zone to see individual shots.';return;}
   current=(i+visible.length)%visible.length;
   const s=visible[current];
   ring.setAttribute('cx',s.spot.x);ring.setAttribute('cy',s.spot.y);map.append(ring);
   status.innerHTML='<b>'+esc(s.label)+' · '+(s.made?'Made':'Missed')+' '+s.value+' PT</b><small>'+esc(gameLabel(s.game))+
    (s.period?' · P'+s.period:'')+' · '+s.zone+' · '+(current+1)+' / '+visible.length+'</small>';
  }
  inspect(0);
  review.firstChild.onclick=()=>inspect(current-1);
  review.lastChild.onclick=()=>inspect(current+1);
  map.onclick=e=>{
   const rect=map.getBoundingClientRect();
   if(overview)return;
   let best=24,index=-1;
   for(let i=1;i<=visible.length;i++){
    const j=(current+i)%visible.length,{x,y}=visible[j].spot;
    const distance=Math.hypot(rect.left+x*rect.width/500-e.clientX,rect.top+y*rect.height/420-e.clientY);
    if(distance<best){best=distance;index=j;}
   }
   if(index>=0)inspect(index);
  };
  body.querySelectorAll('[data-shot]').forEach(el=>el.onchange=()=>{
   const k=el.dataset.shot,v=Number(el.value);
   if(k==='who'){state.side=people[v]?.side??(v===-2?1:0);state.key=people[v]?.key;}
   else state[k]=el.value===''?undefined:v;
   state.zone='';state.result='';overview=false;draw('[data-shot="'+k+'"]');
  });
  body.querySelectorAll('[data-area]').forEach(b=>b.onclick=()=>{
   state.zone=areas[b.dataset.area]?.label||'';overview=false;state.result='';draw('.shot-areas [data-area="'+b.dataset.area+'"]');
  });
  body.querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>{
   overview=b.dataset.result==='0';if(overview)state.zone='';
   state.result=['','','Makes','Misses'][b.dataset.result];draw('[data-result="'+b.dataset.result+'"]');
  });
  body.querySelector('[data-clear]').onclick=()=>{Object.assign(state,{...(live?{key:undefined,side:0}:{}),game:undefined,period:undefined,value:undefined,zone:'',result:''});draw('[data-clear]');};
  if(who>=0)body.querySelector('[data-profile]').onclick=()=>openProfile(who);
  if(focus)body.querySelector(focus)?.focus({preventScroll:true});
 }
 draw();
}
