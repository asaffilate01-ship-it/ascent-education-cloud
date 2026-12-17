import { acquisitionChannels } from './januaryCampaign';

export const tutorIntakeOpen =
  import.meta.env.VITE_UNIPATHWAY_TUTOR_INTAKE_ENABLED === 'true' &&
  !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

export function teachingApplication(params = new URLSearchParams()) {
  const channel = acquisitionChannels.find(
    (value) => value === params.get('channel'),
  );
  return '/teach-with-us/apply' + (channel ? '?channel=' + channel : '');
}
