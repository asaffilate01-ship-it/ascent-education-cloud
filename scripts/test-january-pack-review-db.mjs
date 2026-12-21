import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();let checks=0;
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
try{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE SCHEMA unipathway_acl;
 CREATE TABLE tenants(id uuid primary key);CREATE TABLE programmes(id uuid primary key,tenant_id uuid,title text,course_number text,awarding_body text); CREATE TABLE modules(id uuid primary key,tenant_id uuid,lecturer_id uuid,programme_id uuid,code text); CREATE TABLE user_roles(user_id uuid,tenant_id uuid,role text); CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE AS $fixture$ SELECT tenant_id FROM public.user_roles WHERE user_id=u LIMIT 1 $fixture$;
 CREATE TABLE enrolled(student uuid,module uuid,active boolean default true);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 CREATE FUNCTION public.has_role(u uuid,r text) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT r='student' AND u IN ('${id(3)}','${id(4)}')$$;
 CREATE FUNCTION unipathway_acl.module_access(m uuid,t uuid,w boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.modules x WHERE x.id=m AND x.tenant_id=t AND (x.lecturer_id=auth.uid() OR (NOT w AND EXISTS(SELECT 1 FROM public.enrolled e WHERE e.student=auth.uid() AND e.module=m AND e.active))))$$;
 GRANT USAGE ON SCHEMA public,auth,unipathway_acl TO authenticated;
 INSERT INTO tenants VALUES('${id(1)}'),('${id(2)}');
 INSERT INTO programmes VALUES('${id(20)}','${id(1)}','Academic','UP-IELTS-ACADEMIC','INDEPENDENT_PREPARATION'),('${id(21)}','${id(2)}','General','UP-IELTS-GENERAL','INDEPENDENT_PREPARATION');
 INSERT INTO modules VALUES('${id(10)}','${id(1)}','${id(5)}','${id(20)}','UP-IELTS-ACADEMIC-W04'),('${id(11)}','${id(2)}','${id(6)}','${id(21)}','UP-IELTS-GENERAL-W04');
 INSERT INTO user_roles VALUES('${id(5)}','${id(1)}','lecturer'),('${id(6)}','${id(2)}','lecturer');
 INSERT INTO enrolled VALUES('${id(3)}','${id(10)}',true),('${id(4)}','${id(11)}',true);`);
 await db.exec(readFileSync('supabase/migrations/20261025234519_structured_lessons.sql','utf8'));
 await db.exec(readFileSync('scripts/activation/unipathway-january-pack-review-forward.sql','utf8'));
 let aal='aal2';
 async function actor(n,sql,args=[]){await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[id(n),JSON.stringify({sub:id(n),aal,is_anonymous:false,email:'actor'+n+'@unipathway.pk',session_id:id(100+n)})]);await db.exec('SET ROLE authenticated');try{return await db.query(sql,args)}finally{await db.exec('RESET ROLE')}}
 const draft=await actor(5,"insert into unipathway_lessons(tenant_id,module_id,title,body) values($1,$2,'First lesson','Understand the learning objectives and try the activity.') returning *",[id(1),id(10)]);const lesson=draft.rows[0].id;checks++;
 assert.equal((await actor(3,'select * from unipathway_lessons')).rows.length,0);checks++;
 await assert.rejects(()=>actor(3,"insert into unipathway_lessons(tenant_id,module_id,title) values($1,$2,'Forged')",[id(1),id(10)]));checks++;
 await assert.rejects(()=>actor(6,"update unipathway_lessons set title='Forged' where id=$1 returning id",[lesson]).then(r=>{if(!r.rows.length)throw Error('denied')}));checks++;
 await actor(5,"update unipathway_lessons set status='published' where id=$1",[lesson]);checks++;
 assert.equal((await actor(3,'select * from unipathway_lessons')).rows.length,1);checks++;
 assert.equal((await actor(4,'select * from unipathway_lessons')).rows.length,0);checks++;
 await assert.rejects(()=>actor(5,'update unipathway_lessons set module_id=$1,tenant_id=$2 where id=$3',[id(11),id(2),lesson]));checks++;
 await assert.rejects(()=>actor(5,"update unipathway_lessons set video_url='https://example.com/video.mp4' where id=$1",[lesson]));checks++;
 await assert.rejects(()=>actor(5,"update unipathway_lessons set resource_url='javascript:alert(1)' where id=$1",[lesson]));checks++;
 await actor(3,'insert into unipathway_lesson_progress(lesson_id,revision,position_seconds,completed) values($1,2,45,true)',[lesson]);checks++;
 await assert.rejects(()=>actor(4,'insert into unipathway_lesson_progress(lesson_id,revision) values($1,2)',[lesson]));checks++;
 await assert.rejects(()=>actor(3,'insert into unipathway_lesson_progress(student_id,lesson_id,revision) values($1,$2,2)',[id(4),lesson]));checks++;
 assert.equal((await actor(3,'select * from unipathway_lesson_revisions')).rows.length,0);checks++;
 assert.equal((await actor(5,'select * from unipathway_lesson_revisions')).rows.length,2);checks++;
 await assert.rejects(()=>actor(5,'delete from unipathway_lesson_revisions'));checks++;
 await actor(5,"update unipathway_lessons set body='New revised instructions for the learning activity.' where id=$1",[lesson]);checks++;
 await assert.rejects(()=>actor(3,'update unipathway_lesson_progress set position_seconds=55 where lesson_id=$1',[lesson]));checks++;
 await actor(3,'insert into unipathway_lesson_progress(lesson_id,revision) values($1,3)',[lesson]);checks++;
 await db.exec(`update enrolled set active=false where student='${id(3)}'`);
 assert.equal((await actor(3,'select * from unipathway_lessons')).rows.length,0);checks++;
 assert.equal((await actor(3,'select * from unipathway_lesson_progress')).rows.length,0);checks++;
 await assert.rejects(()=>actor(3,'insert into unipathway_lesson_progress(lesson_id,revision) values($1,3)',[lesson]));checks++;
 await assert.rejects(()=>actor(5,'truncate unipathway_lessons cascade'));checks++;
 
 const body='[TUTOR PREPARATION REQUIRED] Review teaching and evidence.\nJanuary teaching pack reference: jan-ielts-task1-academic';
 const clean=body.replace('[TUTOR PREPARATION REQUIRED]','');
 const insertPack=(n,t,m,b,status='draft')=>actor(n,'insert into unipathway_lessons(tenant_id,module_id,title,body,status) values($1,$2,\'Pack lesson\',$3,$4) returning *',[id(t),id(m),b,status]);
 const pub=(n,t,m,l,r,note='Reviewed original objective, answers and rights.')=>actor(n,'select public.publish_unipathway_january_pack($1,$2,$3,$4,$5) as receipt',[id(t),id(m),l,r,note]);
 const ready=await actor(5,'select public.get_unipathway_january_pack_review($1,$2) as receipt',[id(1),id(10)]);
 assert.equal(ready.rows[0].receipt.draft_ready,true);assert.equal(ready.rows[0].receipt.publish_enabled,false);checks+=2;
 await assert.rejects(()=>insertPack(5,1,10,clean,'published'));checks++;
 await assert.rejects(()=>insertPack(6,2,11,body));checks++;
 await assert.rejects(()=>insertPack(5,1,10,body.replace('jan-ielts-task1-academic','unknown')));checks++;
 const item=(await insertPack(5,1,10,body)).rows[0];checks++;
 await db.exec("update enrolled set active=true where student='"+id(3)+"'");
 assert.equal((await actor(3,'select * from unipathway_lessons where id=$1',[item.id])).rows.length,0);checks++;
 await assert.rejects(()=>insertPack(5,1,10,body.replace('January teaching pack reference:','\tJanuary teaching pack reference:')));checks++;
 await assert.rejects(()=>actor(5,'insert into unipathway_january_pack.reviews(lesson_id,revision,tenant_id,module_id,pack_id,reviewer_id,review_note) values($1,1,$2,$3,$4,$5,$6)',[item.id,id(1),id(10),'jan-ielts-task1-academic',id(5),'Forged direct review receipt']));checks++;
 await assert.rejects(()=>insertPack(5,1,10,body));checks++;
 await assert.rejects(()=>actor(5,"update unipathway_lessons set body='Remove reference completely' where id=$1",[item.id]));checks++;
 await assert.rejects(()=>actor(5,"update unipathway_lessons set status='published',body=$2 where id=$1",[item.id,clean]));checks++;
 await assert.rejects(()=>pub(5,1,10,item.id,1));checks++;
 await db.exec("insert into unipathway_january_pack.gates(tenant_id,enabled,release_note) values ('"+id(1)+"',true,'Synthetic centre release acceptance only')");
 await assert.rejects(()=>pub(5,1,10,item.id,1));checks++;
 await actor(5,'update unipathway_lessons set body=$2 where id=$1',[item.id,clean]);checks++;
 await assert.rejects(()=>pub(5,1,10,item.id,1));checks++;
 await assert.rejects(()=>pub(6,1,10,item.id,2));checks++;
 await assert.rejects(()=>pub(3,1,10,item.id,2));checks++;
 await assert.rejects(()=>actor(5,"update unipathway_lessons set status='published' where id=$1",[item.id]));checks++;
 await assert.rejects(()=>actor(5,'select * from unipathway_january_pack.reviews'));checks++;
 const published=await pub(5,1,10,item.id,2);assert.equal(published.rows[0].receipt.status,'published');assert.equal(published.rows[0].receipt.revision,3);checks+=2;
 assert.equal((await actor(3,'select * from unipathway_lessons where id=$1',[item.id])).rows.length,1);checks++;
 assert.equal((await actor(4,'select * from unipathway_lessons where id=$1',[item.id])).rows.length,0);checks++;
 assert.equal((await db.query('select * from unipathway_january_pack.reviews where lesson_id=$1',[item.id])).rows.length,1);checks++;
 await assert.rejects(()=>pub(5,1,10,item.id,2));checks++;
 await assert.rejects(()=>actor(5,"update unipathway_lessons set title='Unreviewed edit' where id=$1",[item.id]));checks++;
 await actor(5,"update unipathway_lessons set status='draft' where id=$1",[item.id]);checks++;
 await assert.rejects(()=>actor(5,"update unipathway_lessons set status='published' where id=$1",[item.id]));checks++;
 // Non-IELTS starters have no verified template destination. Drafting remains
 // possible, but a centre gate alone must never authorise an arbitrary module.
 await db.query("insert into programmes values($1,$2,'Independent computing','UP-COMPUTING','INDEPENDENT_PREPARATION'),($3,$2,'Other preparation','UP-OTHER','INDEPENDENT_PREPARATION')",[id(22),id(1),id(23)]);
 await db.query("insert into modules values($1,$2,$3,$4,'UP-COMPUTING-01')",[id(12),id(1),id(5),id(22)]);
 const techBody=clean.replace('jan-ielts-task1-academic','tech-python');
 const tech=(await insertPack(5,1,12,techBody)).rows[0];
 await assert.rejects(()=>pub(5,1,12,tech.id,1));checks++;
 await assert.rejects(()=>actor(5,"insert into unipathway_january_pack.module_approvals(tenant_id,programme_id,module_id,pack_id,approval_reference,valid_until) values($1,$2,$3,'tech-python','Forged direct mapping approval',now()+interval '1 day')",[id(1),id(22),id(12)]));checks++;
 await db.query("insert into unipathway_january_pack.module_approvals(tenant_id,programme_id,module_id,pack_id,approval_reference,valid_until) values($1,$2,$3,'tech-python','Synthetic approved mapping only',now()-interval '1 day')",[id(1),id(22),id(12)]);
 await assert.rejects(()=>pub(5,1,12,tech.id,1));checks++;
 await db.query("update unipathway_january_pack.module_approvals set programme_id=$1,valid_until=now()+interval '1 day' where module_id=$2",[id(23),id(12)]);
 await assert.rejects(()=>pub(5,1,12,tech.id,1));checks++;
 await db.query("update unipathway_january_pack.module_approvals set programme_id=$1 where module_id=$2",[id(22),id(12)]);
 const techReceipt=await pub(5,1,12,tech.id,1);
 assert.equal(techReceipt.rows[0].receipt.status,'published');assert.equal(techReceipt.rows[0].receipt.revision,2);checks+=2;
 assert.equal((await db.query('select count(*)::int as n from unipathway_january_pack.reviews where lesson_id=$1',[tech.id])).rows[0].n,1);checks++;
 await db.exec('alter table unipathway_lessons disable trigger lesson_snapshot');
 const blocked=await actor(5,'select public.get_unipathway_january_pack_review($1,$2) as receipt',[id(1),id(10)]);assert.equal(blocked.rows[0].receipt.draft_ready,false);checks++;
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;
 await db.exec('alter table unipathway_lessons enable trigger lesson_snapshot');
 await db.exec("update unipathway_january_pack.gates set enabled=false");
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;

 // Rehearse the actual institutional identity and overlay candidates against
 // synthetic Auth tables, not a boolean replacement for the session predicate.
 const correction=readFileSync('scripts/activation/unipathway-january-pack-session-forward.sql','utf8');
 await assert.rejects(()=>db.exec(correction));checks++;
 await db.exec('ROLLBACK');
 await db.exec(`CREATE ROLE supabase_auth_admin; CREATE ROLE service_role;
 ALTER TABLE public.tenants ADD COLUMN status text DEFAULT 'active';
 ALTER TABLE public.tenants ADD COLUMN slug text;
 UPDATE public.tenants SET slug='unipathway' WHERE id='${id(1)}';
 CREATE TABLE public.profiles(user_id uuid PRIMARY KEY,tenant_id uuid);
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,is_anonymous boolean DEFAULT false,deleted_at timestamptz,banned_until timestamptz,email_confirmed_at timestamptz);
 CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid,aal text,not_after timestamptz,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),ip inet,user_agent text);
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 INSERT INTO public.user_roles VALUES('${id(3)}','${id(1)}','student'),('${id(4)}','${id(2)}','student');`);
 for(const n of [3,4,5,6]){
  await db.query('insert into public.profiles values($1,$2)',[id(n),id(n===3||n===5?1:2)]);
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id(n),'actor'+n+'@unipathway.pk']);
 }
 await db.exec(readFileSync('scripts/activation/unipathway-institutional-auth-forward.sql','utf8'));
 await assert.rejects(()=>db.exec(correction));checks++;
 await db.exec('ROLLBACK');
 // Keep the original full-overlay rehearsal by default. The optional narrow
 // candidate covers only three January learning tables and must never be
 // interpreted as completing the wider institutional RLS rollout.
 const overlay=process.argv.includes('--narrow-learning-overlay')
   ?'scripts/activation/unipathway-january-learning-overlay-forward-candidate.sql'
   :'scripts/activation/unipathway-institutional-rls-forward.sql';
 await db.exec(readFileSync(overlay,'utf8'));
 for(const n of [3,4,5,6]){
  await db.query("insert into unipathway_identity.approved_accounts(user_id,approved_email,approval_reference) values($1,$2,'Synthetic review')",[id(n),'actor'+n+'@unipathway.pk']);
  await db.query("insert into auth.sessions(id,user_id,aal,not_after) values($1,$2,'aal2',now()+interval '1 day')",[id(100+n),id(n)]);
 }
 await db.exec("update unipathway_january_pack.gates set enabled=true");
 await assert.rejects(()=>db.exec(correction));checks++;
 await db.exec('ROLLBACK');
 await db.exec("update unipathway_january_pack.gates set enabled=false");
 await db.exec(correction);
 const readiness=()=>actor(5,'select public.get_unipathway_january_pack_review($1,$2) as receipt',[id(1),id(10)]);
 const installed=(await readiness()).rows[0].receipt;
 assert.equal(installed.contract,'january-pack-review.v2');assert.equal(installed.draft_ready,true);assert.equal(installed.publish_enabled,false);checks+=3;
 const preflight=readFileSync('scripts/activation/unipathway-managed-release-preflight.sql','utf8');
 const metadata=async()=> (await db.query(preflight)).rows[0].report;
 const present=await metadata();
 assert.equal(present.version,'unipathway-managed-release-v10');assert.equal(present.checks.length,112);checks+=2;
 const community=present.checks.filter(c=>c.step==='private-community');assert.equal(community.length,9);assert.ok(community.every(c=>c.status==='missing'));checks+=2;
 const january=present.checks.filter(c=>c.step==='january-pack-review');
 assert.equal(january.length,10);assert.ok(january.every(c=>c.status==='present_metadata_only'),JSON.stringify(january));checks+=2;
 await db.exec("update unipathway_january_pack.gates set enabled=true");
 aal='aal1';
 await assert.rejects(()=>readiness());checks++;
 await assert.rejects(()=>insertPack(5,1,10,clean.replace('jan-ielts-task1-academic','jan-ielts-academic-process')));checks++;
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;
 await assert.rejects(()=>actor(5,'select unipathway_january_pack.publish($1,$2,$3,4,$4)',[id(1),id(10),item.id,'Synthetic direct private call']));checks++;
 assert.equal((await actor(3,'select * from unipathway_lessons')).rows.length,0);checks++;
 aal='aal2';
 await db.query('update unipathway_identity.approved_accounts set revoked_at=now() where user_id=$1',[id(5)]);
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;
 await db.query('update unipathway_identity.approved_accounts set revoked_at=null where user_id=$1',[id(5)]);
 await db.query("update auth.sessions set not_after=now()-interval '1 second' where user_id=$1",[id(5)]);
 await assert.rejects(()=>readiness());checks++;
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;
 await db.query("update auth.sessions set not_after=now()+interval '1 day' where user_id=$1",[id(5)]);
 await db.query("update public.user_roles set role='student' where user_id=$1",[id(5)]);
 assert.equal((await readiness()).rows[0].receipt.publish_enabled,false);checks++;
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;
 await db.query("update public.user_roles set role='lecturer' where user_id=$1",[id(5)]);
 await db.exec('alter table unipathway_lessons disable trigger lesson_snapshot');
 const incomplete=(await readiness()).rows[0].receipt;
 assert.equal(incomplete.draft_ready,false);assert.equal(incomplete.publish_enabled,false);checks+=2;
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;
 await db.exec('alter table unipathway_lessons enable trigger lesson_snapshot');
 await db.exec('drop policy unipathway_approved_mfa_session on public.unipathway_lesson_progress');
 const noOverlay=(await readiness()).rows[0].receipt;
 assert.equal(noOverlay.draft_ready,false);assert.equal(noOverlay.publish_enabled,false);checks+=2;
 await assert.rejects(()=>pub(5,1,10,item.id,4));checks++;
 assert.equal((await metadata()).checks.find(c=>c.object_name==='january_pack_approved_session_boundary').status,'review_required');checks++;
 await db.exec('CREATE POLICY unipathway_approved_mfa_session ON public.unipathway_lesson_progress AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT unipathway_identity.session_approved())) WITH CHECK ((SELECT unipathway_identity.session_approved()))');
 assert.equal((await db.query('select status,revision from public.unipathway_lessons where id=$1',[item.id])).rows[0].status,'draft');checks++;
 assert.equal((await db.query('select count(*)::int as n from unipathway_january_pack.reviews where lesson_id=$1',[item.id])).rows[0].n,1);checks++;
 assert.equal((await readiness()).rows[0].receipt.publish_enabled,true);checks++;
 const sessionReceipt=await pub(5,1,10,item.id,4);assert.equal(sessionReceipt.rows[0].receipt.revision,5);assert.equal(sessionReceipt.rows[0].receipt.status,'published');checks+=2;
 assert.equal((await actor(3,'select * from unipathway_lessons where id=$1',[item.id])).rows.length,1);checks++;
 assert.equal((await actor(4,'select * from unipathway_lessons where id=$1',[item.id])).rows.length,0);checks++;
 await db.exec("update unipathway_january_pack.gates set enabled=false");

 if(process.argv.includes('--creator-handover')){
  // Exercise the real January v2 guard, revision triggers and institutional
  // account/session functions with the Creator and receipt candidates together.
  // The membership tables and auth claims remain isolated synthetic fixtures.
  await db.exec(`ALTER TABLE public.profiles ADD COLUMN full_name text;
    ALTER TABLE public.modules ADD COLUMN title text DEFAULT 'Synthetic module';
    CREATE OR REPLACE FUNCTION public.has_role(u uuid,r text) RETURNS boolean LANGUAGE sql STABLE AS $fixture$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=u AND role=r) $fixture$;
    CREATE OR REPLACE FUNCTION unipathway_acl.module_access(m uuid,t uuid,w boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fixture$
    SELECT EXISTS(SELECT 1 FROM public.modules x WHERE x.id=m AND x.tenant_id=t AND (
     x.lecturer_id=auth.uid() OR EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role IN ('centre_director','programme_leader')) OR
     (NOT w AND EXISTS(SELECT 1 FROM public.enrolled e WHERE e.student=auth.uid() AND e.module=m AND e.active))))$fixture$;
    CREATE FUNCTION public.can_manage_unipathway_module(m uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fixture$ SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.modules x WHERE x.id=m AND unipathway_acl.module_access(x.id,x.tenant_id,true)) $fixture$;`);
  for(const [n,role] of [[7,'office_admin'],[8,'centre_director']]){
   await db.query('insert into public.profiles(user_id,tenant_id,full_name) values($1,$2,$3)',[id(n),id(1),'Synthetic '+role]);
   await db.query('insert into public.user_roles values($1,$2,$3)',[id(n),id(1),role]);
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id(n),'actor'+n+'@unipathway.pk']);
   await db.query("insert into unipathway_identity.approved_accounts(user_id,approved_email,approval_reference) values($1,$2,'Synthetic creator review')",[id(n),'actor'+n+'@unipathway.pk']);
   await db.query("insert into auth.sessions(id,user_id,aal,not_after) values($1,$2,'aal2',now()+interval '1 day')",[id(100+n),id(n)]);
  }
  await db.exec(readFileSync('drizzle/migrations/0064_uni_course_studio.sql','utf8'));
  await db.exec('BEGIN;'+readFileSync('scripts/activation/unipathway-course-studio-forward-candidate.sql','utf8')+';COMMIT;');
  await db.exec(readFileSync('scripts/activation/unipathway-course-studio-handover-receipt-candidate.sql','utf8'));
  const studio=async(n,role,action,p={})=>(await actor(n,'select public.uni_course_studio($1,$2,$3,$4,$5,$6,$7,$8,$9) as data',[role,action,id(10),p.member??null,p.source??null,p.rev??null,p.title??null,p.body??null,p.note??null])).rows[0].data;
  await studio(8,'centre_director','grant',{member:id(7)});
  const sourceTitle='Synthetic approved creator material',sourceBody='Explain the task with a worked example and independent practice.';
  const source=(await studio(7,'office_admin','save',{title:sourceTitle,body:sourceBody})).id;
  const pack='jan-ielts-academic-process',lid=id(600);
  const importDraft=async(n,options={})=>(await actor(n,'select public.uni_course_studio_save_handover($1,$2,$3,$4,$5,$6,$7) as data',[options.tenant??id(1),options.module??id(10),options.lesson??lid,options.source??source,options.revision??3,options.pack??pack,options.position??20])).rows[0].data;
  const receipt=async(n,lesson=lid,t=id(1),m=id(10))=>(await actor(n,'select public.uni_course_studio_handover_receipt($1,$2,$3) as data',[t,m,lesson])).rows[0].data;
  await assert.rejects(()=>importDraft(5,{revision:1}));checks++;
  await studio(7,'office_admin','submit',{source,rev:1,title:sourceTitle,body:sourceBody});
  await assert.rejects(()=>importDraft(5,{revision:2}));checks++;
  await assert.rejects(()=>studio(7,'office_admin','approve',{source,rev:2,note:'Self review'}));checks++;
  await studio(8,'centre_director','approve',{source,rev:2,note:'Independently checked learning objective and answer.'});
  await assert.rejects(()=>importDraft(5,{revision:2}));checks++;
  await assert.rejects(()=>importDraft(6));checks++;
  await assert.rejects(()=>importDraft(7));checks++;
  await assert.rejects(()=>importDraft(8));checks++;
  await assert.rejects(()=>importDraft(3));checks++;
  await assert.rejects(()=>importDraft(5,{pack:'jan-ielts-task1-general'}));checks++;
  await assert.rejects(()=>importDraft(5,{lesson:item.id}));checks++;
  aal='aal1';await assert.rejects(()=>importDraft(5));checks++;aal='aal2';
  assert.equal((await db.query('select count(*)::int as n from unipathway_course_studio.handovers')).rows[0].n,0);checks++;
  const result=await importDraft(5);
  assert.equal(result.lesson.status,'draft');assert.equal(result.lesson.revision,1);assert.equal(result.lesson.title,sourceTitle);checks+=3;
  assert.equal(result.lesson.body,'[TUTOR PREPARATION REQUIRED]\nJanuary teaching pack reference: '+pack+'\n\n'+sourceBody);checks++;
  assert.equal(result.receipt.source_id,source);assert.equal(result.receipt.source_revision,3);assert.equal(result.receipt.initial_revision,1);checks+=3;
  assert.deepEqual(await importDraft(5),result);checks++;
  await assert.rejects(()=>importDraft(5,{lesson:id(601)}));checks++;
  assert.deepEqual(await receipt(5),result.receipt);assert.deepEqual(await receipt(8),result.receipt);checks+=2;
  assert.equal(await receipt(5,item.id),null);checks++;
  await assert.rejects(()=>receipt(3));checks++;
  await assert.rejects(()=>receipt(6));checks++;
  await assert.rejects(()=>actor(5,'select * from unipathway_course_studio.handovers'));checks++;
  await assert.rejects(()=>actor(5,'delete from unipathway_course_studio.handovers'));checks++;
  assert.equal((await actor(3,'select * from unipathway_lessons where id=$1',[lid])).rows.length,0);checks++;
  await assert.rejects(()=>pub(5,1,10,lid,1));checks++;
  await actor(5,'update unipathway_lessons set body=$2 where id=$1',[lid,result.lesson.body.replace('[TUTOR PREPARATION REQUIRED]','')]);
  assert.deepEqual(await receipt(5),result.receipt);checks++;
  await assert.rejects(()=>importDraft(5));checks++;
  await assert.rejects(()=>pub(5,1,10,lid,2));checks++;
  assert.equal((await db.query("select count(*)::int as n from unipathway_course_studio.handovers")).rows[0].n,1);checks++;
  assert.equal((await db.query("select count(*)::int as n from unipathway_january_pack.gates where enabled")).rows[0].n,0);checks++;
  console.log('Creator receipt: exact approved source and initial draft atomically linked; private read, replay, denied access, revision and disabled-publication checks passed.');
 }
 await db.exec('SET ROLE anon');await assert.rejects(()=>db.exec('select * from unipathway_lessons'));checks++;
 await assert.rejects(()=>db.query('select public.get_unipathway_january_pack_review($1,$2)',[id(1),id(10)]));checks++;
 await assert.rejects(()=>db.query('select public.publish_unipathway_january_pack($1,$2,$3,4,$4)',[id(1),id(10),item.id,'Forged anonymous review note']));checks++;
 console.log(`January pack and ordinary lesson database: ${checks} publishing, access, revision, progress and withdrawal checks passed`);
}finally{await db.close()}
