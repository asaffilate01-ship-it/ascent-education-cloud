import { formatPkr, type FeeMode, type FeeOption } from '@/lib/januaryFees';
import { tradingPrice } from '@/lib/courseCampaigns';
import { tuitionBase } from '@/lib/tuitionPricing';

export type Rates = { band?: FeeOption; tradingId?: string; tuition?: boolean };
export function feeLabel({band, tradingId, tuition}: Rates, mode: FeeMode) {
  if (tradingId) return tradingPrice(tradingId, mode);
  if (!band) return 'Ask for fees';
  return tuition ? tuitionBase(band[mode]) : formatPkr(band[mode]) + ' / ' + band.unit;
}
