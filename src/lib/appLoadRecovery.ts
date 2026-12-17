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

/** True when a page's own file failed to download, as opposed to a fault inside the page. */
export function isPageFileLoadError(message: string): boolean {
  return /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk \S+ failed/i.test(message);
}

export const MAX_PAGE_RELOADS = 2;
/** Counts automatic reloads per address so a page that is truly broken cannot reload forever. */
export function nextPageReloadRecord(stored: string | null, pathname: string): string | null {
  const [path, count] = (stored ?? '').split('|');
  const used = path === pathname ? Number(count) || 0 : 0;
  return used < MAX_PAGE_RELOADS ? `${pathname}|${used + 1}` : null;
}

/** Browser helper: wait for the site to answer a fresh request, then reload. Resolves false if it never answers. */
export async function reloadWhenSiteAnswers(beforeReload?: () => void): Promise<boolean> {
  const probe = () => fetch(`/brand/unipathway-mark.svg?wake=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok);
  const ok = await waitUntilSiteAnswers(probe, ms => new Promise(r => setTimeout(r, ms)));
  if (!ok) return false;
  beforeReload?.();
  window.location.reload();
  return true;
}
