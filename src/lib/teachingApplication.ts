import { acquisitionChannels } from './januaryCampaign';

export function teachingApplication(params = new URLSearchParams()) {
  const channel = acquisitionChannels.find(
    (value) => value === params.get('channel'),
  );
  return '/teach-with-us/apply' + (channel ? '?channel=' + channel : '');
}
