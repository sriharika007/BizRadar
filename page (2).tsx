import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/account/auth-form";
import { Page } from "@/components/shared/page";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to BizRadar AI, or create an account to save and compare shop locations.",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <Page className="grid min-h-svh outline-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex justify-center px-(--gutter) pt-28 pb-16 lg:items-center lg:py-28">
        <Suspense fallback={<div className="min-h-[38rem] w-full max-w-md" />}>
          <AuthForm />
        </Suspense>
      </div>
      <figure className="relative hidden bg-ink lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed file, already in its final size */}
        <img src="/images/town-street.webp" alt="Scout, a small robot, stands in a market street of the 3D town, with shop signs on both sides." className="absolute inset-0 size-full object-cover" />
      </figure>
    </Page>
  );
}
