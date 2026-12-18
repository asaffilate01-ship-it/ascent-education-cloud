export const maxTuitionSubjects = 4;
export const sessionsPerWeek = 3;
export const sessionMinutes = 45;
export const tuitionSchedule = `${sessionsPerWeek} sessions per week per subject · ${sessionMinutes} minutes each`;
export const tuitionMoney = (value: number) =>
  'PKR ' + value.toLocaleString('en-GB');
export const tuitionBase = (rate: number) =>
  tuitionMoney(rate) + ' per month for 2 subjects';

/** Only the two-subject package has an advertised monthly price. */
export function tuitionQuote(count: number, rate: number) {
  if (count !== 2 || !Number.isSafeInteger(rate) || rate <= 0) return null;
  const sessions = count * sessionsPerWeek;
  return { count, monthly: rate, sessions, minutes: sessions * sessionMinutes };
}
export function tuitionSummary(count: number, rate: number) {
  if (!Number.isInteger(count) || count < 1 || count > maxTuitionSubjects)
    return 'Ask admissions for a quote';
  const price = tuitionQuote(count, rate);
  return [
    count + ' subject' + (count === 1 ? '' : 's'),
    price ? tuitionMoney(price.monthly) + '/month' : 'Quote requested',
    count * sessionsPerWeek + ' × ' + sessionMinutes + ' min weekly',
  ].join(' · ');
}

/** Keep the exam level visible in a narrow native select. */
export const compactTuitionLabel = (label: string) =>
  label
    .replace('International board · ', '')
    .replace('Pakistan board · ', 'Pakistan · ');
