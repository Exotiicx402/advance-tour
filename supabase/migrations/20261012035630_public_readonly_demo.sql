-- Public demo: deliberately expose a read-only projection, never table writes,
-- calendar credentials, storage keys, or account/member records.
drop trigger if exists enroll_verified_tour_member on auth.users;
drop function if exists private.enroll_verified_tour_member();
create function private.read_tour_demo() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'shows',coalesce((select jsonb_agg((data - 'calendarSnapshot' - 'calendarId' - 'advancedBy') || jsonb_build_object('revision',revision,'demo',false) order by id) from public.shows where demo=false),'[]'::jsonb),
 'files',coalesce((select jsonb_agg(jsonb_build_object('id',id,'showId',show_id,'category',category,'name',name,'size',size,'version',version,'created',created) order by created desc) from public.files),'[]'::jsonb));
$$;
revoke all on function private.read_tour_demo() from public;
grant usage on schema private to anon;
grant execute on function private.read_tour_demo() to anon,authenticated;
create function public.read_tour_demo() returns jsonb
language sql stable security invoker set search_path='' as $$
 select private.read_tour_demo();
$$;
revoke all on function public.read_tour_demo() from public;
grant execute on function public.read_tour_demo() to anon,authenticated;
