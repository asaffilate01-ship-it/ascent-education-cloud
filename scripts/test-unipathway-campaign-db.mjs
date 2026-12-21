import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const pg=new PGlite();
const id=n=>'cc000000-0000-4000-8000-'+String(n).padStart(12,'0');
const A=id(1),B=id(2),M=id(3),D=id(4),X=id(5),S=id(6),campaign=id(7),inactive=id(8),I=id(9);
try{
 await pg.exec(`create role anon; create role authenticated;
 create schema auth; create schema unipathway_identity;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
 create function unipathway_identity.session_approved() returns boolean language sql stable as $$ select current_setting('test.approved',true)='true' $$;
 grant usage on schema auth,unipathway_identity to authenticated;
 create table public.tenants(id uuid primary key,status text not null);
 create table public.profiles(user_id uuid primary key,tenant_id uuid);
 create table public.user_roles(user_id uuid,tenant_id uuid,role text);
 alter table public.profiles enable row level security;
 alter table public.user_roles enable row level security;`);
 await pg.query("insert into tenants values($1,'active'),($2,'active'),($3,'inactive')",[A,B,inactive]);
 for(const [u,tenant,role] of [[M,A,'marketing_officer'],[D,A,'centre_director'],[X,B,'marketing_officer'],[S,A,'student'],[I,inactive,'marketing_officer']]){
  await pg.query('insert into profiles values($1,$2)',[u,tenant]);
  await pg.query('insert into user_roles values($1,$2,$3)',[u,tenant,role]);
 }
 const tracked=readFileSync('drizzle/migrations/0067_campaign_draft_review.sql','utf8');
 assert.equal(tracked.trim(),readFileSync('scripts/activation/unipathway-campaign-drafts-forward.sql','utf8').replace(/^begin;|^commit;/gm,'').replace(/\n\n(?=do \$guard\$)/,'\n').trim());
 await pg.exec(tracked);
 async function actor(u,sql,args=[],role='authenticated'){
  await pg.query("select set_config('test.uid',$1,false)",[u||'']);
  await pg.exec('set role '+role);
  try{return await pg.query(sql,args)}finally{await pg.exec('reset role')}
 }
 await pg.query("select set_config('test.approved','true',false)");
 const draftSql="insert into uni_campaign_drafts(tenant_id,campaign_id,revision,name,subject,body,audience,consent_ref) values($1,$2,$3,'Open day','Explore courses','Draft content',$4,'consent-ref') returning id,created_by";
 const draft=(u,tenant=A,rev=1,aud='prospective_opt_in')=>actor(u,draftSql,[tenant,campaign,rev,aud]);
 const reviewSql="insert into uni_campaign_reviews(tenant_id,campaign_id,draft_id,decision,review_ref) values($1,$2,$3,'accepted_for_planning','review-ref') returning id,reviewed_by";
 const review=(u,d,tenant=A)=>actor(u,reviewSql,[tenant,campaign,d]);
 await assert.rejects(()=>draft(D));await assert.rejects(()=>draft(S));await assert.rejects(()=>draft(X));
 await assert.rejects(()=>draft(I,inactive));await assert.rejects(()=>draft(M,A,1,'all_students'));await assert.rejects(()=>draft(M,A,2));
 const first=(await draft(M)).rows[0];assert.equal(first.created_by,M);
 await assert.rejects(()=>draft(M));await assert.rejects(()=>review(M,first.id));
 assert.equal((await actor(X,'select count(*)::int n from uni_campaign_drafts')).rows[0].n,0);
 await assert.rejects(()=>actor(null,'select * from uni_campaign_drafts',[],'anon'));
 const r=(await review(D,first.id)).rows[0];assert.equal(r.reviewed_by,D);
 await assert.rejects(()=>review(D,first.id));
 const second=(await draft(M,A,2)).rows[0];
 await draft(M,A,3);
 await assert.rejects(()=>review(D,second.id));
 const latest=(await actor(M,'select id from uni_campaign_drafts where revision=3')).rows[0].id;
 await pg.query("insert into user_roles values($1,$2,'centre_director')",[M,A]);
 await assert.rejects(()=>review(M,latest));
 assert.ok((await review(D,latest)).rows[0].id);
 await assert.rejects(()=>actor(D,'update uni_campaign_reviews set decision=\'changes_requested\''));
 await assert.rejects(()=>actor(M,'delete from uni_campaign_drafts'));
 await assert.rejects(()=>actor(M,'insert into uni_campaign_drafts(created_by) values($1)',[D]));
 await pg.query("select set_config('test.approved','false',false)");
 assert.equal((await actor(M,'select count(*)::int n from uni_campaign_drafts')).rows[0].n,0);
 await assert.rejects(()=>draft(M,A,4));
 await pg.query("select set_config('test.approved','true',false)");
 await pg.query('delete from user_roles where user_id=$1',[M]);
 assert.equal((await actor(M,'select count(*)::int n from uni_campaign_drafts')).rows[0].n,0);
 console.log('Campaign draft revisions, independent approval, MFA, immutable ACL and centre isolation passed.');
}finally{await pg.close()}
