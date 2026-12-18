import { it, expect, vi, afterEach } from 'vitest';
import { emptyForm } from '../../supabase/functions/_shared/tutor-form';
import {
  saveTutorDraft,
  readTutorDraft,
  forgetTutorDraft,
} from '@/lib/tutorDraft';
afterEach(() => {
  vi.restoreAllMocks();
  forgetTutorDraft();
});
it('keeps only an unsigned draft in the tab, then rejects and removes expired data', () => {
  const form = {
    ...emptyForm(),
    name: 'Synthetic',
    cv: 'A CV',
    signature: 'Synthetic',
    consent: 'yes',
    subjects: ['Maths'],
  };
  expect(saveTutorDraft(form, 5, '')).toBe(true);
  expect(readTutorDraft()).toMatchObject({
    step: 4,
    answers: { cv: 'A CV', signature: '', consent: '', subjects: ['Maths'] },
  });
  expect(JSON.stringify(localStorage)).not.toContain('Synthetic');
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 86400001);
  expect(readTutorDraft()).toBeNull();
  expect(JSON.stringify(sessionStorage)).not.toContain('Synthetic');
});
it('allows deletion and handles disabled storage', () => {
  saveTutorDraft(emptyForm(), 0, '');
  expect(forgetTutorDraft()).toBe(true);
  expect(readTutorDraft()).toBeNull();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  expect(saveTutorDraft(emptyForm(), 0, '')).toBe(false);
});
