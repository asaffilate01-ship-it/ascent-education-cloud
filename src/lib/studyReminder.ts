import { parseZonedAcademicTimestamp } from '@/lib/academicTime';
export type Slot =
  | { start: unknown; kind: 'class'; end: unknown }
  | { start: unknown; kind: 'deadline' };
const utc = (ms: number) =>
  new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
export function calendarSlot(slot: Slot, now: number) {
  const start = parseZonedAcademicTimestamp(slot.start);
  if (start === null || start <= now) return null;
  const end =
    slot.kind === 'class' ? parseZonedAcademicTimestamp(slot.end) : undefined;
  if (end === null || (end !== undefined && end <= start)) return null;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UniPathway//Study reminder//EN',
    'BEGIN:VEVENT',
    'UID:' + slot.kind + '-' + utc(start) + '@unipathway.pk',
    'DTSTAMP:' + utc(now),
    'DTSTART:' + utc(start),
    ...(end === undefined ? [] : ['DTEND:' + utc(end)]),
    'CLASS:PRIVATE',
    'SUMMARY:' + (slot.kind === 'class' ? 'Scheduled class' : 'Coursework due'),
    'DESCRIPTION:Check UniPathway for changes.',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Study reminder',
    slot.kind === 'class' ? 'TRIGGER:-PT15M' : 'TRIGGER:-PT1H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
