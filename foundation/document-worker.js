// Loaded only on file selection. Parsing runs away from the live board.
import {read,utils} from '@e965/xlsx';
import {getDocument} from 'unpdf/pdfjs';
import {unzipSync,strFromU8} from 'fflate';

function pdfRows(items){
 const lines=[];
 for(const x of items.filter(i=>i.str?.trim()).sort((a,b)=>b.transform[5]-a.transform[5])){
  let row=lines.at(-1);
  if(!row||Math.abs(row[0].transform[5]-x.transform[5])>3){row=[];lines.push(row);}
  row.push(x);
 }
 return lines.map(row=>{
  const cells=[];
  let end=-Infinity;
  for(const x of row.sort((a,b)=>a.transform[4]-b.transform[4])){
   if(x.transform[4]-end>Math.max(4,x.height*.65))cells.push(x.str.trim());
   else cells[cells.length-1]+=' '+x.str.trim();
   end=x.transform[4]+x.width;
  }
  return cells;
 });
}
async function extract(bytes,ext){
 if(ext==='pdf'){
  const doc=await getDocument({data:bytes,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,verbosity:0}).promise;
  if(doc.numPages>30)throw Error('limit');
  const rows=[];
  for(let i=1;i<=doc.numPages;i++){
   const page=await doc.getPage(i);
   rows.push(...pdfRows((await page.getTextContent()).items));
   page.cleanup();
  }
  return [{name:'PDF',rows}];
 }
 if(bytes[0]===80&&bytes[1]===75){
  let total=0;
  const files=unzipSync(bytes,{filter:f=>{
   if((total+=f.originalSize)>24000000)throw Error('limit');
   return ext==='docx'&&f.name==='word/document.xml';
  }});
  if(ext==='docx')return {xml:strFromU8(files['word/document.xml'])};
 }
 const text=['txt','csv','tsv'].includes(ext);
 const data=text?new TextDecoder(bytes[0]===255?'utf-16le':'utf-8').decode(bytes):bytes;
 if(text&&!/[\t,;]/.test(data))return [{name:'Text',rows:data.split(/\r?\n/).map(s=>[s])}];
 const book=read(data,{type:text?'string':'array',raw:true,cellHTML:false,cellFormula:true,cellNF:true,cellStyles:true});
 const sheets=[];
 for(const [index,name] of book.SheetNames.entries()){
  const sheet=book.Sheets[name];
  if(!sheet?.['!ref']||book.Workbook?.Sheets?.[index]?.Hidden)continue;
  const range=utils.decode_range(sheet['!ref']);
  if(range.e.r>5000||range.e.c>250||sheets.length>=30)throw Error('limit');
  const rows=[];
  for(let r=range.s.r;r<=range.e.r;r++){
   if(sheet['!rows']?.[r]?.hidden)continue;
   const row=[];
   for(let c=range.s.c;c<=range.e.c;c++){
    const cell=sheet[utils.encode_cell({r,c})];
    row.push(cell?.f||sheet['!cols']?.[c]?.hidden?'':String(cell?.w??cell?.v??'').trim());
   }
   if(row.some(Boolean))rows.push(row);
  }
  if(rows.length)sheets.push({name,rows});
 }
 return sheets;
}
self.onmessage=async({data:{bytes,ext}})=>{
 try{
  const result=await extract(new Uint8Array(bytes),ext);
  if(JSON.stringify(result).length>2000000)throw Error('limit');
  self.postMessage({result});
 }catch(e){
  self.postMessage({error:e.message==='limit'?'Choose a smaller file or export just the team sheet.':'Could not read the document. Unlock it or copy and paste the table.'});
 }
};
