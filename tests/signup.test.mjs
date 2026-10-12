import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';

test('verified signup enrolls team members without granting unverified or anonymous users access',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon; create role authenticated; create schema auth; create schema private;
 create table auth.users(id integer primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,raw_user_meta_data jsonb);
 create table public.workspace_members(email text primary key,role text not null);
 alter table public.workspace_members enable row level security;
 grant select on public.workspace_members to authenticated;
 insert into public.workspace_members values('owner@example.test','owner');
 insert into auth.users(id,email,email_confirmed_at) values(1,'owner@example.test',now()),(2,'existing@example.test',now());`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261012034736_verified_shared_workspace_signup.sql',import.meta.url),'utf8'));
 const members=async()=> (await db.query('select email,role from public.workspace_members order by email')).rows;
 assert.deepEqual(await members(),[{email:'existing@example.test',role:'team'},{email:'owner@example.test',role:'owner'}]);
 await db.exec(`insert into auth.users(id,email,raw_user_meta_data) values(3,'New@Example.test','{"role":"owner","email_confirmed":true}');`);
 assert.equal((await members()).length,2);
 await db.exec(`update auth.users set email_confirmed_at=now() where id=3;`);
 assert.equal((await members()).find(x=>x.email==='new@example.test').role,'team');
 await db.exec(`update auth.users set email_confirmed_at=now() where id in(1,3);
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(4,'anon@example.test',now(),true),(5,null,now(),false);`);
 assert.equal((await members()).length,3);
 assert.equal((await members()).find(x=>x.email==='owner@example.test').role,'owner');
 await db.exec('set role authenticated');
 await assert.rejects(db.exec("insert into public.workspace_members values('attacker@example.test','owner')"),/permission denied/);
 await assert.rejects(db.exec('select private.enroll_verified_tour_member()'),/permission denied/);
 await db.exec('reset role; set role anon');
 await assert.rejects(db.exec('select * from public.workspace_members'),/permission denied/);
 }finally{await db.close()}
});
