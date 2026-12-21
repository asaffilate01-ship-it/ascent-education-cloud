// Isolated PostgreSQL test. Session and invitation helpers are explicit fixtures.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const migration=name=>readFileSync(new URL('../drizzle/migrations/'+name+'.sql',import.meta.url),'utf8');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const [student,tutor,centre,other,session]=[1,2,3,4,5].map(id);
const run=sql=>db.exec(sql);
const value=async sql=>(await db.query(sql)).rows[0].result;
try{
 await run(`
 create role authenticated; create role anon;
 create schema auth; create schema unipathway_identity; create schema unipathway_acl;
 create function auth.uid() returns uuid language sql as $$select current_setting('test.account')::uuid$$;
 create function unipathway_identity.session_approved() returns boolean language sql as $$select current_setting('test.approved')::boolean$$;
 create function unipathway_acl.linked_lab_joinable(uuid,uuid) returns boolean language sql as $$select current_setting('test.invited')::boolean$$;
 create table profiles(user_id uuid primary key,tenant_id uuid,full_name text);
 create table user_roles(user_id uuid,tenant_id uuid,role text);
 create function get_user_tenant_id(uuid) returns uuid language sql security definer as $$select tenant_id from public.profiles where user_id=$1$$;
 create table interactive_lab_sessions(id uuid,tenant_id uuid,created_by uuid,kind text,status text);
 create table interactive_lab_participants(session_id uuid,tenant_id uuid,user_id uuid,status text,hand_raised boolean,current_activity text,last_seen timestamptz);
 insert into profiles values ('${student}','${centre}','Student'),('${tutor}','${centre}','Tutor');
 insert into user_roles values ('${student}','${centre}','student'),('${tutor}','${centre}','lecturer');
 insert into interactive_lab_sessions values ('${session}','${centre}','${tutor}','tech','live');
 insert into interactive_lab_participants values ('${session}','${centre}','${student}','working',false,null,null);
 set test.account='${student}';set test.approved='true';set test.invited='true';`);
 const sql=migration('0065_uni_lab_subject_separation');
 await run(sql.slice(0,sql.indexOf('create policy subject_session_read')));
 await run(`alter table interactive_lab_participants enable row level security;
 grant select on interactive_lab_participants to authenticated;
 grant usage on schema auth to authenticated;
 create policy fixture_read on interactive_lab_participants for select to authenticated using(true);
 ${sql.slice(sql.indexOf('create policy subject_roster_read'),sql.indexOf('create policy subject_roster_edit'))}
 insert into uni_lab_subjects(tenant_id,member,persona,subject,enabled,by_user)
 values ('${centre}','${student}','student','tech',true,'${tutor}'),('${centre}','${tutor}','lecturer','language',true,'${tutor}');`);
 await run(migration('0066_lab_presence_confirmation'));
 const touch=`select touch_interactive_lab('${session}','stuck',true,'activity')`;
 const count='select count(*)::int result from interactive_lab_participants';
 const denied=()=>assert.rejects(run(touch),{code:'42501'});
 await run('set role authenticated');
 assert.equal(await value(count),1);
 assert.equal(await value("select uni_lab_allowed('language') result"),false);
 assert.equal(await value("select uni_lab_allowed('tech',true) result"),false);
 await run(touch);
 assert.equal(await value('select hand_raised result from interactive_lab_participants'),true);
 await run("set test.approved='false'");await denied();assert.equal(await value(count),0);
 await run("set test.approved='true';set test.invited='false'");await denied();
 await run(`set test.invited='true';set test.account='${tutor}'`);await denied();assert.equal(await value(count),0);
 await run(`reset role;set test.account='${student}';update profiles set tenant_id='${other}' where user_id='${student}';set role authenticated`);
 await denied();assert.equal(await value(count),0);
 await run(`reset role;update profiles set tenant_id='${centre}';update interactive_lab_sessions set status='ended';set role authenticated`);await denied();
 await run("reset role; update interactive_lab_sessions set status='live';update uni_lab_subjects set enabled=false;set role authenticated");
 await denied();assert.equal(await value(count),0);
 await run('reset role;set role anon');await denied();
 console.log('Passed lab presence and roster checks with synthetic identities.');
}finally{await db.close();}
