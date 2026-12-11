import { Suspense } from "react";

import { SharedProject } from "@/components/workspace/shared-project";

export const metadata = { title: "Shared project" };

export default function SharePage() {
  return (
    <Suspense>
      <SharedProject />
    </Suspense>
  );
}
