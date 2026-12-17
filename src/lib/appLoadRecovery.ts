/** Saved learning is a genuine offline fallback, never an online load-error screen. */
export function appLoadFailureMode(online: boolean): 'retry' | 'offline' {
  return online ? 'retry' : 'offline';
}

/** An explicit offline-reader visit is different from a worker's cached fallback. */
export function shouldResumeOnlineApp(online: boolean, pathname: string): boolean {
  return online && pathname !== '/offline.html';
}

export const MAX_IMPORT_RETRIES = 3;
export const MAX_AUTO_RELOADS = 4;
export type AppLoadRecoveryStep = 'offline' | 'retry-import' | 'reload-when-reachable' | 'manual';

/**
 * What to do after the app module fails to load. While online (for example the
 * preview waking up or a new release going out) keep recovering automatically:
 * retry the import, then wait for the site to answer and reload. Ask the visitor
 * to retry by hand only after several automatic reloads have also failed.
 */
export function appLoadRecoveryStep(online: boolean, importAttempts: number, reloads: number): AppLoadRecoveryStep {
  if (appLoadFailureMode(online) === 'offline') return 'offline';
  if (importAttempts < MAX_IMPORT_RETRIES) return 'retry-import';
  if (reloads < MAX_AUTO_RELOADS) return 'reload-when-reachable';
  return 'manual';
}

/** Resolves true once the site answers a fresh request, false if it never does in time. */
export async function waitUntilSiteAnswers(
  probe: () => Promise<boolean>,
  wait: (ms: number) => Promise<void>,
  attempts = 15,
  delayMs = 2000,
): Promise<boolean> {
  for (let i = 0; i < attempts; i += 1) {
    await wait(delayMs);
    try { if (await probe()) return true; } catch { /* still unreachable */ }
  }
  return false;
}
