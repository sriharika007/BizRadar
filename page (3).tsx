import { BadMonth } from "@/components/sections/bad-month";
import { Closing } from "@/components/sections/closing";
import { Hero, HeroStills } from "@/components/sections/hero";
import { TownTour } from "@/components/sections/town-tour";
import { Loader } from "@/components/shared/loader";
import { Page } from "@/components/shared/page";

export default function Home() {
  return (
    <>
      <Loader />
      <Page className="outline-none">
        <Hero stills={<HeroStills />} />
        <TownTour />
        <BadMonth />
        <Closing />
      </Page>
    </>
  );
}
