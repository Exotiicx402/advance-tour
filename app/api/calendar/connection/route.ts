import {authorize,failure,check} from '@/lib/server';
import {getGoogleCalendars} from '@/lib/google';
export async function GET(req:Request){try{const ctx=await authorize(req);return Response.json({calendars:await getGoogleCalendars(ctx)},{headers:{'Cache-Control':'private, no-store'}});}catch(e){return failure(e)}}
export async function DELETE(req:Request){try{const ctx=await authorize(req);check(await ctx.db.from('calendar_connections').delete().eq('user_id',ctx.userId));return Response.json({ok:true});}catch(e){return failure(e)}}
