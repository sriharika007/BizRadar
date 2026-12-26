/** What a visitor can choose for the shop they place in the 3D town. Metres. */
export const shopSizes = {
  small: { label: "Small", wide: 2.6, deep: 2.4 },
  medium: { label: "Medium", wide: 4, deep: 3.2 },
  large: { label: "Large", wide: 7, deep: 4.6 },
} as const;
export type ShopSize = keyof typeof shopSizes;

/** Not the pink of competitors or the blue of colleges, so nobody mixes them up. */
export const shopColours = {
  marigold: { label: "Marigold", paint: "#f6ae2d", words: "#0b3b40" },
  green: { label: "Green", paint: "#2e7d4f", words: "#fbfcfa" },
  brick: { label: "Brick red", paint: "#b5472a", words: "#fbfcfa" },
  teal: { label: "Teal", paint: "#0b3b40", words: "#fbfcfa" },
} as const;
export type ShopColour = keyof typeof shopColours;

export const LONGEST_SIGN = 22;

/** Rents are quoted by the square foot. */
export const squareFeet = (size: ShopSize) => Math.round((shopSizes[size].wide * shopSizes[size].deep * 10.764) / 10) * 10;
