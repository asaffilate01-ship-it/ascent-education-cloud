import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const centre=id(1),foreign=id(2),finance=id(3),director=id(4),student=id(5),outsider=id(6),invoice=id(7),otherInvoice=id(8),attempt=id(9);
const sql=readFileSync('scripts/activation/unipathway-payment-recovery-forward.sql','utf8');
try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;grant usage on schema public,auth to authenticated,anon,service_role;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;create function public.unipathway_institutional_access() returns boolean language sql stable as $$select current_setting('test.approved',true)='true'$$;create table public.tenants(id uuid primary key,slug text,status text);create table public.profiles(user_id uuid,tenant_id uuid);create table public.user_roles(user_id uuid,tenant_id uuid,role text);create table public.invoices(id uuid primary key,tenant_id uuid,student_id uuid);create table public.unipathway_payment_attempts(id uuid primary key,invoice_id uuid,tenant_id uuid,student_id uuid,provider text,mode text,status text,amount_minor bigint,currency text,created_at timestamptz,provider_expires_at timestamptz,provider_reference text);alter table public.unipathway_payment_attempts enable row level security;revoke all on public.unipathway_payment_attempts from public,anon,authenticated,service_role;alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;");
 await assert.rejects(()=>db.exec(sql),/must be verified first/);
 await db.exec('create table public.unipathway_stripe_receipts(id uuid primary key)');
 await db.exec(sql);
 await db.query("insert into public.tenants values($1,'unipathway','active'),($2,'other','active')",[centre,foreign]);
 await db.query("insert into public.profiles values($1,$2),($3,$2),($4,$2),($5,$6)",[finance,centre,director,student,outsider,foreign]);
 await db.query("insert into public.user_roles values($1,$2,'finance_officer'),($3,$2,'centre_director'),($4,$2,'student'),($5,$6,'finance_officer')",[finance,centre,director,student,outsider,foreign]);
 await db.query("insert into public.invoices values($1,$2,$3),($4,$5,$3)",[invoice,centre,student,otherInvoice,foreign]);
 await db.query("insert into public.unipathway_payment_attempts values($1,$2,$3,$4,'stripe','test','reserved',125025,'PKR',now()-interval '11 minutes',null,'SYNTHETIC PRIVATE REFERENCE'),($5,$6,$7,$4,'adyen','live','checkout_created',100,'PKR',now(),now()+interval '1 hour','PRIVATE FOREIGN REFERENCE')",[attempt,invoice,centre,student,id(10),otherInvoice,foreign]);
 async function as(role,actor,approved,fn){await db.query("select set_config('test.uid',$1,false),set_config('test.approved',$2,false)",[actor||'',approved?'true':'false']);await db.exec('set role '+role);try{return await fn()}finally{await db.exec('reset role')}}
 const get=(actor=finance,role='finance_officer',tenant=centre,approved=true)=>as('authenticated',actor,approved,async()=>(await db.query('select public.get_uni_payment_recovery($1,$2) as r',[tenant,role])).rows[0].r);
 const result=await get();assert.equal(result.items.length,1);assert.equal(result.items[0].id,attempt);assert.equal(result.items[0].amount_minor,'125025');assert.equal(result.actor,finance);
 assert.ok(!JSON.stringify(result).includes('PRIVATE'));assert.ok(!JSON.stringify(result).includes(student));assert.ok(!JSON.stringify(result).includes(otherInvoice));
 assert.equal((await get(director,'centre_director')).items.length,1);
 await assert.rejects(()=>get(student,'student'));await assert.rejects(()=>get(outsider,'finance_officer',centre));await assert.rejects(()=>get(finance,'finance_officer',centre,false));
 await as('anon','',false,()=>assert.rejects(()=>db.query('select public.get_uni_payment_recovery($1,$2)',[centre,'finance_officer'])));
 await as('authenticated',finance,true,()=>assert.rejects(()=>db.query('select * from public.unipathway_payment_attempts')));
 await db.query("update public.invoices set tenant_id=$1 where id=$2",[foreign,invoice]);await assert.rejects(()=>get(),/scope requires reconciliation/);
 await db.query("update public.invoices set tenant_id=$1 where id=$2",[centre,invoice]);await db.query("update public.tenants set status='suspended' where id=$1",[centre]);await assert.rejects(()=>get());
 await db.query("update public.tenants set status='active' where id=$1",[centre]);await db.query("update public.unipathway_payment_attempts set status='settled' where id=$1",[attempt]);assert.deepEqual((await get()).items,[]);
 console.log('Payment recovery projection: prerequisite, role, MFA, tenant, private-field and closed-record checks passed');
}finally{await db.close();}
