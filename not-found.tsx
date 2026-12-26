import type { Metadata } from "next";
import { Page } from "@/components/shared/page";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Page className="wrap flex min-h-svh flex-col items-start justify-center pt-(--bar) pb-16 outline-none">
      <h1 className="max-w-[12ch] heading-xl">This shop has moved</h1>
      <p className="mt-6 max-w-[44ch] lede text-muted">There is no page at this address. The planner and everything in it are where you left them.</p>
      <div className="mt-9 flex flex-wrap gap-3">
        <ButtonLink href="/check/" size="lg">
          Check a location
        </ButtonLink>
        <ButtonLink href="/" size="lg" tone="outline">
          Go to the home page
        </ButtonLink>
      </div>
    </Page>
  );
}
