import {describe,it,expect} from 'vitest';
import {readProgrammeSetup,setupReceipt,trackTitle,trackCode,awardingBodyLabel,isIndependentPreparation} from './ieltsProgrammeSetup';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),t=id(1),a=id(2);
const p={track:'academic',programme_id:id(3),title:trackTitle('academic'),course_number:trackCode('academic'),status:'draft',revision:1,modules:Array.from({length:8},(_,i)=>({week:i+1,module_id:id(i+10),title:'IELTS Week '+(i+1),status:'draft',lecturer_id:null,reviewed:false}))};
const snap={tenant_id:t,actor_id:a,role:'centre_director',enabled:true,activation_enabled:false,tracks:[p]};
describe('independent preparation programme setup',()=>{
 it('uses a non-award label and verifies exact draft track structure',()=>{
  expect(isIndependentPreparation('INDEPENDENT_PREPARATION')).toBe(true);expect(awardingBodyLabel('INDEPENDENT_PREPARATION')).toContain('no external award');expect(awardingBodyLabel('OTHM')).toBe('OTHM');
  expect(readProgrammeSetup(snap,t,a,'centre_director').tracks[0].modules.length).toBe(8);
  expect(setupReceipt({tenant_id:t,track:'academic',programme_id:p.programme_id,status:'draft',revision:1,module_count:8},t,'academic',1,'draft')).toBe(true);
 });
 it('rejects stale, foreign, duplicate, incomplete and unreviewed masquerading records',()=>{
  for(const x of [{...snap,tenant_id:id(9)},{...snap,enabled:false},{...snap,tracks:[p,p]},{...snap,tracks:[{...p,modules:p.modules.slice(1)}]},{...snap,tracks:[{...p,modules:[{...p.modules[0],reviewed:true},...p.modules.slice(1)]}]},{...snap,tracks:[{...p,title:'OTHM IELTS award'}]}])expect(()=>readProgrammeSetup(x,t,a,'centre_director')).toThrow();
 });
});
