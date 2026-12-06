// Offline schema rehearsal: never contacts Meta, Supabase or live accounts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const tenant='00000000-0000-4000-8000-000000000001';
const convo='00000000-0000-4000-8000-000000000002';
try{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE TABLE public.tenants(id uuid PRIMARY KEY); INSERT INTO public.tenants VALUES('${tenant}');`);
 await db.exec(readFileSync('docs/unipathway-whatsapp-activation.sql','utf8'));
 async function as(role,sql){await db.exec('SET ROLE '+role);try{return await db.query(sql);}finally{await db.exec('RESET ROLE');}}
 await assert.rejects(()=>as('anon','SELECT * FROM public.uni_whatsapp_messages'),/permission denied/);
 await assert.rejects(()=>as('authenticated','SELECT * FROM public.uni_whatsapp_conversations'),/permission denied/);
 await as('service_role',`INSERT INTO public.uni_whatsapp_conversations(id,tenant_id,phone_number_id,wa_id) VALUES('${convo}','${tenant}','synthetic-phone','923001234567')`);
 await assert.rejects(()=>as('service_role',`INSERT INTO public.uni_whatsapp_conversations(tenant_id,phone_number_id,wa_id) VALUES('00000000-0000-4000-8000-000000000003','synthetic-phone','923001234568')`),/foreign key/);
 await as('service_role',`INSERT INTO public.uni_whatsapp_messages(conversation_id,provider_message_id,direction,body_text) VALUES('${convo}','synthetic-message','inbound','Synthetic enquiry')`);
 await assert.rejects(()=>as('service_role',`INSERT INTO public.uni_whatsapp_messages(conversation_id,provider_message_id,direction,body_text) VALUES('${convo}','synthetic-message','inbound','Duplicate')`),/unique constraint/);
 await assert.rejects(()=>as('service_role','DELETE FROM public.uni_whatsapp_messages'),/permission denied/);
 const result=await db.query("SELECT relrowsecurity FROM pg_class WHERE oid IN ('public.uni_whatsapp_messages'::regclass,'public.uni_whatsapp_conversations'::regclass)");
 assert.equal(result.rows.length,2);assert(result.rows.every(x=>x.relrowsecurity));
 console.log('WhatsApp missing-table candidate schema and grants rehearsal passed');
}finally{await db.close();}
