-- Manual database smoke test. Requires the administrative SQL role.
-- Random, credential-free fixture rows only. The nested block always rolls back.
do $test$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid();
  r uuid; code uuid; result jsonb;
  data jsonb:='{"pins":[{"name":"own","shared":false},{"name":"team","shared":true}],"progress":{"demo":{"chosen":true,"status":"active"}},"routes":[{"shared":true,"name":"public route"},{"shared":false,"name":"private route"}],"checklist":[{"name":"test item","done":true}],"manual":[{"taskId":"demo"}],"exit":"hidden","planShared":false}';
begin
 begin
  insert into auth.users(id) values (a),(b),(c),(d);
  update auth.users set email=b::text||'@example.invalid',email_confirmed_at=now(),is_anonymous=false where id=b;
  insert into companion.approved_users(user_id) values(a),(b),(c);
  insert into companion.app_admins(user_id) values(a);
  update auth.users set email=d::text||'@example.invalid',email_confirmed_at=now(),is_anonymous=false where id=d;
  set local role anon;
  begin
   perform public.enter_room('A','mint','test',null);
   raise exception 'anonymous RPC allowed';
  exception when insufficient_privilege then null; end;
  begin
   perform 1 from public.rooms;
   raise exception 'anonymous SELECT allowed';
  exception when insufficient_privilege then null; end;
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',d::text,true);
  begin
   perform public.enter_room('D','mint','test',null);
   raise exception 'unapproved user allowed';
  exception when insufficient_privilege then null; end;
  begin
   insert into companion.approved_users(user_id) values(d);
   raise exception 'self approval allowed';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  if public.my_access()<>'admin' or jsonb_array_length(public.list_companion_users())<1 then raise exception 'admin unavailable'; end if;
  perform public.set_member_approval(d,true);
  perform set_config('request.jwt.claim.sub',d::text,true);
  if public.my_access()<>'member' then raise exception 'approval failed'; end if;
  begin
   perform public.list_companion_users();
   raise exception 'member saw users';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.set_member_approval(d,false);
  perform set_config('request.jwt.claim.sub',d::text,true);
  if public.my_access()<>'pending' then raise exception 'revocation failed'; end if;
  begin
   perform public.set_member_approval(d,true);
   raise exception 'self approval via RPC';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  r:=public.enter_room('A','mint','test',null);
  select invite into strict code from public.rooms where id=r;
  perform public.save_book(r,'regular',0,data);
  perform public.set_position(r,'regular',jsonb_build_object('x',10,'y',20,'mapId','customs','floor','1F','at',extract(epoch from now())*1000));
  perform set_config('request.jwt.claim.sub',c::text,true);
  if exists(select from public.rooms where id=r) then raise exception 'room leaked'; end if;
  begin
   perform public.room_snapshot(r,'regular');
   raise exception 'outside read allowed';
  exception when raise_exception then if sqlerrm <> 'membership required' then raise; end if; end;
  begin
   perform public.save_book(r,'regular',0,data);
   raise exception 'outside write allowed';
  exception when foreign_key_violation then null; end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  perform public.enter_room('B','amber',null,code);
  select v into strict result from jsonb_array_elements(public.room_snapshot(r,'regular')) v where v->>'userId'=a::text;
  if result#>>'{book,pins,0,name}' is distinct from 'team' or jsonb_array_length(result#>'{book,pins}')<>1
     or result#>>'{book,exit}' is not null or result#>>'{book,progress,demo,chosen}' is distinct from 'false'
     or jsonb_array_length(result#>'{book,routes}') is distinct from 1
     or result#>>'{book,routes,0,name}' is distinct from 'public route'
     or (result->'book') ?| array['checklist','manual']
     or result#>>'{fix,x}' is distinct from '10' then raise exception 'visibility mismatch'; end if;
  begin
   update public.raid_books set revision=3 where user_id=a;
   raise exception 'other user update allowed';
  exception when insufficient_privilege then null; end;
  begin
   update public.room_members set user_id=c where user_id=b;
   raise exception 'membership escalation allowed';
  exception when insufficient_privilege then null; end;
  perform public.save_book(r,'regular',0,data);
  perform set_config('request.jwt.claim.sub',a::text,true);
  select v into strict result from jsonb_array_elements(public.room_snapshot(r,'regular')) v where v->>'userId'=b::text;
  if result#>>'{book,pins,0,name}' is distinct from 'team' then raise exception 'reverse sync failed'; end if;
  begin
   perform public.save_book(r,'regular',0,data);
   raise exception 'stale save accepted';
  exception when raise_exception then if sqlerrm <> 'revision conflict' then raise; end if; end;
  -- A and B share only the selected plan and only in the same mode.
  perform public.save_book(r,'regular',1,data||'{"planShared":true}'::jsonb);
  perform set_config('request.jwt.claim.sub',b::text,true);
  select v into strict result from jsonb_array_elements(public.room_snapshot(r,'regular')) v where v->>'userId'=a::text;
  if result#>>'{book,checklist,0,name}' is distinct from 'test item'
     or result#>>'{book,manual,0,taskId}' is distinct from 'demo'
     or result#>>'{book,progress,demo,chosen}' is distinct from 'true'
     or jsonb_array_length(result#>'{book,pins}') is distinct from 1
     or jsonb_array_length(result#>'{book,routes}') is distinct from 1
     then raise exception 'plan sharing failed'; end if;
  select v into strict result from jsonb_array_elements(public.room_snapshot(r,'pve')) v where v->>'userId'=a::text;
  if result->'fix' is distinct from 'null'::jsonb or result->'book' is distinct from 'null'::jsonb then raise exception 'mode mismatch'; end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.set_position(r,'regular',jsonb_build_object('x',12,'y',20,'mapId','customs','floor','2F','at',extract(epoch from now()-interval '90 seconds')*1000));
  perform set_config('request.jwt.claim.sub',b::text,true);
  select v into strict result from jsonb_array_elements(public.room_snapshot(r,'regular')) v where v->>'userId'=a::text;
  if result->'fix' is distinct from 'null'::jsonb then raise exception 'stale location'; end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.set_member_approval(b,false);
  if jsonb_array_length(public.room_snapshot(r,'regular'))<>1 then raise exception 'revoked member visible'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if exists(select from public.rooms where id=r) then raise exception 'revoked member sees room'; end if;
  begin
   perform public.room_snapshot(r,'regular');
   raise exception 'revoked member read allowed';
  exception when insufficient_privilege then null; end;
  begin
   perform public.save_book(r,'regular',1,data);
   raise exception 'revoked member write allowed';
  exception when insufficient_privilege then null; end;
  begin
   perform public.set_position(r,'regular',null);
   raise exception 'revoked position update allowed';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.set_member_approval(b,true);
  select v into strict result from jsonb_array_elements(public.room_snapshot(r,'regular')) v where v->>'userId'=b::text;
  if result#>>'{book,pins,0,name}' is distinct from 'team' then raise exception 'lost data on reapproval'; end if;
  perform public.set_position(r,'regular',jsonb_build_object('x',12,'y',20,'mapId','customs','floor','2F','at',extract(epoch from now())*1000));
  perform public.set_position(r,'regular',null);
  perform public.save_book(r,'regular',2,data||'{"pins":[],"routes":[]}'::jsonb);
  perform set_config('request.jwt.claim.sub',b::text,true);
  select v into strict result from jsonb_array_elements(public.room_snapshot(r,'regular')) v where v->>'userId'=a::text;
  if result#>'{book,pins}' is distinct from '[]'::jsonb or result#>'{book,routes}' is distinct from '[]'::jsonb
    or (result->'book') ?| array['checklist','manual','exit'] or result->'fix' is distinct from 'null'::jsonb then raise exception 'delete sync failed'; end if;
  perform public.leave_room(r);
  if exists(select from public.rooms where id=r) then raise exception 'access after leave'; end if;
  reset role;
  if not exists(select from realtime.messages where topic='companion:'||b::text and event='refresh' and private) then raise exception 'private broadcast missing'; end if;
  raise exception using errcode='ZX999', message='test finished';
 exception when sqlstate 'ZX999' then null;
 end;
 if exists(select from auth.users where id in (a,b,c,d)) or exists(select from public.rooms where id=r) then raise exception 'test cleanup failed'; end if;
end $test$;
select true as smoke_passed, (select count(*) from public.rooms) as rooms_after_test;
