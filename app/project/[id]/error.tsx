"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} title="The workspace hit a problem" note="Your project is saved automatically, so nothing finished has been lost." homeHref="/projects" homeLabel="All projects" />;
}
