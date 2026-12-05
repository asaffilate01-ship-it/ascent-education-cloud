import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
try{
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE SCHEMA unipathway_acl;
CREATE TYPE public.app_role AS ENUM('superadmin','centre_director','programme_leader','lecturer','student','finance_officer');
CREATE TABLE profiles(user_id uuid PRIMARY KEY,tenant_id uuid);
CREATE TABLE user_roles(user_id uuid,tenant_id uuid,role app_role);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT tenant_id FROM public.profiles WHERE user_id=u$$;
CREATE FUNCTION public.has_role(u uuid,r app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=u AND role=r)$$;
CREATE FUNCTION public.same_tenant(t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT t=public.get_user_tenant_id(auth.uid()) OR public.has_role(auth.uid(),'superadmin')$$;
CREATE TABLE omniqora_knowledge_documents(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,source_type text NOT NULL,title text NOT NULL,visibility text NOT NULL DEFAULT 'student',version text,approval_status text NOT NULL DEFAULT 'draft',content_reference text,indexed_at timestamptz);
ALTER TABLE omniqora_knowledge_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY old_read ON omniqora_knowledge_documents FOR SELECT TO authenticated USING(public.same_tenant(tenant_id));
GRANT USAGE ON SCHEMA public,auth,unipathway_acl TO authenticated;
INSERT INTO profiles VALUES('${id(1)}','${id(10)}'),('${id(2)}','${id(10)}'),('${id(3)}','${id(10)}'),('${id(4)}','${id(11)}'),('${id(5)}','${id(10)}'),('${id(6)}','${id(10)}');
INSERT INTO user_roles VALUES('${id(1)}','${id(10)}','centre_director'),('${id(2)}','${id(10)}','programme_leader'),('${id(3)}','${id(10)}','student'),('${id(4)}','${id(11)}','student'),('${id(5)}','${id(10)}','finance_officer'),('${id(6)}',NULL,'programme_leader');`);
await db.exec(readFileSync('supabase/migrations/20261015181000_reviewed_knowledge_library.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261201081000_reviewed_knowledge_boundaries.sql','utf8'));
async function actor(n,sql){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('SET ROLE authenticated');try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
const save=(visibility='student',doc='NULL',rev='NULL')=>`SELECT save_education_knowledge('${id(10)}','Approved guidance','The firewall filters inbound traffic. Use this source in class.','${visibility}','POL-1',${doc},${rev}) x`;
const doc=(await actor(1,save())).rows[0].x;
const review=(d,rev=1,decision='approved')=>`SELECT review_education_knowledge('${d}',${rev},'${decision}') x`;
const search="SELECT * FROM search_education_chunks('firewall',10)";
await assert.rejects(()=>actor(1,review(doc)));await assert.rejects(()=>actor(6,review(doc)));assert.equal((await actor(3,search)).rows.length,0);
assert.equal((await actor(2,review(doc))).rows[0].x,1);assert.equal((await actor(3,search)).rows.length,1);assert.equal((await actor(4,search)).rows.length,0);assert.equal((await actor(5,search)).rows.length,0);
const staff=(await actor(1,save('staff'))).rows[0].x;await actor(2,review(staff));assert.equal((await actor(3,search)).rows.length,1);assert.equal((await actor(2,search)).rows.length,2);
await actor(2,save('student',"'"+doc+"'",1));assert.equal((await actor(3,search)).rows.length,0);await assert.rejects(()=>actor(2,review(doc,2)));await assert.rejects(()=>actor(1,review(doc,2)));
await assert.rejects(()=>actor(3,'UPDATE omniqora_knowledge_documents SET approval_status=\'approved\''));
await actor(2,review(staff,1,'withdrawn'));assert.equal((await actor(2,search)).rows.length,0);
console.log('Independent review, role scope, withdrawal and revision boundary checks passed');
}finally{await db.close()}
