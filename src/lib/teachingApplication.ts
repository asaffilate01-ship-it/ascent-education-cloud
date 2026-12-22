import { selectedSchool } from './schoolRoutes';
import { acquisitionChannels } from './januaryCampaign';

export function teachingApplication(params = new URLSearchParams()) {
  const channel = acquisitionChannels.find(
    (value) => value === params.get('channel'),
  );
  const next = new URLSearchParams();
  if (channel) next.set('channel',channel);
  const school=selectedSchool(params);
  if (school) next.set('school',school.slug);
  return '/teach-with-us/apply' + (next.size ? '?' + next : '');
}
