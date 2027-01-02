// Use the same two-row scorebook on both sidelines. Keep totals visible even
// when a long overtime game requires horizontal scrolling.
export function scoreStrip(names,scores,periods,label){
 const root=document.createElement('div');
 root.className='book44';
 const table=document.createElement('table');
 table.setAttribute('aria-label','Points by period');
 const head=table.createTHead().insertRow(),body=table.createTBody();
 function cell(row,name,tag='td'){
  const node=document.createElement(tag);
  node.textContent=name;
  row.append(node);
 }
 cell(head,'Team','th');
 periods.forEach((_,i)=>cell(head,label(i+1),'th'));
 cell(head,'Total','th');
 names.forEach((name,side)=>{
  const row=body.insertRow();
  cell(row,name,'th');
  periods.forEach(pair=>cell(row,pair[side]));
  cell(row,scores[side]);
 });
 root.append(table);
 return root;
}
export function courtStrip(names,audit){
 const pairs=audit.sides[0].periods.map((n,i)=>[n,audit.sides[1].periods[i]]);
 return scoreStrip(names,audit.sides.map(t=>t.score),pairs,n=>'P'+n);
}
