"use client";

import { useEffect } from "react";
import { Page } from "@/components/shared/page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Page className="wrap flex min-h-svh flex-col items-start justify-center pt-(--bar) pb-16 outline-none">
      <h1 className="max-w-[14ch] heading-xl">This page stopped working</h1>
      <p className="mt-6 max-w-[48ch] lede text-muted">Your saved spots are safe in your account. Try again, and if it happens a second time, reload the page.</p>
      <Button size="lg" className="mt-9" onClick={reset}>
        Try again
      </Button>
    </Page>
  );
}
