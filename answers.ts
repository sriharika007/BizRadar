import { businesses, getBusiness } from "../../data/business.ts";
import { rulesFor } from "../../data/legal.ts";
import type { StepId } from "../../data/steps.ts";
import { count, inr, months, num } from "../format.ts";
import type { Flag } from "../plan/findings.ts";
import { planMoney, type Money, type Opening } from "../plan/money.ts";
import { MIN_COVERAGE, type Score } from "../plan/score.ts";
import type { Evidence, Plan } from "../plan/types.ts";

/** Everything Scout may talk about. It knows nothing else and says so. */
export interface Known {
  plan: Plan;
  opening: Opening;
  money: Money | null;
  score: Score;
  flags: Flag[];
  result: { evidence: Evidence; places: { key: string; category: string; name: string; distance: number }[] } | null;
}

export interface Reply {
  text: string;
  list?: string[];
  /** Where to see or change it. */
  step?: StepId;
  /** The key of a place Scout can walk to. */
  walkTo?: string;
}

export const starters = ["What should I do next?", "Take me to my nearest competitor", "What rent is safe?", "Can I survive a bad month?"];

const noMoney: Reply = { text: "I need your normal month first: customers, average bill, its cost, open days, rent and fixed costs. Until then I would be guessing.", step: "money" };
const noMap: Reply = { text: "I do not have the map results yet. Open the map and let the search finish.", step: "map" };
const far = (metres: number) => (metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1)} km`);
const join = (parts: string[]) => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** Reads "20,000", "₹20000", "20k" and "1.5 lakh". */
function amount(text: string) {
  const found = text.match(/(\d[\d,]*(?:\.\d+)?)\s*(k\b|thousand|lakhs?|lacs?)?/i);
  if (!found) return null;
  const size = /^k|thou/i.test(found[2] ?? "") ? 1000 : /^la/i.test(found[2] ?? "") ? 100_000 : 1;
  return Number(found[1]!.replaceAll(",", "")) * size;
}

function whatIf(q: string, { plan, money }: Known): Reply | null {
  if (!/\bif\b|suppose|instead|\bat\b/.test(q) || !/\d/.test(q)) return null;
  const rent = /rent|lease/.test(q);
  const people = /customer|people|sale/.test(q);
  const bill = /price|bill|charge/.test(q);
  if (!rent && !people && !bill) return null;
  if (!money) return noMoney;

  const share = q.match(/(\d+(?:\.\d+)?)\s*(?:%|per ?cent)/);
  if (share) {
    const by = Math.min(100, Number(share[1]));
    const more = /more|higher|increase|rise|goes up|go up|extra/.test(q);
    // "Rent goes up 20%" and "40% fewer customers" are the stress test itself.
    const tried = rent
      ? planMoney({ ...plan, rent: plan.rent! * (1 + (more ? by : -by) / 100) }, 0, 0)!
      : people
        ? planMoney({ ...plan, customers: plan.customers! * (1 + (more ? by : -by) / 100) }, 0, 0)!
        : planMoney({ ...plan, price: plan.price! * (1 + (more ? by : -by) / 100) }, 0, 0)!;
    const what = rent ? "rent" : people ? "customers" : "average bill";
    return outcome(`With ${by}% ${more ? "more" : "less"} ${what}`.replace("less customers", "fewer customers"), tried, money);
  }

  const value = amount(q);
  if (value === null) return null;
  if (rent) return outcome(`At a rent of ${inr(value)}`, planMoney({ ...plan, rent: value }, 0, 0)!, money);
  if (people) return outcome(`With ${num(value)} customers a day`, planMoney({ ...plan, customers: value }, 0, 0)!, money);
  if (value <= 0) return { text: "The average bill has to be more than zero.", step: "money" };
  return outcome(`With an average bill of ${inr(value)}`, planMoney({ ...plan, price: value }, 0, 0)!, money);
}

function outcome(given: string, tried: Money, now: Money): Reply {
  const { profit, breakEven } = tried.normal;
  const change = profit - now.normal.profit;
  const compare = Math.round(change) === 0 ? "the same as your plan" : `${inr(Math.abs(change))} ${change > 0 ? "more" : "less"} than your plan`;
  return {
    text: `${given}, a month ${profit < 0 ? `loses ${inr(-profit)}` : `leaves ${inr(profit)}`}. That is ${compare}.${breakEven === null ? " Each sale would lose money." : ` You would need ${num(breakEven)} customers a day to cover costs.`} I have not changed your plan.`,
    step: "money",
  };
}

type Intent = [RegExp, (known: Known, q: string) => Reply];

/** The first match answers, so particular subjects come before general ones. */
const intents: Intent[] = [
  [
    /succe|guarantee|should i (sign|open|take|do it|start|rent|go ahead)|good idea|worth it|will (it|i|this) (work|make|fail)|is (this|it) (a )?(good|safe|ok)/,
    ({ flags }) => {
      const open = flags.filter((f) => f.tone !== "fine");
      return open.length
        ? { text: "I cannot promise that, and nobody honestly can. What I can show you is what is still open. I would settle these before signing:", list: open.slice(0, 4).map((f) => f.text), step: "result" }
        : { text: "I cannot promise success. But nothing on your sheet is open: the figures hold in a bad month and you have checked what can be checked. The decision is yours.", step: "result" };
    },
  ],
  [
    /take me|walk (me )?to|go to|bring me|show me (the|my|a)/,
    ({ result }, q) => {
      if (!result) return noMap;
      const wanted: [RegExp, string, string][] = [
        [/college|student/, "colleges", "college"],
        [/hostel/, "hostels", "hostel"],
        [/office/, "offices", "office"],
        [/bus|stop|station|train/, "transport", "stop"],
        [/school/, "schools", "school"],
      ];
      const [, category, name] = wanted.find(([match]) => match.test(q)) ?? [null, "rivals", "competitor"];
      const near = result.places.find((p) => p.category === category);
      if (!near) return { text: `No ${name} is mapped within your search distance, so I have nowhere to take you.`, step: "map" };
      return { text: `The nearest ${name} on the map is ${near.name}, ${far(near.distance)} from your shop. I know the way.`, walkTo: near.key };
    },
  ],
  [
    /surviv|bad month|worst|stress|holiday|slow|drop/,
    ({ money, plan }) => {
      if (!money) return noMoney;
      const { bad, cushion, normal } = money;
      return {
        text: `With ${plan.drop}% fewer customers and ${plan.rise}% more rent, a month ${bad.profit < 0 ? `loses ${inr(-bad.profit)}. That would come out of your reserve` : `still leaves ${inr(bad.profit)}`}.${normal.profit > 0 ? ` At today's rent you can lose about ${Math.floor(cushion)}% of customers before you lose money.` : " Even the normal month does not make a profit yet."}`,
        step: "money",
      };
    },
  ],
  [
    /break.?even|cover (my |the )?costs|how many customers/,
    ({ money, plan }) => {
      if (!money) return noMoney;
      const need = money.normal.breakEven;
      if (need === null) return { text: "Each sale costs more than it brings in, so no number of customers would be enough. Look at the bill and its cost first.", step: "money" };
      return { text: `You need ${num(need)} customers a day to cover costs. Your plan expects ${num(plan.customers!)}, which is ${plan.customers! >= need ? `${num(plan.customers! - need)} above that` : `${num(need - plan.customers!)} too few`}.`, step: "money" };
    },
  ],
  [
    /pay ?back|earn (it |the money |my money )?back|recover|return/,
    ({ money }) => {
      if (!money) return noMoney;
      const { payback } = money.normal;
      return payback === null
        ? { text: "It would not come back. A normal month does not make a profit with these figures.", step: "money" }
        : { text: `About ${months(payback)} of normal trade earns back the ${inr(money.investment)} spent on opening. The cash reserve is not counted, because you keep it.`, step: "money" };
    },
  ],
  [
    /rent|lease|kiraya/,
    ({ money, plan }) => {
      if (!money) return noMoney;
      const over = plan.rent! - money.safeRent;
      if (money.safeRent <= 0) return { text: "None, at these figures. A bad month cannot carry any rent. A higher bill, lower costs or more customers would change that.", step: "money" };
      return {
        text: `Up to ${inr(money.safeRent)} a month. ${over > 0 ? `Your rent of ${inr(plan.rent!)} is ${inr(over)} above it. Ask the owner to come down, or keep looking.` : `Your rent of ${inr(plan.rent!)} fits, with ${inr(-over)} to spare.`}`,
        step: "money",
      };
    },
  ],
  [
    /licen|legal|paper|permi|regist|fssai|gst|document/,
    ({ plan }) => {
      const rules = rulesFor(plan.business);
      const open = rules.filter((r) => !plan.confirmed.includes(r.id));
      if (!open.length) return { text: `You have confirmed all ${rules.length} on the list. Keep the receipts.`, step: "result" };
      return { text: `${count(open.length, "item")} to confirm for a ${getBusiness(plan.business).name.toLowerCase()}. Rules change, so ask the office about each one:`, list: open.slice(0, 5).map((r) => r.rule), step: "result" };
    },
  ],
  [
    /compet|rival|nearby|near me|who else|same business/,
    ({ plan, result }) => {
      if (!result) return noMap;
      const rivals = result.places.filter((p) => p.category === "rivals");
      if (!rivals.length) return { text: `No ${getBusiness(plan.business).plural} are mapped there. That is not proof of none, because many small shops are never mapped. Walk the real street and enter your own count.`, step: "map" };
      return {
        text: `${rivals.length} ${rivals.length === 1 ? "competitor is" : "competitors are"} mapped within your search distance. The nearest:`,
        list: rivals.slice(0, 4).map((r) => `${r.name}, ${far(r.distance)} away`),
        walkTo: rivals[0]!.key,
      };
    },
  ],
  [
    /demand|student|college|hostel|office|who (will|would) (buy|come)/,
    ({ result }) => {
      if (!result) return noMap;
      const e = result.evidence;
      return {
        text: `Mapped nearby: ${join([count(e.colleges ?? 0, "college"), count(e.hostels ?? 0, "hostel"), count(e.offices ?? 0, "office")])}. ${e.transit === null ? "No bus stop or station is mapped." : `The nearest stop is ${e.transit} m away.`} These are places, not a count of people. Stand there at your opening hours to see who really walks past.`,
        step: "map",
      };
    },
  ],
  [
    /score|location|area|place|withheld/,
    ({ score }) => {
      const missing = score.factors.filter((f) => f.value === null);
      if (score.value === null)
        return { text: `I am holding the score back. Only ${score.coverage}% of the evidence is known and it needs ${MIN_COVERAGE}%. Still missing:`, list: missing.map((f) => `${f.name}: ${f.because.charAt(0).toLowerCase()}${f.because.slice(1)}`), step: "map" };
      const known = score.factors.filter((f) => f.value !== null).sort((a, b) => b.value! - a.value!);
      return { text: `${Math.round(score.value)} out of 100, from ${score.coverage}% of the evidence. ${known[0]!.name} helps most at ${Math.round(known[0]!.value!)}, and ${known.at(-1)!.name.toLowerCase()} pulls it down at ${Math.round(known.at(-1)!.value!)}.`, step: "map" };
    },
  ],
  [
    /profit|earn|income|make money|left over/,
    ({ money }) => (money ? { text: `A normal month ${money.normal.profit < 0 ? `loses ${inr(-money.normal.profit)}` : `leaves ${inr(money.normal.profit)}`} after goods, rent and fixed costs. That is before your own salary and tax.`, step: "money" } : noMoney),
  ],
  [
    /budget|money|afford|invest|capital|cost|fund|loan/,
    ({ plan, opening }) => {
      const base = `Opening needs ${inr(opening.required)}, with ${inr(opening.reserve)} of that kept as a reserve.`;
      if (plan.have === null) return { text: `${base} Tell me how much you can put in and I will compare.`, step: "money" };
      const spare = plan.have - opening.required;
      return { text: `${base} You have ${inr(plan.have)}, so you are ${spare < 0 ? `${inr(-spare)} short. A smaller first shop is worth a look` : `covered with ${inr(spare)} to spare`}.`, step: "money" };
    },
  ],
  [
    /next|what (now|should i do)|to.?do|start|begin/,
    ({ flags }) => {
      const [first, ...others] = flags.filter((f) => f.tone !== "fine");
      if (!first) return { text: "Nothing is open. Read your decision sheet once more with someone you trust, then decide.", step: "result" };
      return { text: `Start here: ${first.text.charAt(0).toLowerCase()}${first.text.slice(1)}.`, list: others.slice(0, 2).map((f) => f.text), step: first.step };
    },
  ],
  [
    /how (do|does|is|are)|data|source|where|openstreetmap|trust|accurate|ai\b|who are you|what are you/,
    () => ({
      text: "I read your plan and the places on OpenStreetMap and Overture Maps, and work everything out with fixed rules on this device. I am not a chatbot that makes things up: if a figure is missing, I say so.",
    }),
  ],
  [/^(hi|hello|hey|namaste|namaskaram)\b|help|what can you/, () => ({ text: "Hello. Ask me about the rent, a bad month, your competitors, the papers or what to do next. You can also try “what if rent is 20,000?” or “take me to the nearest college”." })],
];

export function answer(question: string, known: Known): Reply {
  const q = question.toLowerCase().replace(/[’‘]/g, "'").trim();
  const tried = whatIf(q, known);
  if (tried) return tried;
  for (const [match, reply] of intents) if (match.test(q)) return reply(known, q);
  const trade = Object.values(businesses).find((b) => q.includes(b.name.toLowerCase()));
  if (trade) return { text: `To look at a ${trade.name.toLowerCase()}, choose it on the map. I will search the map and work it out from there.`, step: "map" };
  return { text: "I can only answer from your plan: rent, bad months, customers, competitors and papers. Try one of those, or ask what to do next." };
}
