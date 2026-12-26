"use client";

import { useState } from "react";
import { Dial } from "@/components/shared/dial";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { NumberField } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { areaIds, areas, radii, type AreaId } from "@/data/areas";
import { businessIds, businesses, customerMatch, getBusiness, targetIds, targets, type BusinessId } from "@/data/business";
import { icons } from "@/data/icons";
import { age, metres } from "@/lib/format";
import { setMapUi, useMapUi } from "@/lib/map/ui";
import { categories, runSearch, type Category, type Role } from "@/lib/places";
import { emptyPlan } from "@/lib/plan/defaults";
import { MIN_COVERAGE, type FactorId } from "@/lib/plan/score";
import { moveShop, updatePlan } from "@/lib/plan/store";
import type { EvidenceKey } from "@/lib/plan/types";
import { cn } from "@/lib/utils";
import { useView } from "@/lib/view";
import { goToStep } from "./go";
import { Note, Section, TextButton } from "./parts";

/** Everything beside the map: what to look for, what it scores, and who is there. */
export function MapPanel({ onPicked }: { onPicked?: () => void }) {
  return (
    <div className="space-y-8 pb-8">
      <Inputs />
      <Score />
      <Around onPicked={onPicked} />
      <Counted />
      <Button className="w-full" size="lg" onClick={() => goToStep("money")}>
        Work out the money
      </Button>
    </div>
  );
}

function Inputs() {
  const { plan } = useView();
  const here: { value: AreaId | "pin"; label: string }[] = areaIds.map((id) => ({ value: id, label: areas[id].name }));
  if (!plan.area) here.push({ value: "pin", label: "Your pin" });
  return (
    <div className="space-y-5">
      <Select label="Business" icon={businesses[plan.business].icon} value={plan.business} onChange={(e) => updatePlan({ business: e.target.value as BusinessId, counted: emptyPlan.counted })}>
        {businessIds.map((id) => (
          <option key={id} value={id}>
            {businesses[id].name}
          </option>
        ))}
      </Select>
      <Choice
        look="bar"
        label="Area"
        value={plan.area ?? "pin"}
        onChange={(area) => {
          if (area === "pin") return;
          setMapUi({ selected: null, candidate: null });
          moveShop(area);
        }}
        options={here}
      />
      <Choice look="bar" label="Look within" value={plan.radius} onChange={(radius) => updatePlan({ radius })} options={radii.map((r) => ({ value: r, label: metres(r) }))} />
      {customerMatch[plan.business] && (
        <Choice look="bar" label="Main customers" value={plan.target} onChange={(target) => updatePlan({ target })} options={targetIds.map((id) => ({ value: id, label: targets[id].name }))} />
      )}
    </div>
  );
}

function Score() {
  const { plan, search, result, score } = useView();
  const [active, setActive] = useState<FactorId | null>(null);
  const missing = score.factors.some((f) => f.value === null);

  if (search.status === "failed")
    return (
      <Section title="The search did not finish">
        <div role="alert">
          <Note tone="warn">{search.error}</Note>
        </div>
        <Button className="mt-5" onClick={() => void runSearch(plan)}>
          Search again
        </Button>
      </Section>
    );
  if (!result)
    return (
      <Section title="Location score">
        <div role="status">
          <p className="text-muted">Asking the maps what is there. A place nobody has checked before can take up to 40 seconds.</p>
          <div aria-hidden className="mx-auto mt-6 size-52 animate-pulse rounded-full bg-ink/7" />
        </div>
      </Section>
    );
  return (
    <Section title="Location score">
      <p className="small text-muted">
        {score.value === null
          ? `Withheld. It needs ${MIN_COVERAGE}% of the evidence and ${score.coverage}% is known, so any number would be a guess.`
          : missing
            ? `Based on ${score.coverage}% of the evidence. The hatched part is not known and is left out.`
            : "Every part is known. Each slice is as wide as its weight."}
      </p>
      <Dial score={score} active={active} onActive={setActive} className="mx-auto my-6 w-[min(100%,14rem)]" />
      <ul>
        {score.factors.map((f) => (
          <li
            key={f.id}
            onPointerEnter={(e) => e.pointerType === "mouse" && setActive(f.id)}
            onPointerLeave={() => setActive(null)}
            className={cn("flex items-baseline justify-between gap-4 border-t border-line py-2.5 transition-colors duration-300", active === f.id && "bg-marigold/20")}
          >
            <span>
              <span className="font-medium">{f.name}</span>
              <span className="block small text-muted">{f.because}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{f.value === null ? <span className="small font-normal text-muted">Not known</span> : Math.round(f.value)}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const lists: { role: Role; name: string }[] = [
  { role: "rival", name: "Competitors" },
  { role: "demand", name: "Customers" },
];
const chip: Record<Role, string> = { rival: "rounded-full bg-rival", demand: "rounded-[5px] bg-demand", other: "rounded-full bg-[#5f7a79]" };
const FIRST = 6;

function Around({ onPicked }: { onPicked?: () => void }) {
  const { plan, result } = useView();
  const { selected } = useMapUi();
  const [role, setRole] = useState<Role>("rival");
  const [all, setAll] = useState(false);
  if (!result) return null;
  const of = (r: Role) => result.places.filter((p) => categories[p.category].role === r);
  const places = of(role);
  const { note } = getBusiness(plan.business);
  return (
    <Section title="Who is there">
      <Choice
        look="bar"
        label="Show"
        hideLabel
        value={role}
        onChange={(next) => {
          setRole(next);
          setAll(false);
        }}
        options={lists.map((l) => ({ value: l.role, label: `${l.name} ${of(l.role).length}` }))}
      />
      {role === "rival" && note && places.length > 0 && <p className="mt-4 small text-muted">{note}</p>}
      {places.length === 0 ? (
        <Note tone="unknown" className="mt-5">
          {role === "rival" ? `None mapped within ${metres(plan.radius)}. That is not proof of a gap: many small shops are never mapped, so count them on foot.` : `No colleges, hostels, offices or stops are mapped within ${metres(plan.radius)}.`}
        </Note>
      ) : (
        <ol className="mt-2">
          {(all ? places : places.slice(0, FIRST)).map((place) => (
            <li key={place.key} className="border-b border-line">
              <button
                type="button"
                aria-pressed={selected === place.key}
                onClick={() => {
                  setMapUi({ selected: selected === place.key ? null : place.key, candidate: null });
                  onPicked?.();
                }}
                className="group flex w-full items-center gap-3.5 py-2.5 text-left"
              >
                <PinChip category={place.category} />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate", selected === place.key && "font-semibold")}>{place.name}</span>
                  <span className="block tiny text-muted">
                    <span className="inline-block first-letter:uppercase">{place.kind || categories[place.category].one}</span>
                    {!place.sure && ", not confirmed"}
                  </span>
                </span>
                <span className="shrink-0 small tabular-nums">{metres(place.distance)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {places.length > FIRST && (
        <div className="mt-4">
          <TextButton onClick={() => setAll(!all)}>{all ? `Show the nearest ${FIRST}` : `Show all ${places.length}`}</TextButton>
        </div>
      )}
      <p className="mt-4 tiny text-muted">
        From OpenStreetMap and Overture Maps, read {result && <Read />}. <TextButton onClick={() => void runSearch(plan, true)}>Read again</TextButton>
      </p>
      {result && <Warning />}
    </Section>
  );
}

function Read() {
  const { found } = useView();
  return <>{!found || found.cachedFor === null ? "just now" : `${age(found.cachedFor)} ago`}</>;
}
function Warning() {
  const { found } = useView();
  return found?.warning ? (
    <Note tone="unknown" className="mt-3 small">
      {found.warning}
    </Note>
  ) : null;
}

function PinChip({ category }: { category: Category }) {
  const { role, icon } = categories[category];
  return (
    <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center text-paper", chip[role])}>
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={icons[icon]} />
      </svg>
    </span>
  );
}

const countable: { key: EvidenceKey; label: string }[] = [
  { key: "rivals", label: "Competitors" },
  { key: "colleges", label: "Colleges" },
  { key: "hostels", label: "Hostels" },
  { key: "offices", label: "Offices" },
  { key: "transit", label: "Walk to the nearest stop" },
];

function Counted() {
  const { plan, result } = useView();
  const any = Object.values(plan.counted).some((v) => v !== null);
  const mapSays = (key: EvidenceKey) => {
    const value = result?.evidence[key];
    if (value === undefined) return undefined;
    if (value === null) return "Nothing on the map";
    return key === "transit" ? `Map says ${metres(value)}` : `Map says ${value}`;
  };
  return (
    <Accordion
      defaultOpen={any ? "counted" : undefined}
      items={[
        {
          id: "counted",
          title: "Counted it yourself?",
          content: (
            <>
              <p>What you see on the street beats the map. Your count replaces it in the score.</p>
              <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-5 text-ink">
                {countable.map(({ key, label }) => (
                  <NumberField
                    key={key}
                    label={label}
                    value={plan.counted[key]}
                    onChange={(value) => updatePlan((p) => ({ counted: { ...p.counted, [key]: value === null ? null : Math.round(value) } }))}
                    suffix={key === "transit" ? "m" : undefined}
                    hint={mapSays(key)}
                    className={key === "transit" ? "col-span-2" : undefined}
                  />
                ))}
              </div>
              {any && (
                <div className="mt-5">
                  <TextButton onClick={() => updatePlan({ counted: emptyPlan.counted })}>Use the map only</TextButton>
                </div>
              )}
            </>
          ),
        },
      ]}
    />
  );
}
