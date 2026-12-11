"use client";

import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CaseUpperIcon,
  ChevronRightIcon,
  CopyIcon,
  CornerLeftUpIcon,
  CornerRightDownIcon,
  ItalicIcon,
  MessageSquareIcon,
  StrikethroughIcon,
  Trash2Icon,
  UnderlineIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AttrValue, Loc } from "@/lib/visual-edit/ast-edit";
import {
  ALIGNS,
  BORDER_WIDTHS,
  classDiff,
  COLOR_NAMES,
  DISPLAYS,
  FLEX_DIRECTIONS,
  FONT_SIZES,
  FONT_WEIGHTS,
  GAPS,
  getGroupValue,
  HEIGHTS,
  JUSTIFIES,
  LETTER_SPACINGS,
  LINE_HEIGHTS,
  MARGINS,
  MARGINS_X,
  MARGINS_Y,
  matchesGroup,
  MAX_WIDTHS,
  OPACITIES,
  PADDINGS,
  PADDINGS_X,
  PADDINGS_Y,
  RADII,
  SHADOWS,
  splitClasses,
  splitVariant,
  SWATCH_SHADES,
  VARIANTS,
  WIDTHS,
  withVariant,
  type ClassGroup,
  type Variant,
} from "@/lib/visual-edit/tailwind";
import { cn } from "@/lib/utils";
import { postToPreview } from "@/lib/workspace/preview-bus";
import { runtime } from "@/lib/webcontainer/runtime";
import { useWorkbench, type SelectedElement } from "@/stores/workbench";

type EditResult = { code: string; loc: Loc | null };
type AstModule = typeof import("@/lib/visual-edit/ast-edit");

let astPromise: Promise<AstModule> | null = null;
const loadAst = () => (astPromise ??= import("@/lib/visual-edit/ast-edit"));

const undoStack: { path: string; content: string; loc: string }[] = [];
/** Which sections are open survives re-selection (module scope, per tab). */
const openSections = new Set(["content", "type", "fill", "spacing"]);

/** Tailwind v3 default palette, 500 shades. Other shades are approximated by mixing for the swatch only. */
const SWATCH_HEX: Record<string, string> = {
  white: "#ffffff", black: "#000000", "slate-500": "#64748b", "gray-500": "#6b7280", "zinc-500": "#71717a",
  "neutral-500": "#737373", "stone-500": "#78716c", "red-500": "#ef4444", "orange-500": "#f97316", "amber-500": "#f59e0b",
  "yellow-500": "#eab308", "lime-500": "#84cc16", "green-500": "#22c55e", "emerald-500": "#10b981", "teal-500": "#14b8a6",
  "cyan-500": "#06b6d4", "sky-500": "#0ea5e9", "blue-500": "#3b82f6", "indigo-500": "#6366f1", "violet-500": "#8b5cf6",
  "purple-500": "#a855f7", "fuchsia-500": "#d946ef", "pink-500": "#ec4899", "rose-500": "#f43f5e",
};
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const SHADE_MIX: Record<number, [string, number]> = {
  50: ["white", 92], 100: ["white", 84], 200: ["white", 68], 300: ["white", 48], 400: ["white", 24], 500: ["white", 0],
  600: ["black", 15], 700: ["black", 32], 800: ["black", 48], 900: ["black", 60], 950: ["black", 75],
};
function shadeCss(hue: string, shade: number) {
  const [mix, pct] = SHADE_MIX[shade];
  return `color-mix(in oklab, ${SWATCH_HEX[`${hue}-500`]}, ${mix} ${pct}%)`;
}

const VARIANT_LABEL: Record<Variant, { label: string; hint: string }> = {
  "": { label: "Base", hint: "All screens" },
  hover: { label: "Hover", hint: "While the pointer is over it" },
  sm: { label: "sm", hint: "Screens ≥ 640px" },
  md: { label: "md", hint: "Screens ≥ 768px" },
  lg: { label: "lg", hint: "Screens ≥ 1024px" },
};

/** Attributes worth editing per tag. */
function editableAttrs(tag: string): { name: string; label: string; placeholder: string }[] {
  if (tag === "img")
    return [
      { name: "src", label: "Image URL", placeholder: "https://images.unsplash.com/…" },
      { name: "alt", label: "Alt text", placeholder: "Describe the image" },
    ];
  if (tag === "a") return [{ name: "href", label: "Link", placeholder: "https://… or /page or #section" }];
  if (tag === "input" || tag === "textarea") return [{ name: "placeholder", label: "Placeholder", placeholder: "Placeholder text" }];
  if (tag === "video" || tag === "iframe" || tag === "source") return [{ name: "src", label: "Source URL", placeholder: "https://…" }];
  return [];
}

/** Explain why an AST edit failed in terms the person can act on. */
function visualEditHint(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (/unexpected token|syntaxerror|unterminated|expected/i.test(msg)) {
    return "The file has a syntax error right now. Fix it (or ask the AI to), then try again.";
  }
  if (/not found|no element|couldn'?t find|cannot find/i.test(msg)) {
    return "The code changed since you selected this element. Click it again in the preview.";
  }
  if (/loading chunk|failed to fetch|import/i.test(msg)) return "The editor tools didn't load. Check your connection and try again.";
  return msg.length > 160 ? msg.slice(0, 159) + "…" : msg;
}

function parseSelectedLoc(loc: string) {
  const m = loc.match(/^(.*):(\d+):(\d+)$/);
  return m ? { file: m[1], line: Number(m[2]), column: Number(m[3]) } : null;
}

export function VisualEditPanel({ selected }: { selected: SelectedElement }) {
  const set = useWorkbench((s) => s.set);
  const [text, setText] = useState(selected.text ?? "");
  const [classes, setClasses] = useState(selected.className);
  const [variant, setVariant] = useState<Variant>("");
  const [canUndo, setCanUndo] = useState(undoStack.length > 0);
  const target = parseSelectedLoc(selected.loc);
  const fileSource = useWorkbench((s) => (target ? s.files[target.file] : undefined));
  const attrDefs = editableAttrs(selected.tag);
  const [attrs, setAttrs] = useState<Record<string, AttrValue>>({});

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setText(selected.text ?? ""), [selected.loc, selected.text]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setClasses(selected.className), [selected.loc, selected.className]);

  const attrKey = attrDefs.map((a) => a.name).join(",");
  useEffect(() => {
    if (!target || !attrKey || fileSource === undefined) return;
    let live = true;
    loadAst()
      .then((ast) => ast.readAttributes(fileSource, { line: target.line, column: target.column }, attrKey.split(",")))
      .then((r) => live && setAttrs(r))
      .catch(() => live && setAttrs({}));
    return () => {
      live = false;
    };
    // target is derived from selected.loc
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.loc, fileSource, attrKey]);

  async function apply(fn: (ast: AstModule, src: string, loc: Loc) => EditResult) {
    if (!target) return;
    const store = useWorkbench.getState();
    const src = store.files[target.file];
    if (src === undefined) return void toast.error(`${target.file} no longer exists`, { description: "Select the element again in the preview." });
    try {
      const ast = await loadAst();
      const res = fn(ast, src, { line: target.line, column: target.column });
      if (res.code === src) return;
      undoStack.push({ path: target.file, content: src, loc: selected.loc });
      if (undoStack.length > 50) undoStack.shift();
      setCanUndo(true);
      store.setFile(target.file, res.code);
      await runtime.writeFile(target.file, res.code);
      if (res.loc) {
        const loc = `${target.file}:${res.loc.line}:${res.loc.column}`;
        set({ selected: { ...selected, loc } });
        setTimeout(() => postToPreview({ type: "vb:select-loc", loc }), 120);
      } else {
        set({ selected: null });
        postToPreview({ type: "vb:clear" });
      }
    } catch (err) {
      toast.error("Couldn't apply that edit", { description: visualEditHint(err) });
    }
  }

  async function undo() {
    const last = undoStack.pop();
    setCanUndo(undoStack.length > 0);
    if (!last) return;
    useWorkbench.getState().setFile(last.path, last.content);
    await runtime.writeFile(last.path, last.content);
    set({ selected: { ...selected, loc: last.loc } });
    setTimeout(() => postToPreview({ type: "vb:select-loc", loc: last.loc }), 150);
  }

  const setClass = (group: ClassGroup, value: string | null) =>
    apply((ast, src, loc) => ast.editClasses(src, loc, (c) => matchesGroup(c, group, variant), value ? [withVariant(value, variant)] : []));

  function commitClasses() {
    const { removed, added } = classDiff(selected.className, classes);
    if (!removed.size && !added.length) return;
    apply((ast, src, loc) => ast.editClasses(src, loc, (c) => removed.has(c), added));
  }

  function commitAttr(name: string, value: string) {
    const current = attrs[name];
    if (current?.dynamic) return;
    if ((current?.value ?? "") === value) return;
    apply((ast, src, loc) => ast.setAttribute(src, loc, name, value === "" && name !== "alt" ? null : value));
  }

  async function askAI() {
    if (!target) return;
    const src = useWorkbench.getState().files[target.file];
    try {
      const ast = await loadAst();
      const snippet = ast.elementSnippet(src, { line: target.line, column: target.column });
      set({ chatElement: { loc: selected.loc, snippet, tag: selected.tag } });
      toast.success("Element attached to chat — describe the change.");
    } catch (err) {
      toast.error("Couldn't attach this element", { description: visualEditHint(err) });
    }
  }

  const cls = selected.className;
  const val = (g: ClassGroup) => getGroupValue(cls, g, variant);
  const pick = { cls, variant, onPick: setClass };
  const usedVariants = new Set(splitClasses(cls).map((c) => splitVariant(c).variant));
  const display = getGroupValue(cls, "display") ?? selected.styles?.display;
  const isFlex = display === "flex" || display === "inline-flex";
  const isFlexOrGrid = isFlex || display === "grid" || display === "inline-grid";
  const crumbs = [...(selected.ancestors ?? [])].slice(0, 3).reverse();

  return (
    <div className="flex h-full flex-col">
      <div className="border-b bg-surface px-3 pb-2 pt-2.5">
        <div className="flex items-center gap-2">
          <div className="min-w-0">
            <div className="label-mono">Inspector</div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <code className="rounded-full bg-brand px-2 py-0.5 font-mono text-[11px] font-semibold text-brand-foreground">{selected.tag}</code>
              <span className="truncate font-mono text-[10.5px] text-muted-foreground" title={selected.loc}>
                {target?.file}:{target?.line}
              </span>
            </div>
          </div>
          <div className="ml-auto flex items-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" disabled={!selected.ancestors?.length} onClick={() => postToPreview({ type: "vb:select-parent" })} aria-label="Select parent">
                  <CornerLeftUpIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Select parent</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" disabled={!selected.hasChildren} onClick={() => postToPreview({ type: "vb:select-child" })} aria-label="Select first child">
                  <CornerRightDownIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Select first child</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-xs" disabled={!canUndo} onClick={undo} aria-label="Undo">
                  <Undo2Icon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Undo last visual edit</TooltipContent>
            </Tooltip>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => {
                set({ selected: null });
                postToPreview({ type: "vb:clear" });
              }}
              aria-label="Deselect"
            >
              <XIcon />
            </Button>
          </div>
        </div>
        {crumbs.length > 0 && (
          <nav aria-label="Element path" className="mt-2 flex items-center gap-0.5 overflow-hidden font-mono text-[10.5px] text-muted-foreground">
            {crumbs.map((a) => (
              <span key={a.loc} className="flex shrink-0 items-center gap-0.5">
                <button
                  className="rounded px-1 py-0.5 hover:bg-muted hover:text-foreground"
                  title={a.loc}
                  onClick={() => postToPreview({ type: "vb:select-loc", loc: a.loc })}
                >
                  {a.tag}
                </button>
                <ChevronRightIcon className="size-3 opacity-50" />
              </span>
            ))}
            <span className="rounded bg-brand/10 px-1 py-0.5 text-brand">{selected.tag}</span>
          </nav>
        )}
      </div>

      <div className="border-b px-3 py-2">
        <div className="flex items-center justify-between">
          <span className="label-mono">Styles apply to</span>
          <span className="text-[10.5px] text-muted-foreground">{VARIANT_LABEL[variant].hint}</span>
        </div>
        <div className="mt-1.5 grid grid-cols-5 gap-0.5 rounded-full bg-muted p-0.5" role="radiogroup" aria-label="Style variant">
          {VARIANTS.map((v) => (
            <button
              key={v || "base"}
              role="radio"
              aria-checked={variant === v}
              onClick={() => setVariant(v)}
              className={cn(
                "relative rounded-full py-1 text-[11px] font-medium transition",
                variant === v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {VARIANT_LABEL[v].label}
              {v && usedVariants.has(v) && <span className="absolute right-1.5 top-1 size-1 rounded-full bg-brand" aria-label="has styles" />}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {(selected.text !== null || attrDefs.length > 0) && (
          <Section id="content" title="Content">
            {selected.text !== null && (
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">Text</Label>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={2}
                  className="min-h-0 text-sm"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      apply((ast, src, loc) => ast.setText(src, loc, text));
                    }
                  }}
                  onBlur={() => text !== (selected.text ?? "") && apply((ast, src, loc) => ast.setText(src, loc, text))}
                />
              </div>
            )}
            {attrDefs.map((d) => (
              <AttrField key={`${selected.loc}:${d.name}`} def={d} value={attrs[d.name]} onCommit={(v) => commitAttr(d.name, v)} />
            ))}
            {selected.tag === "img" && attrs.src && !attrs.src.dynamic && attrs.src.value && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={attrs.src.value} alt="" className="h-20 w-full rounded-lg border object-cover" />
            )}
            {selected.tag === "a" && attrs.href && !attrs.href.dynamic && (
              <NewTabSwitch loc={selected.loc} fileSource={fileSource} apply={apply} />
            )}
          </Section>
        )}

        <Section id="type" title="Typography">
          <ColorRow label="Color" group="textColor" prefix="text" {...pick} />
          <div className="grid grid-cols-2 gap-2">
            <ClassSelect label="Size" group="fontSize" options={FONT_SIZES} {...pick} />
            <ClassSelect label="Weight" group="fontWeight" options={FONT_WEIGHTS} {...pick} />
            <ClassSelect label="Line height" group="lineHeight" options={LINE_HEIGHTS} {...pick} />
            <ClassSelect label="Letter spacing" group="letterSpacing" options={LETTER_SPACINGS} {...pick} />
          </div>
          <div className="flex items-center gap-1">
            <Segmented
              label="Align"
              value={val("textAlign")}
              options={[
                { value: "text-left", icon: <AlignLeftIcon />, title: "Left" },
                { value: "text-center", icon: <AlignCenterIcon />, title: "Center" },
                { value: "text-right", icon: <AlignRightIcon />, title: "Right" },
                { value: "text-justify", icon: <AlignJustifyIcon />, title: "Justify" },
              ]}
              onChange={(v) => setClass("textAlign", v)}
            />
            <span className="mx-1 h-5 w-px bg-border" />
            <ToggleIcon title="Italic" on={val("fontStyle") === "italic"} onClick={(on) => setClass("fontStyle", on ? "italic" : null)}>
              <ItalicIcon />
            </ToggleIcon>
            <ToggleIcon title="Underline" on={val("textDecoration") === "underline"} onClick={(on) => setClass("textDecoration", on ? "underline" : null)}>
              <UnderlineIcon />
            </ToggleIcon>
            <ToggleIcon title="Strikethrough" on={val("textDecoration") === "line-through"} onClick={(on) => setClass("textDecoration", on ? "line-through" : null)}>
              <StrikethroughIcon />
            </ToggleIcon>
            <ToggleIcon title="Uppercase" on={val("textTransform") === "uppercase"} onClick={(on) => setClass("textTransform", on ? "uppercase" : null)}>
              <CaseUpperIcon />
            </ToggleIcon>
          </div>
        </Section>

        <Section id="fill" title="Fill & border">
          <ColorRow label="Background" group="bgColor" prefix="bg" {...pick} />
          <div className="grid grid-cols-2 gap-2">
            <ClassSelect label="Radius" group="radius" options={RADII} {...pick} />
            <ClassSelect label="Shadow" group="shadow" options={SHADOWS} {...pick} />
            <ClassSelect label="Border" group="borderWidth" options={BORDER_WIDTHS} {...pick} />
            <ClassSelect label="Opacity" group="opacity" options={OPACITIES} {...pick} />
          </div>
          {(val("borderWidth") || getGroupValue(cls, "borderWidth")) && <ColorRow label="Border color" group="borderColor" prefix="border" {...pick} />}
        </Section>

        <Section id="spacing" title="Spacing">
          <div className="grid grid-cols-3 gap-2">
            <ClassSelect label="Padding" group="padding" options={PADDINGS} {...pick} />
            <ClassSelect label="↔ X" group="paddingX" options={PADDINGS_X} {...pick} />
            <ClassSelect label="↕ Y" group="paddingY" options={PADDINGS_Y} {...pick} />
            <ClassSelect label="Margin" group="margin" options={MARGINS} {...pick} />
            <ClassSelect label="↔ X" group="marginX" options={MARGINS_X} {...pick} />
            <ClassSelect label="↕ Y" group="marginY" options={MARGINS_Y} {...pick} />
          </div>
          {isFlexOrGrid && (
            <div className="grid grid-cols-3 gap-2">
              <ClassSelect label="Gap" group="gap" options={GAPS} {...pick} />
            </div>
          )}
          <p className="font-mono text-[10px] text-muted-foreground">
            now: padding {selected.styles?.padding ?? "—"} · margin {selected.styles?.margin ?? "—"}
          </p>
        </Section>

        <Section id="layout" title="Layout & size">
          <div className="grid grid-cols-2 gap-2">
            <ClassSelect label="Display" group="display" options={DISPLAYS} {...pick} />
            {isFlex ? <ClassSelect label="Direction" group="flexDirection" options={FLEX_DIRECTIONS} {...pick} /> : <span />}
            {isFlexOrGrid && (
              <>
                <ClassSelect label="Justify" group="justify" options={JUSTIFIES} {...pick} />
                <ClassSelect label="Align items" group="align" options={ALIGNS} {...pick} />
              </>
            )}
            <ClassSelect label="Width" group="width" options={WIDTHS} {...pick} />
            <ClassSelect label="Max width" group="maxWidth" options={MAX_WIDTHS} {...pick} />
            <ClassSelect label="Height" group="height" options={HEIGHTS} {...pick} />
          </div>
          {selected.styles?.width && (
            <p className="font-mono text-[10px] text-muted-foreground">
              rendered {selected.styles.width} × {selected.styles.height}
            </p>
          )}
        </Section>

        <Section id="arrange" title="Arrange">
          <div className="grid grid-cols-2 gap-1.5">
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => apply((ast, src, loc) => ast.moveElement(src, loc, "up"))}>
              <ArrowUpIcon /> Move up
            </Button>
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => apply((ast, src, loc) => ast.moveElement(src, loc, "down"))}>
              <ArrowDownIcon /> Move down
            </Button>
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => apply((ast, src, loc) => ast.duplicateElement(src, loc))}>
              <CopyIcon /> Duplicate
            </Button>
            <Button variant="outline" size="sm" className="rounded-full text-destructive" onClick={() => apply((ast, src, loc) => ast.deleteElement(src, loc))}>
              <Trash2Icon /> Delete
            </Button>
          </div>
        </Section>

        <Section id="classes" title="Classes">
          <Textarea
            value={classes}
            onChange={(e) => setClasses(e.target.value)}
            onBlur={commitClasses}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                commitClasses();
              }
              if (e.key === "Escape") setClasses(selected.className);
            }}
            spellCheck={false}
            rows={3}
            className="min-h-0 font-mono text-[11.5px] leading-relaxed"
            aria-label="Tailwind classes"
          />
          <p className="text-[10.5px] text-muted-foreground">Any Tailwind class works here, including variants like md: and hover:. Enter to apply.</p>
        </Section>

        <div className="space-y-2 p-3">
          <Button className="w-full rounded-full bg-brand text-brand-foreground hover:bg-brand/90" size="sm" onClick={askAI}>
            <MessageSquareIcon /> Ask AI to change this
          </Button>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Edits are written straight into your source code. Elements rendered in a loop share one template, so editing one edits all.
          </p>
        </div>
      </div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(openSections.has(id));
  return (
    <section className="border-b">
      <button
        className="flex w-full items-center gap-1.5 px-3 py-2.5 text-left"
        aria-expanded={open}
        onClick={() => {
          if (open) openSections.delete(id);
          else openSections.add(id);
          setOpen(!open);
        }}
      >
        <ChevronRightIcon className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-90")} />
        <span className="label-mono text-foreground">{title}</span>
      </button>
      {open && <div className="space-y-3 px-3 pb-3.5">{children}</div>}
    </section>
  );
}

type PickProps = { cls: string; variant: Variant; onPick: (g: ClassGroup, v: string | null) => void };

function ColorRow({ label, group, prefix, cls, variant, onPick }: PickProps & { label: string; group: ClassGroup; prefix: "text" | "bg" | "border" }) {
  const current = getGroupValue(cls, group, variant);
  const hue = current ? COLOR_NAMES.find((c) => current.startsWith(`${prefix}-${c}-`)) : undefined;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-[11px] text-muted-foreground">{label}</Label>
        <span className="font-mono text-[10px] text-muted-foreground">{current ? withVariant(current, variant) : "—"}</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {SWATCH_SHADES.map((shade) => {
          const value = `${prefix}-${shade}`;
          const active = current === value || (hue && shade === `${hue}-500`);
          return (
            <button
              key={shade}
              title={value}
              aria-label={value}
              onClick={() => onPick(group, value)}
              className={cn("size-5 rounded-full border shadow-sm transition hover:scale-110", active && "ring-2 ring-brand ring-offset-1 ring-offset-background")}
              style={{ background: SWATCH_HEX[shade] }}
            />
          );
        })}
        <label className="relative size-5 cursor-pointer overflow-hidden rounded-full border bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Custom color">
          <input type="color" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => onPick(group, `${prefix}-[${e.target.value}]`)} />
        </label>
        {current && (
          <button onClick={() => onPick(group, null)} className="h-5 rounded-full border px-1.5 text-[10px] text-muted-foreground hover:text-foreground">
            clear
          </button>
        )}
      </div>
      {hue && (
        <div className="flex overflow-hidden rounded-full border" role="group" aria-label={`${hue} shade`}>
          {SHADES.map((s) => {
            const value = `${prefix}-${hue}-${s}`;
            return (
              <button
                key={s}
                title={value}
                aria-label={value}
                onClick={() => onPick(group, value)}
                className={cn("h-4 flex-1 transition hover:scale-y-125", current?.startsWith(value) && "outline-2 -outline-offset-2 outline-brand")}
                style={{ background: shadeCss(hue, s) }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function ClassSelect({ label, group, options, cls, variant, onPick }: PickProps & { label: string; group: ClassGroup; options: string[] }) {
  const current = getGroupValue(cls, group, variant) ?? "";
  return (
    <div className="min-w-0 space-y-1">
      <Label className="text-[11px] text-muted-foreground">{label}</Label>
      <Select value={options.includes(current) ? current : ""} onValueChange={(v) => onPick(group, v === "__none" ? null : v)}>
        <SelectTrigger size="sm" className={cn("w-full font-mono text-[11px]", current && "border-brand/40")}>
          <SelectValue placeholder={current || "—"} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none" className="text-xs">
            {variant ? `none (inherit)` : "default"}
          </SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o} className="font-mono text-xs">
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | null;
  options: { value: string; icon: React.ReactNode; title: string }[];
  onChange: (v: string | null) => void;
}) {
  return (
    <div className="flex rounded-full bg-muted p-0.5" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(value === o.value ? null : o.value)}
          className={cn(
            "grid size-6 place-items-center rounded-full transition [&_svg]:size-3.5",
            value === o.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}

function ToggleIcon({ title, on, onClick, children }: { title: string; on: boolean; onClick: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <button
      title={title}
      aria-label={title}
      aria-pressed={on}
      onClick={() => onClick(!on)}
      className={cn(
        "grid size-7 place-items-center rounded-full transition [&_svg]:size-3.5",
        on ? "bg-brand/15 text-brand" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function AttrField({
  def,
  value,
  onCommit,
}: {
  def: { name: string; label: string; placeholder: string };
  value: AttrValue | undefined;
  onCommit: (v: string) => void;
}) {
  const initial = value?.value ?? "";
  const [draft, setDraft] = useState(initial);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDraft(initial), [initial]);
  const dynamic = Boolean(value?.dynamic);
  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-muted-foreground">{def.label}</Label>
      <Input
        value={dynamic ? `{${initial}}` : draft}
        disabled={dynamic}
        placeholder={def.placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => !dynamic && onCommit(draft.trim())}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onCommit(draft.trim());
          }
        }}
        className="h-8 font-mono text-[11.5px]"
        spellCheck={false}
      />
      {dynamic && <p className="text-[10.5px] text-muted-foreground">Set from code — use “Ask AI” to change it.</p>}
    </div>
  );
}

function NewTabSwitch({
  loc,
  fileSource,
  apply,
}: {
  loc: string;
  fileSource: string | undefined;
  apply: (fn: (ast: AstModule, src: string, loc: Loc) => EditResult) => void;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = parseSelectedLoc(loc);
    if (!t || fileSource === undefined) return;
    let live = true;
    loadAst()
      .then((ast) => ast.readAttributes(fileSource, { line: t.line, column: t.column }, ["target"]))
      .then((r) => live && setOn(r.target?.value === "_blank"))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [loc, fileSource]);
  return (
    <label className="flex items-center justify-between text-[12px]">
      Open in a new tab
      <Switch
        checked={on}
        onCheckedChange={(v) =>
          apply((ast, src, l) => {
            const first = ast.setAttribute(src, l, "target", v ? "_blank" : null);
            if (!first.loc) return first;
            return ast.setAttribute(first.code, first.loc, "rel", v ? "noopener noreferrer" : null);
          })
        }
      />
    </label>
  );
}
