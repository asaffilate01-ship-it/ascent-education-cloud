// Offline release checks. Never connects to the provider or sends an invitation.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const read=file=>readFileSync(file,'utf8').trim();
assert.equal(read('drizzle/migrations/0068_january_planning.sql'),read('scripts/activation/january-planning.sql'));
for(const test of ['january-planning','unipathway-office-and-tech-db','optional-school-records-db','education-worker-contracts-db','aws-lab-worker-health-db','unipathway-franchise-db','unipathway-campaign-db','corporate-school-seats','centre-storage-policy']){
 const args=['scripts/test-'+test+'.mjs'];
 if(test==='unipathway-office-and-tech-db') args.push('--tracked-invitations');
 const result=spawnSync(process.execPath,args,{stdio:'inherit'});
 assert.equal(result.status,0,test);
}
