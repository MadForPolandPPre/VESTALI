"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CircleUserRound, HandHeart, House, Newspaper, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { withReturnTo } from "@/lib/return-to";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

// The five sections. `short` is the label used in the mobile tab bar.
const SECTIONS = [
  { href: "/home", label: "Home", short: "Home", icon: House },
  { href: "/aiuto", label: "Aiuto e Volontariato", short: "Aiuto", icon: HandHeart },
  { href: "/storie", label: "Storie", short: "Storie", icon: BookOpen },
  { href: "/notizie", label: "Notizie", short: "Notizie", icon: Newspaper },
  { href: "/prevenzione", label: "Prevenzione", short: "Prevenzione", icon: ShieldCheck },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children, isLoggedIn }: { children: React.ReactNode; isLoggedIn: boolean }) {
  const pathname = usePathname();
  const onProfile = isActive(pathname, "/profilo");

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenuto"
        className="sr-only z-50 rounded-lg bg-card px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Vai al contenuto
      </a>

      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link
            href="/home"
            className="inline-flex min-h-12 items-center gap-3 rounded-lg font-heading text-2xl font-bold text-foreground"
          >
            <Logo />
            {/* Guests also see two buttons here: on narrow phones keep the logo, hide the name visually. */}
            <span className={isLoggedIn ? undefined : "sr-only min-[440px]:not-sr-only"}>{SITE_NAME}</span>
          </Link>
          {/* Members: "Esci" lives on the Profile page, so it can't be tapped by mistake here. */}
          {isLoggedIn ? (
            <Link
              href="/profilo"
              aria-current={onProfile ? "page" : undefined}
              className={cn(
                "inline-flex min-h-12 items-center gap-2 rounded-lg px-3 font-bold hover:bg-primary-soft hover:text-primary-strong",
                onProfile && "bg-primary-soft text-primary-strong",
              )}
            >
              <CircleUserRound aria-hidden="true" className="size-6" />
              Profilo
            </Link>
          ) : (
            // Guests: after logging in or signing up, they come back to this page.
            <div className="flex shrink-0 items-center gap-2">
              <Button asChild variant="secondary" size="sm" className="px-3 sm:px-4">
                <Link href={withReturnTo("/accedi", pathname)}>Accedi</Link>
              </Button>
              <Button asChild size="sm" className="px-3 sm:px-4">
                <Link href={withReturnTo("/registrati", pathname)}>Registrati</Link>
              </Button>
            </div>
          )}
        </div>

        {/* Desktop: sections as a row of tabs under the header */}
        <nav aria-label="Sezioni" className="hidden lg:block">
          <ul className="mx-auto flex max-w-6xl gap-2 px-4">
            {SECTIONS.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-14 items-center gap-2 border-b-4 px-4 font-bold",
                      active
                        ? "border-primary text-primary-strong"
                        : "border-transparent text-foreground hover:border-secondary hover:text-primary-strong",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-6" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <main id="contenuto" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-32 lg:pb-16">
        {children}
      </main>

      {/* Mobile and tablet: fixed bottom tab bar */}
      <nav
        aria-label="Sezioni"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto flex max-w-xl">
          {SECTIONS.map(({ href, label, short, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href} className="min-w-0 flex-auto">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  aria-label={label}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-4 px-0.5 pt-1 pb-1.5 text-[clamp(0.7rem,3.3vw,0.85rem)] leading-tight font-bold",
                    active ? "border-primary bg-primary-soft text-primary-strong" : "border-transparent",
                  )}
                >
                  <Icon aria-hidden="true" className="size-6" />
                  <span className="max-w-full truncate">{short}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
