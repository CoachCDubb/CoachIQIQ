// Gym wall time, independent of the tablet's timezone. Unknown tips follow timed games.
export function tip(time){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return '';
 const hour=Number(time.slice(0,2));
 return (hour%12||12)+time.slice(2)+(hour>=12?' PM':' AM');
}
export function byTip(a,b){
 return a.day.localeCompare(b.day)||(a.time||'24:00').localeCompare(b.time||'24:00');
}
