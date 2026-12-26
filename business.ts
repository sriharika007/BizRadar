import type { IconName } from "./icons.ts";

interface Business {
  name: string;
  /** For sentences: "2 mapped cafes". */
  plural: string;
  icon: IconName;
  /** Shown with results when the maps have no exact label for this trade. */
  note?: string;
}

/** Names and notes match backend/config.py. A backend test checks that the two lists agree. */
export const businesses = {
  cafe: { name: "Cafe", plural: "cafes", icon: "coffee" },
  restaurant: { name: "Restaurant", plural: "restaurants", icon: "utensils" },
  tiffin: {
    name: "Tiffin centre",
    plural: "restaurants and fast-food outlets",
    icon: "soup",
    note: "The maps have no label for tiffin centres, so these are restaurants and fast-food outlets: possible competitors only.",
  },
  stationery: { name: "Stationery shop", plural: "stationery shops", icon: "pencil" },
  bakery: { name: "Bakery", plural: "bakeries", icon: "croissant" },
  grocery: { name: "Grocery store", plural: "grocery stores", icon: "basket" },
  pharmacy: { name: "Pharmacy", plural: "pharmacies", icon: "pill" },
  gym: { name: "Gym", plural: "gyms", icon: "dumbbell" },
  clinic: { name: "Medical clinic", plural: "clinics", icon: "stethoscope" },
  supermarket: { name: "Supermarket", plural: "supermarkets", icon: "cart" },
  juice: {
    name: "Juice shop",
    plural: "juice shops",
    icon: "cup",
    note: "Juice shops are labelled unevenly on the maps, so these are possible matches only.",
  },
} as const satisfies Record<string, Business>;

export type BusinessId = keyof typeof businesses;
export const businessIds = Object.keys(businesses) as BusinessId[];
export const getBusiness = (id: BusinessId): Business => businesses[id];

export const targets = {
  students: { name: "Students" },
  office_workers: { name: "Office workers" },
  residents: { name: "Residents" },
} as const;

export type TargetId = keyof typeof targets;
export const targetIds = Object.keys(targets) as TargetId[];

/**
 * How well a trade suits its main customers, out of 100. These are assumptions,
 * not measurements, and the score says so. Trades without a row have no
 * assumption yet, so the score leaves this part out instead of inventing one.
 */
export const customerMatch: Partial<Record<BusinessId, Record<TargetId, number>>> = {
  cafe: { students: 90, office_workers: 80, residents: 70 },
  stationery: { students: 90, office_workers: 70, residents: 60 },
  tiffin: { students: 80, office_workers: 80, residents: 90 },
};
