import {
  rates,
  type TutorForm,
} from '../../supabase/functions/_shared/tutor-form';
const synonyms: Record<string, string[]> = {
  Maths: ['math', 'mathematics'],
  Computing: ['computer science', 'information technology'],
  AWS: ['amazon web services'],
  AI: ['artificial intelligence'],
  Cybersecurity: ['cyber security'],
  'Generative AI': ['genai', 'chatgpt', 'claude', 'gemini'],
  'Machine learning': ['ML'],
  'Accounting and finance': ['accounting', 'finance'],
  'Web development': ['frontend', 'front end', 'web developer'],
  Trading: ['forex', 'equities', 'commodities'],
  'English language': ['English', 'ESL'],
};
const words = (s: string) =>
  ' ' +
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim() +
  ' ';
export function tutorMatch(a: TutorForm) {
  const cv = words(String(a.cv));
  const mentions = (s: string) =>
    s !== 'Other' &&
    [s, ...(synonyms[s] || [])].some((term) => cv.includes(words(term)));
  const chosen = a.subjects as string[];
  return {
    mentioned: chosen.filter(mentions),
    check: chosen.filter((s) => !mentions(s)),
    skills: (a.skills as string[]).filter(mentions),
    equipment: (a.modes as string[]).some((x) => x !== 'Jhelum centre')
      ? [
          'Computer',
          'Webcam',
          'Headset',
          'Reliable internet',
          'Quiet space',
        ].filter((x) => !a.equipment.includes(x))
      : [],
  };
}
export function compareRate(
  a: TutorForm,
  unit: keyof typeof rates,
  min: string,
  max: string,
) {
  if (!a[unit]) return 'Rate to discuss';
  if (![min, max].every((s) => /^[1-9]\d{0,6}$/.test(s)) || +max < +min)
    return 'Enter the agreed minimum and maximum for this session length.';
  return +a[unit] < +min
    ? 'Request below band'
    : +a[unit] > +max
      ? 'Request above band'
      : 'Request within band';
}
