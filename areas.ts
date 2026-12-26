/** Each centre is a house in the main market street. Matches backend/config.py. A backend test checks that the two lists agree. */
export const areas = {
  ghatkesar: { name: "Ghatkesar", lat: 17.45003, lon: 78.68244 },
  narapally: { name: "Narapally", lat: 17.41369, lon: 78.64058 },
} as const;

export type AreaId = keyof typeof areas;
export const areaIds = Object.keys(areas) as AreaId[];

export const radii = [500, 1000, 2000] as const;
export type Radius = (typeof radii)[number];
