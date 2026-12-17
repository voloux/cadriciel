import type { DrawerPhysicalSide } from "./drawer_physical_side.js";

export interface DrawerLayoutResult {
  readonly physicalSide: DrawerPhysicalSide;
  readonly justifyContent: "flex-start" | "flex-end";
  readonly alignItems: "flex-start" | "flex-end" | "stretch";
  readonly width: number | string;
  readonly height: number | string;
}
