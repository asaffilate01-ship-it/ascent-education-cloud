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
 await account(3,'programme_leader');await account(4,'assessor');await account(5,'iqa_officer');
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
 // Continue with the same 12 accounts and enrolment receipts. Never use a hosted client.
 for (const [n,school] of slugs.entries()){
  const tenant=id(1), student=id(10+n), peer=id(10+(n+1)%slugs.length), lecturer=id(30+n);
  const manager=id(3),marker=id(4),qa=id(5),module=id(70+n),brief=id(110+n),lesson=id(130+n);
  const evidence=school+' synthetic coursework with a worked example, reasoning and a second independent observation.';
  const denied=async fn=>{
   await db.exec('savepoint school_boundary');
   await check.rejects(fn);
   await db.exec('rollback to savepoint school_boundary; release savepoint school_boundary');
  };
  await login(lecturer);
  await db.query("insert into public.unipathway_lessons(id,tenant_id,module_id,title,body,status) values($1,$2,$3,'Synthetic class',$4,'published')",[lesson,tenant,module,evidence]);
  await db.exec('reset role');
 await db.query("insert into public.unipathway_assessment_briefs(id,tenant_id,module_id,lecturer_id,title,assessment_type,teaching_summary,learning_outcomes,student_expectations,required_evidence,due_at,submission_cutoff,policy_reference) values($1,$2,$3,$4,'Evidence assignment','coursework',$5,$5,$5,$5,now()+interval '1 day',now()+interval '2 days','QA-POLICY')",[brief,tenant,module,lecturer,evidence]);
 await db.query("insert into public.unipathway_assessment_criteria(tenant_id,brief_id,criterion_code,learning_outcome,criterion_description,scoring_guidance,max_points,display_order) values($1,$2,'LO1','Explain evidence and observations',$3,$3,50,1),($1,$2,'LO2','Evaluate evidence and observations',$3,$3,50,2)",[tenant,brief,evidence]);
 await login(manager);await db.query('select public.publish_unipathway_assessment_brief($1)',[brief]);
  const submit=async()=> (await db.query("select public.submit_unipathway_coursework($1,$2,'{}'::uuid[],$3) attempt",[brief,evidence,id(160+n)])).rows[0].attempt;
  const readLesson=async()=> (await db.query("select id from public.unipathway_lessons where id=$1",[lesson])).rows.length;
  const finish=()=>db.query("insert into public.unipathway_lesson_progress(lesson_id,revision,completed) values($1,1,true)",[lesson]);
  await login(peer);
  check.equal(await readLesson(),0);
  await denied(finish);
  await denied(submit);
  await login(student);
  check.equal(await readLesson(),1);
  await finish();
  check.equal((await db.query("select completed from public.unipathway_lesson_progress where lesson_id=$1 and student_id=$2",[lesson,student])).rows[0]?.completed,true);
  const attempt=await submit();
  check.ok(attempt);
  check.equal(await submit(),attempt);
  const results=async()=> (await db.query('select * from public.unipathway_assessment_released_results where attempt_id=$1',[attempt])).rows;
  const review=action=>db.query("select public.review_uni_mark_revision($1,1,$2,'Checked all submitted evidence against the independent marking rubric.')",[attempt,action]);
  await login(manager);
  await db.query('select public.allocate_unipathway_independent_marker($1,$2,$3)',[attempt,marker,qa]);
  const marks=JSON.stringify(['LO1','LO2'].map(code=>({code,points:40,reason:'The evidence supports the conclusion with an example.',evidence:'Worked example and independent observation',missing:'No required evidence missing'})));
  const mark=()=>db.query('select public.record_unipathway_human_mark($1,$2,$3)',[attempt,marks,'Your evidence supports the conclusion. Compare the two examples more explicitly in your next submission.']);
  await login(lecturer);await denied(mark);
  await login(marker);await mark();await denied(()=>review('approve'));
  await login(student);check.equal((await results()).length,0);
  await login(qa);await denied(()=>review('release'));await review('approve');await review('release');
  await login(student);check.equal((await results()).length,1);
  await login(peer);check.equal((await results()).length,0);
 }
 console.log('12 school journeys passed from admissions handover through lesson completion, submission, marking, independent review and private results.');
 await db.exec('rollback');
 console.log('Synthetic intake passed',slugs,checked,'module permission decisions');
}
