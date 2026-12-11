"use client";

import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { githubDark, githubLight } from "@uiw/codemirror-theme-github";
import CodeMirror, { EditorView } from "@uiw/react-codemirror";
import { useTheme } from "next-themes";
import { useMemo } from "react";

function languageFor(path: string) {
  const ext = path.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "ts":
      return [javascript({ typescript: true })];
    case "tsx":
      return [javascript({ typescript: true, jsx: true })];
    case "js":
    case "mjs":
    case "cjs":
      return [javascript()];
    case "jsx":
      return [javascript({ jsx: true })];
    case "css":
      return [css()];
    case "html":
      return [html()];
    case "json":
      return [json()];
    case "md":
      return [markdown()];
    default:
      return [];
  }
}

type Props = {
  path: string;
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  followTail?: boolean;
};

export function CodeEditor({ path, value, onChange, readOnly, followTail }: Props) {
  const { resolvedTheme } = useTheme();
  const extensions = useMemo(
    () => [
      ...languageFor(path),
      EditorView.lineWrapping,
      EditorView.theme({ "&": { fontSize: "13px", height: "100%" }, ".cm-scroller": { fontFamily: "var(--font-geist-mono)" } }),
    ],
    [path],
  );

  return (
    <CodeMirror
      key={path}
      value={value}
      height="100%"
      className="h-full [&_.cm-editor]:h-full [&_.cm-editor]:outline-none"
      theme={resolvedTheme === "light" ? githubLight : githubDark}
      extensions={extensions}
      readOnly={readOnly}
      editable={!readOnly}
      onChange={onChange}
      onUpdate={(vu) => {
        if (followTail && vu.docChanged) {
          vu.view.dispatch({ effects: EditorView.scrollIntoView(vu.state.doc.length, { y: "end" }) });
        }
      }}
      basicSetup={{ foldGutter: true, highlightActiveLine: !readOnly, autocompletion: !readOnly }}
    />
  );
}
