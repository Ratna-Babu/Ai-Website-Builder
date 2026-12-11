"use client";

import { createContext, useContext } from "react";

import type { SnapshotSummary } from "@/lib/types";

/** Per-message actions, provided once by the chat panel instead of drilling props through memoised items. */
export type ChatActions = {
  /** assistant message id → the version it produced */
  snapshotByMessage: Record<string, SnapshotSummary>;
  /** snapshot id → version number (v1 = oldest) */
  versionOf: Record<string, number>;
  currentSnapshotId: string | null;
  lastAssistantId: string | null;
  busy: boolean;
  restore: (s: SnapshotSummary) => void;
  showDiff: (snapshotId: string) => void;
  retry: (assistantId: string) => void;
  continueReply: () => void;
  buildPlan: () => void;
  fillPrompt: (text: string) => void;
};

export const ChatActionsContext = createContext<ChatActions | null>(null);

export function useChatActions() {
  return useContext(ChatActionsContext);
}
