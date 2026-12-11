import { describe, expect, it } from "vitest";
import {
  deleteElement,
  duplicateElement,
  editClasses,
  elementSnippet,
  moveElement,
  readAttributes,
  readClassName,
  readText,
  setAttribute,
  setText,
} from "./ast-edit";
import { classDiff, getGroupValue, GROUP_PATTERNS, matchesGroup, setGroup } from "./tailwind";

const SRC = `import { cn } from "./cn";

export default function Hero({ big }: { big: boolean }) {
  return (
    <section className="py-20 bg-slate-950">
      <h1 className="text-4xl font-bold text-white">Hello world</h1>
      <p className={cn("text-slate-400", big && "text-lg")}>Sub</p>
      <button className={\`px-4 \${big ? "py-3" : "py-2"} bg-indigo-500\`}>Go</button>
    </section>
  );
}
`;

// Locations as emitted by the tagger: 1-based line, 0-based column.
const SECTION = { line: 5, column: 4 };
const H1 = { line: 6, column: 6 };
const P = { line: 7, column: 6 };
const BUTTON = { line: 8, column: 6 };

describe("ast-edit", () => {
  it("reads static and dynamic classNames", () => {
    expect(readClassName(SRC, H1)).toEqual({ value: "text-4xl font-bold text-white", dynamic: false });
    expect(readClassName(SRC, P).dynamic).toBe(true);
  });

  it("swaps a color class in a string literal and keeps the rest of the file intact", () => {
    const { code, loc } = editClasses(SRC, H1, (c) => GROUP_PATTERNS.textColor.test(c), ["text-rose-500"]);
    expect(code).toContain('<h1 className="text-4xl font-bold text-rose-500">Hello world</h1>');
    expect(code).toContain('<p className={cn("text-slate-400", big && "text-lg")}>Sub</p>');
    expect(code).not.toContain("data-vb-marker");
    expect(loc).toEqual(H1);
  });

  it("edits classes inside cn() calls and template literals", () => {
    const a = editClasses(SRC, P, (c) => GROUP_PATTERNS.textColor.test(c), ["text-emerald-400"]);
    expect(a.code).toContain('cn("text-emerald-400", big && "text-lg")');
    const b = editClasses(SRC, BUTTON, (c) => GROUP_PATTERNS.bgColor.test(c), ["bg-rose-600"]);
    expect(b.code).toContain("bg-rose-600");
    expect(b.code).not.toContain("bg-indigo-500");
    expect(b.code).toContain('${big ? "py-3" : "py-2"}');
  });

  it("sets and reads text", () => {
    expect(readText(SRC, H1)).toBe("Hello world");
    const { code } = setText(SRC, H1, "Build {faster} <now>");
    expect(code).toContain('Build {"{"}faster{"}"} {"<"}now{">"}</h1>');
  });

  it("moves elements among siblings and reports the new location", () => {
    const { code, loc } = moveElement(SRC, H1, "down");
    const h1Line = code.split("\n").findIndex((l) => l.includes("<h1"));
    const pLine = code.split("\n").findIndex((l) => l.includes("<p "));
    expect(h1Line).toBeGreaterThan(pLine);
    expect(loc?.line).toBe(h1Line + 1);
    expect(() => moveElement(SRC, H1, "up")).toThrow(/first/);
  });

  it("duplicates and deletes", () => {
    const d = duplicateElement(SRC, H1);
    expect(d.code.match(/<h1/g)?.length).toBe(2);
    const del = deleteElement(SRC, P);
    expect(del.code).not.toContain("<p ");
    expect(del.code).toContain("<h1");
    expect(() => deleteElement(SRC, SECTION)).toThrow();
  });

  it("returns a snippet", () => {
    expect(elementSnippet(SRC, H1)).toBe('<h1 className="text-4xl font-bold text-white">Hello world</h1>');
  });

  it("errors on stale locations", () => {
    expect(() => editClasses(SRC, { line: 99, column: 0 }, () => false, [])).toThrow(/not found/);
  });
});

describe("tailwind groups", () => {
  it("replaces only the matching unprefixed group", () => {
    expect(setGroup("text-lg text-slate-400 hover:text-white", "textColor", "text-red-500")).toBe("text-lg hover:text-white text-red-500");
    expect(setGroup("text-lg text-slate-400", "fontSize", "text-2xl")).toBe("text-slate-400 text-2xl");
    expect(setGroup("px-4 py-2 rounded-lg", "padding", "p-6")).toBe("rounded-lg p-6");
    expect(setGroup("bg-[#ff0000]/50 p-2", "bgColor", null)).toBe("p-2");
    expect(setGroup("text-[18px] text-slate-400", "textColor", "text-[#ff0000]")).toBe("text-[18px] text-[#ff0000]");
  });

  it("targets variants without touching the base value", () => {
    const cls = "p-4 md:p-8 hover:bg-red-500 bg-white";
    expect(getGroupValue(cls, "padding")).toBe("p-4");
    expect(getGroupValue(cls, "padding", "md")).toBe("p-8");
    expect(setGroup(cls, "padding", "p-12", "md")).toBe("p-4 hover:bg-red-500 bg-white md:p-12");
    expect(setGroup(cls, "bgColor", null, "hover")).toBe("p-4 md:p-8 bg-white");
    expect(matchesGroup("md:hover:p-2", "padding", "md")).toBe(false);
  });

  it("keeps per-axis spacing separate from the axis groups", () => {
    expect(setGroup("px-4 py-2 mx-auto", "paddingX", "px-8")).toBe("py-2 mx-auto px-8");
    expect(setGroup("border border-slate-200", "borderWidth", "border-2")).toBe("border-slate-200 border-2");
    expect(setGroup("border border-slate-200", "borderColor", "border-red-500")).toBe("border border-red-500");
  });

  it("diffs class strings", () => {
    const d = classDiff("a b c", "b c d d");
    expect([...d.removed]).toEqual(["a"]);
    expect(d.added).toEqual(["d"]);
  });
});

describe("attributes", () => {
  const IMG = `export function A({ url }: { url: string }) {
  return (
    <div>
      <img src="/a.png" alt="A" />
      <img src={url} />
      <a href="/x">x</a>
    </div>
  );
}
`;
  const I1 = { line: 4, column: 6 };
  const I2 = { line: 5, column: 6 };
  const LINK = { line: 6, column: 6 };

  it("reads static and dynamic attributes", () => {
    expect(readAttributes(IMG, I1, ["src", "alt"])).toEqual({ src: { value: "/a.png", dynamic: false }, alt: { value: "A", dynamic: false } });
    expect(readAttributes(IMG, I2, ["src", "alt"])).toEqual({ src: { value: "url", dynamic: true }, alt: null });
  });

  it("sets, adds and removes attributes", () => {
    const a = setAttribute(IMG, I1, "src", "https://images.unsplash.com/x?w=800&q=80");
    expect(a.code).toContain('<img src="https://images.unsplash.com/x?w=800&q=80" alt="A" />');
    expect(a.loc).toEqual(I1);
    const b2 = setAttribute(IMG, I2, "alt", 'Say "hi"');
    expect(b2.code).toContain("alt={\"Say \\\"hi\\\"\"}");
    const c = setAttribute(IMG, LINK, "href", null);
    expect(c.code).toContain("<a>x</a>");
    expect(() => setAttribute(IMG, LINK, "onClick", "x")).toThrow();
  });
});
