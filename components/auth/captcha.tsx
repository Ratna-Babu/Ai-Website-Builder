"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile, used by Supabase Auth's bot protection.
 * Only active when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set; enable
 * "Bot and Abuse Protection → Turnstile" in Supabase with the matching secret.
 * Tokens are single-use: remount the widget (change its `key`) after each attempt.
 */
export const CAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
export const captchaEnabled = CAPTCHA_SITE_KEY.length > 0;

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile failed to load")));
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export function Captcha({ onToken }: { onToken: (token: string | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  });

  useEffect(() => {
    if (!captchaEnabled || !ref.current) return;
    let id: string | null = null;
    let alive = true;
    const el = ref.current;
    loadTurnstile()
      .then((ts) => {
        if (!alive) return;
        id = ts.render(el, {
          sitekey: CAPTCHA_SITE_KEY,
          theme: resolvedTheme === "dark" ? "dark" : "light",
          size: "flexible",
          callback: (t: string) => onTokenRef.current(t),
          "expired-callback": () => onTokenRef.current(null),
          "error-callback": () => onTokenRef.current(null),
        });
      })
      .catch(() => onTokenRef.current(null));
    return () => {
      alive = false;
      if (id) window.turnstile?.remove(id);
    };
  }, [resolvedTheme]);

  if (!captchaEnabled) return null;
  return <div ref={ref} className="min-h-[65px]" />;
}
