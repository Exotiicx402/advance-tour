export type Status = 'not-advanced' | 'needs-changes' | 'advanced';
export type Show = { id:string; event:string; venue:string; city:string; country:string; date:string; time:string; status:Status; ntrp:string; checks:boolean[]; details:Record<string,string>; updated:string; advancedBy?:string; advancedAt?:string; calendarId?:string; cancelled?:boolean };
export const checklist = ['Venue confirmed','Show date confirmed','Set time confirmed','Load-in confirmed','Soundcheck confirmed','Promoter contact confirmed','Production contact confirmed','Transportation confirmed','Hotel confirmed','Technical requirements confirmed','Hospitality requirements confirmed','Rider sent','NTRP completed'];
export const statusLabels:Record<Status,string>={'not-advanced':'Not advanced','needs-changes':'Needs changes',advanced:'Advanced'};
export const detailFields=['Doors','Set time','Load-in','Soundcheck','Curfew','Promoter','Promoter email','Promoter phone','Production contact','Local contact','Hotel','Transportation','Airport','Notes'];
export const sampleShows:Show[] = [
 ['1','Brooklyn Mirage','The Brooklyn Mirage','New York','US','2026-09-25','23:00','not-advanced',5],
 ['2','Club Space','Club Space','Miami','US','2026-09-26','02:00','advanced',13],
 ['3','Factory 93','LA State Historic Park','Los Angeles','US','2026-10-02','21:00','needs-changes',10],
 ['4','ARC After Dark','Radius','Chicago','US','2026-10-03','23:30','not-advanced',3],
 ['5','Warehouse Project','Depot Mayfield','Manchester','UK','2026-10-09','22:00','advanced',13],
 ['6','Afterlife','Hï Ibiza','Ibiza','ES','2026-10-10','01:00','needs-changes',11],
 ['7','Amsterdam Dance Event','Gashouder','Amsterdam','NL','2026-10-16','23:00','not-advanced',2],
 ['8','Drumsheds','Drumsheds','London','UK','2026-10-17','20:00','advanced',13]
].map(([id,event,venue,city,country,date,time,status,count])=>({id:String(id),event:String(event),venue:String(venue),city:String(city),country:String(country),date:String(date),time:String(time),status:status as Status,ntrp:count===13?'Complete':'In progress',checks:checklist.map((_,i)=>i<Number(count)),details:{'Set time':String(time),Notes:status==='needs-changes'?'Updated timings need to be reconfirmed with the venue.':''},updated:'2026-09-19T17:00:00Z'}));
