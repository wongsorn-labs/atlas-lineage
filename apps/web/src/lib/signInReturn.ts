export const CONSENT_PATH = '/oauth/consent';

const KEY = 'signInReturn';

/** Google sign-in leaves the page, so the consent page notes where to come back to. */
export function rememberSignInReturn(): void {
  sessionStorage.setItem(KEY, window.location.pathname + window.location.search);
}

/** Where to go after signing in, used once. Only the consent page can be returned to. */
export function takeSignInReturn(): string {
  const path = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return path?.startsWith(`${CONSENT_PATH}?`) ? path : '/';
}
