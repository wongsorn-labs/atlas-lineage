/** Whether something between `target` and the page can scroll, so a drag that starts on it has something to move. */
function isInsideScroller(target: Element): boolean {
  for (let el: Element | null = target; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(el);
    if (/auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight) return true;
    if (/auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

/** Whether `target` is a text field with text selected, whose selection handles are moved by dragging. */
function hasSelectedText(target: Element): boolean {
  return (
    (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
    target.selectionStart !== target.selectionEnd
  );
}

function blockPageDrag(event: TouchEvent) {
  const { target } = event;
  if (!event.cancelable || !(target instanceof Element)) return;
  // Pinching, and moving around a page that is zoomed in, must keep working.
  if (event.touches.length > 1 || (window.visualViewport?.scale ?? 1) > 1.01) return;
  if (target.closest('input[type="range"]') || hasSelectedText(target) || isInsideScroller(target)) return;
  event.preventDefault();
}

/**
 * Stops a finger from dragging the page behind a dialog. Base UI locks the page
 * with `overflow: hidden`, which iOS Safari ignores while its toolbar is
 * collapsed or the keyboard is open. Scrollers inside the dialog keep working;
 * they need `overscroll-contain` so that reaching their end does not move the page.
 */
export function lockPageDrag(): () => void {
  document.addEventListener('touchmove', blockPageDrag, { passive: false });
  return () => document.removeEventListener('touchmove', blockPageDrag);
}
