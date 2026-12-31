import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
import {headings,columns} from './roster-import.js';

export const template='CoachIQ-Roster.xlsx';
const sheet='xl/worksheets/sheet1.xml',strings='xl/sharedStrings.xml';
const nodes=(doc,key)=>Array.from(doc.getElementsByTagNameNS('*',key));
const content=node=>nodes(node,'t').map(t=>t.textContent).join('');
function xml(bytes){
 const text=strFromU8(bytes);
 if(/<!DOCTYPE/i.test(text))throw Error('Use the original template without embedded documents.');
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('Unreadable worksheet. Save a new Excel copy.');
 return doc;
}
export async function readRoster(file,detect=false){
 if(!file||!file.name.toLowerCase().endsWith('.xlsx')||file.size>2097152)
  throw Error('Choose a CoachSense .xlsx file under 2 MB.');
 let files,budget=5*1024*1024;
 try{
  files=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>{
   if(f.name!==sheet&&f.name!==strings)return false;
   budget-=f.originalSize;
   if(budget<0)throw Error();
   return true;
  }});
  if(!files[sheet])throw Error();
 }catch{throw Error('Unable to open this workbook. Use a fresh copy of the template.');}
 const shared=files[strings]?nodes(xml(files[strings]),'si').map(content):[];
 const doc=xml(files[sheet]);
 if(detect){
  const header=nodes(doc,'c').filter(c=>/^[A-G]5$/.test(c.getAttribute('r'))).map(c=>{
   const v=nodes(c,'v')[0]?.textContent;
   return c.getAttribute('t')==='s'?shared[Number(v)]:content(c)||v;
  });
  if(!header.includes('Player ID')&&!header.includes('Grad year'))return null;
 }
 const rows=new Map();
 for(const cell of nodes(doc,'c')){
  const ref=cell.getAttribute('r'),coord=/^([A-Z]+)(\d+)$/.exec(ref);
  if(!coord)throw Error('Missing cell address. Save a fresh copy of the template.');
  const line=Number(coord[2]);
  if(line<5)continue;
  const type=cell.getAttribute('t');
  if(nodes(cell,'f').length||['b','e','d'].includes(type))throw Error(ref+' · Use plain text or numbers, without formulas.');
  let value=nodes(cell,'v')[0]?.textContent||'';
  if(type==='s')value=shared[Number(value)];
  if(type==='inlineStr')value=content(cell);
  if(value==null)throw Error(ref+' · Missing text.');
  if(!value.trim())continue;
  if(!/^[A-G]$/.test(coord[1])||line>505)throw Error(ref+' · Keep entries in columns A–G through row 505.');
  if(!rows.has(line))rows.set(line,Array(7).fill(''));
  rows.get(line)[coord[1].charCodeAt(0)-65]=value;
 }
 if(!headings.every((v,i)=>rows.get(5)?.[i]===v))
  throw Error('Keep the original column headers on row 5 of the first worksheet.');
 rows.delete(5);
 return Array.from(rows,([line,values])=>({line,values})).sort((a,b)=>a.line-b.line);
}

// Only use the bundled blank workbook for export. Write literal strings, including 00.
export async function downloadRoster(players){
 const response=await fetch(template);
 if(!response.ok)throw Error('Template unavailable. Reconnect and try again.');
 const files=unzipSync(new Uint8Array(await response.arrayBuffer()));
 const doc=xml(files[sheet]);
 const cells=new Map(nodes(doc,'c').map(c=>[c.getAttribute('r'),c]));
 players.forEach((p,i)=>columns(p).forEach((value,j)=>{
  const cell=cells.get('ABCDEFG'[j]+(i+6));
  cell.setAttribute('t','inlineStr');
  const inline=doc.createElementNS(cell.namespaceURI,'x:is');
  const t=doc.createElementNS(cell.namespaceURI,'x:t');
  t.textContent=value;
  inline.append(t);cell.replaceChildren(inline);
 }));
 files[sheet]=strToU8(new XMLSerializer().serializeToString(doc));
 const link=document.createElement('a');
 link.download='CoachSense-Players.xlsx';
 link.href=URL.createObjectURL(new Blob([zipSync(files)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
