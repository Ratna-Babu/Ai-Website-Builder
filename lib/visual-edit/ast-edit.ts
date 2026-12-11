/**
 * Source-level edits for the visual editor. Each function takes a file's
 * source + the element location reported by the preview (1-based line,
 * 0-based column of the JSX opening tag, as emitted by builder.tagger.js),
 * and returns the new source. Formatting of untouched code is preserved by recast.
 */

import { parse as babelParse } from "@babel/parser";
import * as recast from "recast";

import { splitClasses } from "./tailwind";

const b = recast.types.builders;
type N = recast.types.namedTypes.Node & Record<string, unknown>;
type JSXElement = recast.types.namedTypes.JSXElement;
type JSXAttribute = recast.types.namedTypes.JSXAttribute;

export class EditError extends Error {}

export type Loc = { line: number; column: number };

export function parseLoc(loc: string): { file: string; line: number; column: number } | null {
  const m = loc.match(/^(.*):(\d+):(\d+)$/);
  if (!m) return null;
  return { file: m[1], line: Number(m[2]), column: Number(m[3]) };
}

function parse(source: string) {
  return recast.parse(source, {
    parser: {
      parse: (code: string) =>
        babelParse(code, {
          sourceType: "module",
          plugins: ["jsx", "typescript"],
          tokens: true,
          errorRecovery: false,
        }),
    },
  });
}

type Found = { element: JSXElement; parentChildren: unknown[] | null; index: number };

function find(ast: unknown, loc: Loc): Found {
  let found: Found | null = null;
  recast.visit(ast as recast.types.ASTNode, {
    visitJSXElement(path) {
      const start = path.node.openingElement.loc?.start;
      if (start && start.line === loc.line && start.column === loc.column) {
        const parent = path.parent?.node as N | undefined;
        const children = parent && (parent.type === "JSXElement" || parent.type === "JSXFragment") ? (parent.children as unknown[]) : null;
        found = { element: path.node, parentChildren: children, index: children ? children.indexOf(path.node) : -1 };
        return false;
      }
      this.traverse(path);
    },
  });
  if (!found) throw new EditError("Element not found — the file changed. Click the element again.");
  return found;
}

const MARKER = "data-vb-marker";

/** Print, then locate the marked element to report its new location, then strip the marker. */
function finish(ast: unknown, element: JSXElement | null): { code: string; loc: Loc | null } {
  if (!element) return { code: recast.print(ast as recast.types.ASTNode).code, loc: null };
  element.openingElement.attributes = [...(element.openingElement.attributes ?? []), b.jsxAttribute(b.jsxIdentifier(MARKER))];
  const printed = recast.print(ast as recast.types.ASTNode).code;
  let loc: Loc | null = null;
  recast.visit(parse(printed), {
    visitJSXElement(path) {
      const attrs = path.node.openingElement.attributes ?? [];
      if (attrs.some((a) => a.type === "JSXAttribute" && a.name.name === MARKER)) {
        const s = path.node.openingElement.loc!.start;
        loc = { line: s.line, column: s.column };
        return false;
      }
      this.traverse(path);
    },
  });
  return { code: printed.replace(new RegExp(`\\s+${MARKER}(?=[\\s/>])`), ""), loc };
}

function getClassAttr(el: JSXElement): JSXAttribute | undefined {
  return el.openingElement.attributes?.find(
    (a): a is JSXAttribute => a.type === "JSXAttribute" && (a.name.name === "className" || a.name.name === "class"),
  );
}

/** Static class string of an element, or null when it is computed dynamically. */
export function readClassName(source: string, loc: Loc): { value: string; dynamic: boolean } {
  const { element } = find(parse(source), loc);
  const attr = getClassAttr(element);
  if (!attr || !attr.value) return { value: "", dynamic: false };
  const v = attr.value as N;
  if (v.type === "StringLiteral" || v.type === "Literal") return { value: String(v.value), dynamic: false };
  const literals = collectStringParts(v);
  return { value: literals.map((l) => l.get()).join(" "), dynamic: true };
}

type StrPart = { get: () => string; set: (s: string) => void; needsTrailingSpace: boolean };

function collectStringParts(node: N): StrPart[] {
  const parts: StrPart[] = [];
  recast.visit(node as recast.types.ASTNode, {
    visitStringLiteral(path) {
      const n = path.node;
      parts.push({ get: () => n.value, set: (s) => (n.value = s), needsTrailingSpace: false });
      return false;
    },
    visitTemplateElement(path) {
      const n = path.node;
      parts.push({
        needsTrailingSpace: !n.tail,
        get: () => n.value.cooked ?? n.value.raw,
        set: (s) => {
          n.value = { raw: s, cooked: s };
        },
      });
      return false;
    },
  });
  return parts;
}

/**
 * Transform the element's classes. `transform` receives the class list of each
 * static string part; `add` classes are appended to the first part.
 */
export function editClasses(
  source: string,
  loc: Loc,
  remove: (cls: string) => boolean,
  add: string[],
): { code: string; loc: Loc | null } {
  const ast = parse(source);
  const { element } = find(ast, loc);
  const attr = getClassAttr(element);

  if (!attr || !attr.value) {
    if (add.length) {
      element.openingElement.attributes = [
        ...(element.openingElement.attributes ?? []),
        b.jsxAttribute(b.jsxIdentifier("className"), b.stringLiteral(add.join(" "))),
      ];
    }
    return finish(ast, element);
  }

  const v = attr.value as N;
  if (v.type === "StringLiteral" || v.type === "Literal") {
    const next = splitClasses(String(v.value)).filter((c) => !remove(c)).concat(add);
    attr.value = b.stringLiteral(dedupe(next).join(" "));
    return finish(ast, element);
  }

  const parts = collectStringParts(v);
  for (const p of parts) {
    const raw = p.get();
    const lead = raw.match(/^\s*/)![0];
    const trail = raw.match(/\s*$/)![0];
    const kept = splitClasses(raw).filter((c) => !remove(c));
    p.set(kept.length ? lead + kept.join(" ") + trail : lead || trail ? " " : "");
  }
  if (add.length) {
    if (parts.length) {
      const first = parts[0];
      const raw = first.get();
      const trail = raw.match(/\s*$/)![0];
      first.set(raw.trimEnd() + (raw.trim() ? " " : "") + add.join(" ") + (trail || (first.needsTrailingSpace ? " " : "")));
    } else if (v.type === "JSXExpressionContainer") {
      const expr = (v as unknown as recast.types.namedTypes.JSXExpressionContainer).expression;
      attr.value = b.jsxExpressionContainer(
        b.templateLiteral(
          [b.templateElement({ raw: "", cooked: "" }, false), b.templateElement({ raw: " " + add.join(" "), cooked: " " + add.join(" ") }, true)],
          [expr] as Parameters<typeof b.templateLiteral>[1],
        ),
      );
    }
  }
  return finish(ast, element);
}

function dedupe(list: string[]) {
  return [...new Set(list)];
}

/** Replace the text content of an element whose children are only text. */
export function setText(source: string, loc: Loc, text: string): { code: string; loc: Loc | null } {
  const ast = parse(source);
  const { element } = find(ast, loc);
  const children = element.children ?? [];
  const onlyText = children.every((c) => c.type === "JSXText" || (c.type === "JSXExpressionContainer" && c.expression.type === "StringLiteral"));
  if (!onlyText) throw new EditError("This element contains other elements or dynamic values. Use “Ask AI” to change it.");
  const escaped = text.replace(/[{}<>]/g, (ch) => `{"${ch}"}`);
  element.children = [b.jsxText(escaped)];
  if (element.openingElement.selfClosing) {
    throw new EditError("Self-closing elements have no text.");
  }
  return finish(ast, element);
}

export function readText(source: string, loc: Loc): string | null {
  const { element } = find(parse(source), loc);
  const children = element.children ?? [];
  if (!children.every((c) => c.type === "JSXText")) return null;
  return children
    .map((c) => (c as recast.types.namedTypes.JSXText).value)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function isElementChild(c: unknown) {
  const n = c as N;
  return n.type === "JSXElement" || (n.type === "JSXExpressionContainer" && (n.expression as N).type !== "JSXEmptyExpression");
}

/** Swap the element with its previous/next element sibling. */
export function moveElement(source: string, loc: Loc, direction: "up" | "down"): { code: string; loc: Loc | null } {
  const ast = parse(source);
  const { element, parentChildren, index } = find(ast, loc);
  if (!parentChildren) throw new EditError("This element has no siblings it can move between.");
  const step = direction === "up" ? -1 : 1;
  let j = index + step;
  while (j >= 0 && j < parentChildren.length && !isElementChild(parentChildren[j])) j += step;
  if (j < 0 || j >= parentChildren.length) throw new EditError(direction === "up" ? "Already the first item." : "Already the last item.");
  [parentChildren[index], parentChildren[j]] = [parentChildren[j], parentChildren[index]];
  return finish(ast, element);
}

export function duplicateElement(source: string, loc: Loc): { code: string; loc: Loc | null } {
  const ast = parse(source);
  const { element, parentChildren, index } = find(ast, loc);
  if (!parentChildren) throw new EditError("The root element can't be duplicated.");
  const clone = parse(`<>${recast.print(element).code}</>`);
  let copy: JSXElement | null = null;
  recast.visit(clone, {
    visitJSXElement(path) {
      copy = path.node;
      return false;
    },
  });
  if (!copy) throw new EditError("Could not duplicate element.");
  const ws = parentChildren[index - 1] as N | undefined;
  const sep = ws?.type === "JSXText" && /\n/.test(String(ws.value)) ? b.jsxText(String(ws.value).slice(String(ws.value).lastIndexOf("\n"))) : b.jsxText(" ");
  parentChildren.splice(index + 1, 0, sep, copy);
  return finish(ast, element);
}

export function deleteElement(source: string, loc: Loc): { code: string; loc: Loc | null } {
  const ast = parse(source);
  const { parentChildren, index } = find(ast, loc);
  if (!parentChildren) throw new EditError("The root element of a component can't be deleted here. Use “Ask AI”.");
  parentChildren.splice(index, 1);
  const prev = parentChildren[index - 1] as N | undefined;
  if (prev?.type === "JSXText" && /^\s*$/.test(String(prev.value))) parentChildren.splice(index - 1, 1);
  return finish(ast, null);
}

function getAttr(el: JSXElement, name: string): JSXAttribute | undefined {
  return el.openingElement.attributes?.find((a): a is JSXAttribute => a.type === "JSXAttribute" && a.name.name === name);
}

export type AttrValue = { value: string; dynamic: boolean } | null;

/** Static values of the named attributes; `dynamic` when an attribute is an expression. */
export function readAttributes(source: string, loc: Loc, names: string[]): Record<string, AttrValue> {
  const { element } = find(parse(source), loc);
  const out: Record<string, AttrValue> = {};
  for (const name of names) {
    const attr = getAttr(element, name);
    if (!attr) {
      out[name] = null;
      continue;
    }
    const v = attr.value as N | null;
    if (!v) out[name] = { value: "", dynamic: false };
    else if (v.type === "StringLiteral" || v.type === "Literal") out[name] = { value: String(v.value), dynamic: false };
    else if (v.type === "JSXExpressionContainer") {
      const e = (v as unknown as recast.types.namedTypes.JSXExpressionContainer).expression as N;
      if (e.type === "StringLiteral") out[name] = { value: String(e.value), dynamic: false };
      else if (e.type === "TemplateLiteral" && (e.expressions as unknown[]).length === 0)
        out[name] = { value: String((e.quasis as { value: { cooked: string } }[])[0]?.value.cooked ?? ""), dynamic: false };
      else out[name] = { value: recast.print(e as recast.types.ASTNode).code, dynamic: true };
    } else out[name] = { value: "", dynamic: true };
  }
  return out;
}

/** Set a string attribute (or remove it when `value` is null). Names must be plain JSX identifiers. */
export function setAttribute(source: string, loc: Loc, name: string, value: string | null): { code: string; loc: Loc | null } {
  if (!/^[a-zA-Z][\w-]*$/.test(name) || name === "className" || name === "key" || name.startsWith("on")) {
    throw new EditError(`“${name}” can't be edited here.`);
  }
  const ast = parse(source);
  const { element } = find(ast, loc);
  const attrs = element.openingElement.attributes ?? [];
  const existing = getAttr(element, name);
  if (value === null) {
    element.openingElement.attributes = attrs.filter((a) => a !== existing);
  } else {
    // A plain literal when it is safe to print as one, an expression otherwise.
    const literal = /["\n\\]/.test(value) ? b.jsxExpressionContainer(b.stringLiteral(value)) : b.stringLiteral(value);
    if (existing) existing.value = literal;
    else element.openingElement.attributes = [...attrs, b.jsxAttribute(b.jsxIdentifier(name), literal)];
  }
  return finish(ast, element);
}

/** Pretty source snippet of the element (for "Ask AI"). */
export function elementSnippet(source: string, loc: Loc): string {
  const { element } = find(parse(source), loc);
  const code = recast.print(element).code;
  return code.length > 4000 ? code.slice(0, 4000) + "\n…" : code;
}
