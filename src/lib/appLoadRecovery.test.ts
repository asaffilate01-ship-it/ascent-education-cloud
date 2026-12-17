import { describe, expect, it } from 'vitest';
import { appLoadFailureMode, appLoadRecoveryStep, isPageFileLoadError, nextPageReloadRecord, shouldResumeOnlineApp, waitUntilSiteAnswers } from './appLoadRecovery';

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
  it('keeps recovering automatically while online before asking the visitor to retry', () => {
    expect(appLoadRecoveryStep(true, 0, 0)).toBe('retry-import');
    expect(appLoadRecoveryStep(true, 3, 0)).toBe('reload-when-reachable');
    expect(appLoadRecoveryStep(true, 3, 3)).toBe('reload-when-reachable');
    expect(appLoadRecoveryStep(true, 3, 4)).toBe('manual');
    expect(appLoadRecoveryStep(false, 0, 0)).toBe('offline');
  });
  it('reloads only once the site answers again', async () => {
    const answers = [false, false, true];
    let probes = 0;
    const wait = () => Promise.resolve();
    expect(await waitUntilSiteAnswers(async () => answers[probes++], wait)).toBe(true);
    expect(probes).toBe(3);
    expect(await waitUntilSiteAnswers(async () => { throw new Error('down'); }, wait, 4)).toBe(false);
  });
  it('reopens a page whose file failed to download, but not a page with its own fault', () => {
    expect(isPageFileLoadError('Failed to fetch dynamically imported module: https://unipathway.pk/assets/Student.js')).toBe(true);
    expect(isPageFileLoadError("Cannot read properties of undefined (reading 'name')")).toBe(false);
  });
  it('stops reopening the same page automatically after two tries', () => {
    expect(nextPageReloadRecord(null, '/student')).toBe('/student|1');
    expect(nextPageReloadRecord('/student|1', '/student')).toBe('/student|2');
    expect(nextPageReloadRecord('/student|2', '/student')).toBeNull();
    expect(nextPageReloadRecord('/student|2', '/courses')).toBe('/courses|1');
  });
});
