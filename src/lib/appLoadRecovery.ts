/** Saved learning is a genuine offline fallback, never an online load-error screen. */
export function appLoadFailureMode(online: boolean): 'retry' | 'offline' {
  return online ? 'retry' : 'offline';
}

/** An explicit offline-reader visit is different from a worker's cached fallback. */
export function shouldResumeOnlineApp(online: boolean, pathname: string): boolean {
  return online && pathname !== '/offline.html';
}