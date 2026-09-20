import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calendarFields,mergeCalendarFields} from '../lib/calendar-import.ts';
test('calendar description fields and title city populate show info',()=>{
 const result=calendarFields({summary:'PORTLAND - REALM',description:'<b>DOORS/CURFEW:</b> 2:00PM-8:30PM<br>SET TIME: TBD<br>HOTEL: Example Hotel',start:{date:'2026-06-20'},end:{date:'2026-06-21'}});
 assert.equal(result.city,'PORTLAND');assert.equal(result.details.Doors,'2:00PM');assert.equal(result.details.Curfew,'8:30PM');assert.equal(result.details['Set time'],'TBD');assert.equal(result.details.Hotel,'Example Hotel');assert.equal(result.venue,'Venue to confirm');
});
test('sync preserves team edits, updates calendar fields, clears removed source fields and is idempotent',()=>{
 const first=calendarFields({summary:'MIAMI - SHOW',description:'Hotel: First\nDoors: 18:00\nCurfew: 23:00',start:{dateTime:'2026-10-01T21:00:00-04:00'}});
 const show={...first,id:'test',details:{...first.details,Hotel:'Team booking'},calendarSnapshot:first};
 const incoming=calendarFields({summary:'MIAMI - SHOW',description:'Hotel: Second\nDoors: 19:00',start:{dateTime:'2026-10-01T21:00:00-04:00'}});
 const next=mergeCalendarFields(show,incoming);assert.equal(next.details.Hotel,'Team booking');assert.equal(next.details.Doors,'19:00');assert.equal(next.details.Curfew,'');assert.deepEqual(mergeCalendarFields(next,incoming),next);
});
test('numbered set times win over duplicate TBD in either order, including missing colons',()=>{
 for(const numeric of ['Set Time 12am-2am','SET TIME: 00:00–02:00','Set time:12am-2am','Set Time - 12am-2am']){
  for(const lines of [[numeric,'SET TIME: TBD'],['SET TIME: TBD',numeric]]){
   const parsed=calendarFields({summary:'WASHINGTON, DC - BERHTA',description:lines.join('\n'),start:{date:'2026-10-01'}});
   assert.match(parsed.details['Set time'],/12am-2am|00:00–02:00/);
   assert.equal(parsed.time,parsed.details['Set time']);
  }
 }
});
test('screenshot details populate explicit city and excluded hotel/ground',()=>{
 const result=calendarFields({summary:'WASHINGTON, DC - SHOW',description:'NO HOTEL OR GROUND provided\nSet Time 12am-2am\nVENUE: Berhta (Main Room)\nCITY, ST: Washington, DC\nDOORS/CURFEW: TBD\nSET TIME: TBD\nPROMOTER: Brad Do / Berhta',start:{date:'2026-10-01'}});
 assert.equal(result.time,'12am-2am');assert.equal(result.city,'Washington, DC');assert.equal(result.details.Hotel,'Not provided');assert.equal(result.details.Transportation,'Not provided');assert.equal(result.venue,'Berhta (Main Room)');
});
test('re-sync repairs previously imported TBD while retaining a team override',()=>{
 const incoming=calendarFields({description:'Set Time 12am-2am\nSET TIME: TBD',start:{date:'2026-10-01'}});
 const previous={...incoming,time:'TBD',details:{...incoming.details,'Set time':'TBD'}};
 const show={...previous,id:'test',calendarSnapshot:previous};
 assert.equal(mergeCalendarFields(show,incoming).details['Set time'],'12am-2am');
 assert.equal(mergeCalendarFields({...show,details:{...show.details,'Set time':'1am-3am'}},incoming).details['Set time'],'1am-3am');
});
