import {useState} from 'react';

const fields = ['Spend (PKR)', 'Enquiries', 'Booked', 'Attended', 'Paid students'] as const;
export function intakeMetrics(values: string[]) {
  if (values.length !== fields.length || values.some(v => !/^\d{1,9}$/.test(v))) return null;
  const [spend, leads, booked, attended, paid] = values.map(Number);
  if (paid > attended || attended > booked || booked > leads) return null;
  return {
    conversion: leads ? (paid * 100 / leads).toFixed(1) + '%' : '—',
    attendance: booked ? (attended * 100 / booked).toFixed(1) + '%' : '—',
    cost: paid ? 'PKR ' + Math.round(spend / paid).toLocaleString('en-GB') : '—'
  };
}

export default function IntakePlanner() {
  const [values, setValues] = useState(['60000','240','120','72','24']);
  const metrics = intakeMetrics(values);
  return <details className="rounded-2xl border bg-card p-4 sm:p-5">
    <summary className="cursor-pointer font-semibold py-2">Plan a student intake</summary>
    <p className="my-3 text-sm text-muted-foreground">Example only. Enter whole numbers for one campaign and count each student once. Changes stay on this page and do not affect LMS records.</p>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {fields.map((field,i) => <label key={field} className="text-sm font-medium">{field}
        <input inputMode="numeric" maxLength={9} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3 tabular-nums" value={values[i]}
          onChange={e => setValues(values.map((v,j) => j===i ? e.target.value : v))}/>
      </label>)}
    </div>
    <div aria-live="polite" className="mt-4 rounded-xl bg-secondary p-3 text-sm">
      {metrics ? <dl className="grid gap-3 sm:grid-cols-3">
        {Object.entries({'Booking attendance':metrics.attendance,'Enquiry to paid':metrics.conversion,'Cost per paid student':metrics.cost}).map(([label,value]) =>
          <div key={label}><dt>{label}</dt><dd className="text-lg font-semibold tabular-nums">{value}</dd></div>)}
      </dl> : 'Enter whole numbers. Each stage must be equal to or smaller than the preceding stage, starting with enquiries.'}
    </div>
  </details>;
}
