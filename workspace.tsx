"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dial } from "@/components/shared/dial";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { stepOf } from "@/data/steps";
import { metres } from "@/lib/format";
import { useMedia } from "@/lib/hooks";
import { runSearch } from "@/lib/places";
import { usePlan } from "@/lib/plan/store";
import { keepEvidence, keepSaved, reopenSpot, spotName, useSpots } from "@/lib/spots";
import { cn } from "@/lib/utils";
import { useView } from "@/lib/view";
import { LocationMap } from "./location-map";
import { MapPanel } from "./map-panel";
import { MoneyStep } from "./money-step";
import { ResultStep } from "./result-step";
import { SpotTitle } from "./spot-title";

const WorldView = dynamic(() => import("@/components/world/world-view"), { ssr: false, loading: () => <div data-fills-screen className="fixed inset-0 z-45 bg-ink-deep" /> });

/** One spot, from the map to the answer. */
export function Workspace() {
  const params = useSearchParams();
  const step = stepOf(params.get("step"));
  const walking = params.get("walk") === "1";
  const router = useRouter();
  const { open } = useSpots();
  const plan = usePlan();
  const { result } = useView();
  const [mapSeen, setMapSeen] = useState(false);
  // Someone who comes straight to the 3D town gets the flat map only when they leave it. Two towns at once are too much for most devices.
  if (step === "map" && !walking && !mapSeen) setMapSeen(true);

  useEffect(() => {
    if (!reopenSpot()) router.replace("/home/");
  }, [open, router]);
  useEffect(() => keepSaved(), []);
  useEffect(() => {
    if (result) keepEvidence();
  }, [result]);

  // Looks again whenever the town or the trade changes, once the choosing pauses.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => void runSearch(plan), 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only these parts of the plan start a search
  }, [open, plan.business, plan.lat, plan.lon]);

  // A new step starts at its top, with the keyboard and screen reader at its title.
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo({ top: 0, behavior: "instant" });
    document.querySelector<HTMLElement>("[data-step-title]")?.focus({ preventScroll: true });
  }, [step]);
  const close = useCallback(() => history.replaceState(null, "", "/check/"), []);

  if (!open) return <div className="min-h-[70svh]" />;
  return (
    <>
      {mapSeen && <MapStep shown={step === "map" && !walking} hidden={step !== "map"} />}
      {step === "money" && (
        <div className="animate-arrive pb-(--tabs) md:pb-0">
          <MoneyStep />
        </div>
      )}
      {step === "result" && (
        <div className="animate-arrive pb-(--tabs) md:pb-0">
          <ResultStep />
        </div>
      )}
      {walking && <WorldView onClose={close} />}
    </>
  );
}

function MapStep({ shown, hidden }: { shown: boolean; hidden: boolean }) {
  const wide = useMedia("(min-width: 64rem)");
  const [details, setDetails] = useState(false);
  return (
    <div
      {...(!hidden && { "data-fills-screen": true })}
      className={cn("h-[calc(100dvh-var(--bar)-var(--tabs)-env(safe-area-inset-bottom))] md:h-[calc(100dvh-var(--bar))] lg:grid lg:grid-cols-[25rem_minmax(0,1fr)] xl:grid-cols-[27rem_minmax(0,1fr)]", hidden && "hidden!")}
    >
      <h1 className="sr-only" tabIndex={-1} data-step-title>
        The map around your spot
      </h1>
      {wide && (
        <div className="overflow-y-auto overscroll-contain border-r border-line px-6 pt-6">
          <SpotTitle className="mb-6" />
          <MapPanel />
        </div>
      )}
      <div className="relative h-full min-w-0">
        <LocationMap shown={shown}>{!wide && <Summary onOpen={() => setDetails(true)} />}</LocationMap>
      </div>
      {!wide && (
        <Drawer open={details} onOpenChange={setDetails} from="bottom" title="This spot" description="The score, the competitors and the settings of the map">
          <SpotTitle className="my-5" />
          <MapPanel onPicked={() => setDetails(false)} />
        </Drawer>
      )}
    </div>
  );
}

/** The score at a glance, above the thumb. */
function Summary({ onOpen }: { onOpen: () => void }) {
  const { plan, search, result, score } = useView();
  const { list, open } = useSpots();
  const spot = list.find((s) => s.id === open);
  const rivals = result?.counts.rivals ?? 0;
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3.5 bg-paper p-3 pr-4 text-left shadow-[0_4px_24px_rgb(7_42_46/0.22)] sm:max-w-md">
      <Dial score={score} className="size-16 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{spot && spotName(spot)}</span>
        <span className="block small text-muted" role="status">
          {search.status === "failed" ? "The search failed. Tap to try again" : !result ? "Looking around" : rivals ? `${rivals} ${rivals === 1 ? "competitor" : "competitors"} within ${metres(plan.radius)}` : "No competitors mapped"}
        </span>
      </span>
      <Icon name="chevron" className="size-5 shrink-0 rotate-180" />
      <span className="sr-only">Open the details</span>
    </button>
  );
}
