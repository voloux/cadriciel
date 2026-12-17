import { useVolouxContext } from "./use_voloux_context.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

export function useVolouxTokens(): CompiledTokenSet {
  return useVolouxContext().tokens;
}
