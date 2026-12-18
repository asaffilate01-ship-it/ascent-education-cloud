import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const services=['teaching-timesheets','teaching-rates','gross-preparation','centre-id-cards','wellbeing-requests'];
export function hostedStaffSql(name){
 if(!services.includes(name))throw Error('Unknown service');
 const source=readFileSync('scripts/activation/unipathway-'+name+'-forward.sql','utf8');
 const check=" IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved session required' USING ERRCODE='42501';END IF;";
 // Profiles are unique on user_id. Retain existing deletion rules and referential checks.
 let sql=source.replace(/REFERENCES auth\.users\(id\)/gi,'REFERENCES public.profiles(user_id)')
  .replace(/^(BEGIN|COMMIT);$/gm,'').replace(/^-- STAGING-ONLY.*$/m,'-- Hosted variant for managed migration only.');
 sql=sql.replace(name==='wellbeing-requests'?/^BEGIN$/gm:/^BEGIN$/m, 'BEGIN\n'+check);
 assert.equal(sql.split(check).length-1,name==='wellbeing-requests'?6:1);
 assert.doesNotMatch(sql,/REFERENCES auth\.|^(?:BEGIN|COMMIT|ROLLBACK);/im);
 return sql;
}
export async function installStaffFixture(db,file){
 if(!process.argv.includes('--hosted-staff'))return db.exec(readFileSync('scripts/activation/'+file,'utf8'));
 const name=file.replace(/^unipathway-/,'').replace(/-forward\.sql$/,'');
 if(!services.includes(name))throw Error(name);
 await db.exec(`CREATE SCHEMA IF NOT EXISTS unipathway_identity;
 CREATE OR REPLACE FUNCTION unipathway_identity.session_approved() RETURNS boolean LANGUAGE sql STABLE AS $test$ SELECT current_setting('fixture.approved',true)::boolean $test$;
 SET fixture.approved='true';`);
 await db.exec(hostedStaffSql(name));
 const probe={
  'teaching-timesheets':"unipathway_teaching_ops.actor_tenant('lecturer',false)",
  'centre-id-cards':"unipathway_centre_cards.actor('student',false)",
  'wellbeing-requests':"public.my_unipathway_welfare_requests()"
 }[name];
 if(probe){
  await db.exec("SET fixture.approved='false'");
  await assert.rejects(db.query('select '+probe),/Approved session required/);
  await db.exec("SET fixture.approved='true'");
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 process.stdout.write(services.map(hostedStaffSql).join('\n'));
}
