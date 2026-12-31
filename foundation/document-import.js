import {add,group,button,field} from './practice-ui.js';
import {layout,prepareRows,candidates,columns,gameDate} from './document-data.js';
import {readRoster} from './roster-workbook.js';

export const formats='.xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt,.pdf,.docx';
export const help='Excel, Google Sheets exports, PDF with selectable text, Word (.docx), CSV, TSV, ODS or text. For Google Sheets, copy the cells including headings. For scans, copy text with Live Text. Files stay on this device.';

function wordRows(xml){
 if(!xml||/<!DOCTYPE/i.test(xml))throw Error('Choose a Word document with text.');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('Save a new copy of the Word file.');
 const content=node=>Array.from(node.getElementsByTagNameNS('*','t'),t=>t.textContent).join('').trim();
 const rows=[];
 for(const node of doc.getElementsByTagNameNS('*','body')[0]?.children||[]){
  if(node.localName==='tbl'){
   for(const row of node.getElementsByTagNameNS('*','tr'))
    rows.push(Array.from(row.getElementsByTagNameNS('*','tc'),cell=>Array.from(cell.getElementsByTagNameNS('*','p'),content).join(' ').trim()));
  }else if(node.localName==='p')rows.push([content(node)]);
 }
 return [{name:'Word',rows}];
}

export async function extract(file){
 const ext=file.name.toLowerCase().split('.').pop();
 if(!formats.split(',').includes('.'+ext))throw Error('Choose a supported document or paste the cells.');
 if(!file.size||file.size>10000000)throw Error('Choose a nonempty document under 10 MB.');
 const bytes=await file.arrayBuffer();
 const result=await new Promise((resolve,reject)=>{
  const worker=new Worker('/documents.js');
  const timer=setTimeout(()=>finish(null,'This file took too long to open. Try a file with just one team.'),20000);
  function finish(value,error){
   worker.terminate();clearTimeout(timer);
   if(error)reject(Error(error));else resolve(value);
  }
  worker.onmessage=({data})=>{if(data?.result||data?.error)finish(data.result,data.error);};
  worker.onerror=()=>finish(null,'CoachSense couldn’t open the file. Reconnect to the internet and try again.');
  worker.postMessage({bytes,ext},[bytes]);
 });
 return result.xml!==undefined?wordRows(result.xml):result;
}

export function pasteBox(root,picker){
 const box=add(root,'details',null,'document-paste');
 add(box,'summary','Paste from Google Sheets or a document');
 const input=field(box,'Paste cells or text','document-text','','textarea',200000);
 input.rows=4;
 input.oninput=()=>{
  picker.value='';
  picker.dispatchEvent(new Event('pastechange'));
 };
 picker.addEventListener('change',()=>{input.value='';});
 return input;
}
export const pasted=text=>new File([text],'pasted.txt',{type:'text/plain'});

export async function readDocument(file,kind,p,fallback,host){
 if(kind==='roster'&&/\.xlsx$/i.test(file.name)&&file.size<=2097152){
  const rows=await readRoster(file,true);
  if(rows)return rows;
 }
 const sheets=await extract(file);
 if(!host.open)throw Error('Import closed.');
 if(!sheets.length||sheets.every(s=>!s.rows.some(row=>row.some(Boolean))))throw Error('CoachSense couldn’t read the text. For a scan or photo on iPad, press and hold the text, copy it and paste it here.');
 return new Promise((resolve,reject)=>{
  const dlg=add(host,'dialog',null,'watch practice center onboarding doc-review');
  dlg.setAttribute('aria-label','Check document');
  let done=false;
  function stop(){if(!done)reject(Error('Document review canceled.'));dlg.remove();host.removeEventListener('close',stop);}
  host.addEventListener('close',stop);
  dlg.onclose=stop;
  const bar=group(dlg,'bar');
  add(bar,'strong','Check '+kind);
  button(bar,'Cancel',()=>dlg.close());
  add(dlg,'p',file.name+' · '+p.name+' · '+p.season);
  const select=field(dlg,'Sheet','doc-sheet','0',sheets.map((s,i)=>[String(i),s.name]));
  select.parentElement.hidden=sheets.length===1;
  const content=group(dlg,'doc-content');
  function sheet(){
   content.replaceChildren();
   const source=sheets[Number(select.value)];
   const rows=prepareRows(source.rows,kind);
   if(!rows.length){add(content,'p','This sheet looks empty. Choose the tab with your roster or schedule.');return;}
   const config=layout(rows,kind);
   const team=field(content,'Default team','doc-team',p.teams.find(t=>t.toLowerCase()===source.name.toLowerCase())||fallback||p.teams[0],p.teams);
   const mapping=add(content,'details');
   add(mapping,'summary','Match columns');
   const grid=group(mapping,'doc-grid');
   const width=rows.reduce((n,row)=>Math.max(n,row.length),0);
   const names=rows[config.index]||rows[0];
   const options=[['-1','Skip'],...Array.from({length:width},(_,i)=>[String(i),String(i+1)+' · '+(names[i]||'').slice(0,32)])];
   for(const [k,label] of Object.entries(columns[kind])){
    const input=field(grid,k==='time'&&p.sport==='football'?'Kickoff':label,'col-'+k,String(config.map[k]??-1),options);
    input.onchange=()=>{config.map[k]=Number(input.value);render();};
   }
   if(config.pairs?.length){
    const parallel=field(mapping,'Read side-by-side team lists','doc-parallel','','checkbox');
    parallel.checked=true;
    const pairs=config.pairs;
    parallel.onchange=()=>{config.pairs=parallel.checked?pairs:[];render();};
   }
   if(config.tips.length){
    const multi=field(mapping,'Separate games for each team time','doc-multi','','checkbox');
    multi.checked=true;
    const tips=config.tips;
    multi.onchange=()=>{config.tips=multi.checked?tips:[];render();};
   }
   const results=group(content,'doc-results');
   team.onchange=render;
   function render(){
    results.replaceChildren();
    let data;
    try{data=candidates(rows,kind,config,{teams:p.teams,season:p.season,fallback:team.value});}
    catch(e){add(results,'p',e.message);return;}
    const {found,ignored}=data;
    const summary=add(results,'p',found.length+' found · '+ignored.length+' unused rows. Check names, dates and teams. Changing columns or the default team resets edits.');
    if(ignored.length){
     const other=add(results,'details');
     add(other,'summary','See unused rows');
     for(const text of ignored.slice(0,60))add(other,'p',text);
     if(ignored.length>60)add(other,'p','Showing the first 60 unused rows.');
    }
    if(!found.length){
     mapping.open=true;summary.textContent='No matching rows. Check the column headings or paste the table with its first row.';
     return;
    }
    const infer=found.some(row=>row.issues?.includes('Verify season year'))?
     field(results,'Include inferred dates for '+p.season+' after checking the year','include-year','','checkbox'):null;
    const items=group(results,'doc-items');
    const fields=kind==='roster'?['jersey','name','team','position','year']:['day','opponent','site','team','time'];
    const entries=found.map((row,i)=>{
     const card=group(items,'doc-row');
     const use=field(card,'Include '+(i+1),'include','','checkbox');
     use.checked=!!row.team&&!row.issues?.length;
     add(card,'small',row.source);
     if(!use.checked)add(card,'p',[...row.issues||[],!row.team?'Choose team':''].filter(Boolean).join(' · '));
     const inputs=group(card,'doc-grid');
     const values=fields.map(k=>{
      const type=k==='team'?[['','Choose team'],...p.teams]:k==='site'?['','Home','Away','Neutral']:k==='day'?'date':k==='time'?'time':'text';
      return field(inputs,k==='time'&&p.sport==='football'?'Kickoff':columns[kind][k],k,row[k],type);
     });
     return {use,values};
    });
    const status=add(results,'p');status.setAttribute('role','alert');
    const next=button(results,'Continue',()=>{
     try{
      const output=[];
      entries.forEach(({use,values},i)=>{
       if(!use.checked)return;
       const [a,b,c,d,e]=values.map(v=>v.value.trim());
       if(kind==='roster'){
        if(!/^\d{1,3}$/.test(a)||!b||!c)throw Error('Check jersey, name and team on entry '+(i+1)+'.');
        output.push({line:i+1,values:[a,b,c,d,e,'','']});
       }else{
        if(!gameDate(a,p.season)||!b||b.length>80||!c||!d||e&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(e))
         throw Error('Check date, opponent, site, team and time on entry '+(i+1)+'.');
        output.push({team:d,day:a,opponent:b,site:c,...(e?{time:e}:{})});
       }
      });
      if(!output.length)throw Error('Check the rows to include.');
      done=true;resolve(output);dlg.close();
     }catch(e){status.textContent=e.message;}
    },true);
    function count(){next.textContent='Continue with '+entries.filter(e=>e.use.checked).length+' selected';}
    if(infer)infer.onchange=()=>{
     entries.forEach(({use},i)=>{
      const row=found[i];
      if(row.team&&row.issues?.length===1&&row.issues[0]==='Verify season year')use.checked=infer.checked;
     });
     count();
    };
    items.onchange=count;count();
   }
   render();
  }
  select.onchange=sheet;
  try{sheet();dlg.showModal();}catch(e){stop();}
 });
}
