import { useCallback, useEffect, useRef, useState } from 'react';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** Whether this device wants motion. No answer (tests, very old browsers) counts as no. */
function motionAllowed(): boolean {
  return typeof window.matchMedia === 'function' && !window.matchMedia(REDUCED_MOTION).matches;
}

export interface Playback {
  /** False when the visitor's device asks for reduced motion: show no playback control then. */
  available: boolean;
  /** The demonstration is on, though it may be waiting off screen or under the mouse. */
  playing: boolean;
  /** Advance now: playing, on screen, and nobody is about to use it. */
  running: boolean;
  start: () => void;
  stop: () => void;
  /** One step of the round is done; the last one ends it. */
  step: () => void;
  /** Spread on the demonstrated element. Tapping, clicking or focusing it hands it to the visitor. */
  props: {
    ref: React.RefObject<HTMLDivElement | null>;
    onPointerDownCapture: (e: React.SyntheticEvent) => void;
    onPointerUpCapture: (e: React.SyntheticEvent) => void;
    onFocusCapture: (e: React.SyntheticEvent) => void;
    onPointerEnter: (e: React.PointerEvent) => void;
    onPointerLeave: () => void;
  };
}

/**
 * Drives a part of the home page that demonstrates itself, for one round of
 * `steps`: it plays only while it can be seen, waits while the mouse or a finger
 * is on it, and stops as soon as the visitor uses it.
 */
export function usePlayback(steps: number): Playback {
  const ref = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(motionAllowed);
  const [stepsLeft, setStepsLeft] = useState(() => (motionAllowed() ? steps : 0));
  const [visible, setVisible] = useState(false);
  const [held, setHeld] = useState(false);
  const playing = stepsLeft > 0;

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(REDUCED_MOTION);
    const onChange = () => {
      setAvailable(!query.matches);
      if (query.matches) setStepsLeft(0);
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver !== 'function') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.5), { threshold: 0.5 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const start = useCallback(() => {
    // The mouse is on the button that was just pressed, which must not hold playback back.
    setHeld(false);
    setStepsLeft(steps);
  }, [steps]);
  const stop = useCallback(() => setStepsLeft(0), []);
  const step = useCallback(() => setStepsLeft((n) => Math.max(0, n - 1)), []);
  // The play/pause button sits inside the element it controls, so its own events do not count as using it.
  const isUse = (e: React.SyntheticEvent) => !(e.target as Element).closest('[data-playback-control]');
  const onUse = (e: React.SyntheticEvent) => {
    if (isUse(e)) setStepsLeft(0);
  };

  return {
    available,
    playing,
    running: playing && visible && !held,
    start,
    stop,
    step,
    props: {
      ref,
      // A finger that goes on to scroll the page gets pointercancel, not pointerup, so passing by is not using it.
      onPointerDownCapture: (e) => {
        if (isUse(e)) setHeld(true);
      },
      onPointerUpCapture: onUse,
      onFocusCapture: onUse,
      onPointerEnter: (e) => setHeld(e.pointerType === 'mouse'),
      onPointerLeave: () => setHeld(false),
    },
  };
}
