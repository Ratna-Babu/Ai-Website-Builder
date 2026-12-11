"use client";

/**
 * Thumbnail capture in a dedicated desktop-sized frame.
 *
 * The visible preview can be any width (narrow panel, tablet/phone mode) and may
 * be scrolled or mid-edit, so thumbnails taken from it looked unlike the real
 * site. Instead we load the app's home page in a hidden-but-rendered 1280×800
 * iframe, let the bridge wait until the page has settled, and take the shot there.
 *
 * The frame stays inside the viewport (scaled down, almost transparent) because
 * browsers throttle off-screen cross-origin frames, which would stall animations
 * and timers the capture waits on.
 */

const VIEWPORT = { width: 1280, height: 800 };
const OUTPUT_WIDTH = 960;
const TIMEOUT_MS = 45_000;

let inFlight: Promise<string> | null = null;

export function captureThumbnail(previewUrl: string): Promise<string> {
  // One at a time; a second request while one runs gets the same result.
  return (inFlight ??= run(previewUrl).finally(() => {
    inFlight = null;
  }));
}

function run(previewUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.title = "Thumbnail capture";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.src = new URL("/", previewUrl).toString();
    Object.assign(frame.style, {
      position: "fixed",
      right: "0",
      bottom: "0",
      width: `${VIEWPORT.width}px`,
      height: `${VIEWPORT.height}px`,
      border: "0",
      transform: "scale(0.01)",
      transformOrigin: "100% 100%",
      opacity: "0.01",
      pointerEvents: "none",
      zIndex: "-1",
    } satisfies Partial<CSSStyleDeclaration>);

    let settled = false;
    const finish = (err: Error | null, dataUrl?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      frame.remove();
      if (err) reject(err);
      else resolve(dataUrl!);
    };

    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.contentWindow) return;
      const d = e.data as { source?: string; type?: string; dataUrl?: string; error?: string };
      if (d?.source !== "vb-bridge") return;
      // vb:ready can arrive more than once (Vite may reload while optimising deps);
      // the bridge ignores a capture request while one is already running.
      if (d.type === "vb:ready") frame.contentWindow?.postMessage({ type: "vb:capture", width: OUTPUT_WIDTH }, "*");
      else if (d.type === "vb:capture-result") {
        if (d.dataUrl?.startsWith("data:image/")) finish(null, d.dataUrl);
        else finish(new Error(d.error || "Capture failed"));
      }
    };

    const timer = setTimeout(() => finish(new Error("Capture timed out")), TIMEOUT_MS);
    window.addEventListener("message", onMessage);
    document.body.appendChild(frame);
  });
}
