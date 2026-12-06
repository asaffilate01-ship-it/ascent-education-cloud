import {describe,expect,it} from 'vitest';
import {demoFoundation,demoFoundationSummary} from '../../scripts/lib/unipathway-demo-foundation.mjs';
import {KNOWN_UNIPATHWAY_ROLES} from '@/lib/roleMembership';

describe('fictional real-schema demo foundation',()=>{
 it('covers every role with separate identities and explicit centre memberships',()=>{
  const plan=demoFoundation();
  expect(Object.keys(plan.byKey).filter(key=>KNOWN_UNIPATHWAY_ROLES.includes(key as never)).sort()).toEqual([...KNOWN_UNIPATHWAY_ROLES].sort());
  expect(new Set(plan.actors.map(a=>a.id)).size).toBe(plan.actors.length);
  expect(new Set(plan.actors.map(a=>a.email)).size).toBe(plan.actors.length);
  expect(plan.actors.every(a=>a.email.endsWith('@example.invalid'))).toBe(true);
  expect(plan.actors.filter(a=>a.roleTenantId===null).map(a=>a.role)).toEqual(['superadmin']);
  expect(plan.byKey.lecturer.id).not.toBe(plan.byKey.assessor.id);
  expect(plan.byKey.assessor.id).not.toBe(plan.byKey.iqa_officer.id);
  expect(plan.byKey.foreign_student.tenantId).not.toBe(plan.byKey.student.tenantId);
 });
 it('provides multiple independent examples and a deterministic, credential-free reset plan',()=>{
  const plan=demoFoundation();
  expect(demoFoundation()).toEqual(plan);
  expect(demoFoundationSummary(plan)).toMatchObject({roles:21,distinctActors:26,centres:2,programmes:3,modules:3,classes:3,invoices:3,employerExamples:3,educationPartnerExamples:3});
  expect(new Set(plan.programmes.map(p=>p.learnerId)).size).toBe(3);
  expect(plan.programmes.every(p=>p.tenantId===plan.centres[0].id)).toBe(true);
  const serialised=JSON.stringify(plan);
  expect(serialised).not.toMatch(/password|access_token|service_role|https:\/\//i);
 });
});
