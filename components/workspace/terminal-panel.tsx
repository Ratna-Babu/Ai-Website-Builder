"use client";

import "@xterm/xterm/css/xterm.css";

import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

import { runtime } from "@/lib/webcontainer/runtime";

export function TerminalPanel() {
  const ref = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const [{ Terminal }, { FitAddon }] = await Promise.all([import("@xterm/xterm"), import("@xterm/addon-fit")]);
      if (disposed || !ref.current) return;
      const dark = resolvedTheme !== "light";
      const term = new Terminal({
        convertEol: true,
        disableStdin: true,
        fontSize: 12,
        fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
        theme: dark
          ? { background: "#00000000", foreground: "#d4d4d8", cursor: "#00000000" }
          : { background: "#00000000", foreground: "#27272a", cursor: "#00000000" },
        allowTransparency: true,
        scrollback: 5000,
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.open(ref.current);
      fit.fit();
      term.write(runtime.log);
      const off = runtime.output.on((d) => term.write(d));
      const ro = new ResizeObserver(() => {
        try {
          fit.fit();
        } catch {
          /* ignore */
        }
      });
      ro.observe(ref.current);
      cleanup = () => {
        off();
        ro.disconnect();
        term.dispose();
      };
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, [resolvedTheme]);

  return <div ref={ref} className="h-full w-full overflow-hidden px-2 py-1" />;
}
