import { areas } from "../../data/areas.ts";
import type { Plan } from "./types.ts";

export const DROP = 30;
export const RISE = 20;

/** Where everyone starts: a real trade in a real place, so the map has something to show, and no money figures at all. */
export const emptyPlan: Plan = {
  business: "tiffin",
  target: "students",
  area: "narapally",
  lat: areas.narapally.lat,
  lon: areas.narapally.lon,
  radius: 1000,
  shop: { size: "medium", colour: "marigold", sign: "", turn: null },
  counted: { rivals: null, colleges: null, hostels: null, offices: null, transit: null },
  opening: { deposit: null, fitout: null, equipment: null, stock: null, licences: null },
  have: null,
  customers: null,
  price: null,
  variable: null,
  days: null,
  rent: null,
  fixed: null,
  drop: DROP,
  rise: RISE,
  confirmed: [],
  example: false,
};
