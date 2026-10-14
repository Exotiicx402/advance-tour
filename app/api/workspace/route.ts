import {authorize,check,failure,getSetting,putSetting,ApiError} from '@/lib/server';
import {createClient} from '@/lib/supabase/server';
export async function GET(){try{
 const db=await createClient();
 const data=check(await db.rpc('read_tour_demo'));
 return Response.json({...data,readOnly:true,user:{name:'Tour team'},calendar:{configured:false,connected:false,accountEmail:'',calendarId:'',lastSync:null},notifications:true},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}}
export async function POST(req:Request){try{const {db,role}=await authorize(req);const body=await req.json();if(!body||typeof body!=='object'||Array.isArray(body))throw new ApiError(400,'Invalid request.');if(body.calendarId!==undefined){if(role!=='owner')throw new ApiError(403,'Only the workspace owner can change the calendar.');if(typeof body.calendarId!=='string'||body.calendarId.length>300)throw new ApiError(400,'Enter a valid calendar ID.');const prior=await getSetting(db,'calendarId')||process.env.GOOGLE_CALENDAR_ID;const {count,error}=await db.from('shows').select('id',{count:'exact',head:true}).eq('demo',false);if(error)throw error;if(prior&&prior!==body.calendarId.trim()&&count)throw new ApiError(409,'This workspace already has synced shows. Use a separate workspace for another calendar.');await putSetting(db,'calendarId',body.calendarId.trim());}if(typeof body.notifications==='boolean')await putSetting(db,'notifications',String(body.notifications));return Response.json({ok:true});}catch(e){return failure(e)}}
