export type FileMap = Record<string, string>;

export type Attachment = {
  path: string; // storage path in the "attachments" bucket
  mediaType: string;
  name: string;
  url?: string; // signed url (client only, ephemeral)
};

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  default_model: string | null;
};

export type Project = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  files: FileMap;
  model: string | null;
  current_snapshot_id: string | null;
  visibility: "private" | "public";
  share_slug: string | null;
  forked_from: string | null;
  thumbnail_url: string | null;
  instructions: string;
  listed: boolean;
  netlify_site_id: string | null;
  deploy_url: string | null;
  deployed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectSummary = Pick<
  Project,
  "id" | "title" | "description" | "thumbnail_url" | "visibility" | "updated_at" | "created_at"
> & { deploy_url?: string | null };

export type MessageKind = "build" | "fix" | "plan";

export type Usage = { inputTokens?: number; outputTokens?: number; finishReason?: string };

export type MessageRow = {
  id: string;
  project_id: string;
  role: "user" | "assistant";
  content: string;
  attachments: Attachment[];
  model: string | null;
  usage: Usage | null;
  status: "complete" | "error" | "aborted";
  kind: MessageKind;
  created_at: string;
};

export type SnapshotSummary = {
  id: string;
  label: string;
  message_id: string | null;
  created_at: string;
};

export type ApiKeyPublic = {
  id: string;
  provider: string;
  label: string | null;
  base_url: string | null;
  model_ids: string[] | null;
  key_hint: string;
  created_at: string;
};
