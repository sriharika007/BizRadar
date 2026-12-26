import { Reveal } from "@/components/shared/reveal";
import { ButtonLink } from "@/components/ui/button";

/** What sets BizRadar apart: the real town, to walk through before renting a shop in it. */
export function TownTour() {
  return (
    <section className="bg-ground">
      <div className="wrap grid gap-x-14 gap-y-8 pt-[clamp(5rem,10vw,9rem)] pb-12 lg:grid-cols-12 lg:items-end">
        <h2 className="heading-lg lg:col-span-7">Walk the street before you rent on it</h2>
        <div className="lg:col-span-5">
          <p className="max-w-[46ch] text-muted">
            Open the map, then step into the same town in 3D. The streets, the buildings and the shop signs come from real map data. The score of the spot you stand on changes as you walk.
          </p>
          <ButtonLink href="/login/?new=1" tone="outline" className="mt-6">
            Explore Ghatkesar and Narapally
          </ButtonLink>
        </div>
      </div>
      <Reveal>
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed file, already in its final size */}
        <img
          src="/images/town-wide.webp"
          alt="The market street of Narapally in 3D, seen from above the road, with shop signs, trees and pink markers over the competitors."
          width={1920}
          height={960}
          loading="lazy"
          className="h-[clamp(20rem,50vw,46rem)] w-full object-cover"
        />
      </Reveal>
    </section>
  );
}
