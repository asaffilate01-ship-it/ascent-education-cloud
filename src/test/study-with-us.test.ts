import { describe, it, expect } from 'vitest';
import {
  areas,
  cleanStudy,
} from '../../supabase/functions/_shared/study-profile';
import {
  parsePublicMessage,
  publicMessageEmails,
} from '../../supabase/functions/_shared/unipathway-public-message';
const profile = {
  role: 'Parent',
  learner: 'Private Learner',
  age: '15',
  city: 'Jhelum',
  status: 'At school',
  highest: 'Class 9',
  english: 'Intermediate',
  area: 'tuition',
  level: 'Class 10',
  course: 'Biology',
  stage: 'BISE',
  devices: 'Tablet',
  mode: 'Online',
  internet: 'Reliable',
  load: 'Part time',
  availability: 'Weekends',
  start: 'As soon as possible',
  payer: 'Sponsor',
  goal: 'Pass an exam',
  support: 'Private maths note',
  contact: 'Example Guardian',
  email: 'parent@example.invalid',
  phone: '+923000000000',
  preference: 'Email',
};
const base = {
  channel: 'admissions',
  tenant_slug: 'unipathway',
  request_id: '12345678-1234-4234-8234-123456789abc',
  privacy_acknowledged: true,
  captcha_token: 'synthetic-only-test-token',
  study_profile: profile,
};
describe('Study with us', () => {
  it.each(Object.keys(areas))(
    'accepts %s and keeps academic details out of both emails',
    (area) => {
      const msg = parsePublicMessage({
        ...base,
        study_profile: cleanStudy({ ...profile, area }),
      });
      expect(msg?.payload.name).toBe(profile.contact);
      expect(msg?.payload.study_profile?.support).toBe(profile.support);
      const mail = publicMessageEmails(msg!);
      expect(mail.team.to).toEqual(['admissions@unipathway.pk']);
      expect(mail.receipt.to).toEqual([profile.email]);
      expect(mail.receipt.html).toContain(base.request_id);
      expect(JSON.stringify(mail)).not.toMatch(
        /Private Learner|Private maths note|Sponsor|BISE/,
      );
    },
  );
  it('requests an ACCA stage when relevant', () => {
    const study_profile = cleanStudy({
      ...profile,
      area: 'finance',
      course: 'ACCA',
      stage: 'Preparing for FA',
    });
    expect(parsePublicMessage({ ...base, study_profile })).toBeNull();
    expect(
      parsePublicMessage({
        ...base,
        study_profile: { ...study_profile, acca: 'Applied Knowledge' },
      }),
    ).toBeTruthy();
  });
  it('rejects forged and incomplete profiles', () => {
    for (const patch of [
      { age: '-1' },
      { contact: '' },
      { area: 'constructor' },
      { level: '' },
      { whatsapp: 'xyz' },
      { preference: 'WhatsApp' },
      { phone: '123' },
      { start: 'Fixed date', date: '2020-01-01' },
      { start: 'Fixed date', date: '2099-02-30' },
      { availability: '' },
      { internet: '' },
      { stage: '' },
      { role: 'Parent\nBcc' },
      { approved: 'true' },
    ]) {
      expect(
        parsePublicMessage({
          ...base,
          study_profile: { ...profile, ...patch },
        }),
      ).toBeNull();
    }
    for (const patch of [
      { tenant_slug: 'other' },
      { privacy_acknowledged: false },
      { channel: 'recruitment' },
      { email: 'override@example.invalid' },
    ])
      expect(parsePublicMessage({ ...base, ...patch })).toBeNull();
  });
});
