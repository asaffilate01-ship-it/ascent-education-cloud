import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const [centre,otherCentre,m1,m2,m3,author,peer,director,otherDirector,tutor,student,programme,unassigned,owner]=Array.from({length:14},(_,i)=>id(i+1));
let checks=0;
const pass=(v,e)=>{assert.deepEqual(v,e);checks++;};
const deny=async f=>{await assert.rejects(f);checks++;};
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
async function actor(u,role,action,module=null,params={},approved=true,dbRole='authenticated'){
 await db.exec('RESET ROLE');
 await db.query("select set_config('test.uid',$1,false),set_config('test.approved',$2,false)",[u,approved?'yes':'no']);
 await db.exec('SET ROLE '+dbRole);
 try{
  return (await db.query('select public.uni_course_studio($1,$2,$3,$4,$5,$6,$7,$8,$9) result',[role,action,module,params.member??null,params.id??null,params.revision??null,params.title??null,params.body??null,params.note??null])).rows[0].result;
 }finally{await db.exec('RESET ROLE');}
}
try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema unipathway_identity;create schema unipathway_acl;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function unipathway_identity.session_approved() returns boolean language sql stable as $$select current_setting('test.approved',true)='yes'$$;
 create table public.profiles(user_id uuid primary key,tenant_id uuid,full_name text);
 create table public.user_roles(user_id uuid,tenant_id uuid,role text);
 create table public.modules(id uuid primary key,tenant_id uuid,title text,code text,lecturer_id uuid);
 create function public.can_manage_unipathway_module(m uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.modules x join public.user_roles r on r.user_id=auth.uid() where x.id=m and ((r.role='superadmin' and r.tenant_id is null) or (r.tenant_id=x.tenant_id and (r.role='centre_director' or (r.role='programme_leader' and x.id='${m1}')))))$$;
 create function unipathway_acl.module_access(m uuid,t uuid,w boolean) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.modules x join public.user_roles r on r.user_id=auth.uid() and r.tenant_id=t where x.id=m and x.tenant_id=t and x.lecturer_id=r.user_id and r.role='lecturer')$$;
 insert into modules values('${m1}','${centre}','Module A','A','${tutor}'),('${m2}','${centre}','Module B','B','${unassigned}'),('${m3}','${otherCentre}','Module C','C',null);
 `);
 for(const [u,c,role] of [[author,centre,'lecturer'],[peer,centre,'iqa_officer'],[director,centre,'centre_director'],[otherDirector,otherCentre,'centre_director'],[tutor,centre,'lecturer'],[student,centre,'student'],[programme,centre,'programme_leader'],[unassigned,centre,'lecturer'],[owner,null,'superadmin']]){
  await db.query('insert into profiles values($1,$2,$3)',[u,c,'Synthetic '+role]);
  await db.query('insert into user_roles values($1,$2,$3)',[u,c,role]);
 }
 await db.exec(read('drizzle/migrations/0064_uni_course_studio.sql'));
 const a=(op,p={},m=m1)=>actor(author,'lecturer',op,m,p);
 const d=(op,p={},m=m1)=>actor(director,'centre_director',op,m,p);
 const t=(op,p={},m=m1)=>actor(tutor,'lecturer',op,m,p);
 const w={title:'Lesson title',body:'Original teaching instructions and worked example.'};
 await deny(()=>actor(author,'lecturer','modules',null,{},true,'anon'));
 await deny(()=>actor(author,'lecturer','modules',null,{},false));
 await deny(()=>actor(author,'centre_director','modules'));
 await deny(()=>actor(student,'student','modules'));
 pass((await a('modules')).modules,[]);
 await deny(()=>a('save',w));
 await deny(()=>d('grant',{member:student}));
 await deny(()=>d('grant',{member:otherDirector}));
 await deny(()=>actor(programme,'programme_leader','grant',m1,{member:author}));
 await d('grant',{member:author});
 await d('grant',{member:peer});
 pass((await a('modules')).modules.map(x=>x.id),[m1]);
 await deny(()=>a('view',{},m2));await deny(()=>a('view',{},m3));
 const item=(await a('save',w)).id;
 pass((await a('read',{id:item})).revision,1);
 pass((await d('view')).items,[]);
 await deny(()=>d('read',{id:item}));
 await deny(()=>actor(peer,'iqa_officer','read',m1,{id:item}));
 await deny(()=>a('approve',{id:item,revision:1,note:'No self approval'}));
 await db.exec('SET ROLE authenticated');
 await deny(()=>db.exec('select * from public.uni_course_drafts'));
 await deny(()=>db.exec('select * from public.uni_course_creators'));
 await db.exec('RESET ROLE');
 // Review candidate is deliberately separate from the tracked migrations.
 await db.exec('begin;'+read('scripts/activation/unipathway-course-studio-forward-candidate.sql')+';commit;');
 pass((await a('read',{id:item})).history[0].baseline,true);
 pass((await t('handover_list')).items,[]);
 await deny(()=>t('handover_read',{id:item,revision:1}));
 await deny(()=>a('submit',{...w,id:item,revision:1,body:'Unpersisted replacement'}));
 await a('submit',{...w,id:item,revision:1});
 pass((await d('read',{id:item})).stage,'Review');
 await deny(()=>a('save',{...w,id:item,revision:2}));
 await deny(()=>a('approve',{id:item,revision:2,note:'Self approval'}));
 await deny(()=>d('approve',{id:item,revision:1,note:'Stale'}));
 await deny(()=>d('return',{id:item,revision:2,note:'  '}));
 await deny(()=>actor(otherDirector,'centre_director','approve',m1,{id:item,revision:2,note:'Cross centre'}));
 await d('return',{id:item,revision:2,note:'Add a practice example'});
 const returned=await a('read',{id:item});
 pass(returned.stage,'Changes');pass(returned.feedback,'Add a practice example');pass(returned.revision,3);
 const revised={...w,body:'Updated teaching content with independent practice.'};
 await a('save',{...revised,id:item,revision:3});
 await a('submit',{...revised,id:item,revision:4});
 await actor(programme,'programme_leader','approve',m1,{id:item,revision:5,note:'Practice and objectives reviewed'});
 const approved=await a('read',{id:item});
 pass(approved.stage,'Approved');pass(approved.revision,6);
 pass(approved.history.map(x=>x.revision),[6,5,4,3,2,1]);
 pass(approved.history.find(x=>x.revision===3).feedback,'Add a practice example');
 pass(approved.history.find(x=>x.revision===6).feedback,'Practice and objectives reviewed');
 await deny(()=>a('save',{...revised,id:item,revision:6}));
 await deny(()=>d('return',{id:item,revision:6,note:'Already approved'}));
 await deny(()=>t('read',{id:item}));
 pass((await t('handover_list')).items.map(x=>x.id),[item]);
 const handover=await t('handover_read',{id:item,revision:6});
 pass(handover.body,revised.body);pass(handover.module_id,m1);pass(handover.stage,'Approved');
 await deny(()=>t('handover_read',{id:item,revision:5}));
 await deny(()=>t('handover_read',{id:item,revision:6},m2));
 await deny(()=>actor(author,'lecturer','handover_read',m1,{id:item,revision:6}));
 await deny(()=>actor(unassigned,'lecturer','handover_read',m1,{id:item,revision:6}));
 await deny(()=>actor(tutor,'lecturer','handover_read',m1,{id:item,revision:6},false));
 await deny(()=>actor(student,'student','handover_read',m1,{id:item,revision:6}));
 await deny(()=>actor(otherDirector,'centre_director','handover_read',m1,{id:item,revision:6}));
 await db.exec('SET ROLE authenticated');
 await deny(()=>db.exec('select * from unipathway_course_studio.revisions'));
 await deny(()=>db.exec('delete from unipathway_course_studio.revisions'));
 await db.exec('RESET ROLE');
 await d('revoke',{member:author});
 await deny(()=>a('read',{id:item}));
 await db.query('update modules set lecturer_id=$1 where id=$2',[unassigned,m1]);
 await deny(()=>t('handover_read',{id:item,revision:6}));
 pass((await actor(unassigned,'lecturer','handover_read',m1,{id:item,revision:6})).body,revised.body);
 pass((await db.query('select count(*)::int n from unipathway_course_studio.revisions where draft_id=$1',[item])).rows[0].n,6);
 console.log('Course studio: '+checks+' synthetic assertions passed. Session and module ACL helpers are fixtures; hosted verification is separate.');
}finally{await db.close();}
