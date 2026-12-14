import { describe, expect, it } from 'vitest';
import { appLoadFailureMode, shouldResumeOnlineApp } from './appLoadRecovery';

describe('app loading recovery', () => {
  it('keeps online loading failures out of Saved learning', () => {
    expect(appLoadFailureMode(true)).toBe('retry');
  });
  it('preserves Saved learning for an offline loading failure', () => {
    expect(appLoadFailureMode(false)).toBe('offline');
  });
  it('resumes the online app when a cached reader is served as the homepage', () => {
    expect(shouldResumeOnlineApp(true, '/')).toBe(true);
  });
  it('resumes the requested online dashboard rather than substituting saved learning', () => {
    expect(shouldResumeOnlineApp(true, '/student')).toBe(true);
  });
  it('preserves deliberate reader visits and genuinely offline pages', () => {
    expect(shouldResumeOnlineApp(true, '/offline.html')).toBe(false);
    expect(shouldResumeOnlineApp(false, '/')).toBe(false);
  });
});