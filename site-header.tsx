"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AccountMenu } from "@/components/account/account-menu";
import { ScoutFace } from "@/components/scout/face";
import { ButtonLink } from "@/components/ui/button";
import { useAccount } from "@/lib/account";
import { useScrolledPast, whenIdle } from "@/lib/hooks";
import { openScout, useScoutOpen } from "@/lib/scout/open";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { StepTabs } from "./step-tabs";

// Fetched once the page has settled, so pages load without it and it still opens at once.
const loadScout = () => import("@/components/scout/scout-drawer").then((m) => m.ScoutDrawer);
const ScoutDrawer = dynamic(loadScout, { ssr: false });

export function SiteHeader() {
  const pathname = usePathname();
  const past = useScrolledPast(24);
  const checking = pathname.startsWith("/check");
  const inside = checking || pathname.startsWith("/home");
  const login = pathname.startsWith("/login");
  const compact = past || inside;
  const { status, user } = useAccount();
  const scoutOpen = useScoutOpen();
  // Once opened, the drawer stays mounted so it can animate out.
  const [scoutSeen, setScoutSeen] = useState(false);
  if (scoutOpen && !scoutSeen) setScoutSeen(true);
  useEffect(() => {
    if (checking) void whenIdle().then(loadScout);
  }, [checking]);

  return (
    <>
      <a href="#main" className="fixed top-3 left-3 z-[60] -translate-y-20 rounded-full bg-ink px-5 py-3 text-ground focus:translate-y-0">
        Skip to content
      </a>
      <header
        className={cn(
          "site-header fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color] duration-500 ease-soft no-print",
          compact ? "border-ink/12 bg-ground" : "border-transparent short:bg-ground",
        )}
      >
        <div
          className={cn(
            "wrap flex items-center justify-between gap-3 transition-[height] duration-500 ease-soft md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6",
            compact ? "h-(--bar)" : "h-20 md:h-24 short:h-(--bar)",
            inside && "max-w-none",
          )}
        >
          <Link href={inside ? "/home/" : "/"} aria-label={inside ? "Your spots" : "BizRadar home"} className="header-logo flex justify-self-start rounded-sm py-1.5">
            <Logo />
          </Link>
          {checking ? (
            <Suspense fallback={<span />}>
              <StepTabs place="header" />
            </Suspense>
          ) : (
            <span className="hidden md:block" />
          )}
          <div className="flex items-center gap-1.5 justify-self-end">
            {checking && (
              <>
                <Link href="/home/" className="hidden h-11 items-center rounded-full px-4 font-medium transition-colors hover:bg-ink/8 lg:flex">
                  Your spots
                </Link>
                <button type="button" onClick={openScout} className="group flex h-11 items-center gap-2.5 rounded-full pr-4 pl-2.5 font-medium transition-colors hover:bg-ink/8 max-[22rem]:px-2">
                  <ScoutFace className="size-7 transition-transform duration-300 ease-soft group-hover:-translate-y-0.5" />
                  <span className="max-[22rem]:sr-only">Ask Scout</span>
                </button>
              </>
            )}
            {inside && user && <AccountMenu user={user} />}
            {!inside && !login && status === "in" && (
              <ButtonLink href="/home/" size="sm">
                Your spots
              </ButtonLink>
            )}
            {!inside && !login && status !== "in" && (
              <>
                <Link href="/login/" className="flex h-11 items-center rounded-full px-4 font-medium whitespace-nowrap transition-colors hover:bg-ink/8">
                  Log in
                </Link>
                <ButtonLink href="/login/?new=1" size="sm" className="max-[24rem]:hidden">
                  Create account
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </header>
      {checking && (
        <Suspense>
          <StepTabs place="bottom" />
        </Suspense>
      )}
      {scoutSeen && <ScoutDrawer />}
    </>
  );
}
