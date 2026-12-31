const hex=/^#[0-9a-f]{6}$/i;
const valid=(color,fallback)=>typeof color==='string'&&hex.test(color)?color.toUpperCase():fallback;
export const defaults=['#087768','#FFFFFF','#102942'];
export const palettes={
 'Royal blue · White · Anthracite':['#4169E1','#FFFFFF','#383E42'],
 'Scarlet · White · Black':['#CC1934','#FFFFFF','#191B21'],
 'Navy · Gold · Slate':['#142E54','#FFC843','#263448'],
 'Forest · Cream · Charcoal':['#08684C','#FFF3D5','#1D302F'],
 'Purple · Gold · Midnight':['#62269A','#FFD258','#251733'],
 'GameDay · Teal · Navy':defaults
};
const rgb=c=>c.slice(1).match(/../g).map(n=>parseInt(n,16));
function luminance(c){
 const [r,g,b]=rgb(c).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
}
export function contrast(a,b){
 const x=luminance(a),y=luminance(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
function mix(c,d,n){
 const b=rgb(d);
 return '#'+rgb(c).map((v,i)=>Math.round(v+(b[i]-v)*n).toString(16).padStart(2,'0')).join('');
}
function readable(c,background,goal){
 for(let i=0;i<=20;i++){
  const candidate=mix(c,goal,i/20);
  if(contrast(candidate,background)>=5)return candidate;
 }
 return goal;
}
export function brand(p={}){
 const [primary,secondary,accent]=['color','secondary','accent'].map((key,i)=>valid(p[key],defaults[i]));
 const name=String(p.name||'Your program').trim()||'Your program';
 const mark=String(p.monogram||'').trim().toUpperCase().slice(0,4)||name.slice(0,2).toUpperCase();
 const logo=typeof p.logo==='string'&&p.logo.length<=65000&&/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(p.logo)?p.logo:'';
 const ink=readable(accent,'#FFFFFF','#000000');
 const deep=mix(ink,'#061022',.48);
 return {name,mark,logo,primary,secondary,accent,ink,deep,
  action:readable(primary,'#FFFFFF','#000000'),night:readable(primary,'#182D41','#FFFFFF'),
  wash:mix(primary,'#FFFFFF',.9),shade:mix(primary,'#102333',.8),
  light:readable(secondary,deep,'#FFFFFF'),onSecondary:contrast(secondary,'#FFFFFF')>=4.5?'#FFFFFF':'#000000'};
}
// A paired iPad gets colors from its single game, never the program document.
export function gameColors(p){
 const {primary,secondary,accent}=brand(p);
 return {color:primary,secondary,accent};
}
export function applyBrand(node,program){
 const theme=brand(program||{});
 node.classList.toggle('school-theme',!!program);
 for(const [key,value] of Object.entries(theme)){
  if(['name','mark','logo'].includes(key))continue;
  const prop='--club-'+key;
  if(program)node.style.setProperty(prop,value);else node.style.removeProperty(prop);
 }
}
export function crest(node,theme){
 node.replaceChildren();
 const el=document.createElement(theme.logo?'img':'b');
 if(theme.logo){el.src=theme.logo;el.alt='';}else el.textContent=theme.mark;
 node.append(el);
}
export function brandEditor(form,p,encode){
 const mount=form.querySelector('.brand-edit');
 const preview=document.createElement('div');
 preview.className='club-preview';
 preview.innerHTML='<div class="club-badge"></div><div><small></small><strong></strong></div>';
 form.prepend(preview);
 const preset=document.createElement('select');
 preset.add(new Option('Custom colors',''));
 for(const title of Object.keys(palettes))preset.add(new Option(title,title));
 const label=document.createElement('label');
 label.textContent='Color palette';label.append(preset);mount.append(label);
 const grid=document.createElement('div');grid.className='club-colors';mount.append(grid);
 const colors=['color','secondary','accent'];
 const fields=colors.map((name,i)=>{
  const label=document.createElement('label'),swatch=document.createElement('input'),code=document.createElement('input');
  const text=['Primary','Secondary','Accent'][i];
  label.textContent=text;swatch.type='color';swatch.name=name;
  swatch.setAttribute('aria-label',text+' color');code.setAttribute('aria-label',text+' hex');
  swatch.value=code.value=valid(p[name],defaults[i]);
  code.maxLength=7;code.required=true;code.pattern='#[0-9a-fA-F]{6}';code.spellcheck=false;
  code.title='Use # followed by six hexadecimal digits.';
  swatch.oninput=()=>{preset.value='';code.value=swatch.value.toUpperCase();};
  code.oninput=()=>{preset.value='';if(hex.test(code.value))swatch.value=code.value;};
  const cell=document.createElement('div');
  label.append(swatch);cell.append(label,code);grid.append(cell);
  return {swatch,code};
 });
 const chosen=Object.entries(palettes).find(([,values])=>values.every((color,i)=>fields[i].code.value===color));
 if(chosen)preset.value=chosen[0];
 const f=form.elements;
 const monogram=document.createElement('label');
 monogram.innerHTML='Monogram (optional)<input name="monogram" maxlength="4" placeholder="Up to 4 characters">';
 mount.append(monogram);
 f.monogram.value=p.monogram||'';
 const note=document.createElement('small');note.setAttribute('role','status');mount.append(note);
 let image=p.logo||'',request=0;
 function draw(){
  const next={...Object.fromEntries(new FormData(form)),logo:f.namedItem('remove')?.checked?'':image};
  applyBrand(preview,next);
  const theme=brand(next);
  crest(preview.firstChild,theme);
  preview.querySelector('strong').textContent=theme.name;
  preview.querySelector('small').textContent=((next.sport||p.sport)==='football'?'FOOTBALL':'BASKETBALL')+'  /  '+(next.season||'Season');
  note.textContent=theme.logo?'Your logo takes priority over the monogram.':'Text colors adjust for contrast.';
 }
 preset.onchange=()=>{
  if(preset.value)fields.forEach(({swatch,code},i)=>swatch.value=code.value=palettes[preset.value][i]);
  draw();
 };
 f.file.onchange=async()=>{
  const id=++request,file=f.file.files[0];
  if(f.namedItem('remove'))f.namedItem('remove').checked=false;
  try{
   const next=file?await encode(file):p.logo||'';
   if(id===request){image=next;draw();}
  }catch{if(id===request){image=p.logo||'';draw();note.textContent='Choose a readable PNG, JPEG or WebP under 5 MB.';}}
 };
 form.addEventListener('input',draw);draw();
}
