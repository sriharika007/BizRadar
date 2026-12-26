import type { Role } from "../places";
import type { Building, Town, Wall } from "./town";

/** A shop, school or stop as the world needs it. */
export interface Spot {
  key: string;
  /** Empty when nobody has mapped its name. */
  name: string;
  kind: string;
  role: Role;
  x: number;
  z: number;
}

export interface Housed extends Spot {
  building: Building | null;
  wall: Wall | null;
  /** Where its door is, in the street. */
  dx: number;
  dz: number;
}

/** Finds the house each place is in. The lists give a point, which often lies in the road or the yard. */
export function house(town: Town, spots: Spot[]): Housed[] {
  return spots.map((s) => {
    const building = town.buildingAt(s.x, s.z) ?? town.nearestBuilding(s.x, s.z, 28);
    const wall = building && town.frontOf(building);
    if (!wall) return { ...s, building, wall: null, dx: s.x, dz: s.z };
    const along = Math.max(0.6, Math.min(wall.long - 0.6, (s.x - wall.x) * wall.rx + (s.z - wall.z) * wall.rz));
    return { ...s, building, wall, dx: wall.x + wall.rx * along + wall.nx * 1.4, dz: wall.z + wall.rz * along + wall.nz * 1.4 };
  });
}
