import type { DrawerSide } from "./drawer_side.js";
import type { DrawerSize } from "./drawer_size.js";

export interface DrawerLayoutInput {
  readonly side: DrawerSide;
  readonly size: DrawerSize;
  readonly writingDirection: "ltr" | "rtl";
}
