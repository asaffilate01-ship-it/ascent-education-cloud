import { CalendarDays, Clock, GraduationCap, Monitor, Wallet } from 'lucide-react';
import {Link} from 'react-router-dom';
type Props = {course:string; compact?:boolean; entry?:string; duration?:string; delivery?:string; fees?:string; intake?:string};
export default function CourseAtAGlance({course, compact=false, entry='Admissions will check your previous study and starting level.', duration='Confirm the duration for your selected course and study pace.', delivery='Online and in-class options; confirm availability for your chosen course.', fees='Request the full fee breakdown before enrolling.', intake='Ask admissions for the next available start date.'}:Props) {
 return <section aria-label={`${course}: course summary`} className="rounded-xl border bg-card p-5">
  <h2 className="text-lg font-bold">Before you enrol</h2>
  <dl className={compact ? "mt-4 space-y-3" : "mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>
    {([
      ['Entry requirements',entry,GraduationCap],
      ['Duration',duration,Clock],
      ['Delivery',delivery,Monitor],
      ['Fees',fees,Wallet],
      ['Next intake',intake,CalendarDays],
    ] as const).map(([label,value,Icon])=>
      <div key={label} className={compact ? 'min-w-0' : 'min-w-0 rounded-xl border bg-background p-4'}>
        <dt className="flex items-center gap-2 text-sm font-bold"><Icon className="size-4 shrink-0 text-primary" aria-hidden/>{label}</dt>
        <dd className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]">{value}</dd>
      </div>)}
  </dl>
  {!compact && <Link className="mr-4 mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground" to="/find-a-course">Compare online and in-class fees</Link>}
  <Link className="mt-4 inline-flex min-h-11 items-center font-semibold underline" to={`/contact?${new URLSearchParams({course})}`}>Ask about {course} →</Link>
 </section>;
}
