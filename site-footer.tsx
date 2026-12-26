"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";

export function SiteFooter() {
  // The pages behind the login have work to do and need the room.
  if (/^\/(check|home|login)/.test(usePathname())) return null;
  return (
    <footer className="bg-ink text-ground">
      <div className="wrap flex flex-wrap items-end justify-between gap-x-14 gap-y-8 py-16">
        <div>
          <Logo />
          <p className="mt-4 max-w-[38ch] text-on-dark">BizRadar does not promise success. It shows you the risks while you can still change your decision.</p>
        </div>
        <nav aria-label="Footer" className="flex gap-8">
          <Link href="/login/" className="py-1.5 draw-line">
            Log in
          </Link>
          <Link href="/login/?new=1" className="py-1.5 draw-line">
            Create account
          </Link>
        </nav>
      </div>
      <div className="wrap border-t border-line-dark py-7 tiny text-on-dark">
        <p className="max-w-[92ch]">
          Places are those mapped on{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-ground text-link">
            OpenStreetMap
          </a>
          , by its contributors, or in{" "}
          <a href="https://overturemaps.org" target="_blank" rel="noreferrer" className="text-ground text-link">
            Overture Maps
          </a>
          . Many shops are not mapped, so a short list is not proof of a quiet street. BizRadar is a planning aid, not financial or legal advice.
        </p>
      </div>
    </footer>
  );
}
