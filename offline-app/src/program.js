import {study,boardTracking} from './basketball.js';
import {courtFouls} from './court.js';

const school={format:'Quarters',minutes:8,ot:4,limit:5,bonus:5,double:5,clock:0,line:'High school'};
export const presets={
 NFHS:school,
 'NCAA men':{...school,format:'Halves',minutes:20,ot:5,bonus:7,double:10,clock:30,line:'College'},
 'NCAA women':{...school,minutes:10,ot:5,clock:30,line:'College'},
 FIBA:{...school,minutes:10,ot:5,clock:24,line:'FIBA'},
 Custom:{...school}
};
export const notes={offense:'Offensive philosophy',defense:'Defensive philosophy',tempo:'Tempo',shot:'Our definition of a good shot',must:'Nonnegotiables',timeouts:'Timeout rules',kill:'Our term for a kill'};
export const metrics={dreb:'Defensive rebound %',to:'Turnover %',ft:'Free throw %',ppp:'Offensive PPP',allowed:'Defensive PPP'};
export const numbers={ot:'OT minutes',limit:'Personal foul limit',bonus:'First bonus foul',double:'First two-shot bonus foul',clock:'Shot clock seconds (0 if none)'};
export function clean(input){
 const v=input||{},name=Object.hasOwn(presets,v.name)?String(v.name):'NFHS',base=presets[name];
 const p={name,format:v.format==='Halves'||v.format==='Quarters'?v.format:base.format,
  line:['High school','College','FIBA'].includes(v.line)?v.line:base.line};
 for(const k of ['minutes',...Object.keys(numbers)])p[k]=Number.isInteger(v[k])&&v[k]>=(k==='clock'?0:1)&&v[k]<=60?v[k]:base[k];
 p.double=Math.max(p.bonus,p.double);
 for(const k of [...Object.keys(notes),...Object.keys(metrics).map(k=>k+'Cue')])
  p[k]=typeof v[k]==='string'?v[k].trim().slice(0,k==='kill'?24:150):'';
 for(const k of Object.keys(metrics))p[k]=Number.isFinite(v[k])&&v[k]>=0&&v[k]<=(['ppp','allowed'].includes(k)?10:100)?v[k]:null;
 return p;
}
export function foulWindow(g){
 const last=g.gameFormat==='Halves'?2:4,start=Math.min(g.period,last);
 const log=g.possessions.filter(p=>p.period>=start&&p.period<=g.period);
 if(g.status==='live'&&g.draft)log.push(g.draft);
 return ['offense','defense'].map(side=>{
  const n=courtFouls(log,side).total;
  const {bonus,double}=g.program;
  return {n,next:n+1>=double?'2 FT':n+1>=bonus?'1+1':''};
 });
}
export function standards(g){
 const p=g.program;
 if(!p||!Object.keys(metrics).some(k=>p[k]!=null))return [];
 const log=g.possessions.filter(x=>!x.voided),a=study(log,'offense',g.technicalFreeThrows),d=study(log,'defense');
 const data={dreb:[d.defensive,d.defensive+d.rebounds],to:[a.turnovers,a.trips],ft:[a.ft.made,a.ft.total],ppp:[a.points,a.trips],allowed:[d.points,d.trips]};
 return Object.keys(metrics).filter(k=>p[k]!=null&&(k!=='dreb'||boardTracking(g))).map(k=>{
  const [num,n]=data[k],pct=k!=='ppp'&&k!=='allowed',max=k==='to'||k==='allowed';
  const value=Number((num*(pct?100:1)/n).toFixed(pct?1:2));
  const missing=k==='dreb'&&d.unknown;
  const sample=missing?'Missing rebound outcomes':n+(k==='dreb'?' boards':k==='ft'?' attempts':' trips');
  const ready=!missing&&n>=(k==='ft'||k==='dreb'?5:10)&&!(g.trackingGaps||[]).some(x=>!x.resolved);
  const behind=max?value>p[k]:value<p[k];
  const unit=pct?'%':'';
  return {k,sample,side:k==='dreb'||k==='allowed'?'defense':'offense',cue:p[k+'Cue'],
   title:metrics[k]+' · '+(n&&!missing?value+unit:'—')+' / goal '+(max?'≤':'≥')+p[k]+unit,
   status:!ready?'Pending':behind?'Off target':'On target'};
 });
}
