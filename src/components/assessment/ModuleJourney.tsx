import {Link, useLocation} from 'react-router-dom';

type Destination = readonly [label: string, path: string, kind?: string];
const flow: readonly Destination[] = [
  ['My course', '/student/module'],
  ['Next lesson', '/student/lessons'],
  ['Submit work', '/student/assignments'],
  ['Read feedback', '/student/grades'],
];
const resources: readonly Destination[] = [
  ['Classes', '/student/classroom'],
  ['Resources', '/student/library'],
  ['Practical labs', '/student/labs'],
  ['Recordings', '/student/library', 'recording'],
  ['Learning plan', '/student/learning-plan'],
  ['Module discussions', '/student/forums'],
];
const teaching: readonly Destination[] = [
  ['Module', '/lecturer/module'],
  ['Lessons', '/lecturer/lessons'],
  ['Classes', '/lecturer/classroom'],
  ['Assignments', '/lecturer/assessments'],
];
const teachingTools: readonly Destination[] = [
  ['Learning plans', '/lecturer/learning-plans'],
  ['Materials', '/lecturer/materials'],
  ['Recordings', '/lecturer/lesson-archive'],
  ['Module discussions', '/lecturer/forums'],
];

export function moduleJourneyUrl(path: string, moduleId: string, kind?: string) {
  const query = new URLSearchParams({module: moduleId});
  if (kind) query.set('kind', kind);
  return `${path}?${query}`;
}

export default function ModuleJourney({moduleId, teacher = false}: {moduleId?: string; teacher?: boolean}) {
  const location = useLocation();
  if (!moduleId) return null;

  const query = new URLSearchParams(location.search);
  const isCurrent = ([, path, kind]: Destination) => location.pathname === path
    && query.get('module') === moduleId
    && (path !== '/student/library' || (query.get('kind') === 'recording' ? 'recording' : undefined) === kind);
  const home = teacher ? '/lecturer' : '/student';
  const tools = teacher ? teachingTools : resources;
  const linkClass = (active: boolean) => `inline-flex min-h-11 min-w-0 items-center rounded-lg px-3 py-2 text-sm [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${active ? 'bg-primary font-semibold text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`;
  const links = (items: readonly Destination[]) => items.map(destination => {
    const [label, path, kind] = destination;
    const active = isCurrent(destination);
    return <Link key={label} to={moduleJourneyUrl(path, moduleId, kind)} aria-current={active ? 'page' : undefined} className={linkClass(active)}>{label}</Link>;
  });

  return <nav aria-label="Module learning journey" className="my-4 min-w-0 rounded-xl border bg-card p-2 sm:p-3">
    <div className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">
      <Link to={home} aria-current={location.pathname === home ? 'page' : undefined} className={linkClass(location.pathname === home)}>{teacher ? 'Today’s teaching' : 'Today'}</Link>
      {links(teacher ? teaching : flow)}
    </div>
    <details key={`${location.pathname}:${location.search}:${moduleId}:${teacher}`} open={tools.some(isCurrent) || undefined} className="mt-2 border-t pt-2">
      <summary className="min-h-11 cursor-pointer rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">{teacher ? 'Preparation and resources' : 'Classes and resources'}</summary>
      <div className="mt-1 grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">{links(tools)}</div>
    </details>
  </nav>;
}
