"use client";

/** Lets any component post a message to the preview iframe. */
let frame: HTMLIFrameElement | null = null;

export function registerPreviewFrame(el: HTMLIFrameElement | null) {
  frame = el;
}

export function postToPreview(msg: Record<string, unknown>) {
  frame?.contentWindow?.postMessage(msg, "*");
}

export function isPreviewSource(source: MessageEventSource | null) {
  return !!frame && source === frame.contentWindow;
}
