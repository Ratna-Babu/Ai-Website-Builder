"use client";

import type { FileSystemTree, WebContainer, WebContainerProcess } from "@webcontainer/api";

import { BRIDGE_SCRIPT } from "@/lib/visual-edit/bridge";
import type { FileMap } from "@/lib/types";

export type RuntimeStatus = "idle" | "booting" | "installing" | "starting" | "ready" | "error" | "unsupported";

type Listener<T> = (v: T) => void;

class Emitter<T> {
  private listeners = new Set<Listener<T>>();
  on(fn: Listener<T>) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(v: T) {
    this.listeners.forEach((fn) => fn(v));
  }
}

function toTree(files: FileMap): FileSystemTree {
  const root: FileSystemTree = {};
  for (const [path, contents] of Object.entries(files)) {
    const parts = path.split("/");
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const dir = parts[i];
      if (!node[dir] || !("directory" in node[dir])) node[dir] = { directory: {} };
      node = (node[dir] as { directory: FileSystemTree }).directory;
    }
    node[parts[parts.length - 1]] = { file: { contents } };
  }
  return root;
}

function depsSignature(pkgJson: string | undefined): string {
  if (!pkgJson) return "";
  try {
    const pkg = JSON.parse(pkgJson);
    return JSON.stringify([pkg.dependencies ?? {}, pkg.devDependencies ?? {}]);
  } catch {
    return "invalid";
  }
}

/** Explain a WebContainer boot failure in plain words. */
export function bootErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/single|more instances|already (been )?booted/i.test(msg)) {
    return "The live preview can only run in one tab at a time. Close other Forgely project tabs, then reload this one.";
  }
  if (/SharedArrayBuffer|crossOriginIsolated|cross-origin/i.test(msg)) {
    return "This browser blocked the in-browser dev environment. Use a recent Chrome, Edge or Firefox and reload.";
  }
  if (/fetch|network|load/i.test(msg)) {
    return "Couldn't download the dev environment. Check your connection (or an ad blocker) and reload.";
  }
  return `The dev environment couldn't start (${msg.slice(0, 160)}). Reload the page to try again.`;
}

/** Explain an `npm install` failure from the tail of its output. */
export function installErrorMessage(log: string, code: number): string {
  const clean = log.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
  const missing = clean.match(/404[^\n]*?'((?:@[^/'\s]+\/)?[^@'\s]+)(?:@[^'\s]*)?' is not in (?:this|the npm) registry/i) ?? clean.match(/E404[\s\S]*?Not Found[^\n]*?- GET [^\n]*\/([^/\s]+)\s/);
  if (missing) return `The package “${decodeURIComponent(missing[1])}” doesn't exist on npm. Ask the AI to remove or replace it.`;
  const version = clean.match(/ETARGET[\s\S]*?No matching version found for ([^\s.]+@[^\s]+?)\.?\s/);
  if (version) return `No published version matches “${version[1]}”. Ask the AI to use a version that exists.`;
  if (/ERESOLVE|peer dep|conflicting peer/i.test(clean)) {
    return "Two packages need incompatible versions of each other. Ask the AI to fix the dependency versions in package.json.";
  }
  if (/EJSONPARSE|Unexpected token .* in JSON|package\.json.*(parse|invalid)/i.test(clean)) {
    return "package.json isn't valid JSON. Fix it in the editor, or ask the AI to.";
  }
  if (/ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|network/i.test(clean)) {
    return "npm couldn't reach the registry. Check your connection, then press Reload on the preview.";
  }
  return `Installing dependencies failed (exit code ${code}). Open the terminal for details, or ask the AI to fix package.json.`;
}

/**
 * Single WebContainer for the tab (only one can be booted per page).
 * Projects are swapped in and out by clearing the workdir (node_modules is
 * kept as a cache so switching projects installs fast).
 */
class Runtime {
  private wc: WebContainer | null = null;
  private bootPromise: Promise<WebContainer> | null = null;
  private devProcess: WebContainerProcess | null = null;
  private currentKey: string | null = null;
  private deps = "";
  private loadToken = 0;
  /** The most recent load request, so "Reload" can retry a failed load from scratch. */
  private lastLoad: { key: string; files: FileMap } | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  readonly output = new Emitter<string>();
  readonly status = new Emitter<{ status: RuntimeStatus; message?: string }>();
  readonly serverReady = new Emitter<string>();
  readonly previewError = new Emitter<string>();

  lastStatus: { status: RuntimeStatus; message?: string } = { status: "idle" };
  /** Rolling terminal log so a terminal mounted later can replay history. */
  log = "";
  previewUrl: string | null = null;

  constructor() {
    this.output.on((d) => {
      this.log = (this.log + d).slice(-200_000);
    });
  }

  private setStatus(status: RuntimeStatus, message?: string) {
    this.lastStatus = { status, message };
    this.status.emit(this.lastStatus);
  }

  static isSupported() {
    return typeof window !== "undefined" && window.crossOriginIsolated === true;
  }

  async boot(): Promise<WebContainer> {
    if (this.wc) return this.wc;
    if (!this.bootPromise) {
      this.bootPromise = (async () => {
        const { WebContainer } = await import("@webcontainer/api");
        const wc = await WebContainer.boot({ coep: "credentialless", workdirName: "project", forwardPreviewErrors: "exceptions-only" });
        wc.on("server-ready", (_port, url) => {
          this.previewUrl = url;
          this.serverReady.emit(url);
          this.setStatus("ready");
        });
        wc.on("error", (e) => this.output.emit(`\r\n\x1b[31m[webcontainer] ${e.message}\x1b[0m\r\n`));
        wc.on("preview-message", (msg) => {
          const m = msg as unknown as { message?: string; stack?: string };
          this.previewError.emit([m.message, m.stack].filter(Boolean).join("\n"));
        });
        await wc.setPreviewScript(BRIDGE_SCRIPT);
        this.wc = wc;
        return wc;
      })();
      // A failed boot must not poison later attempts.
      this.bootPromise.catch(() => {
        this.bootPromise = null;
      });
    }
    return this.bootPromise;
  }

  /** Serialise file-system operations so writes never interleave with a project swap. */
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Load a project. If it is already loaded (same key), just syncs files. */
  async load(key: string, files: FileMap) {
    if (!Runtime.isSupported()) {
      this.setStatus("unsupported", "This page is not cross-origin isolated, so the live preview can't run.");
      return;
    }
    const token = ++this.loadToken;
    this.lastLoad = { key, files };
    let wc: WebContainer;
    try {
      this.setStatus("booting", "Starting dev environment…");
      wc = await this.boot();
    } catch (err) {
      console.error("[runtime] boot failed", err);
      if (token === this.loadToken) this.setStatus("error", bootErrorMessage(err));
      return;
    }
    if (token !== this.loadToken) return;
    try {

      if (this.currentKey === key) {
        await this.syncAll(files);
        if (this.devProcess && this.previewUrl) this.setStatus("ready");
        return;
      }

      await this.enqueue(async () => {
        this.stopDev();
        this.previewUrl = null;
        const entries = await wc.fs.readdir(".");
        await Promise.all(entries.filter((e) => e !== "node_modules").map((e) => wc.fs.rm(e, { recursive: true, force: true })));
        await wc.mount(toTree(files));
      });
      this.currentKey = key;
      this.deps = depsSignature(files["package.json"]);
    } catch (err) {
      console.error("[runtime] mount failed", err);
      if (token === this.loadToken) this.setStatus("error", "Couldn't load the project files into the dev environment. Press Reload to try again.");
      return;
    }
    await this.installAndStart(token);
  }

  private async installAndStart(token = this.loadToken) {
    try {
      const wc = await this.boot();
      this.setStatus("installing", "Installing dependencies…");
      this.output.emit("\x1b[2m$ npm install\x1b[0m\r\n");
      const install = await wc.spawn("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"]);
      let tail = "";
      install.output
        .pipeTo(
          new WritableStream({
            write: (d) => {
              tail = (tail + d).slice(-8000);
              this.output.emit(d);
            },
          }),
        )
        .catch(() => {});
      const code = await install.exit;
      if (token !== this.loadToken) return;
      if (code !== 0) {
        const message = installErrorMessage(tail, code);
        this.setStatus("error", message);
        this.previewError.emit(`npm install failed (exit code ${code}).\n${message}\n\n${tail.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").trim().slice(-1500)}`);
        return;
      }
      await this.startDev();
    } catch (err) {
      console.error("[runtime] install/start failed", err);
      if (token === this.loadToken) this.setStatus("error", "The dev server couldn't start. Press Reload to try again.");
    }
  }

  private stopDev() {
    if (this.devProcess) {
      try {
        this.devProcess.kill();
      } catch {
        /* ignore */
      }
      this.devProcess = null;
    }
  }

  private async startDev() {
    const wc = await this.boot();
    this.stopDev();
    this.setStatus("starting", "Starting dev server…");
    this.output.emit("\x1b[2m$ npm run dev\x1b[0m\r\n");
    const proc = await wc.spawn("npm", ["run", "dev"]);
    this.devProcess = proc;
    let errBuf = "";
    proc.output
      .pipeTo(
        new WritableStream({
          write: (d) => {
            this.output.emit(d);
            // Surface Vite compile errors to the UI.
            const clean = d.replace(/\x1b\[[0-9;]*m/g, "");
            if (/\[vite\].*(error|Internal server error)|Failed to resolve import|Pre-transform error/i.test(clean)) {
              errBuf += clean;
              queueMicrotask(() => {
                if (errBuf) this.previewError.emit(errBuf.trim().slice(0, 4000));
                errBuf = "";
              });
            }
          },
        }),
      )
      .catch(() => {});
    proc.exit.then((code) => {
      if (this.devProcess === proc && code !== 0) {
        this.devProcess = null;
        this.setStatus("error", `The dev server stopped unexpectedly (exit code ${code}). Check the terminal, then press Reload.`);
      }
    });
    if (this.previewUrl) this.setStatus("ready");
  }

  async writeFile(path: string, content: string) {
    if (!this.wc) return;
    await this.enqueue(async () => {
      const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
      if (dir) await this.wc!.fs.mkdir(dir, { recursive: true });
      await this.wc!.fs.writeFile(path, content);
    });
    if (path === "package.json") await this.maybeReinstall(content);
  }

  async deleteFile(path: string) {
    if (!this.wc) return;
    await this.enqueue(() => this.wc!.fs.rm(path, { force: true, recursive: true }));
  }

  /** Make the container match `files` exactly (used for restore). */
  async syncAll(files: FileMap) {
    if (!this.wc) return;
    const wc = this.wc;
    await this.enqueue(async () => {
      const existing = await this.listFiles(".");
      for (const p of existing) if (!(p in files)) await wc.fs.rm(p, { force: true });
      for (const [p, c] of Object.entries(files)) {
        const dir = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
        if (dir) await wc.fs.mkdir(dir, { recursive: true });
        await wc.fs.writeFile(p, c);
      }
    });
    await this.maybeReinstall(files["package.json"]);
  }

  private async listFiles(dir: string): Promise<string[]> {
    const wc = this.wc!;
    const out: string[] = [];
    const entries = await wc.fs.readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      if (e.name === "node_modules" || e.name === ".git") continue;
      const p = dir === "." ? e.name : `${dir}/${e.name}`;
      if (e.isDirectory()) out.push(...(await this.listFiles(p)));
      else out.push(p);
    }
    return out;
  }

  private async maybeReinstall(pkgJson: string | undefined) {
    const sig = depsSignature(pkgJson);
    if (sig === "invalid" && pkgJson) {
      this.previewError.emit("package.json isn't valid JSON, so dependencies can't be installed. Fix it in the editor, or ask the AI to.");
      return;
    }
    if (sig === this.deps || sig === "invalid") return;
    this.deps = sig;
    this.stopDev();
    await this.installAndStart();
  }

  /** "Reload" after a failure: retry whatever stage failed (boot, mount or install). */
  async restartDev(files?: FileMap) {
    if (!this.wc || this.currentKey === null || this.currentKey !== this.lastLoad?.key) {
      if (this.lastLoad) await this.load(this.lastLoad.key, files ?? this.lastLoad.files);
      return;
    }
    this.stopDev();
    await this.installAndStart();
  }

  /**
   * Run a production build (`vite build`) inside the container and return the
   * contents of `dist/`. The visual-edit tagger is dev-only, so the output is clean.
   */
  async buildProject(): Promise<Record<string, Uint8Array>> {
    if (!this.wc) throw new Error("The dev environment isn't running yet.");
    const wc = this.wc;
    this.output.emit("\r\n\x1b[2m$ npm run build\x1b[0m\r\n");
    const proc = await wc.spawn("npm", ["run", "build"]);
    proc.output.pipeTo(new WritableStream({ write: (d) => this.output.emit(d) })).catch(() => {});
    const code = await proc.exit;
    if (code !== 0) throw new Error("The production build failed — open the terminal for details.");

    const out: Record<string, Uint8Array> = {};
    const walk = async (dir: string) => {
      const entries = await wc.fs.readdir(dir, { withFileTypes: true });
      for (const e of entries) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) await walk(p);
        else out[p.slice("dist/".length)] = await wc.fs.readFile(p);
      }
    };
    await walk("dist");
    return out;
  }
}

export const runtime = new Runtime();
export { Runtime };
