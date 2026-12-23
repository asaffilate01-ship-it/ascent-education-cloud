import {setupTraining} from './lib/corporate-school-fixture.mjs';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const db=new PGlite();
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002';
try{
 const act=await setupTraining(db,a,b);
 const schools=[...readFileSync('src/lib/schoolRoutes.ts','utf8').matchAll(/slug: "([a-z]+)", title: "School of/g)].map(m=>m[1]);
 assert.equal(schools.length,12);
 for(const slug of schools){
  await db.exec(`reset role;set test.actor='${a}';update unipathway_employer_organisations set status='verified' where id='${a}';`);
  const course=(await db.query(`with s as (insert into schools(tenant_id,name,code) values('${a}',$1,$1) returning id)
   insert into course_catalogue(tenant_id,school_id,title,slug,course_family,active) select '${a}',id,$1,$1,'custom_corporate',true from s returning id`,[slug])).rows[0].id;
  await db.exec('set role authenticated');
  const args={course,proof:'AGREE-'+slug};
  await assert.rejects(act('propose',args),/Approved school/);
  await db.exec(`reset role;update course_catalogue set approval_status='approved';set role authenticated;`);
  await assert.rejects(act('propose',{...args,org:b}),/Verified employer/);
  await assert.rejects(act('propose',{...args,tenant:b}),/director required/);
  await db.exec("set test.role='student'");
  await assert.rejects(act('propose',args),/director required/);
  await db.exec("set test.role='centre_director'");
  const {offer}=await act('propose',args);
  await assert.rejects(act('propose',args),/unique/);
  const review={offer,revision:0,proof:'REVIEW-'+slug};
  await assert.rejects(act('confirm',review),/Independent/);
  await assert.rejects(act('reserve',{offer,revision:0,refs:['REF1']}),/Confirmed/);
  await db.exec(`set test.actor='${b}'`);
  await act('confirm',review);
  const batch={offer,revision:1,refs:['ref1','REF2']};
  await assert.rejects(act('reserve',{...batch,refs:['a@b.com']}),/employee codes/);
  await assert.rejects(act('reserve',{...batch,refs:['REF2','ref2']}),/Duplicate/);
  assert.equal((await act('reserve',batch)).revision,2);
  await assert.rejects(act('reserve',batch),/Refresh/);
  await assert.rejects(act('reserve',{offer,revision:2,refs:['ref3','ref4']}),/Capacity/);
  await assert.rejects(act('reserve',{offer,revision:2,refs:['ref2']}),/Seat conflict/);
  await assert.rejects(act('release',{offer,revision:2,refs:['ref1','ref4']}),/Seat conflict/);
  await db.exec(`reset role; update unipathway_employer_organisations set status='suspended';set role authenticated`);
  await assert.rejects(act('reserve',{offer,revision:2,refs:['ref3']}),/Verified/);
  await act('release',{offer,revision:2,refs:['ref1']});
 }
 await assert.rejects(db.exec('delete from uni_corporate_events'),/permission denied/);
 await assert.rejects(db.exec('delete from corporate_seat_allocations'),/permission denied/);
 assert.equal((await db.query("select count(*)::int n from uni_corporate_events")).rows[0].n,48);
 assert.equal((await db.query("select count(*)::int n from corporate_seat_allocations where invitation_status='reserved'")).rows[0].n,12);
 assert.equal((await db.query("select count(*)::int n from corporate_learners")).rows[0].n,0);
 await db.exec("set test.role='student'");
 assert.equal((await db.query("select * from uni_corporate_events")).rows.length,0);
 await db.exec('reset role;set role anon');
 await assert.rejects(act('propose'),/permission denied/);
 console.log('12 synthetic schools, 48 audited transitions, zero enrolments. Role, capacity, retry and withdrawal checks passed.');
}finally{await db.close()}
