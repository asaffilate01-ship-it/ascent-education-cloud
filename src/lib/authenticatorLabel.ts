import { institutionalEmail } from './institutionalAuth';

export function authenticatorLabel(email?: string) {
  const account =
    institutionalEmail(email)?.split('@')[0] ??
    email?.trim().replace(/[:\r\n]/g, '') ??
    '';
  const issuer = 'unipathway';
  return { issuer, friendlyName: issuer + ': ' + (account || 'account') };
}

// Relabel locally so the account secret never leaves the enrolment page.
export function authenticatorUri(uri: string, email?: string) {
  const { issuer, friendlyName } = authenticatorLabel(email);
  const otp = new URL(uri);
  if (
    otp.protocol !== 'otpauth:' ||
    otp.host !== 'totp' ||
    !otp.searchParams.get('secret')
  ) {
    throw new Error('Invalid authenticator enrolment');
  }
  otp.pathname = '/' + encodeURIComponent(friendlyName).replace('%3A', ':');
  otp.searchParams.set('issuer', issuer);
  return otp.toString();
}
