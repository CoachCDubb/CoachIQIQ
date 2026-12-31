export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const colors={Route:'#ffcf65',Block:'#80eee0',Run:'#fc98c5',Zone:'#6ed9ff',Man:'#ffd478',Rush:'#ffa08b',Blitz:'#ff769d'};
export const legend=side=>Object.keys(colors).slice(...(side?[3]:[0,3])).map(k=>'<b style="color:'+colors[k]+'">'+k+'</b>').join('');
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const turf=`<defs><linearGradient id="pb-turf" x2="1" y2="1"><stop stop-color="#103c4a"/><stop offset="1" stop-color="#0a2037"/></linearGradient></defs>
<rect width="1000" height="620" fill="url(#pb-turf)"/>
${repeat(7,i=>`<path d="M0 ${14+i*100}H1000" stroke="#dcfcff" opacity=".16" stroke-width="2"/>`)}
${repeat(3,i=>`<rect y="${14+i*200}" width="1000" height="100" fill="#ffffff" opacity=".025"/>`)}
${repeat(30,i=>`<path d="M0 ${34+i*20}h14m294 0h14m356 0h14m294 0h14" stroke="#b8e7ee" stroke-width="2" opacity=".36"/>`)}
${repeat(3,i=>`<text x="43" y="${428-i*200}" fill="#deefff" opacity=".23" font-size="42" font-weight="800" text-anchor="middle">${30+i*10}</text><text x="957" y="${428-i*200}" fill="#deefff" opacity=".23" font-size="42" font-weight="800" text-anchor="middle">${30+i*10}</text>`)}
<path stroke="#65c7ff" stroke-width="4" d="M0 414H1000"/>`;
function assignment(p,active){
 const pre=p.motion?.length?`<g stroke="#e9bbff" stroke-width="5" fill="none">
  <polyline points="${p.motion.join(' ')} ${p.x},${p.y}" stroke-dasharray="8 9"/>
  <circle cx="${p.motion[0][0]}" cy="${p.motion[0][1]}" r="14"/></g>`:'';
 return '<g data-path>'+pre+postSnap(p,active)+'</g>';
}
function postSnap(p,active){
 if(!p.path.length)return '';
 const c=colors[p.kind],zone=p.kind==='Zone',block=p.kind==='Block';
 const [x,y]=p.path.at(-1),[a,b]=p.path.at(-2)||[p.x,p.y];
 const angle=Math.atan2(y-b,x-a)*180/Math.PI;
 const rx={'Deep half':229,'Deep third':151,Quarter:110,Middle:148}[p.job]||90;
 return `<g stroke="${c}" stroke-width="${active?6:4}" fill="none" stroke-linejoin="round" stroke-linecap="round">
 ${zone?`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="61" fill="${c}" fill-opacity=".14" stroke-width="2" stroke-dasharray="9 7"/>`:''}
 <polyline points="${p.x},${p.y} ${p.path.join(' ')}" ${p.kind==='Man'||p.kind==='Blitz'?'stroke-dasharray="11 9"':''}/>
 <g transform="translate(${x},${y}) rotate(${angle})">${block?'<path d="M0 -14V14"/>':'<path d="M-15 -10L0 0L-15 10"/>'}</g></g>`;
}
export function field(play,side,index,mode,edit,motion=false){
 const active=play.units[side][index];
 function markers(s){
  return play.units[s].map(({x,y,label,job},i)=>{
   const selected=s===side&&i===index;
   const color=s?'#b4d7fc':'#a4f6db';
   return `<g data-track="${s*11+i}" transform="translate(${x} ${y})" ${s===side?`data-player="${i}" tabindex="0" role="button" aria-pressed="${selected}" aria-label="${escape(label+' '+job)}"`:''}>
    ${selected?'<circle r="29" stroke="#ffe295" stroke-width="3" fill="#ffc768" fill-opacity=".23"/>':''}
    <circle r="25" fill="transparent"/>
    ${s?`<rect x="-21" y="-21" width="42" height="42" rx="10" fill="${selected?'#ffdb84':'#14335a'}" stroke="${color}" stroke-width="2"/>`:`<circle r="22" fill="${selected?'#ffdb84':color}" stroke="#0a2737" stroke-width="2"/>`}
    <text text-anchor="middle" y="7" font-size="${label.length>3?13:label.length>2?16:21}" font-weight="800" fill="${s&&!selected?'white':'#0c2534'}">${escape(label)}</text></g>`;
  }).join('');
 }
 const opposite=1-side;
 return turf+(mode==='Solo'?'':`<g opacity="${mode==='Both'?.82:.53}">${mode==='Both'?play.units[opposite].map(p=>assignment(p,false)).join(''):''}${markers(opposite)}</g>`)+
  play.units[side].map((p,i)=>assignment(p,i===index)).join('')+markers(side)+
  (edit?(motion?active.motion||[]:active.path).map(([x,y],i)=>`<g data-grip="${i}"><circle cx="${x}" cy="${y}" r="20" fill="transparent"/><circle cx="${x}" cy="${y}" r="8" fill="#102c40" stroke="white" stroke-width="4"/></g>`).join(''):'');
}
