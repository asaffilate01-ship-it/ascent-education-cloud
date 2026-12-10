/** Forecast only: PKR minor units; no posting, settlement or payment authority. */
export const FRANCHISE_RATE_BPS = 2000;
export const ONLINE_AGENT_RATE_BPS = 500;
export const MAX_MINOR = 10_000_000_000;
export function minor(value: string): number {
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value.trim())) throw Error('Enter a non-negative PKR amount with up to two decimal places.');
  const [whole, decimals = ''] = value.trim().split('.');
  const amount = Number(whole) * 100 + Number(decimals.padEnd(2, '0'));
  if (!Number.isSafeInteger(amount) || amount > MAX_MINOR) throw Error('Amount exceeds planning limit.');
  return amount;
}
function checked(value: number) {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_MINOR) throw Error('Invalid minor-unit amount.');
  return value;
}
export interface FranchiseForecast {
  centreGross: number; consultancyGross: number; refunds: number; taxes: number; passThrough: number;
  onlineReferralRevenue: number; rent: number; localStaff: number; lecturerCharge: number; hrCharge: number; otherCosts: number;
}
export function franchiseForecast(input: FranchiseForecast) {
  Object.values(input).forEach(checked);
  const eligible = input.centreGross + input.consultancyGross - input.refunds - input.taxes - input.passThrough;
  if (eligible < 0) throw Error('Adjustments cannot exceed centre and consultancy revenue.');
  const royalty = Math.floor((eligible * FRANCHISE_RATE_BPS + 5000) / 10000);
  const agentCommission = Math.floor((input.onlineReferralRevenue * ONLINE_AGENT_RATE_BPS + 5000) / 10000);
  const branchRevenue = eligible - royalty + agentCommission;
  const costs = input.rent + input.localStaff + input.lecturerCharge + input.hrCharge + input.otherCosts;
  return { eligible, royalty, agentCommission, onlineHq: input.onlineReferralRevenue - agentCommission, branchRevenue, costs,
    branchOperatingResult: branchRevenue - costs, hqCoreIncome: royalty + input.onlineReferralRevenue - agentCommission,
    separateHqCharges: input.lecturerCharge + input.hrCharge };
}
/** Largest remainder allocation of an approved shared lecturer cost, deterministic on centre ID. */
export function allocateLecturerCost(cost: number, cohorts: { centreId: string; students: number }[]) {
  checked(cost);
  if (!cohorts.length || cohorts.length > 1000 || new Set(cohorts.map(c => c.centreId)).size !== cohorts.length ||
      cohorts.some(c => !c.centreId || !Number.isSafeInteger(c.students) || c.students < 0 || c.students > 100000)) throw Error('Invalid cohort allocation.');
  const total = cohorts.reduce((n, c) => n + c.students, 0);
  if (!total) throw Error('An allocation needs at least one student.');
  const shares = cohorts.map(c => {
    const numerator = cost * c.students;
    return { centreId: c.centreId, amount: Math.floor(numerator / total), remainder: numerator % total };
  }).sort((a, b) => b.remainder - a.remainder || (a.centreId < b.centreId ? -1 : a.centreId > b.centreId ? 1 : 0));
  const left = cost - shares.reduce((n, s) => n + s.amount, 0);
  for (let i = 0; i < left; i++) shares[i].amount++;
  return shares.map(({ centreId, amount }) => ({ centreId, amount }));
}
export const formatPkr = (value: number) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format(value / 100);
