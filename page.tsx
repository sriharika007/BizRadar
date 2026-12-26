import { ViewTransition, type ReactNode } from "react";

/** Wraps every page so moving between them plays one short, consistent transition. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <main id="main" tabIndex={-1} className={className ?? "pt-28 outline-none md:pt-36"}>
        {children}
      </main>
    </ViewTransition>
  );
}
