import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
const read=path=>readFileSync(path,'utf8');
const db=new PGlite();
const actor=randomUUID(),tenant=randomUUID(),programme=randomUUID(),other=randomUUID(),alternate=randomUUID();
const candidate='Cambridge IGCSE Computer Science 0478';
const payload={title:candidate,version:'Synthetic',classes:Array.from({length:10},(_,i)=>({
 title:'Synthetic lesson '+(i+1),objective:'Learn',explanation:'Explain',workedExample:'Worked',activity:'Activity',lab:'Lab',quiz:'Question',homework:'Practise',revision:'Review',reading:'Read',
 slides:Array.from({length:6},()=>({title:'Slide',body:'Example',support:'Support'}))
}))};
try{
 await db.exec(`
 create role anon; create role authenticated; create role service_role;
 create schema auth;create schema unipathway_identity;create schema unipathway_school_drafts;
 create function auth.uid() returns uuid language sql as $$select '${actor}'::uuid$$;
 create function unipathway_identity.session_approved() returns boolean language sql as $$select true$$;
 create function public.get_user_tenant_id(uuid) returns uuid language sql as $$select '${tenant}'::uuid$$;
 create function public.can_manage_unipathway_module(uuid) returns boolean language sql as $$select true$$;
 create table tenants(id uuid primary key,slug text,status text);
 create table user_roles(user_id uuid,tenant_id uuid,role text);
 create table programmes(id uuid primary key,tenant_id uuid,status text,course_number text,awarding_body text,modules_count int,enrolled int,launch_phase text);
 create table modules(id uuid primary key default gen_random_uuid(),tenant_id uuid,programme_id uuid,title text,code text,module_number text,credits int,lecturer_id uuid,status text);
 alter table programmes enable row level security;alter table modules enable row level security;
 insert into tenants values('${tenant}','unipathway','active'),('${other}','jhelum','onboarding');
 insert into user_roles values('${actor}','${tenant}','centre_director');
 insert into programmes select gen_random_uuid(),id,'draft','UP-SCH-TUITION','UNIPATHWAY_DRAFT',4,0,null from tenants;
 update programmes set id='${programme}' where tenant_id='${tenant}';
 insert into modules(tenant_id,programme_id,title,code,module_number,credits,status)
 select tenant_id,id,'STEM','UP-SCH-TUITION-0'||i,i::text,0,'draft' from programmes cross join generate_series(1,4) i;
 create function public.uni_course_studio(p_role text,p_action text,p_module uuid,p_title text,p_body text) returns jsonb language plpgsql as $$begin raise exception 'Unexpected write';end$$;
 create table uni_course_drafts(id uuid primary key);
 `);
 const guards=read('drizzle/migrations/0067_school_private_draft_outlines.sql');
 await db.exec(guards.slice(guards.indexOf('create function unipathway_school_drafts.is_draft_programme'),guards.indexOf('create function unipathway_school_drafts.can_read'))+
 guards.slice(guards.indexOf('create function unipathway_school_drafts.guard_programme'),guards.indexOf('create function unipathway_school_drafts.block_programme_reference'))+
 guards.split('\n').filter(l=>l.startsWith('create trigger aa_school_draft_guard before insert or update or delete on public.')).slice(0,2).join('\n'));
 await db.exec(read('drizzle/migrations/0090_omniqora_lms_receiver.sql'));
 await db.exec(read('drizzle/migrations/0092_private_creator_review.sql'));
 await db.exec(read('drizzle/migrations/0095_oq_inbox_course_identity_guard.sql'));
 const migration=read('drizzle/migrations/0097_oq_inbox_identity_review.sql');
 const [event,course]=migration.match(/[a-f0-9-]{36}/g);
 await db.exec("insert into oq_inbox.binding values('unipathway',repeat('0',64),true)");
 await db.query("insert into oq_inbox.drafts(event_id,course,revision,institution,payload) values($1,$2,1,'unipathway',$3)",[event,course,JSON.stringify(payload)]);
 const hash=(await db.query("select encode(sha256(convert_to(payload::text,'UTF8')),'hex') h from oq_inbox.drafts")).rows[0].h;
 const synthetic=sql=>sql.replaceAll(migration.match(/[0-9a-f]{64}/)[0],hash);
 await db.exec(synthetic(migration));
 const plan=synthetic(read('scripts/review/tuition-0478.sql'));
 const apply=sql=>db.transaction(async tx=>{await tx.exec(sql)});
 await db.exec("alter table oq_inbox.drafts disable trigger protect_course_identity");
 await assert.rejects(apply(plan),/Missing course identity guard/);
 await db.exec("alter table oq_inbox.drafts enable trigger protect_course_identity");
 await assert.rejects(apply(plan.replace("and modules_count=4;\n if not found","and modules_count=8;\n if not found")),/Outline changed/);
 assert.equal((await db.query("select count(*) from modules")).rows[0].count,8);
 await apply(plan);
 await assert.rejects(apply(plan));
 const rows=(await db.query("select * from modules where code='UP-SCH-TUITION-0478'")).rows;
 assert.equal(rows.length,1);
 const m=rows[0];assert.equal(m.status,'draft');assert.equal(m.tenant_id,tenant);assert.equal(m.lecturer_id,null);
 assert.equal((await db.query("select modules_count from programmes where id=$1",[programme])).rows[0].modules_count,5);
 assert.equal((await db.query("select modules_count from programmes where tenant_id=$1",[other])).rows[0].modules_count,4);
 await assert.rejects(db.query("update modules set status='active' where id=$1",[m.id]),/Private school draft/);
 await assert.rejects(db.query("update programmes set status='active' where id=$1",[programme]),/Private school draft/);
 const rpc=async(action,target=m.id,ordinal=1)=>(await db.query('select public.oq_review_course($1) r',[JSON.stringify({action,target,role:'centre_director',event,institution:'unipathway',revision:1,ordinal,confirmed:true})])).rows[0].r;
 const wrong=(await db.query("select id from modules where tenant_id=$1 and id<>$2 limit 1",[tenant,m.id])).rows[0].id;
 await db.exec('set role authenticated');
 await assert.rejects(db.query("select * from oq_inbox.identity_review"));
 assert.equal((await rpc('list'))[0].identityHold,true);
 for(let n=1;n<=10;n++){
   assert.equal((await rpc('read',m.id,n)).lesson.title,payload.classes[n-1].title);
   await assert.rejects(rpc('copy',m.id,n),/identity review/);
 }
 await assert.rejects(rpc('copy',wrong),/identity review/);
 await assert.rejects(rpc('read',alternate),/Unavailable/);
 await db.exec('reset role');
 assert.equal((await db.query("select count(*) from oq_inbox.copies")).rows[0].count,0);
 console.log('Private 0478 module, rollback, replay, Jhelum isolation, both guards and 10 held classes passed');
 // Exercise the real receiver in this disposable database. No decision API is exposed.
 const source=(await db.query('select source_course from oq_inbox.identity_review')).rows[0].source_course;
 const next=randomUUID(), reviewer=randomUUID(), token='a'.repeat(64);
 await db.query("update oq_inbox.binding set digest=encode(sha256(convert_to($1,'UTF8')),'hex')",[token]);
 await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-oq-delivery':token})]);
 const stage=async (cid=source,content=payload,revision=1)=>{
   await db.exec('set role anon');
   try {
     return (await db.query("select public.oq_stage_v1($1) r",[JSON.stringify({id:next,course:cid,revision,institution:'unipathway',content})])).rows[0].r;
   }finally{await db.exec('reset role')}
 };
 await assert.rejects(stage(),/identity review/);
 await assert.rejects(stage(course,payload,2),/Legacy identity/);
 await assert.rejects(stage(randomUUID()),/Content already exists/);
 await db.query("update oq_inbox.identity_review set tenant=$1,reviewer=$2,decision=gen_random_uuid(),approved_at=now()",[other,reviewer]);
 await assert.rejects(stage(),/identity review/);
 await db.query("update oq_inbox.identity_review set tenant=$1,approved_at=now()+interval '1 day'",[tenant]);
 await assert.rejects(stage(),/identity review/);
 await db.exec("update oq_inbox.identity_review set approved_at=now()");
 await assert.rejects(stage(source,{...payload,version:'different'}),/identity review/);
 await assert.rejects(stage(source,payload,2),/identity review/);
 assert.equal((await stage()).durable,true);
 assert.equal((await stage()).id,next);
 const copy=()=>db.query('select public.oq_review_course($1) r',[JSON.stringify({action:'copy',target:m.id,role:'centre_director',event:next,institution:'unipathway',revision:1,ordinal:1,confirmed:true})]);
 const held=async()=> (await rpc('list')).find(x=>x.id===next).identityHold;
 await db.exec("update oq_inbox.identity_review set withdrawn_at=now();set role authenticated");
 assert.equal(await held(),true);
 await assert.rejects(copy(),/identity review/);
 await db.exec('reset role');
 await db.query('update oq_inbox.identity_review set withdrawn_at=null, reviewer=$1',[actor]);
 await assert.rejects(copy(),/identity review/);
 await db.query('update oq_inbox.identity_review set reviewer=$1',[reviewer]);
 await db.exec(`create or replace function public.uni_course_studio(p_role text,p_action text,p_module uuid,p_title text,p_body text) returns jsonb language sql as $$
   insert into public.uni_course_drafts values(gen_random_uuid()) returning jsonb_build_object('id',id) $$;
   set role authenticated`);
 assert.equal(await held(),false);
 await assert.rejects(rpc('copy'),/identity review/);
 const first=(await copy()).rows[0].r;
 assert.equal((await copy()).rows[0].r.draft,first.draft);
 await db.exec('reset role');
 assert.equal((await db.query('select count(*) from uni_course_drafts')).rows[0].count,1);
 console.log('Synthetic reissue, withdrawal, reviewer separation and idempotent private copy passed');
}finally{await db.close()}
