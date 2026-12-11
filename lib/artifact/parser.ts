/**
 * Incremental parser for the builder's streaming protocol.
 *
 *   Some explanation text...
 *   <forge-artifact title="Landing page">
 *   <forge-file path="src/App.tsx">
 *   ...full file content...
 *   </forge-file>
 *   <forge-delete path="src/Old.tsx" />
 *   </forge-artifact>
 *   More text...
 *   <forge-suggestions>
 *   - Add a pricing section
 *   - Make the header sticky
 *   </forge-suggestions>
 *
 * `<forge-resume/>` is inserted by the server (never the model) when a reply
 * was cut off and continues in a fresh attempt: the file being written at
 * that point is discarded as partial and any open artifact is closed.
 *
 * Works with arbitrary chunk boundaries (tags split across chunks) and with
 * any model, because it does not rely on tool calling.
 */

import type { FileMap } from "@/lib/types";

export type ParserEvent =
  | { type: "text"; text: string }
  | { type: "artifact-open"; title: string }
  | { type: "artifact-close" }
  | { type: "file-open"; path: string }
  | { type: "file-delta"; path: string; delta: string }
  /** `partial` = stream ended before the closing tag (aborted / truncated). */
  | { type: "file-close"; path: string; content: string; partial?: boolean }
  | { type: "delete"; path: string }
  | { type: "error"; message: string; code?: string }
  | { type: "suggestions"; items: string[] }
  | { type: "meta"; data: Record<string, unknown> };

const TAG_PREFIX = "<forge-";
const FILE_CLOSE = "</forge-file>";
const ARTIFACT_CLOSE = "</forge-artifact>";
const ERROR_CLOSE = "</forge-error>";
const SUGGESTIONS_CLOSE = "</forge-suggestions>";
export const RESUME_MARK = "<forge-resume/>";

type State =
  | { kind: "text" }
  | { kind: "artifact"; title: string }
  | { kind: "file"; path: string; content: string; inArtifact: boolean }
  | { kind: "error"; message: string; code?: string }
  | { kind: "suggestions"; body: string };

function attr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`));
  return m ? (m[1] ?? m[2]) : undefined;
}

/** Length of the longest suffix of `s` that is a proper prefix of `token`. */
function partialSuffix(s: string, token: string): number {
  const max = Math.min(s.length, token.length - 1);
  for (let len = max; len > 0; len--) {
    if (token.startsWith(s.slice(s.length - len))) return len;
  }
  return 0;
}

export function normalizePath(p: string): string {
  return p.trim().replace(/^\.?\/+/, "").replace(/\\/g, "/");
}

/** "- one\n- two" -> ["one", "two"] (max 4, trimmed, deduped). */
export function parseSuggestions(body: string): string[] {
  const items = body
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:(?:[-*•]|\d+[.)])\s*)+/, "").trim())
    .filter((l) => l.length > 2 && l.length < 160);
  return [...new Set(items)].slice(0, 4);
}

/** Strip markdown fences some models put inside file tags. */
export function cleanFileContent(content: string): string {
  let c = content.replace(/^\r?\n/, "");
  const fence = c.match(/^\s*```[\w.+-]*\s*\r?\n([\s\S]*?)\r?\n?\s*```\s*$/);
  if (fence) c = fence[1] + "\n";
  if (c.length && !c.endsWith("\n")) c += "\n";
  return c;
}

export class ArtifactParser {
  private buffer = "";
  private state: State = { kind: "text" };

  push(chunk: string): ParserEvent[] {
    this.buffer += chunk;
    return this.drain(false);
  }

  /** Flush everything at end-of-stream (closes unterminated files). */
  end(): ParserEvent[] {
    const events = this.drain(true);
    if (this.state.kind === "file") {
      const s = this.state;
      events.push({ type: "file-close", path: s.path, content: cleanFileContent(s.content), partial: true });
      if (s.inArtifact) events.push({ type: "artifact-close" });
    } else if (this.state.kind === "artifact") {
      events.push({ type: "artifact-close" });
    } else if (this.state.kind === "error") {
      events.push({ type: "error", message: this.state.message.trim(), code: this.state.code });
    } else if (this.state.kind === "suggestions") {
      const items = parseSuggestions(this.state.body);
      if (items.length) events.push({ type: "suggestions", items });
    }
    this.state = { kind: "text" };
    return events;
  }

  private drain(final: boolean): ParserEvent[] {
    const events: ParserEvent[] = [];
    while (true) {
      const s = this.state;
      if (s.kind === "file") {
        const idx = this.buffer.indexOf(FILE_CLOSE);
        const resume = this.buffer.indexOf(RESUME_MARK);
        if (resume !== -1 && (idx === -1 || resume < idx)) {
          // Cut off mid-file: drop it, close the artifact, carry on in text.
          s.content += this.buffer.slice(0, resume);
          this.buffer = this.buffer.slice(resume + RESUME_MARK.length);
          events.push({ type: "file-close", path: s.path, content: cleanFileContent(s.content), partial: true });
          if (s.inArtifact) events.push({ type: "artifact-close" });
          this.state = { kind: "text" };
          continue;
        }
        if (idx === -1) {
          const keep = final ? 0 : Math.max(partialSuffix(this.buffer, FILE_CLOSE), partialSuffix(this.buffer, RESUME_MARK));
          const delta = this.buffer.slice(0, this.buffer.length - keep);
          if (delta) {
            s.content += delta;
            events.push({ type: "file-delta", path: s.path, delta });
          }
          this.buffer = this.buffer.slice(this.buffer.length - keep);
          return events;
        }
        const delta = this.buffer.slice(0, idx);
        if (delta) {
          s.content += delta;
          events.push({ type: "file-delta", path: s.path, delta });
        }
        this.buffer = this.buffer.slice(idx + FILE_CLOSE.length);
        events.push({ type: "file-close", path: s.path, content: cleanFileContent(s.content) });
        this.state = s.inArtifact ? { kind: "artifact", title: "" } : { kind: "text" };
        continue;
      }

      if (s.kind === "error") {
        const idx = this.buffer.indexOf(ERROR_CLOSE);
        if (idx === -1) {
          if (final) {
            s.message += this.buffer;
            this.buffer = "";
          }
          return events;
        }
        s.message += this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + ERROR_CLOSE.length);
        events.push({ type: "error", message: s.message.trim(), code: s.code });
        this.state = { kind: "text" };
        continue;
      }

      if (s.kind === "suggestions") {
        const idx = this.buffer.indexOf(SUGGESTIONS_CLOSE);
        if (idx === -1) {
          if (final) {
            s.body += this.buffer;
            this.buffer = "";
          }
          return events;
        }
        s.body += this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + SUGGESTIONS_CLOSE.length);
        const items = parseSuggestions(s.body);
        if (items.length) events.push({ type: "suggestions", items });
        this.state = { kind: "text" };
        continue;
      }

      // text or artifact: look for the next tag
      const tagStart = this.buffer.indexOf(s.kind === "artifact" ? "<" : TAG_PREFIX);
      const closeIdx = s.kind === "artifact" ? this.buffer.indexOf(ARTIFACT_CLOSE) : -1;

      if (s.kind === "artifact" && closeIdx !== -1 && (tagStart === -1 || closeIdx <= tagStart)) {
        this.buffer = this.buffer.slice(closeIdx + ARTIFACT_CLOSE.length);
        events.push({ type: "artifact-close" });
        this.state = { kind: "text" };
        continue;
      }

      if (tagStart === -1) {
        if (s.kind === "text") {
          const keep = final ? 0 : partialSuffix(this.buffer, TAG_PREFIX);
          const text = this.buffer.slice(0, this.buffer.length - keep);
          if (text) events.push({ type: "text", text });
          this.buffer = this.buffer.slice(this.buffer.length - keep);
        } else {
          // inside artifact, ignore stray text between files (keep a possible partial tag)
          const lt = this.buffer.lastIndexOf("<");
          this.buffer = lt === -1 || final ? "" : this.buffer.slice(lt);
        }
        return events;
      }

      if (s.kind === "text" && tagStart > 0) {
        events.push({ type: "text", text: this.buffer.slice(0, tagStart) });
      }
      const tagEnd = this.buffer.indexOf(">", tagStart);
      if (tagEnd === -1) {
        this.buffer = this.buffer.slice(tagStart);
        if (final && s.kind === "text") {
          events.push({ type: "text", text: this.buffer });
          this.buffer = "";
        }
        return events;
      }

      const tag = this.buffer.slice(tagStart, tagEnd + 1);
      this.buffer = this.buffer.slice(tagEnd + 1);

      if (tag.startsWith("<forge-artifact")) {
        const title = attr(tag, "title") ?? "";
        events.push({ type: "artifact-open", title });
        this.state = { kind: "artifact", title };
      } else if (tag.startsWith("<forge-file")) {
        const path = normalizePath(attr(tag, "path") ?? "");
        if (!path) continue;
        events.push({ type: "file-open", path });
        this.state = { kind: "file", path, content: "", inArtifact: s.kind === "artifact" };
      } else if (tag.startsWith("<forge-delete")) {
        const path = normalizePath(attr(tag, "path") ?? "");
        if (path) events.push({ type: "delete", path });
      } else if (tag.startsWith("<forge-error")) {
        this.state = { kind: "error", message: "", code: attr(tag, "code") };
      } else if (tag.startsWith("<forge-suggestions") && s.kind === "text") {
        this.state = { kind: "suggestions", body: "" };
      } else if (tag.startsWith("<forge-resume")) {
        if (s.kind === "artifact") {
          events.push({ type: "artifact-close" });
          this.state = { kind: "text" };
        }
      } else if (tag.startsWith("<forge-meta")) {
        const raw = attr(tag, "data");
        if (raw) {
          try {
            events.push({ type: "meta", data: JSON.parse(decodeURIComponent(raw)) });
          } catch {
            /* ignore malformed meta */
          }
        }
      } else if (s.kind === "text") {
        // Not one of ours (e.g. "<forge-something>" in prose) — emit literally.
        events.push({ type: "text", text: tag });
      }
    }
  }
}

export type ApplyResult = {
  files: FileMap;
  changed: string[];
  deleted: string[];
  title: string | null;
  text: string;
};

/** Apply a complete response to a file map (used server-side to persist). */
export function applyResponse(response: string, files: FileMap): ApplyResult {
  const parser = new ArtifactParser();
  const events = [...parser.push(response), ...parser.end()];
  const next: FileMap = { ...files };
  const changed = new Set<string>();
  const deleted = new Set<string>();
  let title: string | null = null;
  let text = "";
  for (const e of events) {
    if (e.type === "text") text += e.text;
    else if (e.type === "artifact-open" && e.title && !title) title = e.title;
    else if (e.type === "file-close") {
      if (e.partial) continue; // never persist a half-written file
      if (next[e.path] !== e.content) changed.add(e.path);
      next[e.path] = e.content;
      deleted.delete(e.path);
    } else if (e.type === "delete") {
      if (e.path in next) {
        delete next[e.path];
        deleted.add(e.path);
        changed.delete(e.path);
      }
    }
  }
  return { files: next, changed: [...changed], deleted: [...deleted], title, text: text.trim() };
}

export type Segment =
  | { type: "text"; text: string }
  | { type: "artifact"; title: string; files: { path: string; done: boolean }[]; deleted: string[]; open: boolean }
  | { type: "error"; message: string; code?: string }
  | { type: "suggestions"; items: string[] };

/** Split a (possibly partial) assistant message into display segments for the chat UI. */
export function toSegments(content: string, streaming = false): Segment[] {
  const parser = new ArtifactParser();
  const events = parser.push(content);
  if (!streaming) events.push(...parser.end());
  const segments: Segment[] = [];
  let current: Extract<Segment, { type: "artifact" }> | null = null;
  for (const e of events) {
    switch (e.type) {
      case "text": {
        const last = segments[segments.length - 1];
        if (last && last.type === "text") last.text += e.text;
        else segments.push({ type: "text", text: e.text });
        break;
      }
      case "artifact-open":
        current = { type: "artifact", title: e.title, files: [], deleted: [], open: true };
        segments.push(current);
        break;
      case "file-open":
        if (!current) {
          current = { type: "artifact", title: "", files: [], deleted: [], open: true };
          segments.push(current);
        }
        current.files.push({ path: e.path, done: false });
        break;
      case "file-close":
        if (current) {
          const i = current.files.findLastIndex((x) => x.path === e.path);
          // A cut-off file was discarded: don't list it as written.
          if (i !== -1 && e.partial) current.files.splice(i, 1);
          else if (i !== -1) current.files[i].done = true;
        }
        break;
      case "delete":
        current?.deleted.push(e.path);
        break;
      case "artifact-close":
        if (current) current.open = false;
        current = null;
        break;
      case "error":
        segments.push({ type: "error", message: e.message, code: e.code });
        break;
      case "suggestions":
        segments.push({ type: "suggestions", items: e.items });
        break;
    }
  }
  if (!streaming && current) current.open = false;
  return segments.filter((s) => s.type !== "text" || s.text.trim().length > 0);
}

/** Which files a (possibly cut-off) response finished, and which one it was in the middle of. */
export function fileProgress(response: string): { completed: string[]; partial: string | null } {
  const parser = new ArtifactParser();
  const completed = new Set<string>();
  let partial: string | null = null;
  for (const e of [...parser.push(response), ...parser.end()]) {
    if (e.type !== "file-close") continue;
    if (e.partial) partial = e.path;
    else {
      completed.add(e.path);
      if (partial === e.path) partial = null;
    }
  }
  return { completed: [...completed], partial };
}

/** Replace file bodies in an old assistant message with a short marker (saves tokens in history). */
export function compactForHistory(content: string): string {
  return content
    // A file cut off by a resume was never written: drop it entirely.
    .replace(/<forge-file\s[^>]*>(?:(?!<\/forge-file>)[\s\S])*?<forge-resume\/>/g, "")
    .replace(/<forge-resume\/>/g, "")
    .replace(
      /<forge-file\s+path\s*=\s*["']([^"']+)["'][^>]*>[\s\S]*?(<\/forge-file>|$)/g,
      (_m, p: string) => `<forge-file path="${p}">[file written — current content is in the project context]</forge-file>`,
    )
    .replace(/<forge-suggestions>[\s\S]*?(<\/forge-suggestions>|$)/g, "")
    .replace(/<forge-meta[^>]*\/>/g, "")
    .trim();
}

/** Plain text of a reply, without any protocol tags (for copying / plan hand-off). */
export function plainText(content: string): string {
  return toSegments(content)
    .filter((s): s is Extract<Segment, { type: "text" }> => s.type === "text")
    .map((s) => s.text.trim())
    .join("\n\n");
}
