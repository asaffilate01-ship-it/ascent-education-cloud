// Offline only. Active fixtures in a rolled-back transaction exercise the eligibility and access paths.
// No private draft is released or reused as an active programme.
import {strict as check} from 'node:assert';
import {readFileSync} from 'node:fs';
export async function schoolMatrix(db){
 const assert=(ok,what)=>{if(!ok)throw Error(what)};
 const id=n=>'79000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const slugs=[...new Set([...readFileSync('drizzle/migrations/0067_school_private_draft_outlines.sql','utf8').matchAll(/UP-SCH-([A-Z]+)/g)].map(m=>m[1]))];
 assert(slugs.length===12,'expected twelve schools');
 const login=async u=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,true)",[u]);await db.exec('set local role authenticated')};
 const account=async(n,role)=>{
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id(n),'school'+n+'@example.invalid']);
  await db.query("delete from public.user_roles where user_id=$1",[id(n)]);
  await db.query("insert into public.user_roles(user_id,role,tenant_id) values($1,$2,$3)",[id(n),role,id(1)]);
 };
 await db.exec('begin');
 await db.query("insert into public.tenants(id,name,slug) values($1,'QA matrix','unipathway')",[id(1)]);
 await account(2,'admissions_admin');
 for(const [n,s] of slugs.entries()){
  await account(n+10,'student');await account(n+30,'lecturer');
  await db.query("insert into public.programmes(id,tenant_id,title,level,awarding_body,status) values($1,$2,$3,'3','OTHM','active')",[id(n+50),id(1),'Synthetic '+s]);
  await db.query("insert into public.modules(id,programme_id,tenant_id,title,lecturer_id) values($1,$2,$3,$4,$5)",[id(n+70),id(n+50),id(1),s+' synthetic unit',id(n+30)]);
  await db.query("insert into public.applications(id,tenant_id,student_name,email,stage,programme_id) values($1,$2,'Synthetic',$3,'unconditional_offer',$4)",[id(n+90),id(1),'school'+(n+10)+'@example.invalid',id(n+50)]);
 }
 for(const [n,s] of slugs.entries()){
  await login(id(2));
  const options=(await db.query("select public.get_unipathway_admission_options($1) as x",[id(n+90)])).rows[0].x;
  assert(options.candidates.length===1&&options.candidates[0].id===id(n+10)&&options.programmes.length===1&&options.programmes[0].id===id(n+50),s+' wrong candidate or programme');
  const accept=async(target=n)=> (await db.query("select public.complete_unipathway_admission($1,$2,$3,'unconditional_offer','Synthetic exercise with checked identity and unconditional offer') as x",[id(90+n),id(n+10),id(target+50)])).rows[0].x;
  await db.exec('savepoint other_school');
  await check.rejects(()=>accept((n+1)%slugs.length));
  await db.exec('rollback to savepoint other_school; release savepoint other_school');
  const first=await accept();assert(first&&first===await accept(),s+' duplicate handover');
 }
 let checked=0;
 for(const offset of [10,30]) for(const [n,s] of slugs.entries()){
  await login(id(n+offset));
  for(let k=0;k<12;k++){
    assert((await db.query('select public.can_view_unipathway_module($1) as allowed',[id(k+70)])).rows[0].allowed===(k===n),s+' crossed module boundary for '+(offset===10?'student':'lecturer'));checked++;
  }
 }
 await db.exec('reset role');
 assert((await db.query('select count(*)::int n from student_enrolments where tenant_id=$1',[id(1)])).rows[0].n===12,'Expected 12 enrolments');
 await db.exec('rollback');
 console.log('Synthetic intake passed',slugs,checked,'module permission decisions');
}
