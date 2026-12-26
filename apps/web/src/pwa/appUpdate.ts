import { useSyncExternalStore } from 'react';

const CHECK_EVERY_MS = 60 * 60 * 1000;

let updateReady = false;
let hidden = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/**
 * Registers the service worker and watches for a new version of the app.
 *
 * A new worker takes over as soon as it is downloaded (skipWaiting and
 * clientsClaim in vite.config.ts), so any reload opens the new version. This
 * page keeps running the old code until then: it is never reloaded by itself,
 * because someone may be in the middle of a form.
 */
export async function watchForUpdates(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;

  // On the very first visit a worker takes over too, but there was no older version.
  let hadWorker = serviceWorker.controller != null;
  serviceWorker.addEventListener('controllerchange', () => {
    if (hadWorker) {
      updateReady = true;
      hidden = false;
      notify();
    }
    hadWorker = true;
  });

  let registration: ServiceWorkerRegistration;
  try {
    registration = await serviceWorker.register('/sw.js');
  } catch {
    return; // The app works without it, only not offline.
  }

  // Browsers look for a new worker only when a page opens, and an installed
  // app can stay open for days. Offline, the check fails and the next one counts.
  const check = () => void registration.update().catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  setInterval(() => {
    check();
    if (hidden) {
      hidden = false; // "Later" lasts until the next hourly check.
      notify();
    }
  }, CHECK_EVERY_MS);
}

export function hideUpdateNotice(): void {
  hidden = true;
  notify();
}

/** Whether to tell the user that a newer version than the one on screen is ready. */
export function useUpdateNotice(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => updateReady && !hidden,
  );
}
