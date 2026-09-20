import 'server-only';
import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';

export function supabaseConfigured(){return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)}
export async function createClient(){
 if(!supabaseConfigured())throw new Error('SUPABASE_NOT_CONFIGURED');
 const store=await cookies();
 return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{
  cookies:{getAll:()=>store.getAll(),setAll:values=>{try{values.forEach(({name,value,options})=>store.set(name,value,options))}catch{/* Server Component refresh is handled by proxy. */}}}
 });
}
