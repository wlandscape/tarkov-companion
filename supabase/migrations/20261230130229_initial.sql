-- Supersedes the unapplied Phase 0 draft. For a fresh project only.
-- Admin-controlled admission independently of Auth signup settings.
create schema companion;
revoke all on schema companion from public, anon, authenticated;

create table companion.approved_users (
 user_id uuid primary key references auth.users(id) on delete cascade,
 approved_at timestamptz not null default now()
);
alter table companion.approved_users enable row level security;
revoke all on companion.approved_users from public, anon, authenticated;

create table public.rooms (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 50),
 created_by uuid references auth.users on delete set null default auth.uid(),
 invite uuid unique not null default gen_random_uuid(),
 created_at timestamptz not null default now()
);
create table public.room_members (
 room_id uuid references public.rooms on delete cascade,
 user_id uuid references auth.users on delete cascade default auth.uid(),
 name text not null check(length(trim(name)) between 1 and 32),
 color text not null check(color in ('mint','amber','blue','rose')),
 seen timestamptz not null default now(),
 joined_at timestamptz not null default now(),
 primary key(room_id,user_id)
);
create index room_creators on public.rooms(created_by);
create index memberships on public.room_members(user_id);
create table public.raid_books (
 room_id uuid, user_id uuid default auth.uid(),
 mode text check(mode in ('regular','pve')),
 revision bigint not null default 1,
 body jsonb not null check(jsonb_typeof(body)='object' and octet_length(body::text)<=2000000),
 changed timestamptz not null default now(),
 primary key(room_id,user_id,mode),
 foreign key(room_id,user_id) references public.room_members on delete cascade
);
create table public.player_positions (
 room_id uuid, user_id uuid default auth.uid(),
 mode text not null check(mode in ('regular','pve')),
 fix jsonb not null check(jsonb_typeof(fix)='object' and octet_length(fix::text)<=512),
 changed timestamptz not null default now(),
 primary key(room_id,user_id),
 foreign key(room_id,user_id) references public.room_members on delete cascade
);

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.raid_books enable row level security;
alter table public.player_positions enable row level security;
revoke all on public.rooms,public.room_members,public.raid_books,public.player_positions from public, anon, authenticated;
grant select on public.rooms,public.room_members to authenticated;
-- The private schema is never added to PostgREST's exposed schemas.
grant usage on schema companion to authenticated;
create function companion.approved() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from companion.approved_users where user_id=auth.uid())
$$;
revoke all on function companion.approved() from public,anon,authenticated;
grant execute on function companion.approved() to authenticated;
create policy self_membership on public.room_members for select to authenticated using (user_id=(select auth.uid()) and (select companion.approved()));
create policy joined on public.rooms for select to authenticated using (
 id in (select room_id from public.room_members where user_id=(select auth.uid()))
);
-- No Data API access to raw books or locations. Only the filtered snapshot is readable.
create policy companion_refresh on realtime.messages for select to authenticated using (
 (select companion.approved()) and extension='broadcast' and (select realtime.topic())='companion:'||(select auth.uid())::text
);

create function companion.notify_members(r uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform realtime.send('{}'::jsonb,'refresh','companion:'||user_id::text,true)
 from public.room_members join companion.approved_users using(user_id) where room_id=r;
end $$;
revoke all on function companion.notify_members(uuid) from public, anon, authenticated;

create function companion.enter_room(p_name text,p_color text,p_title text,p_invite uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare r uuid;
begin
 if not exists(select from companion.approved_users where user_id=auth.uid()) then raise exception 'approval required' using errcode='42501'; end if;
 if p_invite is null then
   insert into public.rooms(name) values(trim(p_title)) returning id into r;
 else
   select id into strict r from public.rooms where invite=p_invite for update;
 end if;
 insert into public.room_members(room_id,name,color) values (r,trim(p_name),p_color)
 on conflict(room_id,user_id) do update set name=excluded.name,color=excluded.color,seen=now();
 perform companion.notify_members(r);
 return r;
end $$;

create function companion.leave_room(p_room uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not companion.approved() then raise exception 'approval required' using errcode='42501'; end if;
 perform 1 from public.rooms where id=p_room and exists(
 select 1 from public.room_members where room_id=p_room and user_id=auth.uid()) for update;
 if not found then raise exception 'membership required'; end if;
 delete from public.room_members where room_id=p_room and user_id=auth.uid();
 perform companion.notify_members(p_room);
 delete from public.rooms where id=p_room and not exists(select from public.room_members where room_id=p_room);
end $$;

create function companion.share(b jsonb) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object(
 'pins',coalesce((select jsonb_agg(v) from jsonb_array_elements(b->'pins') v where v->'shared'='true'::jsonb),'[]'),
 'routes',coalesce((select jsonb_agg(v) from jsonb_array_elements(b->'routes') v where v->'shared'='true'::jsonb),'[]'),
 'progress',coalesce((select jsonb_object_agg(key,value || jsonb_build_object('chosen',b->'planShared'='true'::jsonb and value->'chosen'='true'::jsonb)) from jsonb_each(b->'progress')),'{}')
 ) || case when b->'planShared'='true'::jsonb then jsonb_build_object('planShared',true,'start',b->'start','minutes',b->'minutes','checklist',b->'checklist','exit',b->'exit','raidMap',b->'raidMap','manual',b->'manual') else '{}'::jsonb end
$$;
revoke all on function companion.share(jsonb) from public, anon, authenticated;

create function companion.save_book(p_room uuid,p_mode text,p_revision bigint,p_body jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
 if not companion.approved() then raise exception 'approval required' using errcode='42501'; end if;
 -- Validate projection before committing. Membership enforced by the composite FK.
 perform companion.share(p_body);
 if p_revision=0 then
  insert into public.raid_books(room_id,mode,body) values(p_room,p_mode,p_body)
   on conflict do nothing returning revision into n;
 else
  update public.raid_books set revision=revision+1,body=p_body,changed=now()
  where room_id=p_room and user_id=auth.uid() and mode=p_mode and revision=p_revision returning revision into n;
 end if;
 if n is null then raise exception 'revision conflict'; end if;
 perform companion.notify_members(p_room);
 return n;
end $$;

create function companion.set_position(p_room uuid,p_mode text,p_fix jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not companion.approved() then raise exception 'approval required' using errcode='42501'; end if;
 if not exists(select from public.room_members where room_id=p_room and user_id=auth.uid()) then raise exception 'membership required'; end if;
 delete from public.player_positions where room_id=p_room and user_id=auth.uid();
 if p_fix is not null then
  if not (p_fix ?& array['x','y','at','mapId','floor']) or jsonb_typeof(p_fix->'at') <> 'number' then raise exception 'invalid position'; end if;
  insert into public.player_positions(room_id,mode,fix,changed)
   values(p_room,p_mode,p_fix - 'at',least(now(),to_timestamp((p_fix->>'at')::double precision/1000)));
 end if;
 perform companion.notify_members(p_room);
end $$;

create function companion.room_snapshot(p_room uuid,p_mode text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not companion.approved() then raise exception 'approval required' using errcode='42501'; end if;
 update public.room_members set seen=now() where room_id=p_room and user_id=auth.uid();
 if not found then raise exception 'membership required'; end if;
 delete from public.player_positions where room_id=p_room and changed <= now()-interval '90 seconds';
 return (select jsonb_agg(jsonb_build_object(
 'userId',m.user_id,'name',m.name,'color',m.color,'online',m.seen>now()-interval '50 seconds',
 'revision',b.revision,'book',case when m.user_id=auth.uid() then b.body when b.body is not null then companion.share(b.body) end,
 'fix',p.fix||jsonb_build_object('at',floor(extract(epoch from p.changed)*1000))
 )) from public.room_members m join companion.approved_users a on a.user_id=m.user_id
 left join public.raid_books b on (m.room_id,m.user_id,p_mode)=(b.room_id,b.user_id,b.mode)
 left join public.player_positions p on (m.room_id,m.user_id,p_mode)=(p.room_id,p.user_id,p.mode) and p.changed>now()-interval '90 seconds'
 where m.room_id=p_room);
end $$;

create function public.enter_room(p_name text,p_color text,p_title text,p_invite uuid) returns uuid
language sql security invoker set search_path='' as $$
 select companion.enter_room($1,$2,$3,$4)
$$;
revoke all on function companion.enter_room(text,text,text,uuid),public.enter_room(text,text,text,uuid) from public,anon,authenticated;
grant execute on function companion.enter_room(text,text,text,uuid),public.enter_room(text,text,text,uuid) to authenticated;

create function public.leave_room(p_room uuid) returns void
language sql security invoker set search_path='' as $$
 select companion.leave_room($1)
$$;
revoke all on function companion.leave_room(uuid),public.leave_room(uuid) from public,anon,authenticated;
grant execute on function companion.leave_room(uuid),public.leave_room(uuid) to authenticated;

create function public.save_book(p_room uuid,p_mode text,p_revision bigint,p_body jsonb) returns bigint
language sql security invoker set search_path='' as $$
 select companion.save_book($1,$2,$3,$4)
$$;
revoke all on function companion.save_book(uuid,text,bigint,jsonb),public.save_book(uuid,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function companion.save_book(uuid,text,bigint,jsonb),public.save_book(uuid,text,bigint,jsonb) to authenticated;

create function public.set_position(p_room uuid,p_mode text,p_fix jsonb) returns void
language sql security invoker set search_path='' as $$
 select companion.set_position($1,$2,$3)
$$;
revoke all on function companion.set_position(uuid,text,jsonb),public.set_position(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function companion.set_position(uuid,text,jsonb),public.set_position(uuid,text,jsonb) to authenticated;

create function public.room_snapshot(p_room uuid,p_mode text) returns jsonb
language sql security invoker set search_path='' as $$
 select companion.room_snapshot($1,$2)
$$;
revoke all on function companion.room_snapshot(uuid,text),public.room_snapshot(uuid,text) from public,anon,authenticated;
grant execute on function companion.room_snapshot(uuid,text),public.room_snapshot(uuid,text) to authenticated;
