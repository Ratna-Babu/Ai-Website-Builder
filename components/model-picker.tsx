"use client";

import { CheckIcon, ChevronDownIcon, EyeIcon, KeyRoundIcon, SparklesIcon, StarIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Availability } from "@/hooks/use-models";
import { getModelInfo, parseModelRef, PROVIDERS, type ModelInfo, type ProviderId } from "@/lib/ai/registry";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (ref: string) => void;
  available?: Availability;
  customModels?: Record<string, string[]>;
  className?: string;
  align?: "start" | "end";
};

export function ModelPicker({ value, onChange, available, customModels, className, align = "start" }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const info = getModelInfo(value);
  const current = parseModelRef(value);

  const groups = useMemo(
    () =>
      PROVIDERS.map((p) => {
        const extra = (customModels?.[p.id] ?? []).filter((id) => !p.models.some((m) => m.id === id)).map((id): ModelInfo => ({ id, label: id }));
        return { provider: p, models: [...p.models, ...extra] as ModelInfo[], status: available?.[p.id] };
      }).filter((g) => g.models.length > 0),
    [available, customModels],
  );

  const customRef = useMemo(() => {
    const m = search.match(/^([a-z]+):(.+)$/);
    if (m && PROVIDERS.some((p) => p.id === m[1])) return search.trim();
    return null;
  }, [search]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-7 max-w-[240px] gap-1.5 rounded-full px-2.5 text-muted-foreground hover:text-foreground", className)}
        >
          <SparklesIcon className="text-brand" />
          <span className="hidden font-mono text-[10px] uppercase tracking-wider text-muted-foreground/70 sm:inline">
            {info?.provider.name.split(" ")[0]}
          </span>
          <span className="truncate text-[13px] text-foreground/90">{info?.label ?? value}</span>
          <ChevronDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Search models or type provider:model-id" value={search} onValueChange={setSearch} />
          <CommandList className="max-h-[360px]">
            <CommandEmpty>
              {customRef ? null : "No models found. Tip: type e.g. openai:gpt-5.5 to use any model id."}
            </CommandEmpty>
            {customRef && (
              <CommandGroup heading="Custom">
                <CommandItem
                  value={`custom ${customRef}`}
                  onSelect={() => {
                    onChange(customRef);
                    setOpen(false);
                  }}
                >
                  Use “{customRef}”
                </CommandItem>
              </CommandGroup>
            )}
            {groups.map(({ provider, models, status }) => (
              <CommandGroup
                key={provider.id}
                heading={
                  <span className="flex items-center justify-between">
                    {provider.name}
                    {status === "own" ? (
                      <span className="text-[10px] text-emerald-500">your key</span>
                    ) : status === "platform" ? (
                      <span className="text-[10px] text-sky-500">included</span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">no key</span>
                    )}
                  </span>
                }
              >
                {models.map((m) => {
                  const ref = `${provider.id}:${m.id}`;
                  const disabled = available ? !status : false;
                  return (
                    <CommandItem
                      key={ref}
                      value={`${provider.name} ${m.label} ${m.id}`}
                      disabled={disabled}
                      onSelect={() => {
                        onChange(ref);
                        setOpen(false);
                      }}
                      className="gap-2"
                    >
                      <span className="flex-1 truncate">{m.label}</span>
                      {m.recommended && <StarIcon className="size-3 text-amber-500" />}
                      {m.vision && <EyeIcon className="size-3 text-muted-foreground" />}
                      {current?.provider === (provider.id as ProviderId) && current.modelId === m.id && <CheckIcon className="size-3.5" />}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
          <CommandSeparator />
          <div className="p-1">
            <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" asChild>
              <Link href="/settings?tab=keys">
                <KeyRoundIcon /> Manage API keys
              </Link>
            </Button>
          </div>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
