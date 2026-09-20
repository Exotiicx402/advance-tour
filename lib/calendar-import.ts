import type {Show} from './tour.ts';
type Event = {summary?:string;location?:string;description?:string;start:{dateTime?:string;date?:string;timeZone?:string};end?:{dateTime?:string;date?:string}};
export function calendarFields(event:Event){
 const description=(event.description||'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(?:p|div|li)>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#39;/g,"'").replace(/&quot;/g,'"');
 const details:Record<string,string>={'Calendar description':description,'End time':event.end?.dateTime||event.end?.date||'','Timezone':event.start.timeZone||'Calendar local time'};
 const aliases:Record<string,string>={'doors':'Doors','door time':'Doors','set':'Set time','set time':'Set time','set times':'Set time','load in':'Load-in','soundcheck':'Soundcheck','sound check':'Soundcheck','curfew':'Curfew','promoter':'Promoter','promoter contact':'Promoter','promoter email':'Promoter email','promoter phone':'Promoter phone','production':'Production contact','production contact':'Production contact','local contact':'Local contact','hotel':'Hotel','transportation':'Transportation','ground':'Transportation','ground transportation':'Transportation','airport':'Airport','city':'City','country':'Country','venue':'Venue'};
 for(const line of description.split(/\r?\n/)){
  const match=line.match(/^\s*([^:]{1,45}):\s*(.*?)\s*$/);if(!match)continue;
  const label=match[1].toLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ').trim(),value=match[2];
  if(label==='doors/curfew'||label==='doors / curfew'){const times=value.split(/\s*[-–—]\s*/);details.Doors=times[0]||'';details.Curfew=times[1]||times[0]||'';}else if(aliases[label])details[aliases[label]]=value;
 }
 const start=event.start.dateTime||event.start.date||'';
 if(!details['Set time']&&event.start.dateTime)details['Set time']=start.slice(11,16);
 const title=event.summary||'Untitled show';const parts=title.split(/\s+[-–—]\s+/);
 const city=details.City||(parts.length>1?parts[0]:'');
 if(city)details.City=city;
 return {event:title,date:start.slice(0,10),time:details['Set time']||(event.start.dateTime?start.slice(11,16):'All day'),venue:details.Venue||event.location||'Venue to confirm',city:city||'Location to confirm',country:details.Country||'',details};
}
export function mergeCalendarFields(show:Show, incoming:ReturnType<typeof calendarFields>){
 const prior=show.calendarSnapshot;
 const details={...show.details};
 for(const key of new Set([...Object.keys(prior?.details||{}),...Object.keys(incoming.details)])){
  const current=details[key]||'',old=prior?.details[key]||'';
  if(['Calendar description','End time','Timezone'].includes(key)||(!prior&&!current)||current===old)details[key]=incoming.details[key]||'';
 }
 const city=(!show.city||show.city==='Location to confirm'||show.city===prior?.city)?incoming.city:show.city;
 const country=(!show.country||show.country===prior?.country)?incoming.country:show.country;
 return {...show,...incoming,city,country,details,calendarSnapshot:incoming};
}
