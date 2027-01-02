// This directory belongs to the local lead copy, never the shared game book.
// Number-only credits remain compatible with an assistant without names.
export function localPlayers(text){
 if(text.length>24000)throw Error('Choose a single team roster.');
 const seen=new Set(),rows=[];
 for(const [i,raw] of text.split(/\r?\n/).entries()){
  const line=raw.trim();
  if(!line||(!rows.length&&/^(jersey|number|#)\s*[,\t ]+\s*(player )?name$/i.test(line)))continue;
  const match=line.match(/^#?(\d{1,3})[\s,;]+(.+)$/);
  if(!match||match[2].length>80)throw Error('Check row '+(i+1)+'. Enter a number followed by a name.');
  const [,number,name]=match;
  if(seen.has(number))throw Error('Two players wear #'+number+'. Use one name per number in a local game.');
  seen.add(number);
  rows.push({number,name:name.trim(),local:true});
 }
 if(rows.length>150)throw Error('Use up to 150 players per roster.');
 return rows;
}
