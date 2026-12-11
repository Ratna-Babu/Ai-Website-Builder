"use client";

import { ChevronRightIcon, FilePlusIcon, FolderIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MANAGED_FILES } from "@/lib/template/files";
import { cn } from "@/lib/utils";

type Node = { name: string; path: string; children?: Node[] };

function buildTree(paths: string[]): Node[] {
  const root: Node = { name: "", path: "", children: [] };
  for (const p of paths) {
    const parts = p.split("/");
    let node = root;
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join("/");
      const isFile = i === parts.length - 1;
      let child = node.children!.find((c) => c.name === part && !!c.children === !isFile);
      if (!child) {
        child = { name: part, path, children: isFile ? undefined : [] };
        node.children!.push(child);
      }
      node = child;
    });
  }
  const sort = (nodes: Node[]) => {
    nodes.sort((a, b) => (!!b.children === !!a.children ? a.name.localeCompare(b.name) : a.children ? -1 : 1));
    nodes.forEach((n) => n.children && sort(n.children));
  };
  sort(root.children!);
  return root.children!;
}

const EXT_COLORS: Record<string, string> = {
  tsx: "bg-sky-500",
  ts: "bg-blue-500",
  jsx: "bg-sky-400",
  js: "bg-yellow-400",
  css: "bg-pink-500",
  html: "bg-orange-500",
  json: "bg-lime-500",
  md: "bg-zinc-400",
  svg: "bg-amber-500",
};

function ExtDot({ name }: { name: string }) {
  const ext = name.split(".").pop() ?? "";
  return <span className={cn("ml-[3px] mr-[3px] size-2 shrink-0 rounded-[3px]", EXT_COLORS[ext] ?? "bg-muted-foreground/50")} />;
}

type Props = {
  paths: string[];
  selected: string | null;
  streaming: string | null;
  onSelect: (p: string) => void;
  onCreate?: (p: string) => void;
  onDelete?: (p: string) => void;
};

export function FileTree({ paths, selected, streaming, onSelect, onCreate, onDelete }: Props) {
  const tree = useMemo(() => buildTree(paths), [paths]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("src/components/");

  function toggle(path: string) {
    setCollapsed((s) => {
      const n = new Set(s);
      if (n.has(path)) n.delete(path);
      else n.add(path);
      return n;
    });
  }

  function render(nodes: Node[], depth: number): React.ReactNode {
    return nodes.map((n) =>
      n.children ? (
        <div key={n.path}>
          <button
            onClick={() => toggle(n.path)}
            className="flex w-full items-center gap-1 py-1 pr-2 text-left text-[13px] text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            style={{ paddingLeft: 8 + depth * 12 }}
          >
            <ChevronRightIcon className={cn("size-3.5 shrink-0 transition-transform", !collapsed.has(n.path) && "rotate-90")} />
            <FolderIcon className="size-3.5 shrink-0 text-brand/80" />
            <span className="truncate">{n.name}</span>
          </button>
          {!collapsed.has(n.path) && render(n.children, depth + 1)}
        </div>
      ) : (
        <div
          key={n.path}
          className={cn(
            "group relative flex items-center gap-1.5 py-1 pr-1 text-[13px] text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            selected === n.path && "bg-brand/10 text-foreground before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-brand",
          )}
          style={{ paddingLeft: 22 + depth * 12 }}
        >
          <button className="flex min-w-0 flex-1 items-center gap-1.5 text-left" onClick={() => onSelect(n.path)}>
            {streaming === n.path ? (
              <Loader2Icon className="size-3.5 shrink-0 animate-spin text-brand" />
            ) : (
              <ExtDot name={n.name} />
            )}
            <span className="truncate">{n.name}</span>
          </button>
          {onDelete && !MANAGED_FILES.includes(n.path) && (
            <button
              className="hidden rounded p-0.5 hover:text-destructive group-hover:block"
              onClick={() => {
                if (confirm(`Delete ${n.path}?`)) onDelete(n.path);
              }}
              aria-label={`Delete ${n.path}`}
            >
              <Trash2Icon className="size-3" />
            </button>
          )}
        </div>
      ),
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 items-center justify-between border-b bg-surface px-3">
        <span className="label-mono">
          Files <span className="text-muted-foreground/60">· {paths.length}</span>
        </span>
        {onCreate && (
          <Button variant="ghost" size="icon-xs" onClick={() => setCreating((c) => !c)} aria-label="New file">
            <FilePlusIcon />
          </Button>
        )}
      </div>
      {creating && onCreate && (
        <form
          className="border-b p-2"
          onSubmit={(e) => {
            e.preventDefault();
            const p = newName.trim().replace(/^\/+/, "");
            if (!p || p.endsWith("/")) return;
            onCreate(p);
            setCreating(false);
            setNewName("src/components/");
          }}
        >
          <Input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} className="h-7 font-mono text-xs" />
        </form>
      )}
      <div className="flex-1 overflow-auto py-1">{render(tree, 0)}</div>
    </div>
  );
}
