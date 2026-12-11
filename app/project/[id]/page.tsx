import { Suspense } from "react";

import { Workspace } from "@/components/workspace/workspace";

export const metadata = { title: "Workspace" };

export default function ProjectPage() {
  return (
    <Suspense>
      <Workspace />
    </Suspense>
  );
}
