import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { blank } from '../src/types/raid';
it('isolates users, projects shared fields, rejects stale writes and removes membership data', async () => {
  const db = new PGlite();
  try {
    const a = crypto.randomUUID(),
      b = crypto.randomUUID(),
      c = crypto.randomUUID();
    await db.exec(`
 create role authenticated; create role anon; create schema auth; create table auth.users(id uuid primary key,email text default 'mock@test.invalid',email_confirmed_at timestamptz default now(),is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz);
 insert into auth.users(id) values ('${a}'),('${b}'),('${c}');
 create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;
 grant usage on schema auth to authenticated;
 create schema realtime; create table realtime.messages(extension text,topic text);
 create function realtime.topic() returns text language sql as $$ select current_setting('test.topic',true) $$;
 create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$ insert into realtime.messages values ('broadcast',$3) $$;
 alter table realtime.messages enable row level security;
 grant usage on schema realtime to authenticated; grant select on realtime.messages to authenticated;
 `);
    await db.exec(
      readFileSync('supabase/migrations/20261230130229_initial.sql', 'utf8'),
    );
    await db.exec(
      `insert into companion.approved_users(user_id) values ('${a}'),('${b}')`,
    );
    await db.exec(
      readFileSync(
        'supabase/migrations/20261231094250_member_administration.sql',
        'utf8',
      ),
    );
    await db.exec(
      `insert into companion.app_admins values ('${a}'); update auth.users set email_confirmed_at=null where id='${c}'`,
    );
    const as = async (id: string) => {
      await db.exec("set role authenticated; set test.uid='" + id + "'");
    };
    const scalar = async (sql: string, args: unknown[] = []) =>
      (await db.query<{ v: string }>('select ' + sql + ' as v', args)).rows[0]!
        .v;
    const deny = async (sql: string) => expect(db.exec(sql)).rejects.toThrow();
    await db.exec('set role anon');
    await deny('select * from public.rooms');
    await deny('select public.my_access()');
    await deny("select public.enter_room('a','mint','test',null)");
    await as(a);
    expect(await scalar('public.my_access()')).toBe('admin');
    expect(
      await scalar('jsonb_array_length(public.list_companion_users())'),
    ).toBe(3);
    await deny(`select public.set_member_approval('${a}',false)`);
    await deny(`select public.set_member_approval('${c}',true)`);
    await as(c);
    expect(await scalar('public.my_access()')).toBe('pending');
    await deny('select public.list_companion_users()');
    await deny(`select public.set_member_approval('${c}',true)`);
    await as(b);
    expect(await scalar('public.my_access()')).toBe('member');
    await deny('select public.list_companion_users()');
    await deny(`select public.set_member_approval('${c}',true)`);
    await deny('select * from companion.app_admins');
    await as(a);
    const room = await scalar("public.enter_room('a','mint','test',null)");
    const invite = await scalar('(select invite from rooms)');
    const snap = () =>
      scalar("public.room_snapshot($1,'regular')", [
        room,
      ]) as unknown as Promise<
        { userId: string; book: ReturnType<typeof blank>; fix: unknown }[]
      >;
    const write = (rev: number, pins: unknown[]) =>
      scalar("public.save_book($1,'regular',$2,$3)", [
        room,
        rev,
        { ...blank(), exit: 'secret', pins },
      ]);
    const move = (p: unknown) =>
      scalar("public.set_position($1,'regular',$2)", [room, p]);
    await write(0, [{ shared: true }, { shared: false }]);
    await expect(write(0, [])).rejects.toThrow(/conflict/);
    await move({ x: 101, y: 2, mapId: 'yard', floor: '1F', at: 1 });
    expect((await snap())[0]?.fix).toBeNull();
    await move({ x: 101, y: 2, mapId: 'yard', floor: '1F', at: Date.now() });
    await as(c);
    await deny("select public.enter_room('x','rose','x',null)");
    await deny(
      'insert into companion.approved_users(user_id) values(auth.uid())',
    );
    await db.exec(
      `reset role;insert into companion.approved_users(user_id) values ('${c}')`,
    );
    await as(c);
    expect(await scalar('(select count(*) from rooms)')).toBe(0);
    await expect(snap()).rejects.toThrow();
    await expect(write(0, [])).rejects.toThrow();
    await expect(move({ x: 1 })).rejects.toThrow();
    await deny('select * from raid_books');
    await deny("update room_members set name='x'");
    await as(b);
    await scalar("public.enter_room('b','rose',null,$1)", [invite]);
    await db.exec("set test.topic='companion:" + a + "'");
    expect(await scalar('(select count(*) from realtime.messages)')).toBe(0);
    await db.exec("set test.topic='companion:" + b + "'");
    expect(
      await scalar('(select count(*) from realtime.messages)'),
    ).toBeGreaterThan(0);
    const peer = async () => (await snap()).find((x) => x.userId === a)!;
    expect((await peer()).book.pins).toHaveLength(1);
    expect((await peer()).book.exit).toBeUndefined();
    expect((await peer()).fix).toMatchObject({ x: 101 });
    await expect(write(1, [])).rejects.toThrow();
    await write(0, [{ shared: true }]);
    await deny('delete from player_positions');
    await as(a);
    expect((await peer()).book.pins).toHaveLength(2);
    expect((await snap()).find((x) => x.userId === b)?.book.pins).toHaveLength(
      1,
    );
    const pve = (await scalar("public.room_snapshot($1,'pve')", [
      room,
    ])) as unknown as { fix: unknown; book: unknown }[];
    expect(pve.every((x) => !x.fix && !x.book)).toBe(true);
    await scalar('public.set_member_approval($1,false)', [b]);
    expect(await snap()).toHaveLength(1);
    await as(b);
    expect(await scalar('public.my_access()')).toBe('pending');
    await expect(snap()).rejects.toThrow();
    await expect(write(1, [])).rejects.toThrow();
    expect(await scalar('(select count(*) from rooms)')).toBe(0);
    await as(a);
    await scalar('public.set_member_approval($1,true)', [b]);
    expect((await snap()).find((x) => x.userId === b)?.book.pins).toHaveLength(
      1,
    );
    await write(1, []);
    await move(null);
    await as(b);
    expect((await peer()).book.pins).toHaveLength(0);
    expect((await peer()).fix).toBeNull();
    await scalar('public.leave_room($1)', [room]);
    await expect(snap()).rejects.toThrow();
    await as(a);
    expect(await snap()).toHaveLength(1);
    await scalar('public.leave_room($1)', [room]);
    await db.exec('reset role');
    expect(await scalar('(select count(*) from raid_books)')).toBe(0);
  } finally {
    await db.close();
  }
}, 30000);
