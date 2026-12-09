import {describe,it,expect} from 'vitest';
import {MEDIA_ARTIFACT_COLUMNS,MEDIA_SESSION_COLUMNS,MEDIA_JOB_COLUMNS,verifyMediaRegister,verifyMediaSessions} from '@/lib/mediaRegister';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope={tenant:id(1),actor:id(2),role:'lecturer' as const};
const s={id:id(3),tenant_id:scope.tenant,title:'Synthetic lesson',organiser_user_id:scope.actor,starts_at:'2026-12-09T08:00:00Z',status:'completed'};
const a={id:id(4),tenant_id:scope.tenant,session_id:s.id,artifact_type:'recording',publication_status:'draft',available_at:null,created_at:'2026-12-09T09:00:00Z'};
const j={session_id:s.id,status:'complete',requested_at:'2026-12-09T09:00:00Z',finished_at:'2026-12-09T09:10:00Z',result_count:1};
describe('media asset metadata contracts',()=>{
 it('requests bounded metadata without storage, provider or student references',()=>{for(const columns of [MEDIA_ARTIFACT_COLUMNS,MEDIA_SESSION_COLUMNS,MEDIA_JOB_COLUMNS])expect(columns).not.toMatch(/storage_reference|provider_reference|join_url|metadata|student_id|error_code/);expect(verifyMediaRegister([a],[j],verifyMediaSessions([s],scope),scope).artifacts).toHaveLength(1);});
 it('denies other organisers and tenants and extra raw session metadata',()=>{for(const rows of [[{...s,tenant_id:id(8)}],[{...s,organiser_user_id:id(8)}],[s,s],[{...s,join_url:'private'}]])expect(()=>verifyMediaSessions(rows,scope)).toThrow();});
 it('denies foreign session assets, duplicate records and invalid states',()=>{for(const rows of [[{...a,tenant_id:id(8)}],[{...a,session_id:id(8)}],[a,a],[{...a,storage_reference:'private'}],[{...a,publication_status:'not-a-status'}]])expect(()=>verifyMediaRegister(rows,[j],[s],scope)).toThrow();expect(()=>verifyMediaRegister([a],[{...j,session_id:id(8)}],[s],scope)).toThrow();});
});
