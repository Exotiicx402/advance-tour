-- Enrollment runs only inside Auth's trusted user write, after email verification.
-- No client-callable function or membership write permission is exposed.
create function private.enroll_verified_tour_member()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is not null and coalesce(new.is_anonymous,false)=false
    and nullif(btrim(new.email),'') is not null then
  insert into public.workspace_members(email,role)
  values(lower(new.email),'team') on conflict(email) do nothing;
 end if;
 return new;
end;
$$;
revoke all on function private.enroll_verified_tour_member() from public,anon,authenticated;
create trigger enroll_verified_tour_member
 after insert or update of email,email_confirmed_at,is_anonymous on auth.users
 for each row execute function private.enroll_verified_tour_member();

-- Include already verified accounts; never replace an existing owner's role.
insert into public.workspace_members(email,role)
select lower(email),'team' from auth.users
where email_confirmed_at is not null and coalesce(is_anonymous,false)=false
 and nullif(btrim(email),'') is not null
on conflict(email) do nothing;
