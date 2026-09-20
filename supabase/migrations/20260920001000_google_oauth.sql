-- Per-user Google credentials are authenticated ciphertext. The encryption
-- key stays in Vercel's server environment, never in Supabase or the browser.
create table public.calendar_connections (
 user_id uuid primary key references auth.users(id) on delete cascade,
 account_email text not null,
 encrypted_refresh_token text not null,
 updated_at timestamptz not null default now()
);
alter table public.calendar_connections enable row level security;
create policy own_calendar_connection on public.calendar_connections for all to authenticated
 using(user_id=auth.uid() and public.is_tour_member())
 with check(user_id=auth.uid() and public.is_tour_member());
grant select,insert,update,delete on public.calendar_connections to authenticated;
