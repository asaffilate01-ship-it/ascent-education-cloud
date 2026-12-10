import {describe,it,expect} from 'vitest';
import {readCloudOperations,cloudProviderCatalogue,cloudOperationsReview} from '@/lib/cloudLabOperations';
const sample={tenant_id:'centre-a',as_of:'2026-12-01T12:00:00Z',providers:[{provider:'aws_managed',display_name:'AWS',enabled:true,credential_status:'verified',budget_monthly:100}],broker:{tracked:4,verified_absent:1,pending_closure:2,processing:1,retry_errors:0,overdue_checks:1},worker_health:null};
describe('cloud operations evidence projection',()=>{
 it('preserves unknown worker state and does not infer adapters from configurations',()=>{expect(readCloudOperations(sample,'centre-a')).toEqual(sample);expect(cloudProviderCatalogue.find(p=>p.key==='azure')?.type).toBe('Adapter outstanding');expect(cloudProviderCatalogue.find(p=>p.key==='google_cloud')?.type).toBe('Adapter outstanding');});
 it('rejects foreign, incomplete and contradictory counts',()=>{for(const v of [{...sample,tenant_id:'other'},{...sample,broker:{...sample.broker,overdue_checks:3}},{...sample,providers:[sample.providers[0],sample.providers[0]]},{...sample,worker_health:{recorded_scopes:1,recent_healthy_scopes:2,last_checked_at:null}}])expect(()=>readCloudOperations(v,'centre-a')).toThrow();});
});

describe('operational review queue',()=>{
 const now=Date.parse(sample.as_of)+1000;
 it('lists observed exceptions and missing worker evidence without inventing capacity',()=>{
  const review=cloudOperationsReview(sample,'blocked',now);
  expect(review.freshness).toBe('fresh');
  expect(review.items.map(x=>x.key)).toEqual(['overdue','pending','gateway','worker']);
 });
 it('withholds actionable interpretation of stale or future snapshots',()=>{
  expect(cloudOperationsReview(sample,'configured',now+300_000)).toEqual({freshness:'stale',items:[]});
  expect(cloudOperationsReview(sample,'configured',now-60_000)).toEqual({freshness:'invalid',items:[]});
 });
 it('handles zero recorded exceptions without asserting provider health',()=>{
  const quiet={...sample,broker:{tracked:0,verified_absent:0,pending_closure:0,processing:0,retry_errors:0,overdue_checks:0},worker_health:{recorded_scopes:1,recent_healthy_scopes:1,last_checked_at:sample.as_of}};
  expect(cloudOperationsReview(quiet,'configured',now)).toEqual({freshness:'fresh',items:[]});
 });
});

describe('budget and current heartbeat evidence',()=>{
 const now=Date.parse(sample.as_of)+1000;
 const healthy={recorded_scopes:1,recent_healthy_scopes:1,last_checked_at:sample.as_of};
 it('does not infer worker readiness from stale, absent or future heartbeats',()=>{
  for(const last_checked_at of [null,new Date(now-181000).toISOString(),new Date(now+60000).toISOString()]){
   const report=cloudOperationsReview({...sample,worker_health:{...healthy,last_checked_at}},'configured',now);
   expect(report.items.some(x=>x.key==='worker')).toBe(true);
  }
 });
 it('flags missing budget and unverified enabled provider credentials without estimating charges',()=>{
  const providers=[{...sample.providers[0],budget_monthly:null,credential_status:'pending'}];
  const report=cloudOperationsReview({...sample,providers,worker_health:healthy},'configured',now);
  expect(report.items.map(x=>x.key)).toContain('budget');
  expect(report.items.map(x=>x.key)).toContain('credentials');
  expect(cloudOperationsReview({...sample,providers:[{...providers[0],enabled:false}],worker_health:healthy},'configured',now).items.map(x=>x.key)).not.toContain('budget');
 });
});
