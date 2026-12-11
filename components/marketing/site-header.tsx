import Link from "next/link";

import { Logo } from "@/components/logo";
import { GithubStars } from "@/components/marketing/github-stars";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 rounded-2xl border bg-background/70 px-3 sm:gap-6 sm:px-4 shadow-[0_10px_40px_-25px_rgb(0_0_0/0.5)] backdrop-blur-xl">
        <Logo />
        <nav className="hidden items-center gap-1 text-sm text-muted-foreground md:flex">
          {[
            ["/#reel", "How it builds"],
            ["/#spec", "Features"],
            ["/#models", "Models"],
            ["/#featured", "Featured"],
            ["/explore", "Explore"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="rounded-full px-3 py-1.5 transition hover:bg-muted hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <GithubStars className="sm:mr-1" />
          <ThemeToggle />
          <UserMenu studioLink />
        </div>
      </div>
    </header>
  );
}
