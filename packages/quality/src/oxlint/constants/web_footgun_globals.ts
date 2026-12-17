import type { RestrictedGlobalEntry } from "../types/restricted_global_entry.js";

export const WEB_FOOTGUN_GLOBALS: readonly RestrictedGlobalEntry[] = [
  {
    name: "event",
    message: "Use the explicit event parameter instead of the deprecated global `event`.",
  },
];
