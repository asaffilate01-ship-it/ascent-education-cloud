import { calendarSlot, type Slot } from '@/lib/studyReminder';
export default function StudyReminder(slot: Slot) {
  const data = calendarSlot(slot, Date.now());
  if (!data) return null;
  return (
    <details className="text-sm">
      <summary className="min-h-11 cursor-pointer py-3 underline">
        Save a calendar reminder
      </summary>
      <p>
        Only the time and a generic label are included. Your calendar may sync
        this copy. Changes and cancellations need a manual update.
      </p>
      <a
        className="inline-flex min-h-11 items-center font-semibold underline"
        download="study-reminder.ics"
        href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(data)}
      >
        Download .ics file
      </a>
    </details>
  );
}
