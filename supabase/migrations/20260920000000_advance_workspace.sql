-- One private touring workspace per Supabase project.
create table public.workspace_members (
 email text primary key check (email = lower(email)),
 role text not null default 'team' check (role in ('owner','team')),
 created timestamptz not null default now()
);
alter table public.workspace_members enable row level security;
create policy read_own_membership on public.workspace_members for select to authenticated
 using (email = lower(auth.jwt()->>'email'));

create function public.is_tour_member() returns boolean language sql stable security definer
 set search_path = public as $$
 select exists (select 1 from public.workspace_members where email=lower(auth.jwt()->>'email'));
$$;
revoke all on function public.is_tour_member() from public;
grant execute on function public.is_tour_member() to authenticated;

create function public.is_tour_owner() returns boolean language sql stable security definer
 set search_path = public as $$
 select exists (select 1 from public.workspace_members where email=lower(auth.jwt()->>'email') and role='owner');
$$;
revoke all on function public.is_tour_owner() from public;
grant execute on function public.is_tour_owner() to authenticated;

create function public.valid_tour_show(value jsonb) returns boolean language plpgsql immutable
 set search_path = public as $$
begin
 if jsonb_typeof(value) <> 'object' or coalesce(value->>'status','') not in ('not-advanced','needs-changes','advanced') then return false; end if;
 if jsonb_typeof(value->'checks') is distinct from 'array' then return false; end if;
 if jsonb_array_length(value->'checks') <> 13 then return false; end if;
 if exists(select 1 from jsonb_array_elements(value->'checks') c where jsonb_typeof(c)<>'boolean') then return false; end if;
 if value->>'status'='advanced' and exists(select 1 from jsonb_array_elements(value->'checks') c where c<>'true'::jsonb) then return false; end if;
 return true;
end; $$;
create table public.shows (
 id text primary key,
 data jsonb not null check (public.valid_tour_show(data)) check (data->>'id'=id),
 demo boolean not null default false,
 revision integer not null default 1 check (revision>0)
);
create table public.activity (
 id uuid primary key default gen_random_uuid(),
 show_id text not null,
 actor text not null,
 text text not null check (length(text) between 1 and 10000),
 kind text not null default 'activity' check (kind in ('activity','note')),
 created timestamptz not null default now()
);
create index activity_show_created on public.activity(show_id,created desc);
create table public.files (
 id uuid primary key default gen_random_uuid(),
 show_id text not null default 'global',
 category text not null check (category in ('Rider','Tech','Hospitality')),
 name text not null check (length(name) between 1 and 200),
 size bigint not null check (size between 1 and 15728640),
 key text not null unique,
 version integer not null,
 created timestamptz not null default now(),
 unique(show_id,category,version)
);
create table public.settings (id text primary key,value text not null);

alter table public.shows enable row level security;
alter table public.activity enable row level security;
alter table public.files enable row level security;
alter table public.settings enable row level security;
create policy members_read_shows on public.shows for select to authenticated using(public.is_tour_member());
create policy members_import_shows on public.shows for insert to authenticated with check(public.is_tour_member());
create policy members_read_activity on public.activity for select to authenticated using(public.is_tour_member());
create policy members_add_activity on public.activity for insert to authenticated with check(public.is_tour_member());
create policy members_read_files on public.files for select to authenticated using(public.is_tour_member());
create policy members_read_settings on public.settings for select to authenticated using(public.is_tour_member());
create policy members_insert_settings on public.settings for insert to authenticated with check(public.is_tour_member() and (id in ('notifications','lastSync') or public.is_tour_owner()));
create policy members_update_settings on public.settings for update to authenticated using(public.is_tour_member()) with check(public.is_tour_member() and (id in ('notifications','lastSync') or public.is_tour_owner()));

grant select on public.workspace_members,public.files to authenticated;
grant select,insert on public.shows,public.activity to authenticated;
grant select,insert,update on public.settings to authenticated;

-- Lock and version check keep status changes and their audit entry atomic.
create function public.update_tour_show(p_id text,p_revision integer,p_data jsonb,p_text text)
 returns void language plpgsql security definer set search_path=public as $$
declare old public.shows;
begin
 if not public.is_tour_member() then raise exception 'NOT_AUTHORIZED'; end if;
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
revoke all on function public.update_tour_show(text,integer,jsonb,text) from public;
grant execute on function public.update_tour_show(text,integer,jsonb,text) to authenticated;

create function public.register_tour_file(p_show_id text,p_category text,p_name text,p_size bigint,p_key text)
 returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid; next_version integer;
begin
 if not public.is_tour_member() or split_part(p_key,'/',1)<>auth.uid()::text then raise exception 'NOT_AUTHORIZED'; end if;
 if p_show_id<>'global' and not exists(select 1 from public.shows where id=p_show_id) then raise exception 'SHOW_NOT_FOUND'; end if;
 if not exists(select 1 from storage.objects where bucket_id='tour-files' and name=p_key and (metadata->>'size')::bigint=p_size) then raise exception 'UPLOAD_NOT_FOUND'; end if;
 perform pg_advisory_xact_lock(hashtext(p_show_id||'/'||p_category));
 select coalesce(max(version),0)+1 into next_version from public.files where show_id=p_show_id and category=p_category;
 insert into public.files(show_id,category,name,size,key,version) values(p_show_id,p_category,p_name,p_size,p_key,next_version) returning id into new_id;
 insert into public.activity(show_id,actor,text) values(p_show_id,auth.jwt()->>'email',p_category||' file uploaded: '||p_name);
 return new_id;
end; $$;
revoke all on function public.register_tour_file(text,text,text,bigint,text) from public;
grant execute on function public.register_tour_file(text,text,text,bigint,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit)
values('tour-files','tour-files',false,15728640);
create policy tour_members_read_files on storage.objects for select to authenticated
 using(bucket_id='tour-files' and public.is_tour_member());
create policy tour_members_upload_files on storage.objects for insert to authenticated
 with check(bucket_id='tour-files' and public.is_tour_member() and (storage.foldername(name))[1]=auth.uid()::text);
