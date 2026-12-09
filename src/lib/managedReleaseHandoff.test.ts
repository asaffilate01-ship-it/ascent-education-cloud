// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {managedRelease,managedPreflightSql,managedReleaseSummary,managedHandoffText,readManagedReport} from '@/lib/managedReleaseHandoff';
import {prepareManagedRelease} from '../../scripts/activation/prepare-unipathway-managed-release.mjs';
const fixture=()=>({version:managedRelease.version,checked_at:'2026-12-09T16:32:16.301044+00:00',tenant_slug_count:1,checks:managedRelease.steps.flatMap(s=>s.probes.map(([,name])=>({step:s.id,object_name:name,status:'missing'})))});
describe('managed UniPathway release handoff',()=>{
 it('fingerprints every source in dependency order and prohibits historical replay',()=>{
 const bundle=prepareManagedRelease();
 expect(bundle.steps).toHaveLength(16);
 expect(bundle.preflight.sha256).toMatch(/^[a-f0-9]{64}$/);
 for(const step of bundle.steps){expect(step.sources.every(s=>/^[a-f0-9]{64}$/.test(s.sha256))).toBe(true);if(step.sources.some(s=>s.path.startsWith('supabase/migrations/')))expect(step.referenceOnly).toBe(true);}
 expect(managedPreflightSql).toContain('AS report FROM checks');
 expect(bundle.steps[0].id).toBe('readiness-seed-grant');
 expect(bundle.steps.find(s=>s.id==='identity-overlay')?.requires).toContain('readiness-seed-grant');
 expect(fixture().checks).toHaveLength(42);
 });
 it('accepts only a complete metadata-only report, not an approval',()=>{
 const raw=fixture();const report=readManagedReport(JSON.stringify({rows:[{report:raw}]}))!;
 expect(report.checks).toHaveLength(42);expect(managedReleaseSummary(report).every(s=>s.state==='Objects missing')).toBe(true);
 const present={...raw,checks:raw.checks.map(c=>({...c,status:'present_metadata_only'}))};
 expect(managedReleaseSummary(readManagedReport(JSON.stringify(present))).every(s=>s.state==='Present · acceptance required')).toBe(true);
 expect(managedHandoffText(report)).toContain('Never replay historical migrations');
 expect(managedHandoffText(null)).toContain('No metadata snapshot imported');
 });
 it('rejects missing, duplicate, wrong-scope, unknown and sensitive report content',()=>{
 const r=fixture();for(const v of [{...r,tenant_slug_count:2},{...r,checked_at:'bad'},{...r,checks:r.checks.slice(1)},{...r,checks:[...r.checks.slice(1),r.checks[1]]},{...r,checks:[{...r.checks[0],status:['missing']},...r.checks.slice(1)]},{...r,checks:[{...r.checks[0],private:'secret'},...r.checks.slice(1)]},{...r,checks:[{...r.checks[0],object_name:'foreign'},...r.checks.slice(1)]},{...r,credentials:'private'}])expect(readManagedReport(JSON.stringify(v))).toBeNull();
 expect(readManagedReport('x'.repeat(128*1024+1))).toBeNull();
 });
});
