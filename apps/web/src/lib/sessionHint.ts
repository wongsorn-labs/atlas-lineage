const KEY = 'hadSession';

/**
 * Whether this browser was signed in last time. It is only a hint for what to
 * paint while the session check is still running (the app's loading screen, or
 * the home page straight away for everyone else); it grants nothing.
 */
export function hadSession(): boolean {
  return localStorage.getItem(KEY) === '1';
}

export function rememberSession(signedIn: boolean): void {
  if (signedIn) localStorage.setItem(KEY, '1');
  else localStorage.removeItem(KEY);
}
