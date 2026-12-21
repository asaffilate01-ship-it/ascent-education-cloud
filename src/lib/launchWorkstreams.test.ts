import {describe,it,expect} from 'vitest';
import {launchActionPlan,launchWorkstreams,launchWorkstreamEvidence} from '@/lib/launchWorkstreams';
import {baselineChecks,baselineRequiredIntegrations,nonWaivableLaunchChecks,type ReadinessCheck,type ReadinessIntegration} from '@/lib/readiness';
const now=Date.parse('2026-12-08T12:00:00Z');
const check:ReadinessCheck={id:'private-check',tenant_id:'private-centre',check_key:'tenant_role_isolation',category:'security',status:'pass',evidence_reference:'private-reference',checked_at:'2026-12-08T10:00:00Z',checked_by:'private-reviewer',notes:'private-note',revision:1,valid_until:'2026-12-09T12:00:00Z'};
const provider:ReadinessIntegration={id:'private-provider',tenant_id:'private-centre',integration_key:'payment_gateway',category:'finance',required_for_launch:true,status:'healthy',last_health_at:'2026-12-08T10:00:00Z',last_error:null,metadata:{private:'provider-private-value'}};
describe('P0-P2 operational workstreams',()=>{
 it('maps nine distinct workstreams, all baseline checks, and known provider records',()=>{
  expect(launchWorkstreams).toHaveLength(9);
  expect(new Set(launchWorkstreams.map(s=>s.id)).size).toBe(9);
  const mappedChecks=launchWorkstreams.flatMap(s=>s.checks);
  expect([...mappedChecks].sort()).toEqual([...baselineChecks].sort());
  const keys=launchWorkstreams.flatMap(s=>s.providers);
  expect(keys).toEqual(expect.arrayContaining(['institutional_payments','payment_gateway','institutional_email','microsoft_education','microsoft_entra_graph','stemcoach_sso','stemcoach_progress_sync']));
 });
 it('distinguishes missing evidence, expired receipts, and valid evidence without declaring launch ready',()=>{
  const rows=launchWorkstreamEvidence([check],[provider],now);
  const security=rows.find(s=>s.id==='privacy')!;
  expect(security.gates.find(g=>g.key===check.check_key)?.state).toBe('current');
  expect(security.gates.find(g=>g.key==='backup_restore_drill')?.state).toBe('missing');
  expect(rows.find(s=>s.id==='payments')?.gates.find(g=>g.key==='payment_gateway')?.state).toBe('current');
  expect(launchWorkstreamEvidence([check],[provider],now+48*3600*1000).find(s=>s.id==='payments')?.gates.find(g=>g.key==='payment_gateway')?.state).toBe('outstanding');
  expect(rows.every(s=>s.separate.length>10)).toBe(true);
 });
 it('preserves non-waivable checks and required providers even when records are missing or mislabelled',()=>{
  const all=launchWorkstreamEvidence([],[],now).flatMap(s=>s.gates);
  for(const key of nonWaivableLaunchChecks)expect(all.find(g=>g.key===key)).toMatchObject({required:true,state:'missing'});
  for(const key of baselineRequiredIntegrations)expect(all.find(g=>g.key===key)).toMatchObject({required:true,state:'missing'});
  for(const key of ['nadra_approved_connection','cctv_security_playback'])expect(all.find(g=>g.key===key)).toMatchObject({required:false,state:'missing'});
  const mislabelled={...provider,integration_key:'institutional_payments',required_for_launch:false};
  expect(launchWorkstreamEvidence([],[mislabelled],now).flatMap(s=>s.gates).find(g=>g.key==='institutional_payments')?.required).toBe(true);
  expect(launchActionPlan([],[],now).workstreams.flatMap(s=>s.gates).find(g=>g.key==='centre_and_qualification_approvals')).toMatchObject({required:true,state:'missing'});
 });
 it('exports no account ids, evidence notes, provider metadata or raw errors',()=>{
  const plan=launchActionPlan([check],[provider],now);
  const serialized=JSON.stringify(plan);
  for(const forbidden of ['private-check','private-provider','private-centre','private-reference','private-reviewer','private-note','provider-private-value'])expect(serialized).not.toContain(forbidden);
  expect(plan.workstreams).toHaveLength(9);
  expect(plan.disclaimer).toContain('independent live approval');
 });
});
