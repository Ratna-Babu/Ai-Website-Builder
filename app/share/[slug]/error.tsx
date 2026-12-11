"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} title="This shared project couldn’t be shown" homeHref="/explore" homeLabel="Browse Explore" />;
}
