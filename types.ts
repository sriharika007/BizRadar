import type { AreaId, Radius } from "../../data/areas.ts";
import type { BusinessId, TargetId } from "../../data/business.ts";
import type { OpeningId } from "../../data/opening.ts";
import type { ShopColour, ShopSize } from "../../data/shop.ts";

/** null always means "not known", never zero. */
export type Known = number | null;

export const evidenceKeys = ["rivals", "colleges", "hostels", "offices", "transit"] as const;
/** `transit` is the distance in metres to the nearest stop. The rest are counts. */
export type EvidenceKey = (typeof evidenceKeys)[number];
export type Evidence = Record<EvidenceKey, Known>;

/** The shop as it stands in the 3D town. It changes nothing in the score. */
export interface ShopLook {
  size: ShopSize;
  colour: ShopColour;
  /** The words on the board. Empty for "Your shop". */
  sign: string;
  /** Where its front looks, in degrees clockwise from north. null when it opens in the wall of a house. */
  turn: Known;
}

export interface Plan {
  business: BusinessId;
  target: TargetId | null;
  /** null when the pin was dropped somewhere else. */
  area: AreaId | null;
  lat: number;
  lon: number;
  radius: Radius;
  shop: ShopLook;
  /** What the person counted on foot at this spot. It wins over the map. */
  counted: Evidence;
  opening: Record<OpeningId, Known>;
  have: Known;
  customers: Known;
  price: Known;
  variable: Known;
  days: Known;
  rent: Known;
  fixed: Known;
  /** The bad month: per cent fewer customers, per cent more rent. */
  drop: number;
  rise: number;
  /** Ids of the paperwork the person has confirmed with an office. */
  confirmed: string[];
  /** The money figures came from the example, not from the person. */
  example: boolean;
}
