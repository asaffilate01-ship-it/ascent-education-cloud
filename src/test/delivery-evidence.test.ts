import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  areas,
  coverage,
  actionRows,
  readEvidence,
  type Evidence,
} from '@/lib/deliveryEvidence';
import { teachingSchools } from '@/lib/schoolRoutes';
import { areas as interests } from '../../supabase/functions/_shared/study-profile';
import { type ReadinessCheck } from '@/lib/readiness';
const totals = {
  mailboxes: 0,
  archived: 0,
  enquiries: 3,
  receipts: 2,
  applicants: 16,
  credentials: 0,
  schools: 0,
  catalogue: 0,
  accreditation: 0,
  creators: 0,
  roles: 2,
  checks: 42,
  pending: 42,
  accounts: 0,
  templates: 0,
  imports: 0,
  marks: 0,
  moderation: 0,
  guardian: 0,
  reports: 0,
  audio_api: 1,
  employers: 0,
  opportunities: 0,
  offers: 0,
  seats: 0,
  fund: 0,
  franchise: 0,
  lab_health: 0,
};
const programmes = teachingSchools.map(({ slug }, i) => ({
  code: 'UP-SCH-' + slug.toUpperCase(),
  modules: i + 1,
  active: 1,
  published: 0,
  staffed: 0,
  specs: 0,
  rights: 0,
  briefs: 0,
  registers: 0,
  timetabled: 0,
  drafts: 0,
  copies: 0,
  proposals: 1,
  exams: 0,
  curriculum: 0,
  placements: 0,
}));
const data: Evidence = { tenant: 'A', site: 'unipathway', totals, programmes };
const verified = readEvidence(data, 'A');
it('maps the exact source registers and all 16 priorities across all 12 schools', () => {
  const routes = readFileSync('src/App.tsx', 'utf8');
  expect(teachingSchools).toHaveLength(12);
  expect(areas).toHaveLength(16);
  for (const [i, { slug }] of teachingSchools.entries()) {
    expect(interests[slug]).toBeDefined();
    const rows = actionRows(verified, slug, [], Date.now());
    expect(coverage(verified, slug).modules).toBe(i + 1);
    expect(rows[0].links[0].path).toContain('area=' + slug);
    expect(rows[3].links[0].path).toContain('?school=' + slug);
    expect(rows[0].signals.every((s) => s.scope === 'Centre')).toBe(true);
    expect(rows[4].signals.every((s) => s.scope === 'School')).toBe(true);
    for (const row of rows) {
      expect(row.gaps.length).toBeGreaterThan(0);
      expect(row.draft.title).toContain(slug);
      for (const link of row.links)
        expect(routes.includes('path="' + link.path.split('?')[0] + '"')).toBe(
          true,
        );
    }
  }
});
it('refuses incomplete or mixed records and never promotes counts to approval', () => {
  for (const input of [
    null,
    { ...data, tenant: 'B' },
    { ...data, totals: {} },
    { ...data, programmes: [{ ...programmes[0], published: 2 }] },
    { ...data, totals: { ...totals, receipts: 9 } },
  ])
    expect(() => readEvidence(input, 'A')).toThrow();
  const now = Date.now();
  const check = {
    tenant_id: 'B',
    check_key: 'institutional_email_e2e',
    status: 'pass',
    evidence_reference: 'synthetic',
    checked_at: new Date(now - 1000).toISOString(),
    checked_by: 'actor',
    valid_until: new Date(now + 60000).toISOString(),
  } as ReadinessCheck;
  expect(actionRows(verified, null, [check], now)[0].gaps).toHaveLength(1);
  expect(
    actionRows(verified, null, [{ ...check, tenant_id: 'A' }], now)[0].gaps,
  ).toHaveLength(0);
  expect(
    actionRows(verified, null, [{ ...check, tenant_id: 'A' }], now + 70000)[0]
      .gaps,
  ).toHaveLength(1);
  expect(() => actionRows(verified, 'other', [], now)).toThrow();
});
it('keeps the hosted function identical to the SQL tested in isolation', () => {
  const read = (p: string) => readFileSync(p, 'utf8').trim();
  expect(
    read('scripts/review/delivery-evidence.sql') ===
      read('drizzle/migrations/0094_director_delivery_evidence.sql'),
  ).toBe(true);
});

import { filters, preparationRows } from '@/lib/programmePreparation';
it('keeps draft courses separate from lesson, staffing and evidence gaps', () => {
  const schools = teachingSchools.map((s) => ({
    code: s.slug,
    id: s.slug,
    tenant_id: 'A',
    active: false,
  }));
  const courses = programmes.map((p, i) => ({
    id: p.code,
    school_id: schools[i].id,
    tenant_id: 'A',
    external_code: p.code,
    active: false,
    approval_status: 'draft',
  }));
  const local = programmes.map((p) => ({
    id: p.code,
    title: 'Local course',
    course_number: p.code,
    tenant_id: 'A',
  }));
  const rows = preparationRows(verified, schools, courses, local, null);
  expect(rows).toHaveLength(12);
  expect(rows.every((p) => p.status === 'Private draft')).toBe(true);
  expect(rows.filter(filters['Active lesson gaps'])).toHaveLength(12);
  expect(rows.filter(filters['Proposed sessions'])).toHaveLength(12);
  const first = { ...rows[0], active: 1, published: 1, staffed: 1, modules: 1 };
  expect(filters['Active lesson gaps'](first)).toBe(false);
  expect(filters['Missing lecturer links'](first)).toBe(false);
  expect(filters['Missing timetable entries'](first)).toBe(true);
  expect(
    preparationRows(verified, schools, courses.slice(1), local, 'finance')[0]
      .status,
  ).toBe('Missing course');
  for (const broken of [
    [{ ...courses[0], tenant_id: 'B' }],
    [...courses, courses[0]],
    [{ ...courses[0], school_id: 'technology' }],
  ])
    expect(() =>
      preparationRows(verified, schools, broken, local, null),
    ).toThrow();
  expect(() =>
    preparationRows(verified, schools, courses, local.slice(1), null),
  ).toThrow();
  expect(() =>
    preparationRows(
      { ...verified, programmes: [programmes[1], ...programmes.slice(1)] },
      schools,
      courses,
      local,
      null,
    ),
  ).toThrow();
});

it('keeps school gaps separate from centre evidence in follow-ups', () => {
  for (const [i, {slug}] of teachingSchools.entries()) {
    const rows = actionRows(verified, slug, [], Date.now());
    expect(rows[1].findings).toContain('16 new applications to review');
    expect(rows[2].draft.detail).toContain(`${i+1} modules without a reviewed specification`);
    expect(rows[5].draft.detail).toContain(`${i+1} modules without an active timetable`);
    expect(rows[6].findings).toContain('42 acceptance checks pending');
    expect(rows[7].findings).toContain('No Microsoft account records');
  }
  const updated = readEvidence({...data, totals:{...totals, creators:1, pending:0, catalogue:1}}, 'A');
  const rows = actionRows(updated, null, [], Date.now());
  expect(rows[3].findings).toEqual([]);
  expect(rows[6].findings).toEqual([]);
  expect(rows[6].gaps.length).toBeGreaterThan(0);
});
