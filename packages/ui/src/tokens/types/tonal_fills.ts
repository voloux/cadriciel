import type { TonalFillLevel } from "./tonal_fill_level.js";

/** Opaque fills of one tone that stand out from one specific surface color. */
export type TonalFills = Readonly<Record<TonalFillLevel, string>>;
