// Only offer routine scrimmage plays. Goal line outcomes use the detailed
// editor so a clipped gain cannot silently become a score.
export const gains=[-2,0,1,2,3,4,5,6,7,8,10,15];
export function quickPlay(s,type,n){
 if(!s||s.phase!=='Play')return null;
 const incomplete=type==='Incomplete';
 if(incomplete?n!==0:!['Run','Complete'].includes(type)||!gains.includes(n)||s.ball+n<=0||s.ball+n>=100)return null;
 return {type,...(incomplete?{}:{yards:n}),credit:{},tags:{},note:'',clock:''};
}
