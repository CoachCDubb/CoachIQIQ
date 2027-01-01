import {validate,readStation} from './game.js';
import {suggested} from './crew.js';
import {publicGoals} from '../../foundation/objectives.js';
import {clean} from '../../offline-app/dist/boards.js';

// Only a complete lead export can seed a new, independent local book.
// Never adopt a school identity, active timer, peer session or pending change.
export function recoverGame(text,newID){
 const source=JSON.parse(text);
 if(source.format!=='CoachIQ Nearby 1'||source.role!=='lead'||source.pending?.length!==0||
    source.paused||source.binding||source.game?.events?.length>8000)throw Error('Select a game file exported by the lead iPad.');
 const g=validate(source.game);
 const game={...g,id:newID,crew:suggested(1),manager:[],solo:true,rev:0,plan:1,layout:clean(g.layout)};
 for(const k of ['clock','pendingTags','coaching'])delete game[k];
 if(game.localGoals)game.localGoals=publicGoals(game.localGoals);
 if(typeof game.day!=='string')game.day='';
 return readStation(JSON.stringify({game,role:'lead',pending:[],ready:null,recovered:true}));
}
