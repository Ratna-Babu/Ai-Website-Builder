"use client";

import { FileCode2Icon, LockIcon } from "lucide-react";
import { useMemo, useRef } from "react";

import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { CodeEditor } from "@/components/workspace/code-editor";
import { FileTree } from "@/components/workspace/file-tree";
import { MANAGED_FILES } from "@/lib/template/files";
import { runtime } from "@/lib/webcontainer/runtime";
import { useWorkbench } from "@/stores/workbench";

export function CodePanel({ readOnly }: { readOnly?: boolean }) {
  const files = useWorkbench((s) => s.files);
  const selected = useWorkbench((s) => s.selectedPath);
  const streaming = useWorkbench((s) => s.streamingPath);
  const generating = useWorkbench((s) => s.generating);
  const select = useWorkbench((s) => s.select);
  const setFile = useWorkbench((s) => s.setFile);
  const deleteFile = useWorkbench((s) => s.deleteFile);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const paths = useMemo(() => Object.keys(files), [files]);
  const managed = selected ? MANAGED_FILES.includes(selected) : false;
  const locked = readOnly || generating || managed;

  function onChange(value: string) {
    if (!selected || locked) return;
    setFile(selected, value);
    const path = selected;
    const t = timers.current.get(path);
    if (t) clearTimeout(t);
    timers.current.set(
      path,
      setTimeout(() => runtime.writeFile(path, useWorkbench.getState().files[path] ?? ""), 350),
    );
  }

  return (
    <ResizablePanelGroup orientation="horizontal" className="bg-background">
      <ResizablePanel defaultSize="24" minSize="14" maxSize="45">
        <FileTree
          paths={paths}
          selected={selected}
          streaming={streaming}
          onSelect={select}
          onCreate={
            readOnly
              ? undefined
              : (p) => {
                  if (files[p] !== undefined) return select(p);
                  setFile(p, "");
                  select(p);
                  runtime.writeFile(p, "");
                }
          }
          onDelete={
            readOnly
              ? undefined
              : (p) => {
                  deleteFile(p);
                  runtime.deleteFile(p);
                }
          }
        />
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel defaultSize="76">
        {selected && files[selected] !== undefined ? (
          <div className="flex h-full flex-col">
            <div className="flex h-9 shrink-0 items-center gap-1.5 border-b bg-surface px-3 font-mono text-[11.5px] text-muted-foreground">
              <FileCode2Icon className="size-3.5 text-brand" />
              {selected.split("/").map((seg, i, arr) => (
                <span key={i} className="flex items-center gap-1.5">
                  {i > 0 && <span className="text-muted-foreground/40">/</span>}
                  <span className={i === arr.length - 1 ? "text-foreground" : undefined}>{seg}</span>
                </span>
              ))}
              {streaming === selected && <span className="ml-2 size-1.5 animate-pulse rounded-full bg-brand" />}
              {locked && (
                <span className="ml-auto flex items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[10px]">
                  <LockIcon className="size-3" />
                  {managed ? "managed by Forgely" : generating ? "AI is writing…" : "read-only"}
                </span>
              )}
            </div>
            <div className="min-h-0 flex-1">
              <CodeEditor path={selected} value={files[selected]} onChange={onChange} readOnly={locked} followTail={streaming === selected} />
            </div>
          </div>
        ) : (
          <div className="bg-dots grid h-full place-items-center">
            <div className="text-center">
              <p className="font-display text-3xl text-muted-foreground">Pick a file.</p>
              <p className="label-mono mt-2">or press {typeof navigator !== "undefined" && /Mac/.test(navigator.platform) ? "⌘" : "Ctrl "}K to search</p>
            </div>
          </div>
        )}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
