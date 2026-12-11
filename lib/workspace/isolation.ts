/**
 * WebContainers need `crossOriginIsolated`, which only applies to a page that was
 * loaded as a full document with COOP/COEP headers. A client-side (soft) navigation
 * from a non-isolated page keeps the old, non-isolated document, so the preview
 * can't boot until the page is reloaded.
 */

const FLAG = "forgely:isolation-reload";

/** Navigate to an isolated route with a full document load. */
export function hardNavigate(href: string, replace = false) {
  if (replace) window.location.replace(href);
  else window.location.assign(href);
}

/**
 * Returns true when the page is isolated (or a reload already failed to fix it, in which
 * case the caller should continue and show the "unsupported" state).
 * Returns false when it triggered a reload; the caller should stop.
 */
export function ensureIsolated(): boolean {
  if (typeof window === "undefined") return true;
  if (window.crossOriginIsolated) {
    sessionStorage.removeItem(FLAG);
    return true;
  }
  const path = window.location.pathname;
  if (sessionStorage.getItem(FLAG) === path) {
    // We already reloaded once for this path and it still isn't isolated: the browser really can't.
    sessionStorage.removeItem(FLAG);
    return true;
  }
  sessionStorage.setItem(FLAG, path);
  window.location.reload();
  return false;
}
