import {describe,it,expect} from 'vitest';
import {readCloudOperations,cloudProviderCatalogue} from '@/lib/cloudLabOperations';
const sample={tenant_id:'centre-a',as_of:'2026-12-01T12:00:00Z',providers:[{provider:'aws_managed',display_name:'AWS',enabled:true,credential_status:'verified',budget_monthly:100}],broker:{tracked:4,verified_absent:1,pending_closure:2,processing:1,retry_errors:0,overdue_checks:1},worker_health:null};
describe('cloud operations evidence projection',()=>{
 it('preserves unknown worker state and does not infer adapters from configurations',()=>{expect(readCloudOperations(sample,'centre-a')).toEqual(sample);expect(cloudProviderCatalogue.find(p=>p.key==='azure')?.type).toBe('Adapter outstanding');expect(cloudProviderCatalogue.find(p=>p.key==='google_cloud')?.type).toBe('Adapter outstanding');});
 it('rejects foreign, incomplete and contradictory counts',()=>{for(const v of [{...sample,tenant_id:'other'},{...sample,broker:{...sample.broker,overdue_checks:3}},{...sample,providers:[sample.providers[0],sample.providers[0]]},{...sample,worker_health:{recorded_scopes:1,recent_healthy_scopes:2,last_checked_at:null}}])expect(()=>readCloudOperations(v,'centre-a')).toThrow();});
});
