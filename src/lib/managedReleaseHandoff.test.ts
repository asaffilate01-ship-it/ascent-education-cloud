// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {managedRelease,managedPreflightSql,managedReleaseSummary,managedDependencyReview,compareManagedReports,managedHandoffText,readManagedReport} from '@/lib/managedReleaseHandoff';
import {prepareManagedRelease} from '../../scripts/activation/prepare-unipathway-managed-release.mjs';
const fixture=()=>({version:managedRelease.version,checked_at:'2026-12-09T16:32:16.301044+00:00',tenant_slug_count:1,checks:managedRelease.steps.flatMap(s=>s.probes.map(([,name])=>({step:s.id,object_name:name,status:'missing'})))});
describe('managed UniPathway release handoff',()=>{
 it('fingerprints every source in dependency order and prohibits historical replay',()=>{
 const bundle=prepareManagedRelease();
 expect(bundle.steps).toHaveLength(26);
 expect(bundle.preflight.sha256).toMatch(/^[a-f0-9]{64}$/);
 for(const step of bundle.steps){expect(step.sources.every(s=>/^[a-f0-9]{64}$/.test(s.sha256))).toBe(true);if(step.sources.some(s=>s.path.startsWith('supabase/migrations/')))expect(step.referenceOnly).toBe(true);}
 expect(managedPreflightSql).toContain('AS report FROM checks');
 expect(bundle.steps[0].id).toBe('readiness-seed-grant');
 expect(bundle.steps.find(s=>s.id==='identity-overlay')?.requires).toContain('readiness-seed-grant');
 expect(fixture().checks).toHaveLength(112);
 expect(bundle.steps.find(s=>s.id==='franchise-access')?.requires).toContain('franchise-foundation');
 expect(bundle.steps.find(s=>s.id==='franchise-receipts')?.requires).toEqual(['franchise-access','stripe-ledger','payment-recovery']);
 expect(bundle.steps.find(s=>s.id==='franchise-services')?.requires).toEqual(['franchise-access']);
 expect(bundle.steps.find(s=>s.id==='franchise-delivery')?.requires).toEqual(['franchise-services']);
 expect(bundle.steps.find(s=>s.id==='franchise-evidence-vault')?.requires).toEqual(['franchise-access']);
 expect(bundle.steps.find(s=>s.id==='franchise-scanner')?.requires).toEqual(['franchise-evidence-vault']);
 expect(bundle.steps.find(s=>s.id==='january-pack-review')?.requires).toEqual(['identity-overlay']);
 expect(bundle.steps.find(s=>s.id==='private-community')?.requires).toEqual(['identity-overlay']);
 expect(bundle.steps.find(s=>s.id==='private-community')?.probes).toHaveLength(9);
 expect(bundle.steps.find(s=>s.id==='january-pack-review')?.sources.map(s=>s.path)).toEqual(['scripts/activation/unipathway-january-pack-review-forward.sql','scripts/activation/unipathway-january-pack-session-forward.sql']);
 expect(managedPreflightSql).toContain('january_pack_approved_session_boundary');
 });
 it('accepts only a complete metadata-only report, not an approval',()=>{
 const raw=fixture();const report=readManagedReport(JSON.stringify({rows:[{report:raw}]}))!;
 expect(report.checks).toHaveLength(112);expect(managedReleaseSummary(report).every(s=>s.state==='Objects missing')).toBe(true);
 const present={...raw,checks:raw.checks.map(c=>({...c,status:'present_metadata_only'}))};
 expect(managedReleaseSummary(readManagedReport(JSON.stringify(present))).every(s=>s.state==='Present · acceptance required')).toBe(true);
 expect(managedHandoffText(report)).toContain('Never replay historical migrations');
 expect(managedHandoffText(null)).toContain('No metadata snapshot imported');
 });
 it('traces every outstanding upstream dependency without treating present metadata as acceptance',()=>{
 const raw=fixture();
 const report=readManagedReport(JSON.stringify(raw))!;
 const rows=managedDependencyReview(report);
 const recovery=rows.find(r=>r.id==='payment-recovery')!;
 expect(recovery.blockers.map(b=>b.id)).toEqual(['readiness-seed-grant','identity','identity-overlay','stripe-ledger','payment-attempts']);
 expect(recovery.next).toBe('Upstream metadata outstanding');
 expect(rows.find(r=>r.id==='identity')?.next).toBe('Review managed source candidate');
 expect(rows.find(r=>r.id==='january-pack-review')?.blockers.map(b=>b.id)).toEqual(['readiness-seed-grant','identity','identity-overlay']);
 const partial=readManagedReport(JSON.stringify({...raw,checks:raw.checks.map(c=>({...c,status:c.step==='identity'?'present_metadata_only':'missing'}))}))!;
 expect(managedDependencyReview(partial).find(r=>r.id==='stripe-ledger')?.next).toBe('Prepare reviewed managed equivalent');
 expect(managedDependencyReview(null).every(r=>r.next==='Inspect metadata first')).toBe(true);
 const allPresent=readManagedReport(JSON.stringify({...raw,checks:raw.checks.map(c=>({...c,status:'present_metadata_only'}))}))!;
 expect(managedDependencyReview(allPresent).every(r=>r.blockers.length===0&&r.next==='Independent acceptance required')).toBe(true);
 expect(managedHandoffText(report)).toContain('Upstream metadata outstanding or uninspected');
 });
 it('compares only later compatible snapshots and reports regressions as well as changes',()=>{
 const raw=fixture();
 const earlier=readManagedReport(JSON.stringify({...raw,checks:raw.checks.map((c,i)=>({...c,status:i===1?'present_metadata_only':'missing'}))}))!;
 const later=readManagedReport(JSON.stringify({...raw,checked_at:'2026-12-09T21:00:00Z',checks:raw.checks.map((c,i)=>({...c,status:i===0?'review_required':'missing'}))}))!;
 const diff=compareManagedReports(earlier,later)!;
 expect(diff.unchanged).toBe(110);expect(diff.changes).toHaveLength(2);
 expect(diff.changes[0].previous).toBe('missing');expect(diff.changes[0].status).toBe('review_required');
 expect(diff.changes[1].previous).toBe('present_metadata_only');expect(diff.changes[1].status).toBe('missing');
 expect(compareManagedReports(later,earlier)).toBeNull();expect(compareManagedReports(earlier,earlier)).toBeNull();
 expect(compareManagedReports(earlier,{...later,checks:later.checks.slice(1)})).toBeNull();
 });
 it('rejects missing, duplicate, wrong-scope, unknown and sensitive report content',()=>{
 const r=fixture();for(const v of [{...r,tenant_slug_count:2},{...r,checked_at:'bad'},{...r,checks:r.checks.slice(1)},{...r,checks:[...r.checks.slice(1),r.checks[1]]},{...r,checks:[{...r.checks[0],status:['missing']},...r.checks.slice(1)]},{...r,checks:[{...r.checks[0],private:'secret'},...r.checks.slice(1)]},{...r,checks:[{...r.checks[0],object_name:'foreign'},...r.checks.slice(1)]},{...r,credentials:'private'}])expect(readManagedReport(JSON.stringify(v))).toBeNull();
 expect(readManagedReport('x'.repeat(128*1024+1))).toBeNull();
 });
});
