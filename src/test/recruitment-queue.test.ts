import {describe,it,expect} from 'vitest';
import {readRecruitmentQueue,recruitmentTransition,type RecruitmentRow} from '@/lib/recruitmentQueue';
const row:RecruitmentRow={id:'11111111-1111-4111-8111-111111111111',tenant_id:'a',candidate_name:'Synthetic candidate',email:'candidate@example.invalid',phone:null,message:'Interested in tutoring',candidate_profile:null,status:'new',revision:1,created_at:'2026-12-02T12:00:00Z',updated_at:'2026-12-02T12:00:00Z'};
const receipt={tenant_id:'a',status:'new',offset:0,rows:[row]};
describe('private recruitment queue',()=>{
 it('rejects cross-centre, duplicate, filtered and malformed data',()=>{expect(readRecruitmentQueue(receipt,'a','new',0)).toEqual([row]);for(const bad of [{...receipt,rows:[{...row,tenant_id:'b'}]},{...receipt,rows:[row,row]},{...receipt,rows:[{...row,status:'closed'}]},{...receipt,offset:50}])expect(()=>readRecruitmentQueue(bad,'a','new',0)).toThrow();});
 it('requires a matching revision receipt and forbids reopening',()=>{expect(()=>recruitmentTransition(row,'contacted',{id:row.id,revision:2,status:'contacted'})).not.toThrow();expect(()=>recruitmentTransition(row,'contacted',{id:row.id,revision:1,status:'contacted'})).toThrow();expect(()=>recruitmentTransition({...row,status:'closed'},'new',{id:row.id,revision:2,status:'new'})).toThrow();});
});
