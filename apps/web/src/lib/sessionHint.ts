const KEY = 'signedIn';

/**
 * Remembers that this browser had a session, so the home page can be shown to new
 * visitors at once instead of behind the session check. Only a rendering hint: the
 * session itself is the httpOnly cookie, and the API decides who is signed in.
 */
export function rememberSession(signedIn: boolean): void {
  if (signedIn) localStorage.setItem(KEY, '1');
  else localStorage.removeItem(KEY);
}

export function hadSession(): boolean {
  return localStorage.getItem(KEY) === '1';
}
