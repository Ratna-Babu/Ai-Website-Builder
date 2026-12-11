"use client";

import {
  ActivityIcon,
  ChevronsUpDownIcon,
  CompassIcon,
  FolderOpenIcon,
  HomeIcon,
  KeyRoundIcon,
  Loader2Icon,
  LogOutIcon,
  PlusIcon,
  SettingsIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { Logo, LogoMark } from "@/components/logo";
import { SiteHeader } from "@/components/marketing/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useModels } from "@/hooks/use-models";
import { resetProjects, useProjects } from "@/hooks/use-projects";
import { useUser } from "@/hooks/use-user";
import { createProject } from "@/lib/projects";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { hardNavigate } from "@/lib/workspace/isolation";
import { notifyError } from "@/lib/notify";

const NAV = [
  { href: "/dashboard", label: "Home", icon: HomeIcon },
  { href: "/projects", label: "Projects", icon: FolderOpenIcon },
  { href: "/explore", label: "Explore", icon: CompassIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
] as const;

/**
 * Layout for signed-in pages: a persistent sidebar (desktop) or top bar (mobile)
 * with Home, Projects, Explore, Settings, recent projects and a New project button.
 * Signed-out visitors on public pages in this group (Explore) get the marketing header.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useUser();

  if (!loading && !user) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileBar />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

function useNewProject() {
  const [creating, setCreating] = useState(false);
  async function create() {
    if (creating) return;
    setCreating(true);
    try {
      const id = await createProject();
      hardNavigate(`/project/${id}`);
    } catch (err) {
      notifyError(err, { title: "Couldn't create a project", retry: create });
      setCreating(false);
    }
  }
  return { create, creating };
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function Sidebar() {
  const pathname = usePathname();
  const { projects } = useProjects();
  const { create, creating } = useNewProject();
  const models = useModels();
  const noKeys = models !== null && Object.keys(models.available).length === 0;
  const recent = (projects ?? []).slice(0, 6);

  return (
    <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r bg-surface md:flex">
      <div className="flex h-14 items-center px-4">
        <Logo href="/dashboard" />
      </div>

      <div className="px-3">
        <Button onClick={create} disabled={creating} className="w-full justify-start rounded-xl bg-brand text-brand-foreground hover:bg-brand/90">
          {creating ? <Loader2Icon className="animate-spin" /> : <PlusIcon />} New project
        </Button>
      </div>

      <nav className="mt-4 space-y-0.5 px-3" aria-label="Main">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground",
                active && "bg-background font-medium text-foreground shadow-sm ring-1 ring-border",
              )}
            >
              <n.icon className={cn("size-4", active && "text-brand")} />
              {n.label}
              {n.href === "/projects" && projects && projects.length > 0 && (
                <span className="ml-auto font-mono text-[10px] tabular-nums text-muted-foreground">{projects.length}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-3">
        <div className="label-mono px-2.5 pb-1.5">Recent</div>
        {projects === null ? (
          <div className="space-y-1.5 px-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-5 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <p className="px-2.5 text-xs text-muted-foreground">Your projects will show up here.</p>
        ) : (
          <ul className="space-y-0.5">
            {recent.map((p) => (
              <li key={p.id}>
                {/* Plain link: the workspace needs a full page load for cross-origin isolation. */}
                <a
                  href={`/project/${p.id}`}
                  className="group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <span className="size-4 shrink-0 overflow-hidden rounded border bg-muted">
                    {p.thumbnail_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.thumbnail_url} alt="" className="size-full object-cover object-top" loading="lazy" />
                    )}
                  </span>
                  <span className="truncate">{p.title}</span>
                  {p.deploy_url && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-signal" title="Published" />}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      {noKeys && (
        <Link
          href="/settings?tab=keys"
          className="mx-3 mb-3 block rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs transition hover:border-amber-500/60"
        >
          <span className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
            <KeyRoundIcon className="size-3.5" /> Connect a model
          </span>
          <span className="mt-1 block text-muted-foreground">Add an API key from any provider to start building.</span>
        </Link>
      )}

      <div className="flex items-center gap-1 border-t p-2">
        <AccountMenu />
        <ThemeToggle />
      </div>
    </aside>
  );
}

function MobileBar() {
  const pathname = usePathname();
  const { create, creating } = useNewProject();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl md:hidden">
      <div className="flex h-13 items-center gap-2 px-3">
        <Link href="/dashboard" aria-label="Home">
          <LogoMark />
        </Link>
        <nav className="flex min-w-0 flex-1 items-center gap-0.5" aria-label="Main">
          {NAV.map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                aria-label={n.label}
                className={cn(
                  "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-sm text-muted-foreground transition",
                  active && "bg-muted font-medium text-foreground",
                )}
              >
                <n.icon className={cn("size-4", active && "text-brand")} />
                {active && <span>{n.label}</span>}
              </Link>
            );
          })}
        </nav>
        <Button size="icon-sm" onClick={create} disabled={creating} aria-label="New project" className="rounded-full bg-brand text-brand-foreground">
          {creating ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
        </Button>
        <AccountMenu compact />
      </div>
    </header>
  );
}

function AccountMenu({ compact }: { compact?: boolean }) {
  const { user, profile } = useUser();
  const router = useRouter();
  if (!user) return <div className="size-8 animate-pulse rounded-full bg-muted" />;

  const name = profile?.display_name || user.email || "You";
  const initials = name.slice(0, 2).toUpperCase();

  async function signOut() {
    await createClient().auth.signOut();
    resetProjects();
    router.push("/");
    router.refresh();
  }

  const avatar = (
    <Avatar className="size-8">
      {profile?.avatar_url ? <AvatarImage src={profile.avatar_url} alt="" /> : null}
      <AvatarFallback className="bg-brand/15 text-xs text-brand">{initials}</AvatarFallback>
    </Avatar>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <button className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Account menu">
            {avatar}
          </button>
        ) : (
          <button className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left outline-none transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            {avatar}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{user.email}</span>
            </span>
            <ChevronsUpDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} side={compact ? "bottom" : "top"} className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="truncate text-xs text-muted-foreground">{user.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings?tab=keys">
            <KeyRoundIcon /> API keys
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings?tab=defaults">
            <SparklesIcon /> Default model
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings?tab=usage">
            <ActivityIcon /> Usage
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings?tab=profile">
            <SettingsIcon /> Profile & settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}>
          <LogOutIcon /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
