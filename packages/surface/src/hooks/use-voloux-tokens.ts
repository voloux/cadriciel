import { useVolouxContext } from "./use-voloux-context.js";

import type { CompiledTokenSet } from "@voloux/tokens";

export function useVolouxTokens(): CompiledTokenSet {
  return useVolouxContext().tokens;
}
