/** Helpers to swap Tailwind utility "groups" in a class list, optionally under a variant (md:, hover:). */

export const COLOR_NAMES = [
  "slate", "gray", "zinc", "neutral", "stone", "red", "orange", "amber", "yellow", "lime", "green",
  "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose",
] as const;

/** Arbitrary colours must look like colours, so `text-[18px]` is never mistaken for one. */
const ARBITRARY_COLOR = String.raw`\[(?:#|rgba?\(|hsla?\(|oklch\(|oklab\(|color-mix\(|var\()[^\]]*\]`;
const COLOR = `(?:(?:${COLOR_NAMES.join("|")})-(?:50|[1-9]00|950)|white|black|transparent|current|inherit|${ARBITRARY_COLOR})(?:\\/\\d{1,3})?`;
const SPACE = String.raw`(?:\d+(?:\.5)?|px|\[[^\]]+\])`;

export const GROUP_PATTERNS = {
  textColor: new RegExp(`^text-${COLOR}$`),
  bgColor: new RegExp(`^bg-${COLOR}$`),
  borderColor: new RegExp(`^border-${COLOR}$`),
  fontSize: /^text-(?:xs|sm|base|lg|xl|[2-9]xl|\[[\d.]+(?:px|rem|em)\])$/,
  fontWeight: /^font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/,
  textAlign: /^text-(?:left|center|right|justify|start|end)$/,
  lineHeight: /^leading-(?:none|tight|snug|normal|relaxed|loose|\d+|\[[^\]]+\])$/,
  letterSpacing: /^tracking-(?:tighter|tight|normal|wide|wider|widest|\[[^\]]+\])$/,
  fontStyle: /^(?:italic|not-italic)$/,
  textDecoration: /^(?:underline|overline|line-through|no-underline)$/,
  textTransform: /^(?:uppercase|lowercase|capitalize|normal-case)$/,
  /** All padding utilities — setting "all sides" clears per-axis values too. */
  padding: new RegExp(`^p[xytrbl]?-${SPACE}$`),
  paddingX: new RegExp(`^p[xlr]-${SPACE}$`),
  paddingY: new RegExp(`^p[ytb]-${SPACE}$`),
  margin: new RegExp(`^-?m[xytrbl]?-(?:${SPACE}|auto)$`),
  marginX: new RegExp(`^-?m[xlr]-(?:${SPACE}|auto)$`),
  marginY: new RegExp(`^-?m[ytb]-(?:${SPACE}|auto)$`),
  gap: new RegExp(`^gap-${SPACE}$`),
  radius: /^rounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full|\[[^\]]+\]))?$/,
  borderWidth: /^border(?:-[xytrbl])?(?:-(?:0|2|4|8|\[[\d.]+px\]))?$/,
  shadow: /^shadow(?:-(?:sm|md|lg|xl|2xl|inner|none))?$/,
  opacity: /^opacity-(?:\d{1,3}|\[[^\]]+\])$/,
  display: /^(?:block|inline-block|inline|flex|inline-flex|grid|inline-grid|hidden|contents)$/,
  flexDirection: /^flex-(?:row|col)(?:-reverse)?$/,
  justify: /^justify-(?:start|end|center|between|around|evenly|normal|stretch)$/,
  align: /^items-(?:start|end|center|baseline|stretch)$/,
  width: /^w-(?:\d+(?:\.5)?|px|auto|full|screen|fit|min|max|\d+\/\d+|\[[^\]]+\])$/,
  maxWidth: /^max-w-(?:none|xs|sm|md|lg|xl|[2-7]xl|full|prose|screen-(?:sm|md|lg|xl|2xl)|\[[^\]]+\])$/,
  height: /^h-(?:\d+(?:\.5)?|px|auto|full|screen|fit|min|max|svh|dvh|\[[^\]]+\])$/,
} satisfies Record<string, RegExp>;

export type ClassGroup = keyof typeof GROUP_PATTERNS;

/** Variant prefixes the inspector can target. "" = base (all screens, no state). */
export const VARIANTS = ["", "hover", "sm", "md", "lg"] as const;
export type Variant = (typeof VARIANTS)[number];

export function splitClasses(cls: string): string[] {
  return cls.split(/\s+/).filter(Boolean);
}

/** Split `md:hover:p-4` into its variant chain ("md:hover") and utility ("p-4"). */
export function splitVariant(cls: string): { variant: string; utility: string } {
  const m = cls.match(/^((?:[a-z0-9-]+:)*)(.*)$/)!;
  return { variant: m[1].replace(/:$/, ""), utility: m[2] };
}

/** Does `cls` belong to `group` under exactly this variant? */
export function matchesGroup(cls: string, group: ClassGroup, variant: string = ""): boolean {
  const s = splitVariant(cls);
  return s.variant === variant && GROUP_PATTERNS[group].test(s.utility);
}

/** Current value of a group under a variant, returned without the prefix. */
export function getGroupValue(cls: string, group: ClassGroup, variant: string = ""): string | null {
  for (const c of splitClasses(cls)) {
    if (matchesGroup(c, group, variant)) return splitVariant(c).utility;
  }
  return null;
}

export function withVariant(utility: string, variant: string = "") {
  return variant ? `${variant}:${utility}` : utility;
}

export function removeGroup(classes: string[], group: ClassGroup, variant: string = ""): string[] {
  return classes.filter((c) => !matchesGroup(c, group, variant));
}

/** Replace a group's class (or remove it when `value` is null). */
export function setGroup(cls: string, group: ClassGroup, value: string | null, variant: string = ""): string {
  const out = removeGroup(splitClasses(cls), group, variant);
  if (value) out.push(withVariant(value, variant));
  return out.join(" ");
}

/** What changed between two class strings, for editing a dynamic className in place. */
export function classDiff(before: string, after: string): { removed: Set<string>; added: string[] } {
  const a = new Set(splitClasses(before));
  const b = splitClasses(after);
  const bs = new Set(b);
  return { removed: new Set([...a].filter((c) => !bs.has(c))), added: [...new Set(b.filter((c) => !a.has(c)))] };
}

const scale = (prefix: string, steps: (string | number)[]) => steps.map((s) => `${prefix}-${s}`);
const SPACING_STEPS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32];

export const FONT_SIZES = scale("text", ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "8xl"]);
export const FONT_WEIGHTS = scale("font", ["light", "normal", "medium", "semibold", "bold", "extrabold", "black"]);
export const LINE_HEIGHTS = scale("leading", ["none", "tight", "snug", "normal", "relaxed", "loose"]);
export const LETTER_SPACINGS = scale("tracking", ["tighter", "tight", "normal", "wide", "wider", "widest"]);
export const PADDINGS = scale("p", SPACING_STEPS);
export const PADDINGS_X = scale("px", SPACING_STEPS);
export const PADDINGS_Y = scale("py", SPACING_STEPS);
export const MARGINS = [...scale("m", SPACING_STEPS), "m-auto"];
export const MARGINS_X = [...scale("mx", SPACING_STEPS), "mx-auto"];
export const MARGINS_Y = scale("my", SPACING_STEPS);
export const GAPS = scale("gap", [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16]);
export const RADII = ["rounded-none", "rounded-sm", "rounded", "rounded-md", "rounded-lg", "rounded-xl", "rounded-2xl", "rounded-3xl", "rounded-full"];
export const BORDER_WIDTHS = ["border-0", "border", "border-2", "border-4", "border-8"];
export const SHADOWS = ["shadow-none", "shadow-sm", "shadow", "shadow-md", "shadow-lg", "shadow-xl", "shadow-2xl", "shadow-inner"];
export const OPACITIES = scale("opacity", [0, 10, 20, 30, 40, 50, 60, 70, 75, 80, 90, 95, 100]);
export const DISPLAYS = ["block", "inline-block", "inline", "flex", "inline-flex", "grid", "hidden"];
export const FLEX_DIRECTIONS = ["flex-row", "flex-col", "flex-row-reverse", "flex-col-reverse"];
export const JUSTIFIES = scale("justify", ["start", "center", "end", "between", "around", "evenly"]);
export const ALIGNS = scale("items", ["start", "center", "end", "baseline", "stretch"]);
export const WIDTHS = ["w-auto", "w-full", "w-fit", "w-screen", "w-1/2", "w-1/3", "w-2/3", "w-1/4", "w-3/4", ...scale("w", [8, 12, 16, 24, 32, 48, 64, 80, 96])];
export const MAX_WIDTHS = scale("max-w", ["none", "xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "full", "prose"]);
export const HEIGHTS = ["h-auto", "h-full", "h-fit", "h-screen", "h-svh", ...scale("h", [8, 10, 12, 16, 24, 32, 48, 64, 80, 96])];

export const SWATCH_SHADES = ["white", "black", ...COLOR_NAMES.flatMap((c) => [`${c}-500`])];
