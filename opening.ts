/** What it takes to open. The amounts are samples to start from. */
export const openingItems = {
  deposit: { name: "Deposit", sample: 75_000 },
  fitout: { name: "Fit-out", sample: 120_000 },
  equipment: { name: "Equipment", sample: 150_000 },
  stock: { name: "Opening stock", sample: 50_000 },
  licences: { name: "Licences", sample: 10_000 },
} as const;

export type OpeningId = keyof typeof openingItems;
export const openingIds = Object.keys(openingItems) as OpeningId[];

/** Used for the cash reserve until the real figures are entered. */
export const sampleRent = 25_000;
export const sampleFixed = 30_000;

/** A made-up tiffin centre, for trying the planner. Always labelled as an example. */
export const example = {
  have: 600_000,
  customers: 120,
  price: 60,
  variable: 28,
  days: 26,
  rent: 18_000,
  fixed: 22_000,
};
