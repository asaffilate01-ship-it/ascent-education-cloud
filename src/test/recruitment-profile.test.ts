import {describe,it,expect} from 'vitest';
import {readCandidateProfile} from '../../supabase/functions/_shared/recruitment-profile';
const sample={"role":"tutor","subject":"technology","location":"Jhelum","mode":"both","qualifications":"BSc Computing","experience_years":3,"availability":"Monday to Friday, evenings","maximum_level":"level5"};
describe('structured candidate profile',()=>{
 it('accepts role preferences without treating them as authority',()=>{expect(readCandidateProfile(sample)).toEqual(sample);expect(readCandidateProfile({...sample,role:'iqa',mode:'centre'})).not.toBeNull();});
 it('rejects remote full-time roles, unknown fields, malformed experience and oversized data',()=>{for(const bad of [{...sample,role:'iqa'},{...sample,role:'superadmin'},{...sample,tenant_id:'foreign'},{...sample,experience_years:'3'},{...sample,experience_years:-1},{...sample,experience_years:3.5},{...sample,qualifications:'x'.repeat(501)},{...sample,location:'Jhelum\nOther'},{...sample,maximum_level:'level7'}])expect(readCandidateProfile(bad)).toBeNull();});
});
