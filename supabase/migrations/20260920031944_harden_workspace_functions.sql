-- Preserve policy dependencies while moving privileged functions out of the exposed schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
alter function public.is_tour_member() set schema private;
alter function public.is_tour_owner() set schema private;
alter function public.update_tour_show(text,integer,jsonb,text) set schema private;
alter function public.register_tour_file(text,text,text,bigint,text) set schema private;
create or replace function private.is_tour_member() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.workspace_members where email=lower(auth.jwt()->>'email'));
$$;
create or replace function private.is_tour_owner() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.workspace_members where email=lower(auth.jwt()->>'email') and role='owner');
$$;
create or replace function private.update_tour_show(p_id text,p_revision integer,p_data jsonb,p_text text)
 returns void language plpgsql security definer set search_path='' as $$
declare old public.shows;
begin
 if auth.uid() is null or not private.is_tour_member() then raise exception 'NOT_AUTHORIZED'; end if;
 select * into old from public.shows where id=p_id for update;
 if not found then raise exception 'SHOW_NOT_FOUND'; end if;
 if old.revision<>p_revision then raise exception 'REVISION_CONFLICT'; end if;
 if p_data->>'id' is distinct from p_id or not public.valid_tour_show(p_data) then raise exception 'INVALID_SHOW'; end if;
 if p_data->>'status'='advanced' and old.data->>'status'<>'advanced' then
 p_data=jsonb_set(jsonb_set(p_data,'{advancedBy}',to_jsonb(auth.jwt()->>'email')),'{advancedAt}',to_jsonb(now()));
 end if;
 update public.shows set data=p_data,revision=revision+1 where id=p_id;
 insert into public.activity(show_id,actor,text) values(p_id,auth.jwt()->>'email',p_text);
end; $$;
create or replace function private.register_tour_file(p_show_id text,p_category text,p_name text,p_size bigint,p_key text)
 returns uuid language plpgsql security definer set search_path='' as $$
declare new_id uuid; next_version integer;
begin
 if auth.uid() is null or not private.is_tour_member() or split_part(p_key,'/',1)<>auth.uid()::text then raise exception 'NOT_AUTHORIZED'; end if;
 if p_show_id<>'global' and not exists(select 1 from public.shows where id=p_show_id) then raise exception 'SHOW_NOT_FOUND'; end if;
 if not exists(select 1 from storage.objects where bucket_id='tour-files' and name=p_key and (metadata->>'size')::bigint=p_size) then raise exception 'UPLOAD_NOT_FOUND'; end if;
 perform pg_advisory_xact_lock(hashtext(p_show_id||'/'||p_category));
 select coalesce(max(version),0)+1 into next_version from public.files where show_id=p_show_id and category=p_category;
 insert into public.files(show_id,category,name,size,key,version) values(p_show_id,p_category,p_name,p_size,p_key,next_version) returning id into new_id;
 insert into public.activity(show_id,actor,text) values(p_show_id,auth.jwt()->>'email',p_category||' file uploaded: '||p_name);
 return new_id;
end; $$;

-- Public RPC wrappers have no elevated privileges; private functions authorize each call.
create function public.update_tour_show(p_id text,p_revision integer,p_data jsonb,p_text text)
 returns void language sql security invoker set search_path='' as $$
 select private.update_tour_show(p_id,p_revision,p_data,p_text);
$$;
create function public.register_tour_file(p_show_id text,p_category text,p_name text,p_size bigint,p_key text)
 returns uuid language sql security invoker set search_path='' as $$
 select private.register_tour_file(p_show_id,p_category,p_name,p_size,p_key);
$$;
revoke all on all functions in schema private from public,anon;
grant execute on all functions in schema private to authenticated;
revoke all on function public.update_tour_show(text,integer,jsonb,text),public.register_tour_file(text,text,text,bigint,text) from public,anon;
grant execute on function public.update_tour_show(text,integer,jsonb,text),public.register_tour_file(text,text,text,bigint,text) to authenticated;
alter function public.valid_tour_show(jsonb) set search_path='';

-- Do not inherit broad project-level default table grants.
revoke all on public.workspace_members,public.shows,public.activity,public.files,public.settings,public.calendar_connections from anon,authenticated;
grant select on public.workspace_members,public.files to authenticated;
grant select,insert on public.shows,public.activity to authenticated;
grant select,insert,update on public.settings to authenticated;
grant select,insert,update,delete on public.calendar_connections to authenticated;

alter policy members_add_activity on public.activity with check ((select private.is_tour_member()) and actor=(select auth.jwt()->>'email'));
alter policy members_read_shows on public.shows using((select private.is_tour_member()));
alter policy members_read_activity on public.activity using((select private.is_tour_member()));
alter policy members_read_files on public.files using((select private.is_tour_member()));
alter policy members_read_settings on public.settings using((select private.is_tour_member()));
alter policy own_calendar_connection on public.calendar_connections using(user_id=(select auth.uid()) and (select private.is_tour_member())) with check(user_id=(select auth.uid()) and (select private.is_tour_member()));
create index activity_created on public.activity(created desc);
create index files_created on public.files(created desc);
