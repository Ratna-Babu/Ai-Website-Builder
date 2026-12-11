"use client";

import { LayoutGridIcon, ListIcon, Loader2Icon, PlusIcon, SearchIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ProjectCard, ProjectRow } from "@/components/dashboard/project-card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProjects } from "@/hooks/use-projects";
import { createProject } from "@/lib/projects";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { hardNavigate } from "@/lib/workspace/isolation";
import { notifyError } from "@/lib/notify";

type Filter = "all" | "published" | "public" | "private";
type Sort = "recent" | "created" | "name";

const FILTERS: { id: Filter; label: string; test: (p: ProjectSummary) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "published", label: "Published", test: (p) => Boolean(p.deploy_url) },
  { id: "public", label: "Shared", test: (p) => p.visibility === "public" },
  { id: "private", label: "Private", test: (p) => p.visibility !== "public" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "recent", label: "Last edited" },
  { id: "created", label: "Created" },
  { id: "name", label: "Name" },
];

export function ProjectLibrary() {
  const { projects, reload } = useProjects();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("forgely:view");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore a stored preference after hydration
    if (saved === "list" || saved === "grid") setView(saved);
  }, []);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, (projects ?? []).filter(f.test).length])) as Record<Filter, number>,
    [projects],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const test = FILTERS.find((f) => f.id === filter)!.test;
    const list = (projects ?? []).filter((p) => test(p) && (!q || p.title.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)));
    if (sort === "name") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "created") return [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return list;
  }, [projects, query, filter, sort]);

  async function blank() {
    setCreating(true);
    try {
      const id = await createProject();
      hardNavigate(`/project/${id}`);
    } catch (err) {
      notifyError(err, { title: "Couldn't create a project", retry: blank });
      setCreating(false);
    }
  }

  function changeView(v: "grid" | "list") {
    setView(v);
    localStorage.setItem("forgely:view", v);
  }

  const showBlank = !query && filter === "all";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <div className="label-mono">Your studio</div>
          <h1 className="font-display mt-2 text-5xl leading-none">Projects</h1>
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <SearchIcon className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" className="h-9 rounded-full pl-8" aria-label="Search projects" />
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2 border-b pb-3">
        <div className="flex gap-1" role="tablist" aria-label="Filter projects">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition",
                filter === f.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {f.label}
              {projects && <span className={cn("font-mono text-[10px] tabular-nums", filter === f.id ? "opacity-70" : "opacity-60")}>{counts[f.id]}</span>}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Sort
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-full border bg-background px-2.5 py-1 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex rounded-full border p-0.5">
            {(
              [
                ["grid", LayoutGridIcon],
                ["list", ListIcon],
              ] as const
            ).map(([v, Icon]) => (
              <button
                key={v}
                onClick={() => changeView(v)}
                aria-label={`${v} view`}
                aria-pressed={view === v}
                className={cn("rounded-full p-1.5 text-muted-foreground", view === v && "bg-muted text-foreground")}
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8">
        {projects === null ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[16/12] rounded-2xl" />
            ))}
          </div>
        ) : view === "grid" ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {showBlank && (
              <button
                onClick={blank}
                disabled={creating}
                className="group grid aspect-[16/12] place-items-center rounded-2xl border border-dashed text-muted-foreground transition hover:border-brand/50 hover:bg-brand/5 hover:text-foreground"
              >
                <span className="flex flex-col items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-full border bg-background transition group-hover:rotate-90 group-hover:border-brand/50 group-hover:text-brand">
                    {creating ? <Loader2Icon className="size-5 animate-spin" /> : <PlusIcon className="size-5" />}
                  </span>
                  <span className="font-display text-xl">Blank canvas</span>
                </span>
              </button>
            )}
            {shown.map((p, i) => (
              <ProjectCard key={p.id} project={p} onChanged={reload} index={i} />
            ))}
          </div>
        ) : (
          shown.length > 0 && (
            <div className="overflow-hidden rounded-2xl border bg-card">
              {shown.map((p) => (
                <ProjectRow key={p.id} project={p} onChanged={reload} />
              ))}
            </div>
          )
        )}

        {projects && shown.length === 0 && !(view === "grid" && showBlank) && (
          <div className="rounded-3xl border border-dashed px-6 py-14 text-center">
            <p className="font-display text-2xl">
              {query ? `Nothing matches “${query}”.` : filter === "all" ? "No projects yet." : `No ${FILTERS.find((f) => f.id === filter)!.label.toLowerCase()} projects.`}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {filter === "published"
                ? "Open a project and use Publish to put it on a real URL."
                : filter === "public"
                  ? "Open a project and use Share to get a public link."
                  : "Start from Home with a brief, or open a blank canvas."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
