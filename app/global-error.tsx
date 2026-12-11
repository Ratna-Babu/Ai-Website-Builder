"use client";

import { useEffect } from "react";

/**
 * Last-resort boundary for errors in the root layout. It replaces the whole
 * document and gets no global CSS, so everything is styled inline and follows
 * the OS colour scheme.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  useEffect(() => console.error(error), [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif", colorScheme: "light dark" }}>
        <title>Something went wrong · Forgely</title>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div style={{ maxWidth: 420 }}>
            <div style={{ fontSize: 32, marginBottom: 12 }} aria-hidden>
              ⚠
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Forgely couldn&apos;t load</h1>
            <p style={{ opacity: 0.7, fontSize: 14, lineHeight: 1.5, marginTop: 8 }}>
              Something went wrong while starting the app. Try again, or reload the page. If it keeps happening, check your connection.
            </p>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 20 }}>
              <button
                onClick={() => retry()}
                style={{ padding: "8px 18px", borderRadius: 999, border: "none", background: "#f97316", color: "white", fontWeight: 600, cursor: "pointer" }}
              >
                Try again
              </button>
              <button
                onClick={() => window.location.reload()}
                style={{ padding: "8px 18px", borderRadius: 999, border: "1px solid currentColor", background: "transparent", color: "inherit", cursor: "pointer", opacity: 0.8 }}
              >
                Reload page
              </button>
            </div>
            {digest && <p style={{ marginTop: 24, fontFamily: "ui-monospace, monospace", fontSize: 11, opacity: 0.5 }}>Error reference: {digest}</p>}
          </div>
        </main>
      </body>
    </html>
  );
}
