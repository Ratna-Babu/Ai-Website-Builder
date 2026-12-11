"use client";

import { ActivityIcon, KeyRoundIcon, RocketIcon, SparklesIcon, UserIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { ApiKeysSettings } from "@/components/settings/api-keys";
import { DefaultsSettings } from "@/components/settings/defaults";
import { DeploySettings } from "@/components/settings/deploy";
import { ProfileSettings } from "@/components/settings/profile";
import { UsageSettings } from "@/components/settings/usage";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "keys", label: "API keys", icon: KeyRoundIcon, title: "Model providers", blurb: "Connect the AI providers you want to build with. Keys are encrypted and never leave the server." },
  { id: "defaults", label: "Default model", icon: SparklesIcon, title: "Default model", blurb: "The model new projects start with. You can switch per message from the chat." },
  { id: "deploy", label: "Deploy", icon: RocketIcon, title: "Publishing", blurb: "Connect a host so you can publish projects to a real URL with one click." },
  { id: "usage", label: "Usage", icon: ActivityIcon, title: "Usage", blurb: "Tokens your projects used in the last 30 days, across every provider." },
  { id: "profile", label: "Profile", icon: UserIcon, title: "Profile", blurb: "How you appear in your studio." },
] as const;

export function Settings() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get("tab") ?? "keys";
  const section = SECTIONS.find((s) => s.id === tab) ?? SECTIONS[0];

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[200px_1fr]">
      <aside>
        <div className="label-mono">Settings</div>
        <nav className="mt-4 flex gap-1 md:flex-col">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => router.replace(`/settings?tab=${s.id}`)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground",
                section.id === s.id && "bg-muted text-foreground",
              )}
            >
              <s.icon className={cn("size-4", section.id === s.id && "text-brand")} />
              {s.label}
            </button>
          ))}
        </nav>
      </aside>
      <main key={section.id} className="animate-rise min-w-0">
        <h1 className="font-display text-5xl leading-none">{section.title}</h1>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">{section.blurb}</p>
        <div className="mt-10">
          {section.id === "keys" && <ApiKeysSettings />}
          {section.id === "defaults" && <DefaultsSettings />}
          {section.id === "deploy" && <DeploySettings />}
          {section.id === "usage" && <UsageSettings />}
          {section.id === "profile" && <ProfileSettings />}
        </div>
      </main>
    </div>
  );
}
