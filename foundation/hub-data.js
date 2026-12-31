export const stages=['New','Planned','Building','Ready to test','Complete','On hold'];
export const priorities=['High','Normal','Low'];
export const hubLink=hash=>/^#hub=([A-Za-z0-9]{20})$/.exec(hash)?.[1];
export const newest=(a,b)=>(b.at?.toMillis()||0)-(a.at?.toMillis()||0);
export function filtered(ideas,uid,search,stage,sort){
 const q=search.trim().toLowerCase();
 return ideas.filter(i=>(stage==='All'||stage===i.stage||stage==='Assigned to me'&&i.assigned===uid||stage==='My ideas'&&i.author===uid)
  &&[i.title,i.description,i.kind,i.note].join(' ').toLowerCase().includes(q)).sort((a,b)=>{
   if(sort==='Most votes')return b.votes.length-a.votes.length||newest(a,b);
   if(sort==='Newest')return newest(a,b);
   const order=i=>Number(['Complete','On hold'].includes(i.stage))*3+priorities.indexOf(i.priority);
   return order(a)-order(b)||newest(a,b);
  });
}
export function brief(sport,i){
 return [sport+' · '+i.kind+' · '+i.title,i.description,i.stage+' · '+i.priority+' priority',i.note].filter(Boolean).join('\n\n');
}
export async function screenshot(file){
 if(!file?.size)return '';
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000)throw Error('Use a PNG, JPEG or WebP under 10 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  img.src=url;
  await img.decode();
  const canvas=document.createElement('canvas');
  for(const max of [1600,1200,900,640]){
   const ratio=Math.min(1,max/Math.max(img.width,img.height));
   canvas.width=Math.round(img.width*ratio);canvas.height=Math.round(img.height*ratio);
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);
   const data=canvas.toDataURL('image/jpeg',.82);
   if(data.startsWith('data:image/jpeg;base64,')&&data.length<=550000)return data;
  }
  throw Error('Crop your screenshot and try again.');
 }finally{URL.revokeObjectURL(url);}
}
