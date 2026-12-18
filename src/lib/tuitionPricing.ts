export const maxTuitionSubjects = 4;
export const sessionsPerWeek = 3;
export const sessionMinutes = 45;
export const tuitionSchedule = `${sessionsPerWeek} sessions per week per subject · ${sessionMinutes} minutes each`;
export const tuitionMoney = (value: number) =>
  'PKR ' + value.toLocaleString('en-GB');
export const tuitionBase = (rate: number) =>
  tuitionMoney(rate) + ' per subject per month';
const discounts = [0, 10, 20, 30] as const;

/** Apply one band to the entire monthly subject fee for one learner. */
export function tuitionQuote(count: number, rate: number) {
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > maxTuitionSubjects ||
    !Number.isSafeInteger(rate) ||
    rate <= 0
  )
    return null;
  const discount = discounts[count - 1];
  const subtotal = rate * count;
  const saving = (subtotal * discount) / 100;
  const sessions = count * sessionsPerWeek;
  return {
    count,
    discount,
    subtotal,
    saving,
    monthly: subtotal - saving,
    sessions,
    minutes: sessions * sessionMinutes,
  };
}
export function tuitionSummary(count: number, rate: number) {
  const price = tuitionQuote(count, rate);
  if (!price) return tuitionBase(rate);
  return [
    price.count + ' subject' + (price.count === 1 ? '' : 's'),
    tuitionMoney(price.monthly) + '/month',
    price.discount ? price.discount + '% off' : '',
    price.sessions + ' × ' + sessionMinutes + ' min weekly',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Keep the exam level visible in a narrow native select. */
export const compactTuitionLabel = (label: string) =>
  label
    .replace('International board · ', '')
    .replace('Pakistan board · ', 'Pakistan · ');
