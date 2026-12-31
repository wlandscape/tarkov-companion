-- Admission is separate from Supabase Auth and room membership.
create table companion.app_admins (
  user_id uuid primary key references companion.approved_users(user_id) on delete cascade
);
alter table companion.app_admins enable row level security;
revoke all on companion.app_admins from public, anon, authenticated;

create function companion.my_access() returns text language sql stable security definer set search_path='' as $$
  select case
    when exists(select from companion.app_admins where user_id=auth.uid()) then 'admin'
    when companion.approved() then 'member'
    else 'pending' end
$$;

create function companion.list_companion_users() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if companion.my_access() <> 'admin' then
    raise exception 'admin required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', u.id, 'email', u.email, 'approved', a.user_id is not null,
    'admin', d.user_id is not null, 'eligible', u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until <= now())
  ) order by a.user_id is not null, u.email),'[]'::jsonb)
  from auth.users u left join companion.approved_users a on a.user_id=u.id
    left join companion.app_admins d on d.user_id=u.id
  where u.deleted_at is null and not u.is_anonymous and u.email is not null);
end $$;

create function companion.set_member_approval(p_user uuid, p_approve boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if companion.my_access() <> 'admin' or p_user is null or p_approve is null
    or p_user=auth.uid() or exists(select from companion.app_admins where user_id=p_user)
  then raise exception 'forbidden' using errcode='42501'; end if;
  if p_approve then
    if not exists(select from auth.users where id=p_user and email_confirmed_at is not null
      and email is not null and deleted_at is null and not is_anonymous
      and (banned_until is null or banned_until <= now()))
    then raise exception 'ineligible' using errcode='42501'; end if;
    insert into companion.approved_users(user_id) values(p_user) on conflict do nothing;
  else
    delete from companion.approved_users where user_id=p_user;
  end if;
end $$;

create function public.my_access() returns text language sql stable security invoker set search_path='' as $$
  select companion.my_access()
$$;
create function public.list_companion_users() returns jsonb language sql stable security invoker set search_path='' as $$
  select companion.list_companion_users()
$$;
create function public.set_member_approval(p_user uuid,p_approve boolean) returns void language sql security invoker set search_path='' as $$
  select companion.set_member_approval(p_user,p_approve)
$$;
revoke all on function companion.my_access(), companion.list_companion_users(), companion.set_member_approval(uuid,boolean),
  public.my_access(), public.list_companion_users(), public.set_member_approval(uuid,boolean) from public, anon, authenticated;
grant execute on function companion.my_access(), companion.list_companion_users(), companion.set_member_approval(uuid,boolean),
  public.my_access(), public.list_companion_users(), public.set_member_approval(uuid,boolean) to authenticated;
