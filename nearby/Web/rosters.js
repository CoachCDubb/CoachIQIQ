import {prepareRows,layout,candidates} from '../../foundation/document-data.js';
const formats='.csv,.tsv,.txt,.xlsx,.xls,.xlsm,.ods,.pdf,.docx';
export function rosterRows(raw){
 const rows=prepareRows(raw,'roster'),config=layout(rows,'roster');
 if(config.pairs)throw Error('This sheet has several teams. Paste one team’s number and name columns.');
 const {found,ignored}=candidates(rows,'roster',config,{teams:[],fallback:''});
 if(!found.length)throw Error('No players found. Use a jersey number and name on each line. For a scanned PDF, paste the text from Live Text.');
 if(found.length>20)throw Error('Choose one team with up to 20 players.');
 const names={};
 for(const {jersey,name} of found){
  if(Object.hasOwn(names,jersey))throw Error('Two players have #'+jersey+'. Fix the duplicate before importing.');
  if(name.length>80)throw Error('Check the name for #'+jersey+' (80 characters maximum).');
  names[jersey]=name;
 }
 return {names,numbers:found.map(p=>p.jersey),ignored};
}
function word(xml){
 if(!xml||/<!DOCTYPE/i.test(xml))throw Error('Use a Word table or paste the names.');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 const nodes=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name));
 const text=el=>nodes(el,'t').map(t=>t.textContent).join('');
 const rows=nodes(doc,'tr').map(tr=>nodes(tr,'tc').map(text));
 return [{name:'Word',rows:rows.length?rows:nodes(doc,'p').map(p=>[text(p)])}];
}
async function extract(file){
 const ext=file.name.toLowerCase().split('.').pop();
 if(!formats.split(',').includes('.'+ext)||!file.size||file.size>1e7)throw Error('Choose a supported roster under 10 MB.');
 const bytes=await file.arrayBuffer();
 const url=URL.createObjectURL(new Blob([document.getElementById('reader39').textContent],{type:'text/javascript'}));
 let worker,timer;
 try{
  worker=new Worker(url);
  const result=await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('Opening took too long. Paste the rows instead.')),20000);
   worker.onmessage=({data})=>{if(data?.error)reject(Error(data.error));else if(data?.result)resolve(data.result);};
   worker.onerror=()=>reject(Error('Could not open the file. Paste the roster instead.'));
   worker.postMessage({bytes,ext},[bytes]);
  });
  return result.xml?word(result.xml):result;
 }finally{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url);}
}

export function rosterInput(root,{add,row,button,apply,group='opponent'}){
 const body=add(root,'div',null,'upload39');
 const file=add(add(body,'label','Choose a roster file'),'input');
 file.type='file';file.accept=formats;
 add(body,'small','Excel, Sheets exports, PDF with selectable text, Word, CSV, TSV or text. Only jersey numbers and names are imported.');
 const paste=add(body,'details');add(paste,'summary','Paste or type players');
 const input=add(paste,'textarea');input.placeholder='00 Jordan Ellis\n12 Taylor Lane';input.maxLength=30000;
 input.setAttribute('aria-label','Roster rows');
 const status=add(body,'p');status.setAttribute('role','status');
 const tabs=row(body),preview=add(body,'div');
 let seq=0;
 function reset(){seq++;preview.replaceChildren();tabs.replaceChildren();status.textContent='';}
 function draw(sheet){
  preview.replaceChildren();
  try{
   const {numbers,names,ignored}=rosterRows(sheet.rows);
   status.textContent=numbers.length+' players found'+(ignored.length?' · '+ignored.length+' rows skipped. Review before saving.':'. Check names and numbers.');
   const list=add(preview,'div',null,'preview39');
   for(const n of numbers)add(list,'span','#'+n+'  '+names[n]);
   if(ignored.length){
    const details=add(preview,'details');add(details,'summary','Skipped rows');
    for(const line of ignored.slice(0,20))add(details,'p',line);
   }
   add(preview,'small','Replaces the '+group+' list for this game only. All plays keep their original numbers. Names stay on the lead iPad unless shared.');
   button(row(preview),'Use this roster',()=>apply(numbers,names),'primary');
  }catch(e){status.textContent=e.message;}
 }
 input.oninput=reset;
 button(row(paste),'Preview roster',()=>{
  reset();draw({rows:input.value.split(/\r?\n/).map(line=>line.split(/[\t,;]/))});
 });
 file.onchange=async()=>{
  reset();const current=seq,chosen=file.files[0];if(!chosen)return;
  status.textContent='Reading roster…';
  try{
   const sheets=await extract(chosen);
   if(seq!==current||!body.isConnected)return;
   if(!sheets.length)throw Error('No readable sheets. Paste the team roster.');
   if(sheets.length===1)draw(sheets[0]);
   else{
    status.textContent='Choose the team sheet.';
    for(const sheet of sheets)button(tabs,sheet.name,()=>draw(sheet));
   }
  }catch(e){if(seq===current)status.textContent=e.message;}
 };
}
