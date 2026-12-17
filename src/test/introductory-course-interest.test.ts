import { describe, expect, it } from 'vitest';
import {
  introductoryEnquiryUrl,
  introductoryLandingUrl,
  introductoryPrefill,
} from '@/lib/introductoryLearning';

const params = (path: string) => new URL(path, 'https://unipathway.pk').searchParams;

describe('introductory course interest', () => {
  it.each([
    ['aws', 'AWS Cloud', 'centre'],
    ['python', 'Python', 'online'],
  ] as const)('carries %s from landing to admissions', (id, label, mode) => {
    const landing = params(introductoryLandingUrl('trial', 'technology', 'jhelum', mode, 'google', id));
    expect(landing.get('intro_course')).toBe(id);
    const review = params(introductoryEnquiryUrl('trial', 'technology', 'jhelum', mode, 'evening', 'google', id));
    expect(review.get('mode')).toBe(mode);
    expect(review.get('channel')).toBe('google');
    expect(review.get('market')).toBe('jhelum');
    const draft = introductoryPrefill(review, { introductoryDate: '2026-12-21' }, new Date('2026-12-17T12:00:00Z'));
    expect(draft?.courseId).toBe(id);
    expect(draft?.note).toContain('Course interest: ' + label + '.');
    expect(draft?.note).toContain('Evening (Pakistan time)');
    expect(draft?.preferredDate).toBe('2026-12-21');
  });

  it.each(['aws', 'unknown'])('ignores %s when not allowed for the selected programme', (id) => {
    expect(params(introductoryLandingUrl('trial', 'ielts', 'jhelum', 'centre', 'google', id)).has('intro_course')).toBe(false);
    const review = params(introductoryEnquiryUrl('trial', 'ielts', 'jhelum', 'centre', 'flexible', 'google', id));
    expect(review.has('intro_course')).toBe(false);
    review.set('intro_course', id);
    expect(introductoryPrefill(review)?.note).not.toContain('Course interest:');
  });

  it('keeps centre visits generic even with a valid trial option', () => {
    const review = params(introductoryEnquiryUrl('visit', 'technology', 'jhelum', 'centre', 'flexible', 'google', 'aws'));
    expect(review.has('intro_course')).toBe(false);
    review.set('intro_course', 'aws');
    expect(introductoryPrefill(review)?.courseId).toBeUndefined();
  });
});
