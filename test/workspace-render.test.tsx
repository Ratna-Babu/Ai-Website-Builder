// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PlanPanel, type PlanState } from "@/components/plan/plan-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ChatPanel } from "@/components/workspace/chat-panel";
import { ConsolePanel } from "@/components/workspace/console-panel";
import { PreviewPanel } from "@/components/workspace/preview-panel";
import { VisualEditPanel } from "@/components/workspace/visual-edit-panel";
import type { ChatMessage } from "@/lib/workspace/use-generate";
import { TEMPLATE_FILES } from "@/lib/template/files";
import { useWorkbench } from "@/stores/workbench";

const BUILD = `Building a counter.
<forge-artifact title="Counter">
<forge-file path="src/App.tsx">
export default function App() { return <div /> }
</forge-file>
</forge-artifact>
- Added a counter
<forge-suggestions>
- Add a reset button
- Persist the count
</forge-suggestions>`;

const PLAN = `1. Add a Pricing component
2. Wire it into App.tsx
<forge-suggestions>
- Build this plan
- Explain the layout
</forge-suggestions>`;

const messages: ChatMessage[] = [
  { id: "u1", role: "user", content: "Make a counter", attachments: [], kind: "build", created_at: new Date().toISOString() },
  { id: "a1", role: "assistant", content: BUILD, attachments: [], kind: "build", model: "anthropic:claude-sonnet-5-5", status: "complete", usage: { inputTokens: 12000, outputTokens: 3400, finishReason: "stop" } },
  { id: "u2", role: "user", content: "How would you add pricing?", attachments: [], kind: "plan" },
  { id: "a2", role: "assistant", content: PLAN, attachments: [], kind: "plan", model: "openai:gpt-6.2-sol", status: "complete" },
  { id: "u3", role: "user", content: "Fix this error:\n\nboom", attachments: [], kind: "fix" },
  { id: "a3", role: "assistant", content: "<forge-error>Rate limited</forge-error>", attachments: [], kind: "fix", status: "error" },
];

/** SSR separates adjacent text nodes with comments; drop them so assertions read naturally. */
const text = (html: string) => html.replace(/<!-- -->/g, "");

function renderChat(list: ChatMessage[]) {
  return text(renderToString(
    <TooltipProvider>
      <ChatPanel
        projectId="00000000-0000-4000-8000-000000000000"
        messages={list}
        imageUrls={{}}
        generating={false}
        send={() => {}}
        stop={() => {}}
        model="anthropic:claude-sonnet-5-5"
        setModel={() => {}}
        snapshots={[{ id: "s1", label: "Counter", message_id: "a1", created_at: new Date().toISOString() }]}
        currentSnapshotId="s1"
        onRestore={() => {}}
        onShowDiff={() => {}}
        autoFix
        onAutoFixChange={() => {}}
      />
    </TooltipProvider>,
  ));
}

describe("workspace UI renders", () => {
  it("chat: build log, version chip, tokens, plan badge, retry on the failed last reply", () => {
    const html = renderChat(messages);
    expect(html).toContain("Build log");
    expect(html).toContain("v1");
    expect(html).toContain("12k → 3.4k tok");
    expect(html).toContain("plan");
    expect(html).toContain("Retry");
    expect(html).toContain("Auto-fix");
    // suggestions only on the last reply, which failed → none shown
    expect(html).not.toContain("Add a reset button");
  });

  it("chat: suggestions and Build this plan on a finished plan reply", () => {
    const html = renderChat(messages.slice(0, 4));
    expect(html).toContain("Build this plan");
    expect(html).toContain("Explain the layout");
  });

  it("chat: Continue appears when the reply hit the output limit", () => {
    const cut = [...messages.slice(0, 1), { ...messages[1], usage: { outputTokens: 32000, finishReason: "length" } }];
    expect(renderChat(cut)).toContain("Continue");
  });

  it("console panel renders its empty state", () => {
    const html = renderToString(<ConsolePanel onFix={() => {}} />);
    expect(html).toContain("console.log output from your app shows up here.");
  });
});

describe("console log store", () => {
  it("collapses repeats, keeps order and caps at 500 entries", () => {
    const s = useWorkbench.getState();
    s.clearLogs();
    s.pushLog("log", "hello");
    s.pushLog("log", "hello");
    s.pushLog("error", "boom");
    s.pushLog("log", "hello");
    let logs = useWorkbench.getState().logs;
    expect(logs.map((l) => [l.level, l.text, l.count])).toEqual([
      ["log", "hello", 2],
      ["error", "boom", 1],
      ["log", "hello", 1],
    ]);
    for (let i = 0; i < 600; i++) s.pushLog("log", `line ${i}`);
    logs = useWorkbench.getState().logs;
    expect(logs).toHaveLength(500);
    expect(logs[logs.length - 1].text).toBe("line 599");
  });

  it("is cleared when a project is loaded", () => {
    const s = useWorkbench.getState();
    s.pushLog("warn", "old project");
    s.reset({ "src/App.tsx": "" });
    expect(useWorkbench.getState().logs).toEqual([]);
  });
});

describe("VisualEditPanel", () => {
  it("renders the inspector sections, path and variant switch for a selected link", () => {
    const html = text(
      renderToString(
        <TooltipProvider>
          <VisualEditPanel
            selected={{
              loc: "src/App.tsx:12:6",
              tag: "a",
              className: "px-4 py-2 md:px-8 bg-indigo-500 text-white rounded-lg flex items-center",
              text: "Get started",
              styles: { display: "flex", padding: "8px 16px", margin: "0px", width: "120px", height: "40px" },
              ancestors: [
                { loc: "src/App.tsx:10:4", tag: "div" },
                { loc: "src/App.tsx:4:2", tag: "section" },
              ],
              hasChildren: false,
            }}
          />
        </TooltipProvider>,
      ),
    );
    for (const s of ["Inspector", "Content", "Typography", "Fill &amp; border", "Spacing", "Layout &amp; size", "Arrange", "Classes", "Link", "Base", "hover"]) {
      expect(html).toContain(s);
    }
    // Breadcrumb: outermost ancestor first, current element last.
    expect(html.indexOf(">section<")).toBeLessThan(html.indexOf(">div<"));
    // Flex container exposes gap; the md: variant is flagged as used.
    expect(html).toContain(">Gap<");
    expect(html).toContain('aria-label="has styles"');
  });

  it("shows build progress over the preview during a first build, not the starter page", () => {
    // SSR renders zustand's initial state, so patch that (and restore it below).
    const initial = useWorkbench.getInitialState();
    const saved = { ...initial };
    Object.assign(initial, {
      files: { ...TEMPLATE_FILES, "src/components/Hero.tsx": "export {}" },
      generating: true,
      freshBuild: true,
      streamingPath: "src/App.tsx",
      status: "ready",
      previewUrl: "https://preview.local",
    });
    const html = text(renderToString(<TooltipProvider><PreviewPanel /></TooltipProvider>));
    expect(html).toContain("Generating your app…");
    expect(html).toContain("src/App.tsx");
    expect(html).toContain("src/components/Hero.tsx");
    expect(html).toContain("1 file written");

    // Later builds keep the live preview visible.
    initial.freshBuild = false;
    expect(text(renderToString(<TooltipProvider><PreviewPanel /></TooltipProvider>))).not.toContain("Generating your app");
    Object.assign(initial, saved);
  });

  it("offers the fix for coded chat errors", () => {
    const html = renderChat([
      { id: "u9", role: "user", content: "Build it", attachments: [], kind: "build" },
      { id: "a9", role: "assistant", content: '<forge-error code="missing_key">Add a key for OpenAI.</forge-error>', attachments: [], kind: "build", status: "error" },
    ]);
    expect(html).toContain("Add a key for OpenAI.");
    expect(html).toContain("Add an API key");
    expect(html).toContain('href="/settings?tab=keys"');
  });

  it("renders a design plan ready for review", () => {
    const noop = () => {};
    const plan: PlanState = {
      brief: "A florist site",
      model: "anthropic:claude-sonnet-5-5",
      text: "# Bloom Studio\nA florist in Lisbon.\n\n## Visual design\n- **Colour palette:** Ivory #FAF6EE, Moss #3F5E3A, Rose #E8A0A8",
      status: "ready",
      versions: ["# Older"],
      action: "revise",
    };
    const html = text(
      renderToString(
        <TooltipProvider>
          <PlanPanel plan={plan} accepting={false} onAccept={noop} onRevise={noop} onRetry={noop} onStop={noop} onDiscard={noop} onEdit={noop} onUndo={noop} />
        </TooltipProvider>,
      ),
    );
    expect(html).toContain("Design plan");
    expect(html).toContain("v2");
    expect(html).toContain("Bloom Studio");
    expect(html).toContain("Looks good — build it");
    expect(html).toContain('aria-label="Palette"'); // palette swatches
    expect(html).toContain("background:#3F5E3A");
    expect(html).toContain('aria-label="Undo last revision"');

    const streaming = text(
      renderToString(
        <TooltipProvider>
          <PlanPanel plan={{ ...plan, text: "", status: "streaming", versions: [], action: "draft" }} accepting={false} onAccept={noop} onRevise={noop} onRetry={noop} onStop={noop} onDiscard={noop} onEdit={noop} onUndo={noop} />
        </TooltipProvider>,
      ),
    );
    expect(streaming).toContain("Reading your brief…");
    expect(streaming).toContain("nothing is built until you accept it");
    expect(streaming).not.toContain("Looks good — build it");
  });
});
