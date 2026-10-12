import 'server-only';
import {createClient,supabaseConfigured} from '@/lib/supabase/server';
import type {SupabaseClient} from '@supabase/supabase-js';
export type TourContext={db:SupabaseClient;userId:string;displayName:string;email:string;role:string};
export class ApiError extends Error{constructor(public status:number,message:string){super(message)}}
export function check<T>(result:{data:T;error:{message:string}|null}):T{if(result.error)throw new Error(result.error.message);return result.data;}
export async function authorize(req:Request):Promise<TourContext>{
 if(!supabaseConfigured())throw new ApiError(503,'Supabase setup is required before you can sign in and save changes.');
 if(req.method!=='GET'){const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)throw new ApiError(403,'Request origin is not allowed.');}
 const db=await createClient();const {data,error}=await db.auth.getUser();
 if(error||!data.user)throw new ApiError(401,'Sign in to save changes.');
 const email=data.user.email?.toLowerCase();if(!email)throw new ApiError(403,'An email address is required.');
 const membership=check(await db.from('workspace_members').select('role').eq('email',email).maybeSingle());
 if(!membership)throw new ApiError(403,'Your workspace access could not be set up. Please sign in again.');
 return{db,userId:data.user.id,email,displayName:data.user.user_metadata?.full_name||email,role:membership.role};
}
export function failure(e:unknown){console.error(e instanceof Error?e.message:'Request failed');return Response.json({error:e instanceof ApiError?e.message:'Unable to complete this request. Your changes have not been saved. Please try again.'},{status:e instanceof ApiError?e.status:503,headers:{'Cache-Control':'private, no-store'}})}
export async function addActivity(ctx:TourContext,showId:string,text:string,kind='activity'){check(await ctx.db.from('activity').insert({show_id:showId,actor:ctx.email,text,kind}));}
export async function getSetting(db:SupabaseClient,id:string){return check(await db.from('settings').select('value').eq('id',id).maybeSingle())?.value as string|undefined;}
export async function putSetting(db:SupabaseClient,id:string,value:string){check(await db.from('settings').upsert({id,value}));}
