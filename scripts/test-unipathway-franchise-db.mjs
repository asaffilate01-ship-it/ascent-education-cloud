import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const HQ='11111111-1111-4111-8111-111111111111', DA='22222222-2222-4222-8222-222222222222', DB='33333333-3333-4333-8333-333333333333', ST='44444444-4444-4444-8444-444444444444', INVALID='55555555-5555-4555-8555-555555555555', MISMATCH='66666666-6666-4666-8666-666666666666';
try {
  await db.exec(`create role authenticated; create role anon; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
    create type public.app_role as enum ('superadmin','centre_director','student');
    create table public.tenants(id uuid primary key);
    create table public.profiles(user_id uuid primary key,tenant_id uuid references tenants(id));
    create table public.user_roles(user_id uuid not null,tenant_id uuid references tenants(id),role app_role not null);
    grant usage on schema auth,public to authenticated,anon;
    grant select on profiles,user_roles to authenticated;
    alter table profiles enable row level security;
    alter table user_roles enable row level security;
    create policy own_profile on profiles for select to authenticated using(user_id=auth.uid());
    create policy own_roles on user_roles for select to authenticated using(user_id=auth.uid());`);
  await db.query('insert into tenants values ($1),($2)',[A,B]);
  for(const [id,profileTenant,roleTenant,role] of [[HQ,null,null,'superadmin'],[DA,A,A,'centre_director'],[DB,B,B,'centre_director'],[ST,A,A,'student'],[INVALID,A,A,'superadmin'],[MISMATCH,B,A,'centre_director']]){
    await db.query('insert into profiles values($1,$2)',[id,profileTenant]);
    await db.query('insert into user_roles values($1,$2,$3)',[id,roleTenant,role]);
  }
  await db.exec(readFileSync('supabase/franchise/foundation.sql','utf8'));
  async function actor(id,sql,args=[],role='authenticated'){
    await db.query("select set_config('test.uid',$1,false)",[id||'']);
    await db.exec('set role '+role);
    try{return await db.query(sql,args)}finally{await db.exec('reset role')}
  }
  const draft=(tenant,revision=1,status='draft',refunds=0)=>actor(HQ,`insert into uni_franchise_plans(tenant_id,revision,city,jurisdiction,package,operator_name,property_model,rent_minor,deposit_minor,setup_minor,centre_gross_minor,consultancy_minor,refunds_minor,taxes_minor,pass_through_minor,online_referrals_minor,staff_minor,lecturer_minor,hr_minor,other_minor,review_status)
    values($1,$2,'Mirpur','AJK','standard','Example operator','hq_head_lease',21000000,0,0,120000000,0,$3,0,0,0,25000000,0,0,0,$4) returning tenant_id,revision,created_by`,[tenant,revision,refunds,status]);
  // Prove the candidate does not need browser read privileges on identity tables.
  await db.exec('revoke select on public.profiles,public.user_roles from authenticated');
  await assert.rejects(()=>actor(DA,'select * from public.user_roles'));
  await assert.rejects(()=>actor(null,'select unipathway_franchise_private.is_hq()',[],'anon'));
  assert.equal((await actor(HQ,'select unipathway_franchise_private.is_hq() value')).rows[0].value,true);
  assert.equal((await actor(INVALID,'select unipathway_franchise_private.is_hq() value')).rows[0].value,false);
  assert.equal((await actor(DA,'select unipathway_franchise_private.is_centre_director($1) value',[A])).rows[0].value,true);
  assert.equal((await actor(DA,'select unipathway_franchise_private.is_centre_director($1) value',[B])).rows[0].value,false);
  assert.equal((await actor(MISMATCH,'select unipathway_franchise_private.is_centre_director($1) value',[A])).rows[0].value,false);
  assert.equal((await draft(A)).rows[0].created_by,HQ);
  await draft(B); await draft(A,2);
  assert.equal((await actor(HQ,'select count(*)::int as n from uni_franchise_plans')).rows[0].n,3);
  assert.equal((await actor(DA,'select count(*)::int as n from uni_franchise_plans')).rows[0].n,2);
  assert.equal((await actor(DB,'select count(*)::int as n from uni_franchise_plans')).rows[0].n,1);
  for(const id of [ST,INVALID,MISMATCH])assert.equal((await actor(id,'select count(*)::int as n from uni_franchise_plans')).rows[0].n,0);
  await assert.rejects(()=>actor(null,'select * from uni_franchise_plans',[],'anon'));
  await assert.rejects(()=>actor(DA,`insert into uni_franchise_plans(tenant_id,revision,city,jurisdiction,package,operator_name,property_model,rent_minor,deposit_minor,setup_minor,centre_gross_minor,consultancy_minor,refunds_minor,taxes_minor,pass_through_minor,online_referrals_minor,staff_minor,lecturer_minor,hr_minor,other_minor) values($1,3,'x','AJK','standard','x','hq_head_lease',0,0,0,0,0,0,0,0,0,0,0,0,0)`,[A]));
  await assert.rejects(()=>actor(HQ,'update uni_franchise_plans set city=\'changed\' where tenant_id=$1',[A]));
  await assert.rejects(()=>actor(HQ,'delete from uni_franchise_plans where tenant_id=$1',[A]));
  await assert.rejects(()=>draft(A,2));
  await assert.rejects(()=>draft(A,3,'ready_for_review'));
  await assert.rejects(()=>draft(A,3,'active'));
  await assert.rejects(()=>draft(A,3,'draft',120000001));
  await assert.rejects(()=>actor(HQ,'insert into uni_franchise_plans (created_by) values ($1)',[DA]));
  await assert.rejects(()=>actor(HQ,'insert into uni_franchise_plans (created_at) values (now())'));
  const invalidDates=`insert into uni_franchise_plans(tenant_id,revision,city,jurisdiction,package,operator_name,property_model,head_start,head_end,sub_start,sub_end,rent_minor,deposit_minor,setup_minor,centre_gross_minor,consultancy_minor,refunds_minor,taxes_minor,pass_through_minor,online_referrals_minor,staff_minor,lecturer_minor,hr_minor,other_minor) values($1,3,'x','AJK','standard','x','hq_head_lease','2027-01-01','2030-01-01','2027-02-01','2031-01-01',0,0,0,0,0,0,0,0,0,0,0,0,0)`;
  await assert.rejects(()=>actor(HQ,invalidDates,[A]));
  const planA=(await actor(HQ,'select id from uni_franchise_plans where tenant_id=$1 and revision=2',[A])).rows[0].id;
  const oldA=(await actor(HQ,'select id from uni_franchise_plans where tenant_id=$1 and revision=1',[A])).rows[0].id;
  const planB=(await actor(HQ,'select id from uni_franchise_plans where tenant_id=$1',[B])).rows[0].id;
  const evidenceSql="insert into uni_franchise_evidence(tenant_id,plan_id,check_key,evidence_ref,valid_until) values($1,$2,$3,$4,current_date+30) returning id";
  const reviewSql="insert into uni_franchise_reviews(tenant_id,plan_id,submission_id,decision,review_ref) values($1,$2,$3,'accepted_for_planning','review-1') returning id";
  const e=(await actor(DA,evidenceSql,[A,planA,'operator_kyc','evidence-1'])).rows[0].id;
  assert.equal((await actor(DB,'select count(*)::int as n from uni_franchise_evidence')).rows[0].n,0);
  assert.equal((await actor(ST,'select count(*)::int as n from uni_franchise_evidence')).rows[0].n,0);
  await assert.rejects(()=>actor(DB,evidenceSql,[A,planA,'operator_kyc','other']));
  await assert.rejects(()=>actor(DA,evidenceSql,[A,planB,'operator_kyc','mismatch']));
  await assert.rejects(()=>actor(DA,evidenceSql,[A,oldA,'operator_kyc','old']));
  await assert.rejects(()=>actor(DA,evidenceSql,[A,planA,'operator_kyc','evidence-1']));
  await assert.rejects(()=>actor(DA,evidenceSql,[A,planA,'invalid','ref']));
  await assert.rejects(()=>actor(DA,evidenceSql.replace('current_date+30','current_date-1'),[A,planA,'funding','expired']));
  await assert.rejects(()=>actor(DA,reviewSql,[A,planA,e]));
  await assert.rejects(()=>actor(HQ,reviewSql,[B,planB,e]));
  const own=(await actor(HQ,evidenceSql,[A,planA,'funding','hq-evidence'])).rows[0].id;
  await assert.rejects(()=>actor(HQ,reviewSql,[A,planA,own]));
  assert.ok((await actor(HQ,reviewSql,[A,planA,e])).rows[0].id);
  assert.equal((await actor(DA,'select count(*)::int as n from uni_franchise_reviews')).rows[0].n,1);
  assert.equal((await actor(DB,'select count(*)::int as n from uni_franchise_reviews')).rows[0].n,0);
  await assert.rejects(()=>actor(HQ,reviewSql,[A,planA,e]));
  const previous=(await actor(DA,evidenceSql,[A,planA,'agreement','agreement-v1'])).rows[0].id;
  // Distinct submission transactions; force an unambiguous historical timestamp
  // in this disposable fixture without granting browser UPDATE.
  await db.query("update uni_franchise_evidence set created_at=now()-interval '1 day' where id=$1",[previous]);
  const replacement=(await actor(DA,evidenceSql,[A,planA,'agreement','agreement-v2'])).rows[0].id;
  await assert.rejects(()=>actor(HQ,reviewSql,[A,planA,previous]));
  assert.ok((await actor(HQ,reviewSql,[A,planA,replacement])).rows[0].id);

  await assert.rejects(()=>actor(DA,'delete from uni_franchise_evidence where id=$1',[e]));
  await assert.rejects(()=>actor(HQ,"update uni_franchise_reviews set decision='changes_requested'"));
  const returnSql="insert into uni_franchise_monthly_returns(tenant_id,plan_id,month_start,revision,evidence_ref,classroom_minor,hybrid_minor,consultancy_minor,physical_refunds_minor,physical_excluded_minor,online_minor,online_refunds_minor,online_excluded_minor,rent_minor,staff_minor,lecturer_minor,hr_minor,utilities_minor,other_minor) values($1,$2,(date_trunc('month',current_date)-interval '1 month')::date,$3,'return-ref',100000,20000,10000,10000,5000,10000,1000,0,21000,25000,9000,1000,1000,4000) returning id,royalty_minor,agent_minor,physical_eligible_minor";
  const m=(await actor(DA,returnSql,[A,planA,1])).rows[0];
  assert.equal(Number(m.royalty_minor),23000);assert.equal(Number(m.agent_minor),450);assert.equal(Number(m.physical_eligible_minor),115000);
  assert.equal((await actor(DB,'select count(*)::int n from uni_franchise_monthly_returns')).rows[0].n,0);
  await assert.rejects(()=>actor(DB,returnSql,[A,planA,2]));
  await assert.rejects(()=>actor(DA,returnSql,[A,planB,2]));
  await assert.rejects(()=>actor(DA,returnSql,[A,planA,1]));
  await assert.rejects(()=>actor(DA,returnSql,[A,planA,3]));
  await assert.rejects(()=>actor(DA,returnSql.replace("interval '1 month'","interval '0 months'"),[A,planA,1]));
  await assert.rejects(()=>actor(DA,returnSql.replace('10000,1000,0,21000','10000,10001,0,21000'),[A,planA,2]));
  const reviewReturn="insert into uni_franchise_return_reviews(tenant_id,plan_id,return_id,decision,review_ref) values($1,$2,$3,'accepted_for_review','review-ref') returning id";
  await assert.rejects(()=>actor(DA,reviewReturn,[A,planA,m.id]));
  assert.ok((await actor(HQ,reviewReturn,[A,planA,m.id])).rows[0].id);
  const m2=(await actor(HQ,returnSql,[A,planA,2])).rows[0];
  await assert.rejects(()=>actor(HQ,reviewReturn,[A,planA,m2.id]));
  await assert.rejects(()=>actor(HQ,reviewReturn,[A,planA,m.id]));
  await assert.rejects(()=>actor(DA,'update uni_franchise_monthly_returns set royalty_minor=0'));
  await assert.rejects(()=>actor(HQ,'delete from uni_franchise_return_reviews'));
  const recordSql="insert into uni_franchise_commercial_records(tenant_id,plan_id,record_kind,record_ref,version,starts_on,ends_on,amount_minor,basis) values($1,$2,'lecturer_service','rate-ref',1,current_date,current_date+30,1000,'per_student') returning id";
  assert.ok((await actor(DA,recordSql,[A,planA])).rows[0].id);
  assert.equal((await actor(DB,'select count(*)::int n from uni_franchise_commercial_records')).rows[0].n,0);
  await assert.rejects(()=>actor(DA,recordSql,[A,planA]));
  await assert.rejects(()=>actor(DB,recordSql,[A,planA]));
  await assert.rejects(()=>actor(DA,recordSql.replace('current_date+30','current_date-1'),[A,planA]));
  await assert.rejects(()=>actor(DA,'delete from uni_franchise_commercial_records'));
  await draft(A,3);
  await assert.rejects(()=>actor(DA,evidenceSql,[A,planA,'renewal','stale']));
  console.log('Franchise planning isolation, evidence, financial and append-only checks passed.');
}finally{await db.close()}
