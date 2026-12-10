import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url);
const manifestPath='src/data/unipathway-managed-release.json';
const preflightPath='scripts/activation/unipathway-managed-release-preflight.sql';
const read=path=>readFileSync(new URL(path,root));
const fingerprint=path=>({path,sha256:createHash('sha256').update(read(path)).digest('hex')});
export function prepareManagedRelease(){
 const manifest=JSON.parse(read(manifestPath).toString('utf8'));
 const sql=read(preflightPath).toString('utf8');
 const seen=new Set(),probes=new Set();
 const steps=manifest.steps.map(step=>{
  if(seen.has(step.id)||step.requires.some(id=>!seen.has(id))||!step.sources.length||!step.probes.length)throw Error('Invalid managed dependency order');
  seen.add(step.id);
  for(const [kind,name] of step.probes){
   const key=step.id+'\n'+name;
   if(probes.has(key)||!sql.includes("('"+step.id+"','"+kind+"','"+name+"')"))throw Error('Missing or duplicate metadata probe');
   probes.add(key);
  }
  const sources=step.sources.map(path=>{
   if((path!=='supabase/franchise/foundation.sql'&&!/^(scripts\/activation\/[a-z0-9_.-]+|supabase\/migrations\/[a-z0-9_.-]+)$/.test(path))||path.includes('..')||(!step.referenceOnly&&path.startsWith('supabase/migrations/')))throw Error('Unapproved source path');
   return fingerprint(path);
  });
  return {...step,sources};
 });
 return {version:manifest.version,project:manifest.project,projectId:manifest.projectId,notice:'SOURCE INVENTORY ONLY. No database or provider connection. Review hashes against current main; use managed migrations, keep gates off and never replay historical migration files.',preflight:fingerprint(preflightPath),manifest:fingerprint(manifestPath),steps};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.length>3||process.argv[2]&&process.argv[2]!=='--preflight')throw Error('Use no argument for source manifest or --preflight for metadata-only SELECT');
 const report=prepareManagedRelease();
 process.stdout.write(process.argv[2]==='--preflight'?read(preflightPath).toString('utf8'):JSON.stringify(report,null,2)+'\n');
}
