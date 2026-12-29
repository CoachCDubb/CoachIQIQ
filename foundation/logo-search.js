// Public, anonymous reads only. Never send program IDs, rosters or schedules.
const en='https://en.wikipedia.org',commons='https://commons.wikimedia.org';
const request={credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'};
async function pages(host,params,signal){
 const query=new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...params});
 const response=await fetch(host+'/w/api.php?'+query,{...request,signal});
 if(!response.ok)throw Error('Search unavailable');
 const data=await response.json();
 if(data.error)throw Error('Search unavailable');
 return (data.query?.pages||[]).sort((a,b)=>(a.index||0)-(b.index||0));
}
const artwork=/logo|mascot|emblem|crest|wordmark|athletic|monogram|insignia/i;
const unrelated=/wikipedia|wikimedia|commons-logo|symbol_book|ambox|flag of|edit-clear|question book|disambig|stub icon/i;
export function relevantFile(title,term){
 if(typeof title!=='string'||!/^File:.+\.(png|jpe?g|webp|svg)$/i.test(title)||unrelated.test(title))return false;
 const words=term.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const key=title.slice(5).toLowerCase().replace(/[_-]/g,' ');
 const distinctive=words.filter(w=>w.length>1&&!['high','school','the','logo','basketball','university','college','of','and','team','academy'].includes(w));
 return artwork.test(key)&&distinctive.some(w=>key.includes(w));
}
export function candidate(page,host,term){
 const info=page.imageinfo?.[0];
 if(!info||!relevantFile(page.title,term))return null;
 const src=info.thumburl||info.url;
 if(typeof src!=='string'||!/^https:\/\/upload\.wikimedia\.org\/wikipedia\/(commons|en)\//.test(src))return null;
 const source=page.imagerepository==='shared'?commons:host;
 return {src,title:page.title.slice(5),source:source+'/wiki/'+encodeURIComponent(page.title.replaceAll(' ','_'))};
}
const imageInfo={prop:'imageinfo',iiprop:'url',iiurlwidth:'330'};
async function schoolPages(term,signal){
 const results=await pages(en,{generator:'search',gsrsearch:term,gsrlimit:'6',prop:'images',imlimit:'max'},signal);
 const files=new Set();
 for(const page of results)for(const image of page.images||[]){
  if(relevantFile(image.title,term))files.add(image.title);
 }
 if(!files.size)return [];
 return pages(en,{...imageInfo,titles:[...files].slice(0,12).join('|')},signal);
}
export async function findLogos(query,signal){
 const term=query.trim().replace(/\s+/g,' ').slice(0,120);
 if(term.length<2)return [];
 const groups=await Promise.allSettled([schoolPages(term,signal),...[en,commons].map(host=>
  pages(host,{...imageInfo,generator:'search',gsrnamespace:'6',gsrlimit:'10',gsrsearch:term+' logo'},signal))]);
 if(groups.every(g=>g.status==='rejected'))throw Error('Search unavailable');
 const choices=new Map();
 for(const [i,g] of groups.entries())for(const page of g.value||[]){
  const item=candidate(page,i===2?commons:en,term);
  if(item)choices.set(item.src,item);
 }
 return [...choices.values()].slice(0,6);
}

// Raster thumbnails only. Validate and re-encode through the upload path before preview.
export async function readLogo(item,signal){
 const res=await fetch(item.src,{...request,signal});
 if(!res.ok||!/^image\/(png|jpeg|webp)$/i.test(res.headers.get('content-type')||'')||
    Number(res.headers.get('content-length'))>2000000)throw Error('Invalid logo');
 const blob=await res.blob();
 if(blob.size>2000000)throw Error('Large logo');
 return blob;
}

export function logoPicker(root,prepare,choose,lookup=findLogos,read=readLogo){
 root.innerHTML=`<label>School or team to search<input type="search" maxlength="120" placeholder="School name, city or state"></label>
 <button type="button">Find logos</button>
 <small>Only the search text goes to Wikipedia and Wikimedia Commons when you tap Find logos. Verify the school and usage rights before approving.</small>
 <div aria-live="polite"></div><div class="logo-options"></div>`;
 const input=root.querySelector('input'),button=root.querySelector('button');
 const note=root.querySelector('[aria-live]'),options=root.querySelector('.logo-options');
 let controller,timer;
 function clear(){
  clearTimeout(timer);controller?.abort();controller=null;
  options.replaceChildren();note.textContent='';button.disabled=false;
 }
 async function search(){
  clear();
  const term=input.value.trim();
  if(term.length<2){note.textContent='Enter the school name first.';return;}
  const task=controller=new AbortController();
  timer=setTimeout(()=>{clear();note.textContent='Search timed out. Retry or upload an image.';},15000);
  note.textContent='Looking for logos…';button.disabled=true;
  try{
   const matches=await lookup(term,task.signal);
   if(controller!==task)return;
   const results=await Promise.allSettled(matches.map(async item=>({
    ...item,image:await prepare(await read(item,task.signal),false)
   })));
   if(controller!==task)return;
   for(const {value:item} of results){
    if(!item)continue;
    const card=document.createElement('div'),pick=document.createElement('button');
    const image=new Image(),link=document.createElement('a');
    image.src=item.image;image.alt='';
    pick.type='button';pick.append(image,item.title);
    pick.onclick=()=>{if(controller===task){clear();choose(item);}};
    link.href=item.source;link.target='_blank';link.rel='noopener noreferrer';link.textContent='View source ↗';
    card.append(pick,link);options.append(card);
   }
   note.textContent=options.childElementCount?'Tap a logo to preview it. Nothing is saved yet.':
    'No usable logos found. Try the full school name and state, or upload a file.';
  }catch{if(controller===task)note.textContent='Online search unavailable. Retry or upload an image.';}
  finally{if(controller===task){button.disabled=false;clearTimeout(timer);}}
 }
 input.oninput=clear;
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search();}};
 button.onclick=search;
 return {clear,reset(value){clear();input.value=value;}};
}
