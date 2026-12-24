import type { NativeFlow } from "../types/native_flow.js";

/** The flow of the screen, a dialog, and every other view that is not one of this package. */
export const SCREEN_FLOW: NativeFlow = {
  axis: "column",
  isBlock: false,
  stretches: true,
  scrolls: false,
  hugsWidth: false,
  hugsHeight: false,
  ownsHeight: true,
};
