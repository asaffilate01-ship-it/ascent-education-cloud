import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const sql=readFileSync('scripts/activation/unipathway-launch-seed-execute-forward.sql','utf8');
const tracked=readFileSync('supabase/migrations/20261210224734_unipathway_launch_seed_execute_boundary.sql','utf8');
const t='00000000-0000-4000-8000-000000000001',u='00000000-0000-4000-8000-000000000002';
try {
 await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role; CREATE TABLE public.tenants(id uuid primary key); CREATE TABLE public.production_integrations(tenant_id uuid, integration_key text, status text, primary key(tenant_id,integration_key));");
 await db.exec(`CREATE FUNCTION public.seed_unipathway_launch_gates(p_tenant uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path='' AS $seed$ INSERT INTO public.production_integrations VALUES(p_tenant,'fixture','not_configured') ON CONFLICT DO NOTHING $seed$;
 CREATE FUNCTION public.initialise_unipathway_launch_gates() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $trigger$ BEGIN PERFORM public.seed_unipathway_launch_gates(NEW.id); RETURN NEW; END $trigger$;
 CREATE TRIGGER initialise_unipathway_launch_gates AFTER INSERT ON public.tenants FOR EACH ROW EXECUTE FUNCTION public.initialise_unipathway_launch_gates();
 REVOKE EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) FROM PUBLIC,authenticated;
 GRANT EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) TO anon,service_role;
 GRANT INSERT ON public.tenants TO service_role;`);
 const access=async role=>(await db.query("SELECT has_function_privilege($1,'public.seed_unipathway_launch_gates(uuid)','EXECUTE') AS allowed",[role])).rows[0].allowed;
 assert.equal(await access('anon'),true);
 assert.equal(await access('authenticated'),false);
 await db.query("INSERT INTO public.tenants VALUES($1)",[t]);
 await db.query("UPDATE public.production_integrations SET status='verified_fixture' WHERE tenant_id=$1",[t]);
 await db.exec(sql);
 assert.equal(await access('anon'),false);assert.equal(await access('authenticated'),false);assert.equal(await access('service_role'),true);
 assert.equal((await db.query("SELECT status FROM public.production_integrations WHERE tenant_id=$1",[t])).rows[0].status,'verified_fixture');
 for(const role of ['anon','authenticated']){
  await db.exec('SET ROLE '+role);
  try{await assert.rejects(()=>db.query("SELECT public.seed_unipathway_launch_gates($1)",[u]),/permission denied/i);}finally{await db.exec('RESET ROLE');}
 }
 await db.exec('SET ROLE service_role');
 try{await db.query("INSERT INTO public.tenants VALUES($1)",[u]);await db.query("SELECT public.seed_unipathway_launch_gates($1)",[u]);}finally{await db.exec('RESET ROLE');}
 assert.equal(Number((await db.query("SELECT count(*) n FROM public.production_integrations WHERE tenant_id=$1 AND status='not_configured'",[u])).rows[0].n),1);
 // Reproduce the hosted explicit anon grant and test the tracked migration.
 const definition=(await db.query("SELECT pg_get_functiondef('public.seed_unipathway_launch_gates(uuid)'::regprocedure) body")).rows[0].body;
 await db.exec("GRANT EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) TO anon");
 await db.exec(tracked);
 assert.equal(await access('anon'),false);assert.equal(await access('authenticated'),false);assert.equal(await access('service_role'),true);
 assert.equal((await db.query("SELECT pg_get_functiondef('public.seed_unipathway_launch_gates(uuid)'::regprocedure) body")).rows[0].body,definition);
 await db.exec(tracked);
 // Clean historical replay may not grant service_role EXECUTE. Preserve
 // this existing boundary rather than widening it to make a test pass.
 await db.exec("REVOKE EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) FROM service_role; GRANT EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) TO anon");
 await db.exec(tracked);
 assert.equal(await access('anon'),false);assert.equal(await access('authenticated'),false);assert.equal(await access('service_role'),false);
 const v='00000000-0000-4000-8000-000000000003';
 await db.query("INSERT INTO public.tenants VALUES($1)",[v]);
 assert.equal(Number((await db.query("SELECT count(*) n FROM public.production_integrations WHERE tenant_id=$1",[v])).rows[0].n),1);
 await db.exec("GRANT EXECUTE ON FUNCTION public.seed_unipathway_launch_gates(uuid) TO service_role");
 await db.exec("ALTER TABLE public.tenants DISABLE TRIGGER initialise_unipathway_launch_gates");
 await assert.rejects(()=>db.exec(sql),/Existing owned tenant-init trigger/);
 await db.exec('ROLLBACK');
 await assert.rejects(()=>db.exec(tracked),/Existing owned tenant-init trigger/);
 await db.exec('ROLLBACK');
 assert.equal(await access('anon'),false);
 console.log('Internal readiness seed execute restriction: deny clients, preserve service, trigger and existing evidence');
} finally {await db.close();}
