import {NextResponse} from 'next/server';
import {createClient,supabaseConfigured} from '@/lib/supabase/server';
import {encryptToken} from '@/lib/token-crypto';
import type {EmailOtpType} from '@supabase/supabase-js';
export async function GET(request:Request){const url=new URL(request.url),code=url.searchParams.get('code'),tokenHash=url.searchParams.get('token_hash');
 const redirect=(path:string)=>NextResponse.redirect(new URL(path,url.origin));
 if(!supabaseConfigured())return redirect('/login?error=setup');
 const db=await createClient();
 const result=code?await db.auth.exchangeCodeForSession(code):tokenHash&&['magiclink','invite','email','signup'].includes(url.searchParams.get('type')||'')?await db.auth.verifyOtp({token_hash:tokenHash,type:url.searchParams.get('type') as EmailOtpType}):null;
 if(!result||result.error||!result.data.user)return redirect('/login?error=expired');
 const user=result.data.user;
 const {data:membership,error:membershipError}=await db.from('workspace_members').select('role').eq('email',user.email?.toLowerCase()||'').maybeSingle();
 if(membershipError)return redirect('/login?error=setup');
 if(!membership){await db.auth.signOut();return redirect('/login?error=invitation');}
 const refreshToken=result.data.session?.provider_refresh_token;
 if(refreshToken){try{const encrypted=encryptToken(refreshToken,process.env.CALENDAR_TOKEN_ENCRYPTION_KEY||'',user.id);const {error}=await db.from('calendar_connections').upsert({user_id:user.id,account_email:user.email,encrypted_refresh_token:encrypted,updated_at:new Date().toISOString()});if(error)return redirect('/login?error=connection');}catch{return redirect('/login?error=setup')}}
 return redirect(refreshToken?'/?settings=calendar':'/');
}
