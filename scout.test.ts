import assert from "node:assert/strict";
import { test } from "node:test";
import { example } from "../src/data/opening.ts";
import { emptyPlan } from "../src/lib/plan/defaults.ts";
import { findings } from "../src/lib/plan/findings.ts";
import { openingBudget, planMoney } from "../src/lib/plan/money.ts";
import { scoreLocation } from "../src/lib/plan/score.ts";
import { sheetText } from "../src/lib/plan/sheet-text.ts";
import type { Evidence, Plan } from "../src/lib/plan/types.ts";
import { answer, starters, type Known } from "../src/lib/scout/answers.ts";

const evidence: Evidence = { rivals: 2, colleges: 3, hostels: 1, offices: 4, transit: 350 };
const places = [
  { key: "n1", category: "rivals", name: "First Tiffins", distance: 180 },
  { key: "n2", category: "rivals", name: "Second Tiffins", distance: 1400 },
  { key: "n3", category: "colleges", name: "A college", distance: 300 },
];

function work(changes: Partial<Plan> = {}, result: Known["result"] = { evidence, places }) {
  const plan: Plan = { ...emptyPlan, ...changes };
  const opening = openingBudget(plan);
  const money = planMoney(plan);
  const score = scoreLocation(plan, result?.evidence ?? null, opening.required);
  const rivals = result ? result.evidence.rivals : null;
  return { plan, opening, money, score, result, flags: findings({ plan, opening, money, score, rivals }) };
}
const full = () => work({ ...example, business: "tiffin", target: "students" });

test("each kind of question reaches the right part of the check", () => {
  const known = full();
  const asked: [string, string | undefined][] = [
    ["What rent is safe?", "money"],
    ["Can I afford this rent?", "money"],
    ["Can I survive a bad month?", "money"],
    ["What competes with me nearby?", undefined],
    ["Which licences do I need to start?", "result"],
    ["how many customers do I need", "money"],
    ["When do I earn my money back?", "money"],
    ["Is this a good location?", "result"],
    ["What is my score?", "map"],
    ["Are there students here?", "map"],
    ["Will it succeed?", "result"],
    ["how much money do I need to start", "money"],
    ["Where does the data come from?", undefined],
  ];
  for (const [question, step] of asked) assert.equal(answer(question, known).step, step, question);
});

test("every suggested question gets a real answer, with or without a plan", () => {
  const lost = answer("tell me a joke", full()).text;
  for (const known of [full(), work({}, null)]) for (const question of starters) assert.notEqual(answer(question, known).text, lost, question);
});

test("figures come from the plan and match the money page", () => {
  const known = full();
  assert.match(answer("What rent is safe?", known).text, /₹10,763/);
  assert.match(answer("Can I survive a bad month?", known).text, /still leaves ₹26,288/);
  assert.match(answer("how many customers do I need to break even", known).text, /49 customers/);
});

test("a missing figure is asked for, never guessed", () => {
  const empty = work({ business: "tiffin" }, null);
  assert.doesNotMatch(answer("What rent is safe?", empty).text, /₹/);
  assert.match(answer("What rent is safe?", empty).text, /guessing/);
  assert.match(answer("Who are my competitors?", empty).text, /do not have the map results/);
  assert.match(answer("What is my score?", empty).text, /holding the score back/);
});

test("no mapped competitors is never called an opportunity", () => {
  const known = work({ business: "tiffin" }, { evidence: { ...evidence, rivals: 0 }, places: [] });
  assert.match(answer("Who are my competitors?", known).text, /not proof of none/);
  assert.ok(known.flags.some((f) => f.id === "rivals" && f.tone === "unknown"));
});

test("“what if” reads amounts and shares, and leaves the plan alone", () => {
  const known = full();
  const before = structuredClone(known.plan);
  // 120 customers, ₹32 left from each, 26 days, less rent and ₹22,000.
  assert.match(answer("What if rent is 20,000?", known).text, /leaves ₹57,840/);
  assert.match(answer("what if the rent was 20k", known).text, /leaves ₹57,840/);
  assert.match(answer("what if rent goes up 50%", known).text, /leaves ₹50,840/);
  assert.match(answer("what if I get 40 customers", known).text, /loses ₹6,720/);
  assert.match(answer("what if I charge 20 per bill", known).text, /Each sale would lose money/);
  assert.deepEqual(known.plan, before);
});

test("it never promises success", () => {
  for (const q of ["Will it succeed?", "Should I sign?", "is it guaranteed to work"]) assert.match(answer(q, full()).text, /cannot promise/, q);
});

test("findings put warnings first and mark the example as an example", () => {
  const { flags } = work({ ...example, example: true, business: "tiffin", target: "students" });
  const order = flags.map((f) => ({ warn: 0, unknown: 1, fine: 2 })[f.tone]);
  assert.deepEqual(order, [...order].sort());
  assert.equal(flags[0]!.id, "example");
});

test("the sheet leaves blanks blank", () => {
  const empty = sheetText(work({}, null));
  assert.match(empty, /Money available: not known yet/);
  assert.match(empty, /Location score: withheld/);
  assert.doesNotMatch(empty, /NaN|undefined|null|Infinity/);
  const done = sheetText(full());
  assert.match(done, /Highest safe rent: ₹10,763 a month/);
  assert.doesNotMatch(done, /NaN|undefined|null|Infinity/);
});

test("Scout can only walk to a place that is on the map", () => {
  const known = full();
  assert.equal(answer("Take me to my nearest competitor", known).walkTo, "n1");
  assert.equal(answer("take me to the nearest college", known).walkTo, "n3");
  const none = answer("walk me to the nearest hostel", known);
  assert.equal(none.walkTo, undefined);
  assert.match(none.text, /No hostel is mapped/);
  assert.equal(answer("Who are my competitors?", known).walkTo, "n1");
});
