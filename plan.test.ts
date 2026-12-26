import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { BusinessId, TargetId } from "../src/data/business.ts";
import { inr, inrShort } from "../src/lib/format.ts";
import { emptyPlan } from "../src/lib/plan/defaults.ts";
import { cashLine, checkMonthly, openingBudget, planMoney, RESERVE_MONTHS } from "../src/lib/plan/money.ts";
import { scoreLocation } from "../src/lib/plan/score.ts";
import { repairPlan } from "../src/lib/plan/repair.ts";
import type { Plan } from "../src/lib/plan/types.ts";

interface OldCase {
  f: Record<string, number | "">;
  s: Record<string, string>;
  out: Record<string, string>;
}
/** What the first version of BizRadar answered for 60 random plans. */
const old = JSON.parse(readFileSync(new URL("./old-page.json", import.meta.url), "utf8")) as OldCase[];

const known = (v: number | "" | undefined) => (v === "" || v === undefined ? null : v);
const rupeesIn = (shown: string) => Number(shown.replace(/[^\d-]/g, ""));

/** The first version asked for delivery cost and waste separately. They belong in the fixed costs and in the cost of a bill. */
const deliveryCost = ({ f }: OldCase) => Number(f.g_deliveries ?? 0) * Number(f.g_perDelivery ?? 0);
const plus = (value: number | null, more: (value: number) => number) => (value === null ? null : more(value));

function toPlan(old: OldCase): Plan {
  const { f, s } = old;
  return {
    ...emptyPlan,
    business: s.business as BusinessId,
    target: (s.target || null) as TargetId | null,
    counted: { rivals: known(f.competitors), colleges: known(f.colleges), hostels: known(f.hostels), offices: known(f.offices), transit: known(f.transit) },
    opening: { deposit: known(f.b_deposit), fitout: known(f.b_fitout), equipment: known(f.b_equipment), stock: known(f.b_stock), licences: known(f.b_licences) },
    have: known(f.budget),
    customers: known(f.customers),
    price: known(f.price),
    variable: plus(known(f.variable), (v) => v * (1 + Number(f.g_spoilage ?? 0) / 100)),
    days: known(f.days),
    rent: known(f.rent),
    fixed: plus(known(f.fixed), (v) => v + deliveryCost(old)),
  };
}

test("agrees with the first version on opening budget, score and money", () => {
  let scored = 0;
  let priced = 0;
  // A plan always has a business now, so the cases without one no longer apply.
  for (const [i, c] of old.entries()) {
    if (!c.s.business) continue;
    const at = `case ${i}`;
    const plan = toPlan(c);
    const { required } = openingBudget(plan);
    // With no fixed costs entered the sample stands in, and the deliveries have nowhere to go.
    const missing = plan.fixed === null ? RESERVE_MONTHS * deliveryCost(c) : 0;
    assert.equal(required + missing, Number(c.out.required), at);

    const score = scoreLocation(plan, null, required + missing);
    assert.equal(score.coverage, Number(/(\d+)%/.exec(c.out.coverage!)![1]), at);
    assert.equal(score.value === null ? "—" : score.value.toFixed(2), c.out.score, at);
    if (score.value !== null) scored++;

    if (c.out.rev === "—") continue;
    priced++;
    const m = planMoney(plan)!;
    const near = (mine: number, shown: string, name: string) => assert.ok(Math.abs(Math.round(mine) - rupeesIn(shown)) <= 1, `${at} ${name}: ${mine} and ${shown}`);
    near(m.normal.revenue, c.out.rev!, "revenue");
    near(m.normal.profit, c.out.profit!, "profit");
    near(m.bad.revenue, c.out.srev!, "bad revenue");
    near(m.bad.profit, c.out.sprofit!, "bad profit");
    if (m.safeRent > 0) near(m.safeRent, c.out.safe!, "safe rent");
    else assert.equal(c.out.safe, "No viable rent", at);
    assert.equal(m.normal.breakEven === null ? "—" : `${m.normal.breakEven} customers`, c.out.break, at);
    assert.equal(m.bad.breakEven === null ? "—" : `${m.bad.breakEven} customers`, c.out.sbreak, at);
    assert.equal(m.normal.payback === null ? "—" : `${m.normal.payback.toFixed(1)} months`, c.out.payback, at);
    assert.equal(m.bad.payback === null ? "—" : `${m.bad.payback.toFixed(1)} mo`, c.out.spay, at);
  }
  assert.ok(scored > 20 && priced > 30, "the cases cover both");
});

const seen = { rivals: 2, colleges: 4, hostels: 0, offices: 6, transit: 400 };
const base: Plan = { ...emptyPlan, business: "stationery", target: "students", have: 500_000 };

test("withholds the score below 70 per cent of the evidence", () => {
  const thin = scoreLocation({ ...base, target: null, have: null }, { ...seen, transit: null }, 400_000);
  assert.equal(thin.coverage, 55);
  assert.equal(thin.value, null);
  assert.notEqual(scoreLocation(base, seen, 400_000).value, null);
});

test("no mapped competitors is missing evidence, not a perfect mark", () => {
  const { factors, coverage } = scoreLocation(base, { ...seen, rivals: 0 }, 400_000);
  assert.equal(factors.find((f) => f.id === "competition")!.value, null);
  assert.equal(coverage, 75);
});

test("a count made on foot wins over the map, and is labelled", () => {
  const { factors } = scoreLocation({ ...base, counted: { ...emptyPlan.counted, rivals: 9 } }, seen, 400_000);
  const competition = factors.find((f) => f.id === "competition")!;
  assert.equal(competition.source, "counted");
  assert.match(competition.because, /9 competitors/);
  assert.equal(factors.find((f) => f.id === "access")!.source, "mapped");
});

test("trades without a customer assumption say so and leave it out", () => {
  const { factors, coverage } = scoreLocation({ ...base, business: "gym" }, seen, 400_000);
  assert.match(factors.find((f) => f.id === "match")!.because, /No assumption/);
  assert.equal(coverage, 90);
});

test("money waits for every figure, and rejects impossible ones", () => {
  const plan: Plan = { ...base, customers: 120, price: 60, variable: 28, days: 26, rent: 18_000, fixed: 22_000 };
  assert.equal(checkMonthly({ ...plan, rent: null }), "incomplete");
  assert.equal(checkMonthly({ ...plan, days: 40 }), "invalid");
  assert.equal(planMoney({ ...plan, price: 0 }), null);
  const m = planMoney(plan)!;
  assert.equal(m.normal.profit, 32 * 120 * 26 - 40_000);
  // At exactly the cushion, profit is nil.
  assert.ok(Math.abs(planMoney(plan, m.cushion, 0)!.bad.profit) < 1e-6);
  // Paying the safe rent in the standard bad month pays the set-up money back in a year.
  const atSafe = planMoney({ ...plan, rent: m.safeRent }, 30, 0)!;
  assert.ok(Math.abs(atSafe.bad.profit - atSafe.investment / 12) <= 1);
});

test("the stress sliders move the bad month but never the safe rent", () => {
  const plan: Plan = { ...base, customers: 120, price: 60, variable: 28, days: 26, rent: 18_000, fixed: 22_000 };
  const mild = planMoney(plan, 10, 0)!;
  const harsh = planMoney(plan, 60, 50)!;
  assert.ok(mild.bad.profit > harsh.bad.profit);
  assert.equal(mild.safeRent, harsh.safeRent);
});

test("the cash line starts at the set-up money and has 13 points", () => {
  assert.deepEqual([cashLine(1200, 100).length, cashLine(1200, 100)[0], cashLine(1200, 100)[12]], [13, -1200, 0]);
});

test("rupees use Indian grouping and a true minus sign", () => {
  assert.equal(inr(-120_000), "−₹1,20,000");
  assert.equal(inr(-0.2), "₹0");
  assert.equal(inrShort(610_500), "₹6.1 lakh");
  assert.equal(inrShort(-45_000), "−₹45k");
});

test("a saved plan is repaired, never trusted", () => {
  const { business, radius, customers, confirmed, opening } = repairPlan({ business: "casino", radius: 7, customers: "lots", confirmed: "all", opening: { deposit: 5 } });
  assert.deepEqual([business, radius, customers, confirmed], [emptyPlan.business, emptyPlan.radius, null, []]);
  assert.equal(opening.fitout, null);
  assert.equal(repairPlan({ ...emptyPlan, target: null }).target, null);
  for (const broken of [null, 4, "x", []]) assert.deepEqual(repairPlan(broken), emptyPlan);
});

test("a full plan survives being saved and read back", () => {
  const plan: Plan = { ...base, area: null, lat: 17.45, lon: 78.66, customers: 120, rent: 18_000, confirmed: ["gst"], counted: { ...emptyPlan.counted, rivals: 3 } };
  assert.deepEqual(repairPlan(JSON.parse(JSON.stringify(plan))), plan);
});
