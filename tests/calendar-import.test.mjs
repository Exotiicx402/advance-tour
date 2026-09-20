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
