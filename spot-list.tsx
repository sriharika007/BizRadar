"use client";

import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { Dial } from "@/components/shared/dial";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { getBusiness } from "@/data/business";
import { areas } from "@/data/areas";
import { useAccount } from "@/lib/account";
import { inr, inrShort, metres } from "@/lib/format";
import { findings, type Flag } from "@/lib/plan/findings";
import { openingBudget, planMoney } from "@/lib/plan/money";
import { scoreLocation } from "@/lib/plan/score";
import { copySpot, dropSpot, openSpot, spotName, useSpots, type Spot } from "@/lib/spots";
import { cn } from "@/lib/utils";
import { NewSpot } from "./new-spot";

/** Everything a row shows, worked out from the saved plan. */
function read(spot: Spot) {
  const { plan, evidence } = spot;
  const opening = openingBudget(plan);
  const money = planMoney(plan);
  const score = scoreLocation(plan, evidence, opening.required);
  const rivals = plan.counted.rivals ?? evidence?.rivals ?? null;
  const flags = findings({ plan, opening, money, score, rivals });
  return {
    spot,
    score,
    rivals,
    money,
    /** Rent that could still rise before it stops being safe. */
    room: money ? money.safeRent - plan.rent! : null,
    bad: money ? money.bad.profit : null,
    spare: plan.have === null ? null : plan.have - opening.required,
    next: (flags.find((f) => f.tone === "warn" && f.id !== "example") ?? flags.find((f) => f.tone === "unknown") ?? flags[0])!,
  };
}
type Row = ReturnType<typeof read>;

const columns = [
  { id: "score", name: "Location score", of: (r: Row) => r.score.value },
  { id: "rivals", name: "Competitors", of: () => null },
  { id: "room", name: "Room in the rent", of: (r: Row) => r.room },
  { id: "bad", name: "After a bad month", of: (r: Row) => r.bad },
  { id: "spare", name: "Left after opening", of: (r: Row) => r.spare },
] as const;
type ColumnId = (typeof columns)[number]["id"];

/** Which spot leads each column. Only said when there is something to compare. */
function leaders(rows: Row[]) {
  return Object.fromEntries(
    columns.map(({ id, of }) => {
      const known = rows.flatMap((r) => (of(r) === null ? [] : [{ id: r.spot.id, value: Math.round(of(r)!) }]));
      const best = Math.max(...known.map((k) => k.value));
      const first = known.filter((k) => k.value === best);
      // The smallest loss is still a loss, so it earns no mark.
      return [id, known.length > 1 && first.length === 1 && best >= 0 ? first[0]!.id : null];
    }),
  ) as Record<ColumnId, string | null>;
}

export function SpotList() {
  const { list } = useSpots();
  const { user } = useAccount();
  const [adding, setAdding] = useState(false);

  if (!list.length)
    return (
      <div className="wrap pt-10 pb-24 md:pt-16">
        <h1 className="heading-lg">{user && !user.guest ? `Welcome, ${user.name.split(" ")[0]}` : "Check your first spot"}</h1>
        <p className="mt-4 mb-10 max-w-[48ch] lede text-muted">Tell us the business and the area. The map then shows who already sells it and who might buy it.</p>
        <div className="max-w-4xl">
          <NewSpot />
        </div>
      </div>
    );

  const rows = list.map(read);
  const lead = leaders(rows);
  return (
    <div className="wrap pt-8 pb-24 md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="heading-lg">Your spots</h1>
          <p className="mt-3 max-w-[52ch] text-muted">{list.length > 1 ? "Compare them before you talk to an owner. The best figure in each column is marked." : "Add a second spot to compare them side by side."}</p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Icon name="plus" />
          Check a new spot
        </Button>
      </div>

      <div aria-hidden className="mt-10 hidden grid-cols-(--row) gap-x-5 pb-3 small text-muted [--row:minmax(0,2.1fr)_repeat(5,minmax(0,1fr))_2.75rem] xl:grid">
        <span>Spot</span>
        {columns.map((c) => (
          <span key={c.id}>{c.name}</span>
        ))}
      </div>
      <ul className="mt-8 space-y-4 xl:mt-0 xl:space-y-0 xl:border-t xl:border-line-strong">
        {rows.map((row) => (
          <Item key={row.spot.id} row={row} lead={lead} />
        ))}
      </ul>

      <Drawer open={adding} onOpenChange={setAdding} title="Check a new spot" description="Choose a business and an area to start from.">
        <div className="py-6">
          <NewSpot />
        </div>
      </Drawer>
    </div>
  );
}

function Item({ row, lead }: { row: Row; lead: Record<ColumnId, string | null> }) {
  const { spot, score, rivals, room, bad, spare, next } = row;
  const { plan } = spot;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const go = (to: string) => {
    openSpot(spot.id);
    router.push(to);
  };
  const act = (work: () => Promise<unknown>) => work().catch((e: Error) => setError(e.message));
  const first = (id: ColumnId) => lead[id] === spot.id;

  return (
    <li className="bg-paper p-5 xl:border-b xl:border-line xl:bg-transparent xl:p-0 xl:py-5 xl:transition-colors xl:hover:bg-paper">
      <div className="relative grid grid-cols-2 gap-x-5 gap-y-4 xl:grid-cols-[minmax(0,2.1fr)_repeat(5,minmax(0,1fr))_2.75rem] xl:items-center">
        <div className="flex items-center gap-4 pr-10 max-xl:col-span-2 xl:pr-0">
          <Dial score={score} className="size-18 shrink-0" />
          <div className="min-w-0">
            <h2 className="heading-sm">
              <button type="button" onClick={() => go("/check/")} className="text-left hover:underline hover:underline-offset-4">
                {spotName(spot)}
              </button>
            </h2>
            <p className="small text-muted">
              {spot.name ? `${getBusiness(plan.business).name}, ${plan.area ? areas[plan.area].name : "own pin"}` : `Looking ${metres(plan.radius)} around`}
            </p>
            <Next flag={next} onGo={() => go(`/check/?step=${next.step}`)} />
          </div>
        </div>
        <Cell name="Location score" best={first("score")} className="max-xl:hidden">
          {score.value === null ? <Blank>Withheld</Blank> : Math.round(score.value)}
        </Cell>
        <Cell name="Competitors">{rivals === null ? <Blank>Open the map</Blank> : rivals === 0 ? <Blank>None mapped</Blank> : rivals}</Cell>
        <Cell name="Room in the rent" best={first("room")}>
          <Rupees value={room} below="too high" />
        </Cell>
        <Cell name="After a bad month" best={first("bad")}>
          <Rupees value={bad} />
        </Cell>
        <Cell name="Left after opening" best={first("spare")}>
          <Rupees value={spare} below="short" />
        </Cell>
        <div className="absolute -top-2 -right-2 xl:static">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="grid size-11 place-items-center rounded-full hover:bg-ink/8 data-[state=open]:bg-ink/8">
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
                <path d="M5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />
              </svg>
              <span className="sr-only">More for {spotName(spot)}</span>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={4} className="z-50 w-52 animate-arrive bg-paper py-2 text-ink shadow-[0_4px_24px_rgb(7_42_46/0.22)]">
                {(
                  [
                    ["Explore in 3D", () => go("/check/?walk=1")],
                    ["Open the result", () => go("/check/?step=result")],
                    ["Make a copy", () => act(async () => { await copySpot(spot); })],
                    ["Delete", () => setAsking(true)],
                  ] as const
                ).map(([label, does]) => (
                  <DropdownMenu.Item key={label} onSelect={does} className={cn("flex h-11 cursor-pointer items-center px-4 outline-none data-highlighted:bg-ink/8", label === "Delete" && "text-alert")}>
                    {label}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
      {asking && (
        <div role="group" aria-label="Delete this spot" className="mt-4 flex flex-wrap items-center gap-3 bg-ground-deep p-4">
          <p className="mr-auto small">This deletes the spot and its figures for good.</p>
          <Button size="sm" onClick={() => void act(() => dropSpot(spot.id))}>
            Delete it
          </Button>
          <Button size="sm" tone="outline" onClick={() => setAsking(false)}>
            Keep it
          </Button>
        </div>
      )}
      <p role="alert" className="mt-3 small text-alert empty:hidden">
        {error}
      </p>
    </li>
  );
}

function Cell({ name, best, children, className }: { name: string; best?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("border-t border-line pt-2.5 xl:border-0 xl:pt-0", className)}>
      <span className="small text-muted xl:sr-only">{name}</span>
      <span className="block text-xl font-semibold tabular-nums">
        {children}
        {best && <span className="ml-2 inline-block rounded-full bg-marigold px-2 align-[0.15em] tiny leading-5 font-medium text-ink-deep">Best</span>}
      </span>
    </div>
  );
}

const Blank = ({ children }: { children: React.ReactNode }) => <span className="text-base font-normal text-muted">{children}</span>;

function Rupees({ value, below }: { value: number | null; below?: string }) {
  if (value === null) return <Blank>Not known</Blank>;
  return (
    <span title={inr(value)} className={cn(value < 0 && "text-alert")}>
      {below ? inrShort(Math.abs(value)) : inrShort(value)}
      {value < 0 && below && <span className="block tiny font-normal">{below}</span>}
    </span>
  );
}

function Next({ flag, onGo }: { flag: Flag; onGo: () => void }) {
  return (
    <button type="button" onClick={onGo} className={cn("mt-1.5 flex items-start gap-1.5 text-left small hover:underline hover:underline-offset-4", flag.tone === "warn" && "text-alert")}>
      <Icon name={flag.tone === "warn" ? "alert" : flag.tone === "fine" ? "check" : "info"} className="mt-[0.2em] size-4 shrink-0" weight={2} />
      {flag.text}
    </button>
  );
}
