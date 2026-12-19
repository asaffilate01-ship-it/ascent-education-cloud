import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const db=new PGlite();
const [centre,agent,admin,other]=Array.from({length:4},()=>crypto.randomUUID());
try {
 await db.exec(`
 create schema uni_agent_network;
 create role anon;create role authenticated; create role service_role;
 create table public.tenants(id uuid,slug text,status text);
 insert into public.tenants values ('${centre}','unipathway','active');
 create table public.applications(id uuid default gen_random_uuid(),tenant_id uuid,agent_id uuid,student_name text,email text,phone text,programme_name text,source text,notes text,stage text);
 create table uni_agent_network.gates(tenant_id uuid,enabled boolean);
 create table uni_agent_network.entries(id uuid,tenant_id uuid,agent_id uuid);
 create table uni_agent_network.requests(tenant_id uuid,actor_id uuid,request_id uuid,action text,payload jsonb,result_id uuid);
 create table uni_agent_network.referrals(id uuid default gen_random_uuid(),tenant_id uuid,agent_id uuid,partner_id uuid,student_name text,contact_email text,contact_phone text,programme text,contact_kind text,consent_reference text,consent_at timestamptz default now(),created_at timestamptz default now(),reviewed_by uuid,reviewed_at timestamptz,review_note text,state text default 'submitted',application_id uuid);
 create function uni_agent_network.actor(t uuid,r text) returns uuid language plpgsql as $$
 begin
 if t<>'${centre}' or r<>current_setting('fixture.role') then raise exception 'denied'; end if;
 return current_setting('fixture.actor')::uuid;
 end $$;`);
 await db.exec(readFileSync('scripts/activation/unipathway-referrals-only.sql','utf8'));
 const as=(id,role)=>db.exec(`set fixture.actor='${id}';set fixture.role='${role}'`);
 const read=async(sql,params)=>(await db.query(sql,params)).rows[0].r;
 const overview=(role,c=centre)=>read('select get_uni_agent_network($1,$2) r',[c,role]);
 const request=(role,action,payload,nonce=crypto.randomUUID())=>read('select manage_uni_agent_network($1,$2,$3,$4,$5) r',[centre,role,nonce,action,payload]);
 const contact={name:'Example Student',email:'test@example.invalid',phone:'',programme:'English',contact_kind:'adult_student',consent_reference:'Consent 001',consent:true};
 await as(agent,'agent');
 assert.equal((await overview('agent')).referralsOnly,true);
 await assert.rejects(()=>overview('agent',other));
 for(const a of ['expense','recommend','partner','accept'])await assert.rejects(()=>request('agent',a,{}),/Network not enabled/);
 await assert.rejects(()=>request('agent','refer',{...contact,consent:false}));
 const nonce=crypto.randomUUID();
 const {id}=await request('agent','refer',contact,nonce);
 assert.equal((await request('agent','refer',contact,nonce)).id,id);
 await assert.rejects(()=>request('agent','refer',contact));
 await as(other,'agent');
 assert.equal((await overview('agent')).referrals.length,0);
 await as(admin,'admissions_admin');
 assert.equal((await overview('admissions_admin')).referrals.length,1);
 const detail=await read('select get_uni_agent_referral_review($1,$2,$3) r',[centre,'admissions_admin',id]);
 assert.equal(detail.contact_kind,'adult_student');
 const decision={id,note:'Confirmed by reviewer'};
 await assert.rejects(()=>request('admissions_admin','accept',decision));
 await request('admissions_admin','accept',{...decision,reviewed_consent:true});
 assert.equal((await overview('admissions_admin')).referrals[0].state,'accepted');
 assert.equal((await db.query('select * from public.applications')).rows.length,1);
 await as(agent,'agent');
 const next=await request('agent','refer',{...contact,email:'other@example.invalid'});
 await as(admin,'centre_director');
 await request('centre_director','decline',{...decision,id:next.id});
 assert.equal((await db.query('select * from public.applications')).rows.length,1);
 await as(other,'finance_officer');
 assert.equal((await overview('finance_officer')).enabled,false);
 assert.equal((await db.query('select * from uni_agent_network.gates')).rows.length,0);
 await db.exec('update uni_agent_network.referral_gates set enabled=false');
 await as(admin,'centre_director');
 assert.equal((await overview('centre_director')).enabled,false);
 console.log('Referral submission, isolation, consent, review, idempotency and gate rollback passed');
}finally{await db.close()}
