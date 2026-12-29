// Standalone disposable PostgreSQL fixture. Run with @electric-sql/pglite installed outside production.
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
try {
 await db.exec(`
 create role authenticated;
 create schema auth;
 grant usage on schema auth to authenticated;
 create function auth.uid() returns int language sql stable as 'select 1';
 create table ielts_practice_submissions(id int, tenant_id int, student_id int, teacher_feedback text, reviewed_by int, reviewed_at timestamptz, teacher_band numeric);
 create table ielts_speaking_recordings(id int, tenant_id int, student_id int, teacher_feedback text, reviewed_by int, reviewed_at timestamptz, fluency_band numeric, lexical_band numeric, grammar_band numeric, pronunciation_band numeric);
 create table interactive_lab_attempts(id int, tenant_id int, user_id int, teacher_feedback text, feedback_by int, feedback_at timestamptz, lab_kind text default 'language', activity_id text default 'speaking:en-ielts-class-1');`)
 const tables=['ielts_practice_submissions','ielts_speaking_recordings','interactive_lab_attempts']
 for(const table of tables)await db.exec(`
 alter table ${table} enable row level security;
 grant select,update on ${table} to authenticated;
 create policy centre on ${table} for all to authenticated using(tenant_id=4);
 insert into ${table} values(1,4,1),(2,4,2),(3,5,2);`)
 await db.exec(readFileSync(new URL('../activation/ielts-independent-review.sql',import.meta.url),'utf8'))
 await db.exec("update interactive_lab_attempts set activity_id='other' where id=3; set role authenticated;")
 for(const table of tables){
  const stamp=table===tables[2]?'feedback':'reviewed'
  const update=`update ${table} set teacher_feedback='Specific comments',${stamp}_at=now(),${stamp}_by=`
  assert.deepEqual((await db.query(update+'1 returning id')).rows,[{id:2}])
  await assert.rejects(db.query(update+'2 where id=2'),e=>e.code==='42501')
  await assert.rejects(db.query(update+'NULL where id=2'),e=>e.code==='42501')
 }
 await assert.rejects(db.query("update ielts_speaking_recordings set fluency_band=6 where id=2"),e=>e.code==='42501')
 await assert.rejects(db.query("update ielts_practice_submissions set teacher_feedback=null,reviewed_at=null,reviewed_by=null,teacher_band=8 where id=2"),e=>e.code==='42501')
 await db.query('update ielts_speaking_recordings set fluency_band=6,lexical_band=6,grammar_band=7,pronunciation_band=7 where id=2')
 console.log('Practice, audio and lab reviewer separation passed in isolated PostgreSQL')
}finally{await db.close()}
