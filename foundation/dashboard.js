const paths={
 Home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 'Game Day':'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4m-8 8h2m4 0h2',
 History:'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2',
 Scouting:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 Practice:'M5 4h14v17H5zM9 3h6v4H9zM9 14l2 2 5-5',
 Teams:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
 Players:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21q0-6 8-6t8 6',
 Staff:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20q0-5 6-5t6 5m2-16q7 4 0 8m1 3q5 0 5 5',
 Settings:'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zm4 10h4v4h-4z'
};
export function icon(name){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
}
export function gameGroups(shown,today){
 const pending=shown.filter(g=>g.us==null);
 const past=pending.filter(g=>g.day<today).reverse();
 const future=pending.filter(g=>g.day>=today);
 return {finals:shown.filter(g=>g.us!=null).reverse(),future,past};
}
export function formStrip(finals){
 const form=finals.slice(0,5).reverse();
 const avg=k=>finals.length?(finals.reduce((n,g)=>n+g[k],0)/finals.length).toFixed(1):'—';
 const count=fn=>finals.filter(g=>fn(g.us,g.them)).length;
 const ties=count((a,b)=>a===b);
 const record=[count((a,b)=>a>b),count((a,b)=>a<b),...(ties?[ties]:[])].join('–');
 const marks=form.map(g=>g.us===g.them?'T':g.us>g.them?'W':'L');
 return {record,marks,scored:avg('us'),allowed:avg('them')};
}
