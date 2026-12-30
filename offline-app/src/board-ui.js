import {catalog,limits,views,presets,rules,ruleValue} from './boards.js';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function styles(){
 if(document.getElementById('cb-style'))return;
 const style=document.createElement('style');
 style.id='cb-style';
 style.textContent=`
 .cb-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:10px 0}
 .cb-grid .cb-tile,.cb-tile{display:block;min-width:0;overflow-wrap:anywhere;background:#102b45;color:white;border:1px solid #34516c;border-radius:13px;line-height:1.25}
 .cb-grid .cb-tile[open]{grid-column:1/-1}
 .cb-grid .cb-tile summary,.cb-sample{list-style:none;display:block;padding:10px 12px;cursor:pointer;color:white;text-align:left}
 .cb-grid summary::-webkit-details-marker{display:none}
 .cb-grid .cb-tile summary:after{display:none}
 .cb-tile summary>i{float:right;color:white;font-size:19px;font-style:normal}
 .cb-tile summary>i:before{content:'+'}
 .cb-tile[open] summary>i:before{content:'−'}
 .cb-tile .cb-label{font-size:13px;text-transform:uppercase;font-weight:800;letter-spacing:.055em;color:#a5f1d4}
 .cb-tile b.cb-value{display:block;color:white;font-size:clamp(18px,2.1vw,24px);margin:4px 0}
 .cb-tile .cb-note{display:block;color:#deebfc;font-size:15px;font-weight:500}
 .cb-tile.flag{border:2px solid #ffb65b;background:#382c27}
 .cb-tile.flag .cb-label{color:#ffcd90}
 .cb-tile.improved{border:2px solid #58dcb7;background:#103b39}
 .cb-tile .cb-lines{border-top:1px solid #526a82;padding:7px 14px 12px;font-size:16px}
 .cb-tile .cb-lines div{padding:5px 0}
 @media(min-width:750px) and (max-height:820px){.pulse .cb-grid{margin:6px 0;gap:7px}.pulse .cb-tile summary{padding:8px 12px}.pulse .cb-value{margin:3px 0}}
 .cb-tools{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0}
 .cb-tools button,.cb-editor button,.cb-editor select,.cb-editor input{min-height:44px;font-size:15px;min-width:0;padding:7px 11px;border-radius:10px}
 .cb-tools button[aria-pressed=true],.cb-editor button[aria-pressed=true],.cb-editor button.cb-save{background:#103657;color:white;border-color:#103657}
 .cb-tools button:last-child{margin-left:auto}
 dialog.cb-editor{padding:0;width:min(850px,96vw);max-width:96vw;max-height:94dvh;background:#f3f6fa;color:#112f4a;border:0;border-radius:18px;overflow:auto;overscroll-behavior:contain}
 .cb-editor::backdrop{background:#051c32a8}
 .cb-editor .cb-pad{padding:14px 20px}
 .cb-editor button,.cb-editor select,.cb-editor input{background:white;color:#153452;border:1px solid #b4c5d4;cursor:pointer;font-weight:700;line-height:1.25}
 .cb-editor h2,.cb-editor h3{margin:0;color:#12314d}
 .cb-editor .cb-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;background:white;position:sticky;z-index:3;padding:10px 16px;flex-wrap:wrap}
 .cb-editor .cb-bar:first-child{top:0;border-bottom:1px solid #cedae6}
 .cb-editor .cb-bar:last-child{bottom:0;border-top:1px solid #cedae6}
 .cb-editor .cb-bar select{width:auto;max-width:100%}
 .cb-editor .cb-bar [role=alert]:not(:empty){color:#942135;flex-basis:100%}
 .cb-editor .cb-desc{display:block;color:#395572;font-size:15px;margin:6px 0 10px}
 .cb-editor .cb-item{display:flex;gap:5px;align-items:center;padding:6px 0;border-top:1px solid #ccd9e6}
 .cb-editor .cb-item span{flex:1;min-width:0}
 .cb-editor .cb-item small{display:block;color:#455f77;line-height:1.3}
 .cb-editor .cb-item button{min-width:44px}
 .cb-editor input[type=checkbox]{width:22px;min-height:22px;vertical-align:middle}
 .cb-editor .cb-item input{width:77px}
 .cb-editor .cb-item select{width:135px}
 .cb-editor button:disabled{opacity:.45;cursor:default}
 .cb-editor .cb-sample{cursor:default}
 .cb-editor .cb-grid .cb-tile .cb-value{font-size:19px}
 .cb-editor summary{font-weight:800;padding:14px 0;cursor:pointer}
 @media(max-width:570px){.cb-grid{grid-template-columns:minmax(0,1fr)}.cb-editor .cb-pad{padding:10px}.cb-editor .cb-item{flex-wrap:wrap}.cb-editor .cb-item.rule span{flex-basis:100%}.cb-tools button{padding:6px;font-size:14px}.cb-editor .cb-bar{padding:8px}.cb-editor .cb-bar select{max-width:65%}}
 @media print{.cb-tools,.cb-editor{display:none!important}.cb-grid .cb-tile{break-inside:avoid;print-color-adjust:exact}}
 `;
 document.head.append(style);
}
export function grid(ids,data,flags=new Set()){
 styles();
 return '<div class="cb-grid">'+ids.map(id=>{
  const [label,sample,sub]=catalog[id];
  const [value,note,lines=[]]=data?(data[id]||['No data yet','Needs tracking for this stat']):[sample,sub];
  const tag=data?'details':'div',flag=flags.has(id),improved=data?.[id]?.improved;
  return '<'+tag+' class="cb-tile'+(improved?' improved':flag?' flag':'')+'" data-card="'+id+'">'+
   (data?'<summary><i aria-hidden="true"></i>':'<div class="cb-sample">')+
   '<span class="cb-label">'+(improved?'Improved · ':flag?'Alert · ':'')+esc(label)+'</span><b class="cb-value">'+esc(value)+'</b><span class="cb-note">'+esc(note)+'</span>'+
   (data?'</summary><div class="cb-lines">'+(lines.length?lines:[note||value]).map(line=>'<div>'+esc(line)+'</div>').join('')+'</div>':'</div>')+'</'+tag+'>';
 }).join('')+'</div>';
}
export function tools(view,edit=true){
 return '<div class="cb-tools no-print">'+Object.entries(views).map(([k,label])=>'<button type="button" data-board-view="'+k+'" aria-pressed="'+(k===view)+'">'+label+'</button>').join('')+(edit?'<button type="button" data-board-edit>Customize</button>':'')+'</div>';
}
const examples={run:'Opponent scored # straight points',periodLoss:'We had # turnovers this period',ftMiss:'We missed # free throws in a row',dry:'# possessions without scoring',late:'Our player has # fouls',early:'# fouls in the first quarter',half:'# fouls before halftime',boards:'Opponent grabbed # offensive rebounds in their last 5 possessions',losses:'We had # turnovers in our last 5 possessions',solo:'A player scored # straight team points',hot:'# makes in a row',cold:'# misses in a row',leak:'Opponent scored on # straight possessions'};
function sampleRule(key,value){
 const line=(examples[key]||'Threshold · #').replace('#',value);
 return Number(value)===1?line.replace(/1 (turnover|free throw|point|foul|offensive rebound|possession|make)s\b/g,'1 $1').replace('1 misses','1 miss'):line;
}
export function editBoard(store,{view='live',legacy={},saved=()=>{}}={}){
 styles();
 const d=document.createElement('dialog');
 d.className='cb-editor';
 d.setAttribute('aria-label','Customize Coach Board');
 const draft=store.read();
 const initial=JSON.stringify(draft);
 d.onBackdrop=()=>{
  if(!busy&&((JSON.stringify(draft)===initial&&!d.querySelector('input:invalid'))||confirm('Discard your Coach Board changes?')))d.close();
 };
 let where=store.game?'game':'program',busy=false;
 const publish=!store.remote||store.canPublish;
 const option=(key,label,value)=>'<option value="'+key+'" '+(value===key?'selected':'')+'>'+esc(label)+'</option>';
 const btn=(action,label,extra='')=>'<button type="button" data-cb="'+action+'" '+extra+'>'+esc(label)+'</button>';
 const getRule=k=>ruleValue(draft,k,legacy);
 function row(k){
  const [label,,max,step=1]=rules[k],[mode,value]=getRule(k);
  return '<div class="cb-item rule" data-rule="'+k+'"><span>'+esc(label)+'<small>'+esc(sampleRule(k,value))+'</small></span>'+
   '<input aria-label="'+esc(label)+' threshold" type="number" min="'+step+'" max="'+max+'" step="'+step+'" value="'+value+'">'+
   '<select aria-label="'+esc(label)+' delivery">'+Object.entries({off:'Off',highlight:'Highlight only',popup:'Pop-up'}).map(([id,text])=>option(id,text,mode)).join('')+'</select></div>';
 }
 function render(keep=false){
  const y=keep?d.scrollTop:0;
  const ids=view==='alerts'?null:draft[view],full=ids?.length>=limits[view];
  const common=Object.keys(examples);
  const tab=Object.entries({...views,alerts:'Alerts'}).map(([k,name])=>btn('tab:'+k,name,'aria-pressed="'+(k===view)+'"')).join('');
  const preview=ids?'<div class="cb-tools">'+Object.entries(presets).map(([key,list])=>btn('preset:'+key,key,'aria-pressed="'+(ids.join()===list.slice(0,limits[view]).join())+'"')).join('')+btn('custom','Build my own')+'</div>'+
   '<b>Sample preview · '+views[view]+' · '+ids.length+' of '+limits[view]+'</b>'+
   (ids.length?grid(ids):'<span class="cb-desc">Tap Add to choose your first card.</span>')+
   '<h3>My cards</h3><span class="cb-desc">Move a card with the arrows. Remove one to make room.</span>'+
   ids.map((id,i)=>'<div class="cb-item"><span>'+esc(catalog[id][0])+'</span>'+
    btn('up:'+i,'↑','aria-label="Move '+catalog[id][0]+' up" '+(!i?'disabled':''))+
    btn('down:'+i,'↓','aria-label="Move '+catalog[id][0]+' down" '+(i===ids.length-1?'disabled':''))+btn('remove:'+i,'Remove')+'</div>').join('')+
   '<h3>More cards</h3>'+Object.entries(catalog).filter(([id])=>!ids.includes(id)).map(([id,[name,val,note]])=>'<div class="cb-item"><span><b>'+esc(name)+'</b><small>Sample · '+esc(val)+' · '+esc(note)+'</small></span>'+btn('add:'+id,'Add',full?'disabled':'')+'</div>').join(''):
   '<h3>When should we interrupt?</h3><span class="cb-desc">Single tracker · Highlight only marks matching cards and the Alerts list. Pop-up adds a brief notice. Off silences the rule.</span>'+
   '<div class="cb-tools">'+btn('quiet','Silence pop-ups')+btn('reset','Default alerts')+'</div>'+common.map(row).join('')+
   '<details><summary>More alert rules</summary>'+Object.keys(rules).filter(k=>!common.includes(k)).map(row).join('')+'</details>'+
   '<label>Alert detail<select data-detail>'+Object.entries({facts:'Facts only',insights:'Facts with evidence',suggestions:'Include optional coaching questions'}).map(([k,v])=>option(k,v,draft.mode||legacy?.mode||'insights')).join('')+'</select></label>'+
   '<label><input type="checkbox" data-follow '+((draft.follow??legacy?.follow)!==false?'checked':'')+'> Compare five possessions before and after I mark an alert Addressed</label>';
  d.innerHTML='<div class="cb-bar"><h2>Coach Board</h2>'+btn('cancel','Cancel')+'</div><div class="cb-pad"><div class="cb-tools">'+tab+'</div>'+preview+
    (store.overridden()?btn('inherit','Use program defaults'):'')+'</div><div class="cb-bar"><span role="alert"></span>'+
    (store.game&&publish?'<select aria-label="Save for">'+option('game','This game · this device',where)+option('program',store.remote?'Whole program':'Program · this device',where)+'</select>':'<b>'+(store.game?'This game · this device':store.remote?'Whole program':'Program · this device')+'</b>')+
    btn('save','Save board','class="cb-save"')+'</div>';
  d.scrollTop=y;
 }
 const error=msg=>d.querySelector('[role=alert]').textContent=msg;
 d.oninput=e=>{
  const line=e.target.closest('[data-rule]');
  if(!line)return;
  const key=line.dataset.rule,input=line.querySelector('input');
  input.required=true;
  if(!input.validity.valid)return;
  draft.alerts[key]=[line.querySelector('select').value,input.valueAsNumber];
  line.querySelector('small').textContent=sampleRule(key,input.value);
 };
 d.onchange=e=>{
  if(e.target.matches('[aria-label="Save for"]'))where=e.target.value;
  if(e.target.matches('[data-detail]'))draft.mode=e.target.value;
  if(e.target.matches('[data-follow]'))draft.follow=e.target.checked;
 };
 d.onclick=async e=>{
  const action=e.target.closest('[data-cb]')?.dataset.cb;
  if(!action||busy)return;
  const [op,v]=action.split(':'),ids=draft[view],i=Number(v);
  if(op==='cancel')return d.close();
  const invalid=d.querySelector('input:invalid');
  if(invalid&&op!=='reset'){if(invalid.closest('details'))invalid.closest('details').open=true;invalid.reportValidity();return;}
  if(op==='save'||op==='inherit'){
   if(op==='save'){
    const empty=Object.keys(views).find(k=>!draft[k].length);
    if(empty){view=empty;render();error('Add at least one card or choose a preset.');return;}
   }
   busy=true;d.querySelector('.cb-save').textContent='Saving…';
   d.querySelector('.cb-pad').inert=true;
   try{await store.save(draft,op==='inherit'?'inherit':where);}
   catch(err){busy=false;d.querySelector('.cb-pad').inert=false;error('Could not save. Check your connection, then reopen Coach Board to retry.');d.querySelector('.cb-save').textContent='Save board';return;}
   d.close();saved();return;
  }
  if(op==='tab')view=v;
  if(op==='preset')draft[view]=presets[v].slice(0,limits[view]);
  if(op==='custom')draft[view]=[];
  if(op==='remove')ids.splice(i,1);
  if(op==='add'&&!ids.includes(v)&&ids.length<limits[view])ids.push(v);
  if(op==='up'||op==='down')ids.splice(i+(op==='up'?-1:1),0,ids.splice(i,1)[0]);
  if(op==='quiet')for(const k of Object.keys(rules)){const [m,n]=getRule(k);draft.alerts[k]=[m==='popup'?'highlight':m,n];}
  if(op==='reset'){draft.alerts={};draft.mode='insights';draft.follow=true;}
  render(!['tab','preset','custom'].includes(op));
 };
 d.oncancel=e=>{if(busy)e.preventDefault();};
 d.onclose=()=>d.remove();
 document.body.append(d);render();d.showModal();
}
