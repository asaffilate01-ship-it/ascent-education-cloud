// Offline PostgreSQL rehearsal; never connects to the hosted database.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const a=id(1),b=id(2),student=id(3),studentB=id(4),manager=id(5),other=id(6),managerB=id(7),finance=id(8),financeB=id(9),mgrUser=id(10);
const lit=x=>`'${x}'`;
const q=sql=>db.query(sql);
try{
 await db.exec(`
 CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
 CREATE TYPE public.app_role AS ENUM('student','finance_officer','centre_director','superadmin');
 CREATE TABLE public.tenants(id uuid PRIMARY KEY);
 CREATE TABLE public.profiles(user_id uuid PRIMARY KEY,tenant_id uuid);
 CREATE TABLE public.user_roles(user_id uuid,tenant_id uuid,role public.app_role);
 CREATE FUNCTION public.same_tenant(t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid() AND p.tenant_id=t) $$;
 CREATE FUNCTION public.has_role(u uuid,r public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles x JOIN public.profiles p ON p.user_id=x.user_id WHERE x.user_id=u AND x.role=r AND (x.tenant_id IS NULL OR x.tenant_id=p.tenant_id)) $$;
 GRANT SELECT ON public.profiles,public.tenants,public.user_roles TO service_role;
 INSERT INTO public.tenants VALUES('${a}'),('${b}');
 INSERT INTO public.profiles VALUES('${student}','${a}'),('${studentB}','${b}'),('${finance}','${a}'),('${financeB}','${b}'),('${mgrUser}','${a}');
 INSERT INTO public.user_roles VALUES('${finance}','${a}','finance_officer'),('${financeB}','${b}','finance_officer');
 `);
 await db.exec(readFileSync('scripts/activation/unipathway-jhelum-fee-referrals-forward.sql','utf8'));
 async function as(role,user,statement){
  await db.exec('RESET ROLE');
  await q(`SELECT set_config('test.uid','${user||''}',false)`);
  await db.exec(`SET ROLE ${role}`);
  try{return await q(statement);}finally{await db.exec('RESET ROLE');}
 }
 const count=async(role,user,table)=>Number((await as(role,user,`SELECT count(*) AS n FROM public.${table}`)).rows[0].n);
 const accrual=async event=>Number((await as('service_role','',`SELECT public.accrue_centre_fee_commission('${event}') AS n`)).rows[0].n);
 async function event(n,tenant,learner,gross,original=null){
  const e=id(n);
  await as('service_role','',`INSERT INTO public.centre_fee_settlements(id,tenant_id,student_user_id,payment_system,source_payment_id,kind,original_event_id,eligible_gross_pkr,verified_at,verification_ref) VALUES('${e}','${tenant}','${learner}','synthetic','receipt-${n}','${original?'refund':'settlement'}',${original?lit(original):'NULL'},${gross},now(),'synthetic evidence')`);
  return e;
 }
 await db.exec(`INSERT INTO public.centre_fee_referrers(id,tenant_id,user_id,display_name,designation,direct_bps,centre_bps,contract_ref) VALUES
 ('${manager}','${a}','${mgrUser}','Synthetic manager','centre_representative',2500,1000,'synthetic'),
 ('${other}','${a}',NULL,'Synthetic referrer','referrer',500,0,'synthetic'),
 ('${managerB}','${b}',NULL,'Synthetic zero-rate manager','centre_representative',0,0,'synthetic');
 INSERT INTO public.centre_fee_attributions(tenant_id,student_user_id,referrer_id,evidence_ref,approved_by) VALUES('${a}','${student}','${manager}','synthetic','${finance}');`);
 const settlement=await event(20,a,student,0.03);
 assert.equal(await accrual(settlement),1);
 assert.equal(await accrual(settlement),0);
 await db.exec(`UPDATE public.centre_fee_referrers SET direct_bps=5000 WHERE id='${manager}'`);
 assert.equal(await accrual(settlement),0);
 const first=await event(21,a,student,0.01,settlement),second=await event(22,a,student,0.01,settlement),third=await event(23,a,student,0.01,settlement);
 assert.equal(await accrual(first),0);
 assert.equal(await accrual(second),1);
 assert.equal(await accrual(third),0);
 assert.equal(await accrual(second),0);
 const balance=(await q(`SELECT sum(signed_pkr) AS balance FROM public.centre_fee_commission_lines WHERE tenant_id='${a}'`)).rows[0].balance;
 assert.equal(Number(balance),0);
 await assert.rejects(()=>event(24,a,student,0.01,settlement),/Refund exceeds original settlement/);
 await assert.rejects(()=>event(25,b,studentB,0.01,settlement),/Refund must match/);
 const zero=await event(26,b,studentB,20);
 assert.equal(await accrual(zero),0);
 await db.exec(`UPDATE public.centre_fee_referrers SET centre_bps=900 WHERE id='${managerB}'`);
 assert.equal(await accrual(zero),0);
 const zeroRefund=await event(27,b,studentB,20,zero);
 assert.equal(await accrual(zeroRefund),0);
 assert.equal(await count('authenticated',finance,'centre_fee_settlements'),4);
 assert.equal(await count('authenticated',financeB,'centre_fee_settlements'),2);
 assert.equal(await count('authenticated',student,'centre_fee_settlements'),0);
 assert.equal(await count('authenticated',mgrUser,'centre_fee_commission_lines'),0);
 await assert.rejects(()=>as('authenticated',student,`SELECT public.accrue_centre_fee_commission('${settlement}')`),/permission denied/);
 await assert.rejects(()=>as('authenticated',finance,'SELECT * FROM public.centre_fee_accrual_receipts'),/permission denied/);
 await assert.rejects(()=>as('anon','','SELECT * FROM public.centre_fee_settlements'),/permission denied/);
 await assert.rejects(()=>as('service_role','',`UPDATE public.centre_fee_settlements SET eligible_gross_pkr=1 WHERE id='${settlement}'`),/Settlements are immutable/);
 await assert.rejects(()=>as('service_role','',`INSERT INTO public.centre_fee_attributions(tenant_id,student_user_id,referrer_id,evidence_ref,approved_by) VALUES('${b}','${studentB}','${managerB}','synthetic','${financeB}')`),/No referral can be added after settlement/);
 console.log('Jhelum fee commission synthetic database rehearsal passed');
}finally{await db.close();}
