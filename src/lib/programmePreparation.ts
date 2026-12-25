import { catalogueCoverage } from './catalogueCoverage';
import { programmeSchool } from './schoolRoutes';
import type { Evidence } from './deliveryEvidence';
type Inputs = Parameters<typeof catalogueCoverage>;
type Programme = Inputs[3][number] & { title: string };

export function preparationRows(
  e: Evidence,
  schools: Inputs[1],
  courses: Inputs[2],
  programmes: Programme[],
  slug: string | null,
) {
  const verified = catalogueCoverage(e.tenant, schools, courses, programmes);
  const codes = e.programmes.map((p) => p.code);
  if (
    !verified ||
    codes.length !== programmes.length ||
    new Set(codes).size !== codes.length ||
    programmes.some(
      (p) =>
        !p.course_number ||
        !p.title?.trim() ||
        !codes.includes(p.course_number),
    ) ||
    new Set(programmes.map((p) => p.course_number)).size !== programmes.length
  )
    throw Error('Recheck catalogue');
  return e.programmes
    .flatMap((p) => {
      const school = programmeSchool(p.code);
      if (!school || (slug && slug !== school.slug)) return [];
      const local = programmes.find((x) => x.course_number === p.code)!;
      const course = courses.find((x) => x.external_code === p.code);
      const site = schools.find((x) => x.code === school.slug);
      const status = !course
        ? 'Missing course'
        : course.approval_status === 'draft' && !course.active
          ? 'Private draft'
          : course.active &&
              site?.active &&
              course.approval_status === 'approved'
            ? 'Active catalogue'
            : 'Check status';
      return [
        { ...p, id: local.id, title: local.title, school: school.slug, status },
      ];
    })
    .sort(
      (a, b) =>
        b.active - b.published - (a.active - a.published) ||
        a.code.localeCompare(b.code),
    );
}
export type Preparation = ReturnType<typeof preparationRows>[number];
export const filters: Record<string, (p: Preparation) => boolean> = {
  'All programmes': () => true,
  'Missing catalogue entry': (p) => p.status === 'Missing course',
  'No module plan': (p) => p.modules === 0,
  'Active lesson gaps': (p) => p.active > p.published,
  'Proposed sessions': (p) => p.proposals > 0,
  'No Omniqora copies': (p) => p.copies === 0,
  'Specification or rights gaps': (p) =>
    p.specs < p.modules || p.rights < p.modules,
  'Missing assessment briefs': (p) => p.briefs < p.modules,
  'Missing lecturer links': (p) => p.staffed < p.modules,
  'Missing timetable entries': (p) => p.timetabled < p.modules,
};
