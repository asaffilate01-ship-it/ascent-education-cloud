import { it, expect } from 'vitest';
import { demoSurfaceAllowed } from '@/lib/demoAccess';

it('excludes demo surfaces from the live domain, previews and native packages', () => {
  const ref = 'a'.repeat(20);
  const url = 'https://' + ref + '.supabase.co';
  for (const host of [
    'unipathway.pk',
    'www.unipathway.pk',
    'app.lovable.app',
    'demo.unipathway.pk.invalid',
    'localhost',
    '127.0.0.1',
  ]) {
    expect(demoSurfaceAllowed(host, url, ref, false)).toBe(false);
  }
  expect(demoSurfaceAllowed('unipathway.pk', url, ref, true)).toBe(false);
  expect(demoSurfaceAllowed('demo.unipathway.pk', url, ref, false)).toBe(true);
  expect(
    demoSurfaceAllowed('demo.unipathway.pk', url, 'b'.repeat(20), false),
  ).toBe(false);
  expect(demoSurfaceAllowed('127.0.0.1', url, ref, true)).toBe(true);
});
