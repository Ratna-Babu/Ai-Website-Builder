import { CompassIcon, HomeIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="animate-rise w-full max-w-md text-center">
        <p className="label-mono text-brand">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The link may be broken, or the project was deleted or made private by its owner.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Button asChild className="rounded-full">
            <Link href="/">
              <HomeIcon /> Go home
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/explore">
              <CompassIcon /> Browse Explore
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
