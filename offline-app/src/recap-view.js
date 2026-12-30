import {recap,quickReport} from './recap.js';

// Use the browser's font fallback for player names. One reusable canvas keeps
// iPad memory bounded. Each page is a JPEG image on a US Letter sheet.
export function reportPDF(report,school,badge){
 const canvas=document.createElement('canvas');
 canvas.width=1530;canvas.height=1980;
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.scale(2.5,2.5);
 const pages=[];
 const ink=school?.deep||'#102e48',teal=school?.action||'#08675c';
 let y=0;
 function label(text,x,top,size=11,color=ink,weight=500,width=534){
  ctx.fillStyle=color;ctx.font=weight+' '+size+'px sans-serif';
  ctx.fillText(String(text),x,top,width);
 }
 function start(){
  ctx.fillStyle='white';ctx.fillRect(0,0,612,792);
  ctx.fillStyle=ink;ctx.fillRect(0,0,612,112);
  if(school){
   ctx.fillStyle=school.primary;ctx.fillRect(0,106,612,6);
   ctx.fillStyle=school.secondary;ctx.fillRect(0,106,120,6);
   ctx.fillStyle=school.accent;ctx.fillRect(120,106,60,6);
  }
  if(school){
   ctx.fillStyle='white';ctx.fillRect(36,10,29,29);
   if(badge?.complete&&badge.naturalWidth)ctx.drawImage(badge,37,11,27,27);
   else label(school.mark,39,29,11,teal,850,23);
  }
  label((school?.name||'GAMEDAY')+'     /     '+report.audience.toUpperCase(),school?75:36,29,11,school?.light||'#8bedd4',750,school?388:425);
  label(report.day,477,29,11,'white',600,105);
  label(report.names[0]+'   '+report.final.join(' – ')+'   '+report.names[1],36,72,24,'white',750,540);
  label(report.result+'    /    FINAL',36,95,10,school?.light||'#8bedd4',700);
  label('GAMEDAY    /    '+report.day+'    /    '+report.audience,36,765,9,teal,600,470);
  label('PAGE  '+(pages.length+1),520,765,9,ink,700,64);
  y=123;
 }
 function save(){
  const bin=atob(canvas.toDataURL('image/jpeg',.92).split(',')[1]);
  const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  pages.push(bytes);
 }
 function wrap(value,width,size,weight){
  ctx.font=weight+' '+size+'px sans-serif';
  const lines=[];
  let line='';
  for(const token of String(value).split(/\s+/)){
   if(line&&ctx.measureText(line+' '+token).width>width){lines.push(line);line='';}
   for(const char of (line?' ':'')+token){
    if(ctx.measureText(line+char).width>width){lines.push(line);line='';}
    line+=char;
   }
  }
  lines.push(line);
  return lines;
 }
 start();
 label(report.headline,36,y+12,17,teal,700);y+=29;
 for(const text of wrap(report.summary,534,11,500)){label(text,36,y);y+=14;}
 for(const section of report.sections){
  let heading=true;
  for(const [title,detail] of section.rows){
   const a=wrap(title,183,11,700),b=wrap(detail,332,11,500);
   const height=13*Math.max(a.length,b.length)+7;
   if(y+height+(heading?28:0)>737){save();start();heading=true;}
   if(heading){
    ctx.fillStyle='#e5f3f0';ctx.fillRect(35,y+4,542,21);
    label(section.title,42,y+19,12,teal,700);y+=28;heading=false;
   }
   a.forEach((text,i)=>label(text,42,y+14+i*13,11,ink,700,183));
   b.forEach((text,i)=>label(text,237,y+14+i*13,11,ink,500,332));
   y+=height;ctx.fillStyle='#d9e4e9';ctx.fillRect(36,y,540,.6);
  }
 }
 save();canvas.width=canvas.height=1;
 return packPages(pages);
}

function packPages(pages){
 const parts=[],offsets=[0],encoder=new TextEncoder();
 let size=0;
 function write(part){
  const data=typeof part==='string'?encoder.encode(part):part;
  parts.push(data);size+=data.length;
 }
 function object(id,...pieces){
  offsets[id]=size;write(id+' 0 obj\n');
  for(const piece of pieces)write(piece);
  write('\nendobj\n');
 }
 write('%PDF-1.4\n%âãÏÓ\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 pages.forEach((data,i)=>{
  const n=3+i*3,draw='q 612 0 0 792 0 0 cm /Im Do Q\n';
  object(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>');
  object(n+1,'<< /Type /XObject /Subtype /Image /Width 1530 /Height 1980 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>\nstream\n',data,'\nendstream');
  object(n+2,'<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream');
 });
 const start=size;
 write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(const offset of offsets.slice(1))write(String(offset).padStart(10,'0')+' 00000 n \n');
 write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}

export function mountRecap(parent,data,school){
 function add(root,tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  root.append(el);return el;
 }
 const root=add(parent,'div',null,'game-recap');
 const badge=school?.logo?new Image():null;
 if(badge)badge.src=school.logo;
 const tools=add(root,'div',null,'recap-tools');
 const audience=add(tools,'select');
 audience.setAttribute('aria-label','Report audience');
 audience.add(new Option('Coach report','coach'));
 audience.add(new Option('Quick coach report','quick'));
 audience.add(new Option('Player report · Team','team'));
 for(const p of data.players)audience.add(new Option('Player · '+p.name,p.jersey));
 const download=add(tools,'button','Download PDF','primary');
 download.type='button';
 const status=add(root,'small');status.setAttribute('role','status');
 const body=add(root,'div');
 let report;
 function draw(){
  const open=new Set([...body.querySelectorAll('details[open] summary')].map(e=>e.textContent));
  report=audience.value==='quick'?quickReport(data):recap(data,audience.value==='coach'?null:audience.value);
  body.replaceChildren();status.textContent='';
  const hero=add(body,'div',null,'recap-head');
  if(school){
   const mark=add(hero,'div',null,'club-badge');
   if(badge){badge.alt='';mark.append(badge);}else add(mark,'b',school.mark);
  }
  add(hero,'small',(school?school.name+'   /   ':'')+report.audience+'   /   '+report.day);
  add(hero,'h3',report.result+'  ·  '+report.names[0]+' '+report.final.join(' – ')+' '+report.names[1]);
  add(hero,'b',report.headline);
  add(hero,'div',report.summary);
  for(const [i,section] of report.sections.entries()){
   const fold=add(body,'details');
   fold.open=audience.value==='quick'||i===0||open.has(section.title);
   add(fold,'summary',section.title);
   for(const [name,value] of section.rows){
    const row=add(fold,'div',null,'recap-row');
    add(row,'b',name);add(row,'div',value);
   }
  }
 }
 audience.onchange=draw;
 download.onclick=()=>{
  try{
   const url=URL.createObjectURL(reportPDF(report,school,badge));
   const link=document.createElement('a');
   link.href=url;link.download='GameDay-'+data.day+'-'+audience.value+'.pdf';
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='PDF prepared · '+report.audience;
  }catch{status.textContent='PDF unavailable. Close other tabs and retry.';}
 };
 draw();
}
