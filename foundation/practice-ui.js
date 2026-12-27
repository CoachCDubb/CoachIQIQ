export function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
export const group=(parent,cls='p-grid')=>add(parent,'div',null,cls);
export const actions=parent=>group(parent,'p-actions');
export function button(parent,label,handler,primary=false){
 const b=add(parent,'button',label,primary?'primary':'');
 b.type='button';
 b.onclick=handler;
 return b;
}
export function field(parent,label,key,value='',type='text',limit=100){
 const wrap=add(parent,'label',label);
 const options=Array.isArray(type);
 const el=add(wrap,options?'select':type==='textarea'?'textarea':'input');
 el.name=key;el.setAttribute('aria-label',label);
 if(options){
  for(const item of type){
   const [v,name]=Array.isArray(item)?item:[item,item];
   el.add(new Option(name,v));
  }
 }else{
  if(type!=='textarea')el.type=type;
  if(type==='text'||type==='textarea')el.maxLength=limit;
  if(type==='number')el.step='any';
 }
 el.value=value??'';
 return el;
}
export function table(parent,heads,rows){
 const wrap=group(parent,'p-scroll');
 wrap.tabIndex=0;
 const el=add(wrap,'table');
 for(const [i,row] of [heads,...rows].entries()){
  const tr=add(el,'tr');
  for(const cell of row)add(tr,i?'td':'th',cell);
 }
}
export function submit(form,label,task){
 const alert=add(form,'p');
 alert.setAttribute('role','alert');
 const save=add(form,'button',label,'primary');
 form.onsubmit=async e=>{
  e.preventDefault();
  if(save.disabled)return;
  const values=Object.fromEntries(new FormData(form));
  const controls=[...form.elements].filter(x=>!x.disabled);
  controls.forEach(el=>el.disabled=true);
  alert.textContent='Saving…';
  try{
   await task(values);
   alert.textContent='';
  }catch(err){
   alert.textContent=err.code?'Unable to save. Check your connection and staff access.':err.message;
   alert.scrollIntoView({block:'nearest'});
  }finally{controls.forEach(el=>el.disabled=false);}
 };
}
