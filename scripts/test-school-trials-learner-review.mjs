import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Only the dedicated localhost CI service is accepted; no environment URL is used.
const real = process.argv.includes('--postgres');
let sql;
const connection = async () => {
  const {default:postgres}=await import('postgres');
  return postgres('postgres://school_review:synthetic_school_review@127.0.0.1:5432/school_trial_review',{max:1,connect_timeout:5});
};
if(real)sql=await connection();
const db = real ? {
  exec: async (s)=>sql.unsafe(s).simple(),
  query: async (s,args=[])=>({rows:await sql.unsafe(s,args)}),
  close:()=>sql.end(),
} : new PGlite();
const id = (n) => '11111111-1111-4111-8111-' + String(n).padStart(12, '0');
const q = (sql, args = []) => db.query(sql, args);
const rows = async (sql, args) => (await q(sql, args)).rows;
const one = async (sql, args) => (await rows(sql, args))[0];
const owner = () => db.exec('reset role');
const actor = (n, access = 'yes') =>
  db.exec(`set role authenticated;set test.actor='${id(n)}';set test.access='${access}'`);
const anonymous = () => db.exec("set role anon;set test.actor='';set test.access='no'");
let checks = 0;
async function check(name, fn) {
  await fn();
  checks++;
  console.log('PASS', name);
}
try {
  if(real){
    const checkDb=await one("select current_database() db, to_regnamespace('school_trials') existing");
    assert.equal(checkDb.db,'school_trial_review');assert.equal(checkDb.existing,null);
  }
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
    grant usage on schema auth to public;
    create table public.tenants(id uuid primary key, status text);
    create table public.profiles(user_id uuid primary key, tenant_id uuid not null, full_name text not null);
    create table public.user_roles(user_id uuid,tenant_id uuid,role text);
    create table public.parent_student_links(id uuid primary key,parent_id uuid,student_id uuid,tenant_id uuid,verified boolean,
      verified_at timestamptz,verified_by uuid,verification_reference text);
    create function public.unipathway_institutional_access() returns boolean language sql stable as $$select current_setting('test.access',true)='yes'$$;
    revoke all on function public.unipathway_institutional_access() from public,anon;
    grant execute on function public.unipathway_institutional_access() to authenticated;
  `);
  await db.exec(readFileSync('scripts/activation/school-trials.sql', 'utf8'));
  const migration=readFileSync('scripts/activation/school-trials-learner-review.sql','utf8');
  await q("insert into public.tenants values($1,'active'),($2,'active')",[id(1),id(2)]);
  await q("insert into school_trials.site(tenant) values($1)",[id(1)]);
  await check('legacy registration stops migration',()=>assert.rejects(()=>db.exec(migration),/Remove legacy registration/));
  await q('delete from school_trials.site');
  await db.exec(migration);
  const list = () => rows("select * from public.school_trial_v2_times('ics','centre')");
  const learners = () => rows('select * from public.school_trial_v2_learners()');
  const agenda = n => rows('select * from public.school_trial_v2_agenda($1)',[id(n)]);
  const change = (action,slot,learner) => q('select public.school_trial_v2_change($1,$2,$3)',[action,id(slot),learner==null?null:id(learner)]);
  const staff = () => rows('select * from public.school_trial_v2_staff()');
  const register = n => rows('select * from public.school_trial_v2_register($1)',[id(n)]);
  await anonymous();
  await check('closed gate, public list empty',async()=>assert.deepEqual(await list(),[]));
  await check('anonymous denied private learner lookup, register and writes',async()=>{
    await assert.rejects(learners); await assert.rejects(()=>register(30)); await assert.rejects(()=>change('reserve',30,10));
    await assert.rejects(()=>q('select * from school_trials.learner_bookings'));
  });
  await owner();
  for(const [n,tenant,role] of [[3,1,'admissions_admin'],[4,1,'parent_guardian'],[5,1,'parent_guardian'],[6,2,'parent_guardian'],[7,2,'admissions_admin'],[10,1,'student'],[11,1,'student'],[12,1,'student'],[13,2,'student'],[14,1,'lecturer'],[15,1,'lecturer'],[16,1,'parent_guardian']]){
    await q('insert into public.profiles values($1,$2,$3)',[id(n),id(tenant),'Synthetic '+n]);
    await q('insert into public.user_roles values($1,$2,$3)',[id(n),id(tenant),role]);
  }
  for(const [n,p,l,t,verified,allowed] of [[40,4,10,1,true,true],[41,4,11,1,true,true],[42,5,10,1,true,true],[43,4,12,1,false,false],[44,6,10,1,true,true],[45,16,12,1,true,false]]){
    await q('insert into public.parent_student_links values($1,$2,$3,$4,$5,now(),$6,$7)',[id(n),id(p),id(l),id(t),verified,id(3),'synthetic']);
    if(allowed) await q("insert into school_trials.guardian_trial_permissions(link_id,verified_at,approved_by,evidence_reference,expires_at) select id,verified_at,$2,'synthetic',now()+interval '30 days' from public.parent_student_links where id=$1",[id(n),id(3)]);
  }
  await q("insert into school_trials.learner_gate(tenant,enabled,calendar_verified_until,calendar_reference,approval_reference) values($1,true,now()+interval '30 days','synthetic','synthetic')",[id(1)]);
  for (const [n,mode,cap] of [[20,'centre',2],[21,'centre',1],[22,'online',10]]){
    await q("insert into school_trials.resources values($1,$2,$3,$4,'synthetic',true)",[id(1),id(n),mode,cap]);
  }
  for(const n of [14,15]) await q("insert into school_trials.approved_tutors values($1,$2,$3,'Synthetic approved introduction','synthetic',true)",[id(1),id(n),'Tutor '+n]);
  const start = (await one("select date_trunc('day',now())+interval '2 days 6 hours' t")).t;
  const add = (n,track,mode,resource,tutor,seats,offset=0) => q("insert into school_trials.learner_sessions(id,tenant,track,delivery,resource_id,tutor_id,seats,starts,approval_reference) values($1,$2,$3,$4,$5,$6,$7,$8::timestamptz+$9*interval '30 minutes','synthetic')",[id(n),id(1),track,mode,id(resource),id(tutor),seats,start,offset]);
  await add(30,'ics','centre',20,14,2); await add(31,'fsc','centre',21,15,1);
  await add(32,'fsc','online',22,14,10); await add(33,'class-9','centre',20,15,2);
  await add(34,'class-10','centre',21,14,2,1); await add(35,'ics','online',22,15,10,1);
  await add(36,'class-11','centre',21,14,1,2);
  await q("insert into school_trials.calendar_blocks(tenant,resource_id,starts,ends,reference) values($1,$2,$3::timestamptz+interval '1 hour',$3::timestamptz+interval '90 minutes','ordinary class')",[id(1),id(21),start]);
  await actor(7);
  await check('cross-centre staff denied',async()=>{await assert.rejects(staff);await assert.rejects(()=>change('publish',30,null));});
  await actor(3);
  await change('publish',30,null);await change('publish',31,null);await change('publish',35,null);
  await check('same tutor/room conflicts, overcapacity and ordinary class blocks denied',async()=>{
    for(const slot of [32,33,34,36]) await assert.rejects(()=>change('publish',slot,null));
  });
  await anonymous();
  await check('anonymous aggregate contains no personal id or private field',async()=>{
    const [s]=await list();assert.equal(Number(s.available),2);assert.deepEqual(Object.keys(s).sort(),['available','bio','id','starts','tutor']);});
  await actor(4);
  await check('only two verified specifically authorized siblings',async()=>assert.deepEqual((await learners()).map(x=>x.id),[id(10),id(11)]));
  await check('invalid learner, unverified learner, staff register and legacy RPC denied',async()=>{
    await assert.rejects(()=>change('reserve',30,12));await assert.rejects(()=>agenda(12));await assert.rejects(()=>register(30));
    await assert.rejects(()=>q("select public.school_trial_change('reserve',$1)",[id(30)]));
  });
  await change('reserve',30,10);await change('reserve',30,11);
  await check('siblings each occupy one place',async()=>assert.equal(Number((await list())[0].available),0));
  await actor(5);
  await check('second guardian retry is idempotent for same learner',async()=>{await change('reserve',30,10);assert.equal((await agenda(10)).length,1);});
  await check('same learner concurrent time and duplicate track blocked, sibling isolated',async()=>{
    await assert.rejects(()=>change('reserve',31,10));await assert.rejects(()=>change('reserve',35,10));await assert.rejects(()=>agenda(11));
  });
  await actor(12);
  await check('third learner cannot take last exhausted seat',()=>assert.rejects(()=>change('reserve',30,12)));
  await actor(6);
  await check('cross-tenant guardian denied even with link record',async()=>{assert.deepEqual(await learners(),[]);await assert.rejects(()=>change('reserve',30,10));});
  await actor(3);
  await check('staff register tracks learner rather than account and booked slot cannot withdraw',async()=>{
    assert.deepEqual((await register(30)).map(x=>x.learner_id),[id(10),id(11)]);
    await assert.rejects(()=>change('withdraw',30,null));
  });
  await actor(4,'no');
  await check('revoked institutional session denied',async()=>{assert.deepEqual(await learners(),[]);await assert.rejects(()=>change('cancel',30,10));});
  await actor(4);
  await change('cancel',30,10);await change('cancel',30,10);
  await check('cancel only chosen learner, retry no extra event',async()=>{assert.deepEqual(await agenda(10),[]);assert.equal((await agenda(11)).length,1);assert.equal(Number((await list())[0].available),1);});
  await actor(12);await change('reserve',30,12);
  await owner();
  await check('event audit retains distinct actor and learner',async()=>{
    assert.equal(Number((await one('select count(*) n from school_trials.learner_booking_events')).n),4);
    assert.equal((await one("select actor from school_trials.learner_booking_events where action='cancel'")).actor,id(4));
  });
  if(real){
    await add(37,'class-12','centre',21,14,1,3);
    await add(38,'exam-revision','centre',20,15,2,4);
    await add(39,'private-candidates','centre',21,14,1,4);
    await actor(3);for(const n of [37,38,39])await change('publish',n,null);
    await owner();
    const parallel = async (pairs)=>{
      const clients=await Promise.all(pairs.map(()=>connection()));
      try{
        await Promise.all(clients.map((c,i)=>c.unsafe(`set role authenticated;set test.actor='${id(pairs[i][0])}';set test.access='yes'`).simple()));
        const results=await Promise.allSettled(clients.map((c,i)=>c.unsafe("select public.school_trial_v2_change('reserve',$1,$2)",[id(pairs[i][1]),id(pairs[i][2])])));
        assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
        assert.equal(results.filter(r=>r.status==='rejected').length,1);
      }finally{await Promise.all(clients.map(c=>c.end()));}
    };
    await check('independent sessions contend for last seat',async()=>{
      await parallel([[4,37,10],[12,37,12]]);
      assert.equal(Number((await one('select count(*) n from school_trials.learner_bookings where session_id=$1 and cancelled_at is null',[id(37)])).n),1);
    });
    await check('independent guardians contend for overlapping sessions for same child',async()=>{
      await parallel([[4,38,10],[5,39,10]]);
      assert.equal(Number((await one('select count(*) n from school_trials.learner_bookings where learner_id=$1 and session_id in ($2,$3) and cancelled_at is null',[id(10),id(38),id(39)])).n),1);
    });
  }
  await q('update public.parent_student_links set verified=false where id=$1',[id(41)]);
  await actor(4);
  await check('revoked link no longer exposes or cancels sibling',async()=>{assert.deepEqual((await learners()).map(x=>x.id),[id(10)]);await assert.rejects(()=>agenda(11));await assert.rejects(()=>change('cancel',30,11));});
  await actor(16);
  await check('verified link without trial-specific permission denied',async()=>{assert.deepEqual(await learners(),[]);await assert.rejects(()=>change('reserve',30,12));});
  await owner();
  await q("update school_trials.learner_gate set calendar_verified_until=now()");
  await anonymous();
  await check('expired calendar closes listings',async()=>assert.deepEqual(await list(),[]));
  await actor(10);await check('expired calendar cannot reserve',()=>assert.rejects(()=>change('reserve',30,10)));
  await owner(); await q('update school_trials.learner_gate set enabled=false');
  await actor(10);await check('disabled site blocks mutations',()=>assert.rejects(()=>change('cancel',30,10)));
  console.log(`${checks} isolated PostgreSQL-compatible checks passed. Hosted identity NOT verified; the PGlite run is sequential and --postgres additionally tests independent sessions.`);
} finally {await db.close();}
