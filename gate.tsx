"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAccount, whoAmI } from "@/lib/account";
import { loadSpots, useSpots } from "@/lib/spots";

/** Shows a page only to someone who is logged in, once their spots have arrived. */
export function Gate({ children }: { children: ReactNode }) {
  const { status } = useAccount();
  const spots = useSpots();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (status === "out") router.replace(`/login/?next=${encodeURIComponent(pathname + location.search)}`);
  }, [status, router, pathname]);
  useEffect(() => {
    if (status === "in" && spots.status === "asking") void loadSpots();
  }, [status, spots.status]);

  if (status === "offline" || (status === "in" && spots.status === "failed"))
    return (
      <div role="alert" className="wrap grid min-h-[70svh] place-content-center justify-items-start gap-5">
        <h1 className="heading-md">Your spots did not load</h1>
        <p className="max-w-[44ch] text-muted">The BizRadar server did not answer. Check your connection, then try again.</p>
        <Button onClick={() => void (status === "offline" ? whoAmI() : loadSpots())}>Try again</Button>
      </div>
    );
  if (status !== "in" || spots.status !== "ready")
    return (
      <div role="status" className="wrap pt-16">
        <span className="sr-only">Loading your spots</span>
        <div aria-hidden className="space-y-5">
          <div className="h-10 w-56 animate-pulse bg-ink/10" />
          <div className="h-28 animate-pulse bg-ink/7" />
          <div className="h-28 animate-pulse bg-ink/7" />
        </div>
      </div>
    );
  return children;
}
