"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { createProject, setPending, takeDraft } from "@/lib/projects";
import { hardNavigate } from "@/lib/workspace/isolation";
import { notifyError } from "@/lib/notify";

/** Landing point after sign-up/login: turns a saved draft prompt into a new project. */
export default function NewProjectPage() {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const draft = takeDraft();
    createProject()
      .then((id) => {
        if (draft) setPending(id, { prompt: draft.prompt, model: draft.model, attachments: [], kind: draft.kind });
        hardNavigate(`/project/${id}`, true);
      })
      .catch((err) => {
        const e = notifyError(err, { title: "Couldn't start a new project" });
        router.replace(e.code === "unauthenticated" ? "/login?next=/new" : "/dashboard");
      });
  }, [router]);

  return (
    <div className="grid min-h-screen place-items-center text-muted-foreground">
      <div className="flex items-center gap-2 text-sm">
        <Loader2Icon className="size-4 animate-spin" /> Setting up your project…
      </div>
    </div>
  );
}
