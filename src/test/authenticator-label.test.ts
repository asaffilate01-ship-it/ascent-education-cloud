import { expect, it } from 'vitest';
import { authenticatorLabel, authenticatorUri } from '@/lib/authenticatorLabel';

it('labels jobs consistently and preserves the issued TOTP parameters', () => {
  const email = 'Jobs@UniPathway.pk';
  const label = authenticatorLabel(email);
  expect(label).toEqual({
    issuer: 'unipathway',
    friendlyName: 'unipathway: jobs',
  });
  const otp = new URL(
    authenticatorUri(
      'otpauth://totp/old?secret=TESTONLY&issuer=old&algorithm=SHA1&digits=6&period=30',
      email,
    ),
  );
  expect(decodeURIComponent(otp.pathname)).toBe('/unipathway: jobs');
  expect(Object.fromEntries(otp.searchParams)).toEqual({
    secret: 'TESTONLY',
    issuer: 'unipathway',
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
});
it('uses each institutional account and rejects non-TOTP links', () => {
  expect(authenticatorLabel('hr@unipathway.pk').friendlyName).toBe(
    'unipathway: hr',
  );
  expect(() => authenticatorUri('https://example.invalid/')).toThrow();
});
